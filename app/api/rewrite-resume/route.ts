import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import { analyzeResumeIntelligence } from "@/lib/ai/resume-intelligence-engine";
import { runCompetitiveResumeIntelligence } from "@/lib/resume/intelligence/competition-pipeline";
import { saveImmutableResumeVersion } from "@/lib/resume/intelligence/store";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req).catch(() => null);
    const body = await req.json();
    const resume = String(body.resume || body.resumeText || "");
    const jd = String(body.jd || body.jdText || "");
    const targetRole = typeof body.targetRole === "string" ? body.targetRole : undefined;
    const variantLabel = typeof body.variantLabel === "string" ? body.variantLabel : undefined;

    if (!resume.trim()) {
      return NextResponse.json({ error: "Resume text is required." }, { status: 400 });
    }

    const isAuthenticated = Boolean(auth?.user?.id);
    const candidateId = auth?.user?.id || "guest-ephemeral";

    const [report, competitiveReport] = await Promise.all([
      analyzeResumeIntelligence(resume, jd),
      runCompetitiveResumeIntelligence({
        candidateId,
        isAuthenticated,
        resumeText: resume,
        targetRole,
        jdText: jd,
        persistResults: false,
      }),
    ]);

    const rewriter = report.rewriter;
    const evidenceDrawer = [
      ...rewriter.experience.flatMap((e) => e.bullets || []),
      ...rewriter.projects.flatMap((p) => p.bullets || []),
    ];

    const mdParts: string[] = [];
    mdParts.push(`# CANDIDATE RESUME\n`);
    if (rewriter.summary) {
      mdParts.push(`## PROFESSIONAL SUMMARY\n${rewriter.summary}\n`);
    }
    if (rewriter.skills && rewriter.skills.length > 0) {
      mdParts.push(`## TECHNICAL SKILLS`);
      for (const skillGroup of rewriter.skills) {
        mdParts.push(`- **${skillGroup.category}:** ${skillGroup.items.join(", ")}`);
      }
      mdParts.push("");
    }
    if (rewriter.experience && rewriter.experience.length > 0) {
      mdParts.push(`## WORK EXPERIENCE`);
      for (const exp of rewriter.experience) {
        mdParts.push(`### ${exp.role} — ${exp.company} (${exp.period})`);
        for (const b of exp.bullets) {
          mdParts.push(`- ${b.rewrittenText}`);
        }
        mdParts.push("");
      }
    }
    if (rewriter.projects && rewriter.projects.length > 0) {
      mdParts.push(`## TECHNICAL PROJECTS`);
      for (const proj of rewriter.projects) {
        mdParts.push(`### ${proj.title} [${proj.tech.join(", ")}]`);
        for (const b of proj.bullets) {
          mdParts.push(`- ${b.rewrittenText}`);
        }
        mdParts.push("");
      }
    }
    if (rewriter.education && rewriter.education.length > 0) {
      mdParts.push(`## EDUCATION`);
      for (const edu of rewriter.education) {
        mdParts.push(`- **${edu.degree}** | ${edu.institution} (${edu.year})${edu.details ? ` — ${edu.details}` : ""}`);
      }
      mdParts.push("");
    }

    const rewrittenMarkdown = mdParts.join("\n");
    let savedVersion = null;
    if (isAuthenticated && body.saveVariant !== false) {
      savedVersion = await saveImmutableResumeVersion({
        candidate_id: candidateId,
        parsed_text: rewrittenMarkdown,
        label: variantLabel || (targetRole ? `Optimized Variant (${targetRole})` : "Optimized Variant"),
        target_role: targetRole,
        is_original: false,
        source_origin: "optimizer",
      });
    }

    return NextResponse.json({
      rewritten_resume: rewrittenMarkdown,
      structured_resume: rewriter,
      evidence_drawer: evidenceDrawer,
      zero_fabrication_certified: rewriter.zeroFabricationCertified,
      ats_structure_score: rewriter.atsStructureScore,
      ats_notes: rewriter.atsNotes,
      proposals: competitiveReport.optimizer.proposals,
      clarification_prompts: competitiveReport.optimizer.clarification_prompts,
      savedVersion,
      report,
      competitiveReport,
    });
  } catch (error: unknown) {
    console.error("[API /api/rewrite-resume] Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to rewrite resume." },
      { status: 500 }
    );
  }
}
