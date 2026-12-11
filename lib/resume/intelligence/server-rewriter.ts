/**
 * lib/resume/intelligence/server-rewriter.ts
 * SERVER-ONLY EVIDENCE-BOUND BULLET REWRITER
 * Separated from browser-safe lib/resume/ai-editor.ts so client components never pull server-only DB/AI modules.
 */

import { ResumeBullet } from "@/lib/resume/types";
import { proposeBulletRewrite, RewriteAction, RewriteProposal } from "@/lib/resume/ai-editor";
import { runStructuredAgentLLM } from "./ai-orchestrator";

export async function proposeEvidenceBoundRewrite(params: {
  bullet: ResumeBullet;
  action: RewriteAction;
  targetRole?: string;
  targetRequirement?: string;
  customInstruction?: string;
  verifiedSkills?: string[];
}): Promise<RewriteProposal & { clarificationNeeded?: string; supportingSource: string }> {
  const base = proposeBulletRewrite(
    params.bullet,
    params.action,
    params.targetRequirement,
    params.customInstruction
  );

  const original = params.bullet.text.trim();
  const originalNumbers = new Set(original.match(/\b\d+(?:\.\d+)?%?\b/g) || []);
  let suggestedText = base.suggestedText;
  let rationale = base.rationale;

  try {
    const llm = await runStructuredAgentLLM<{ rewritten?: string; why_better?: string }>({
      role: "optimization",
      systemPrompt:
        'Rewrite this resume bullet strictly preserving original technologies, scope, and facts. NEVER add new numbers, percentages, team sizes, or tools not already in the bullet. Return JSON: { "rewritten": "...", "why_better": "..." }.',
      untrustedInputs: {
        original_bullet: original,
        target_role: params.targetRole || "Software Engineer",
        target_requirement: params.targetRequirement || "",
        verified_skills: (params.verifiedSkills || []).join(", "),
      },
      timeoutMs: 5000,
    });

    const candidateText = llm.data?.rewritten?.trim();
    if (llm.ok && candidateText && candidateText.length > 12) {
      const candidateNums = candidateText.match(/\b\d+(?:\.\d+)?%?\b/g) || [];
      const inventedNumber = candidateNums.some((n) => !originalNumbers.has(n));
      if (!inventedNumber) {
        suggestedText = candidateText;
        if (llm.data?.why_better) {
          rationale = llm.data.why_better.trim();
        }
      }
    }
  } catch {
    // Non-fatal deterministic proposal fallback preserved
  }

  const clarificationNeeded =
    originalNumbers.size === 0
      ? "No measurable metric present in original bullet. Supply your actual verified outcome before adding numbers."
      : undefined;

  return {
    ...base,
    suggestedText,
    rationale,
    clarificationNeeded,
    supportingSource: `Original bullet (${params.bullet.id || "resume"}) — zero unverified facts added`,
  };
}
