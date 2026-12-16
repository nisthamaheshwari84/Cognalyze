import crypto from "crypto";
import { NextResponse } from "next/server";
import { splitIntoResumes, splitTxtIntoResumes, extractPagesText } from "@/lib/ai/resumeSplitter";
import { rankAllCandidates } from "@/lib/ai/twoPassRanker";
import { jobs } from "@/lib/ai/jobStore";
import { sanitizePromptInput } from "@/lib/resilience/security";
import { requireRecruiterAuth } from "@/lib/auth/server";
import { enforceApiRateLimit, safeErrorResponse } from "@/lib/security/http-hardening";
import { validateUploadedFile } from "@/lib/security/upload-guard";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";

export async function POST(req: Request) {
  try {
    const authCheck = await requireRecruiterAuth(req);
    if (!authCheck.success) return authCheck.response;

    const limited = enforceApiRateLimit(req, "bulk-upload", 10, 60, authCheck.auth.user.id);
    if (limited) return limited;

    const formData = await req.formData();
    const file = formData.get("resumeFile") as File;
    const rawJobDescription = (formData.get("jobDescription") as string) || "";

    // 1. Resilient JD Handling (Section 11: Support short, long, or unformatted JDs gracefully)
    const { cleanText: sanitizedJd } = sanitizePromptInput(rawJobDescription, 8000);
    const effectiveJd = sanitizedJd.trim().length > 0
      ? sanitizedJd.trim()
      : "General Software Engineering Role: Evaluate candidates on problem solving, coding fundamentals, architecture, and engineering execution.";

    if (!file) {
      return NextResponse.json({
        error: "no_file",
        userMessage: "No file was selected. Please upload a .pdf or .txt resume bundle."
      }, { status: 400, headers: DNA_NO_STORE_HEADERS });
    }

    const validatedFile = await validateUploadedFile(file, {
      maxBytes: 25 * 1024 * 1024,
      allowedKinds: ["pdf", "txt"],
    });
    if (!validatedFile.ok || !validatedFile.buffer) {
      return NextResponse.json({
        error: "unsupported_type",
        userMessage: validatedFile.error || "Invalid file upload."
      }, { status: validatedFile.status || 400, headers: DNA_NO_STORE_HEADERS });
    }

    let candidates: any[] = [];

    // 2. Extract pages/resumes defensively
    if (validatedFile.detectedKind === "pdf") {
      try {
        const pageTexts = await extractPagesText(validatedFile.buffer);
        if (pageTexts.length === 0) {
          return NextResponse.json({
            error: "scanned_or_empty_pdf",
            userMessage: "Could not extract text from this PDF. It may be a scanned image or empty. Please ensure it contains selectable text or upload a .txt file."
          }, { status: 422, headers: DNA_NO_STORE_HEADERS });
        }
        candidates = splitIntoResumes(pageTexts);
      } catch (pdfErr: any) {
        return NextResponse.json({
          error: "pdf_corrupt",
          userMessage: "We couldn't read this PDF file. It may be damaged or password-protected. Try re-saving or uploading a .txt format."
        }, { status: 422, headers: DNA_NO_STORE_HEADERS });
      }
    } else if (validatedFile.detectedKind === "txt") {
      try {
        const text = validatedFile.buffer.toString("utf-8");
        candidates = splitTxtIntoResumes(text);
      } catch (txtErr: any) {
        return NextResponse.json({
          error: "txt_read_error",
          userMessage: "Failed to read the text file. Please ensure it is saved in UTF-8 encoding."
        }, { status: 422, headers: DNA_NO_STORE_HEADERS });
      }
    }

    if (candidates.length === 0) {
      return NextResponse.json({
        error: "no_resumes_detected",
        userMessage: "No distinct candidate resumes could be identified in the uploaded document. Ensure resumes have recognizable headers or page dividers."
      }, { status: 422 });
    }

    // Support high-scale batches (Section 10: 1 to 2000+ resumes)
    const maxBulkLimit = 2500;
    if (candidates.length > maxBulkLimit) {
      return NextResponse.json({
        error: "batch_exceeds_limit",
        userMessage: `Detected ${candidates.length} resumes. To ensure optimal processing performance, please split batches larger than ${maxBulkLimit} resumes.`
      }, { status: 400 });
    }

    const jobId = `job_${crypto.randomUUID()}`;
    jobs.set(jobId, {
      ownerId: authCheck.auth.user.id,
      status: "processing",
      progress: 0,
      total: candidates.length,
      phase: "Scoring candidates",
      detectedCount: candidates.length,
      successfulCount: 0,
      failedCount: 0,
      reviewCount: 0
    });

    const responseBody = {
      success: true,
      jobId,
      detectedCount: candidates.length,
      userMessage: `Successfully queued ${candidates.length} resumes for evidence-based ranking.`
    };

    // Background chunked processing (Section 10: Partial success tracking)
    rankAllCandidates(candidates, effectiveJd, ({ completed, total, phase }: { completed: number; total: number; phase: string }) => {
      const current = jobs.get(jobId) || {};
      const phaseMsg = phase === "scoring" ? "Scoring candidates" : "Debriefing & ranking";
      jobs.set(jobId, {
        ...current,
        progress: completed,
        total,
        phase: phaseMsg
      });
    })
      .then(({ ranked, failed, committeeReport }) => {
        const current = jobs.get(jobId) || {};
        jobs.set(jobId, {
          ...current,
          status: "complete",
          progress: candidates.length,
          total: candidates.length,
          phase: "done",
          ranked,
          failed,
          successfulCount: ranked.length,
          failedCount: failed.length,
          reviewCount: failed.length,
          committeeReport: committeeReport || `${ranked.length} candidates processed successfully. ${failed.length} need human review.`,
          summaryMessage: failed.length > 0
            ? `${ranked.length} processed successfully. ${failed.length} need review.`
            : `All ${ranked.length} candidates processed successfully with verified evidence.`
        });
      })
      .catch((err: any) => {
        console.error(`[bulk-upload] Job ${jobId} failed:`, err);
        const current = jobs.get(jobId) || {};
        jobs.set(jobId, {
          ...current,
          status: "error",
          error: err.message || "An unexpected error occurred during ranking.",
          userMessage: "The ranking process paused. Any processed results were preserved. You can resume or retry."
        });
      });

    return NextResponse.json(responseBody);
  } catch (error: any) {
    console.error("[POST /api/bulk-upload] Error:", error);
    return NextResponse.json({
      error: "server_error",
      userMessage: "I couldn't process this bulk upload right now. Your data is safe. Please try again."
    }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const authCheck = await requireRecruiterAuth(req);
    if (!authCheck.success) return authCheck.response;

    const { searchParams } = new URL(req.url);
    const jobId = searchParams.get("jobId");

    if (!jobId) {
      return NextResponse.json({ error: "Missing jobId parameter" }, { status: 400, headers: DNA_NO_STORE_HEADERS });
    }

    const job = jobs.get(jobId);
    if (!job || (job.ownerId && job.ownerId !== authCheck.auth.user.id)) {
      return NextResponse.json({
        error: "job_not_found",
        userMessage: "Job session not found or expired. Please upload your batch again."
      }, { status: 404, headers: DNA_NO_STORE_HEADERS });
    }

    return NextResponse.json({
      success: true,
      ...job
    }, { headers: DNA_NO_STORE_HEADERS });
  } catch (error: any) {
    return safeErrorResponse("Failed to retrieve upload status.", error, 500, "STATUS_ERROR");
  }
}