import crypto from "crypto";
import { NextResponse } from "next/server";
import { requireRecruiterAuth, getRecruiterOrgId } from "@/lib/auth/server";
import { addCandidate, getAllRoles, MultiSourceCandidateProfile } from "@/lib/recruiter-store";
import { validateUploadedFile } from "@/lib/security/upload-guard";
import { enforceApiRateLimit } from "@/lib/security/http-hardening";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";

export async function POST(req: Request) {
  try {
    const authCheck = await requireRecruiterAuth(req);
    if (!authCheck.success) return authCheck.response;

    const limited = enforceApiRateLimit(req, "recruiter-upload-resume", 20, 60, authCheck.auth.user.id);
    if (limited) return limited;

    const contentType = req.headers.get("content-type") || "";
    let resumeText = "";
    let candidateName = "";
    let appliedRoleId: string | null = null;
    let uploadedFileName = "Uploaded Resume.txt";

    if (contentType.includes("application/json")) {
      const jsonBody = await req.json();
      resumeText = jsonBody.resumeText || "";
      candidateName = jsonBody.name || "";
      appliedRoleId = jsonBody.appliedRoleId || null;
    } else {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      appliedRoleId = formData.get("appliedRoleId") as string | null;
      const manualResumeText = formData.get("resumeText") as string | null;
      const manualName = formData.get("name") as string | null;

      resumeText = manualResumeText || "";
      candidateName = manualName || "";

      if (file) {
        const validated = await validateUploadedFile(file, {
          maxBytes: 10 * 1024 * 1024,
          allowedKinds: ["pdf", "docx", "txt"],
        });
        if (!validated.ok || !validated.buffer) {
          return NextResponse.json(
            { success: false, error: validated.error || "Unsupported or invalid file upload." },
            { status: validated.status || 400, headers: DNA_NO_STORE_HEADERS }
          );
        }
        uploadedFileName = validated.safeFilename || "Uploaded Resume.txt";
        const buffer = validated.buffer;

        if (validated.detectedKind === "txt") {
          resumeText = buffer.toString("utf-8");
        } else if (validated.detectedKind === "pdf") {
          try {
            const pdfParse = require("pdf-parse");
            const pdfData = await pdfParse(buffer);
            resumeText = pdfData.text || "";
          } catch (pdfErr) {
            resumeText = buffer.toString("utf-8").replace(/[^\x20-\x7E\n]/g, " ");
          }
        } else {
          resumeText = buffer.toString("utf-8").replace(/[^\x20-\x7E\n]/g, " ");
        }

        if (!candidateName) {
          candidateName = uploadedFileName.replace(/\.[^/.]+$/, "");
        }
      }
    }

    if (!candidateName) {
      const firstLine = resumeText.split("\n").map(l => l.trim()).filter(l => l.length > 2 && l.length < 50)[0];
      candidateName = firstLine || "New Candidate Applicant";
    }

    if (!candidateName) {
      candidateName = "New Candidate Applicant";
    }

    const roles = await getAllRoles();
    const targetRole = roles.find(r => r.id === appliedRoleId) || roles[0];

    // Extract real contact information from resume text (zero hallucination)
    const emailMatch = resumeText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const phoneMatch = resumeText.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
    const candidateEmail = emailMatch ? emailMatch[0] : "";
    const candidatePhone = phoneMatch ? phoneMatch[0] : undefined;

    // Detect GitHub, LinkedIn, and LeetCode links from resume text
    const githubMatch = resumeText.match(/github\.com\/([a-zA-Z0-9_-]+)/i);
    const linkedInMatch = resumeText.match(/linkedin\.com\/in\/([a-zA-Z0-9_-]+)/i);
    const leetCodeMatch = resumeText.match(/leetcode\.com\/([a-zA-Z0-9_-]+)/i);

    const cand: MultiSourceCandidateProfile = {
      id: `cand-${crypto.randomUUID()}`,
      name: candidateName,
      email: candidateEmail,
      phone: candidatePhone,
      organizationId: getRecruiterOrgId(authCheck.auth) || undefined,
      appliedRoleId: targetRole.id,
      appliedRoleTitle: targetRole.title,
      sourceType: "bulk_upload",
      appliedAt: new Date().toISOString(),
      resumeText,
      githubData: githubMatch ? {
        handle: githubMatch[1],
        profileUrl: `https://github.com/${githubMatch[1]}`,
        verifiedReposCount: 0,
        repos: []
      } : undefined,
      linkedInUrl: linkedInMatch ? `https://linkedin.com/in/${linkedInMatch[1]}` : undefined,
      leetCodeProfile: leetCodeMatch ? {
        username: leetCodeMatch[1],
        profileUrl: `https://leetcode.com/${leetCodeMatch[1]}`,
        problemsSolved: 0,
        rankingBadge: "Pending Verification"
      } : undefined,
      currentStage: "Applied"
    };

    const saved = await addCandidate(cand);

    // Also persist resume to persistent Resume Vault and Supabase
    try {
      const { saveResumeRecord } = await import("@/lib/resume/store");
      await saveResumeRecord({
        candidateId: saved.id,
        candidateName: saved.name,
        candidateEmail: saved.email,
        fileName: uploadedFileName,
        parsedText: resumeText,
        skills: [],
        projects: []
      });
    } catch {}

    return NextResponse.json({
      success: true,
      candidate: saved,
      message: `Successfully ingested ${saved.name} into ${targetRole.title} pipeline.`
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
