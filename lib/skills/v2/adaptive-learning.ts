/**
 * lib/skills/v2/adaptive-learning.ts
 *
 * Independent Per-Skill 5-Level Adaptive Learning Engine (Levels 0..4):
 * - Computes skill readiness strictly for ONE skill at a time using verified Student DNA tiers
 *   and assessment attempts (never assuming Python proficiency implies SQL or OS mastery).
 * - Adapts explanation depth, animation pacing, hint scaffolding & challenge difficulty.
 */

import { CandidateSkillMasterySnapshot } from "./types";
import { AdaptiveLevelProfile, AdaptiveSkillLevel } from "./visual-types";

export const ADAPTIVE_LEVEL_PROFILES: Record<AdaptiveSkillLevel, AdaptiveLevelProfile> = {
  0: {
    level: 0,
    label: "Level 0 — Absolute Beginner",
    shortLabel: "L0 · Foundations",
    explanationFocus: "Visual analogies, plain language terminology, single-step pacing, and guided prediction.",
    defaultSpeedMultiplier: 0.75,
    hintScaffolding: "full",
    recommendedAction: "Watch the step-by-step animation slowly, then predict one simple output.",
  },
  1: {
    level: 1,
    label: "Level 1 — Beginner",
    shortLabel: "L1 · Guided",
    explanationFocus: "Core mechanics, syntax rules, common beginner mistakes, and guided practice.",
    defaultSpeedMultiplier: 1,
    hintScaffolding: "guided",
    recommendedAction: "Experiment in Try It Visually, then pass your first guided code check.",
  },
  2: {
    level: 2,
    label: "Level 2 — Intermediate",
    shortLabel: "L2 · Internal Depth",
    explanationFocus: "Internal execution trace, edge cases, before/after comparisons, and debugging.",
    defaultSpeedMultiplier: 1,
    hintScaffolding: "minimal",
    recommendedAction: "Inspect stack/heap state in the Debugger and resolve edge-case tests.",
  },
  3: {
    level: 3,
    label: "Level 3 — Advanced",
    shortLabel: "L3 · Trade-Offs",
    explanationFocus: "Performance characteristics, memory trade-offs, production pitfalls, and independent labs.",
    defaultSpeedMultiplier: 1.5,
    hintScaffolding: "independent",
    recommendedAction: "Complete multi-case lab verification and analyze Before vs After complexity.",
  },
  4: {
    level: 4,
    label: "Level 4 — Placement / Production",
    shortLabel: "L4 · Interview Ready",
    explanationFocus: "High-bar interview scenarios, failure defense, concurrency/scale, and capstone rubric proof.",
    defaultSpeedMultiplier: 1.5,
    hintScaffolding: "independent",
    recommendedAction: "Verify Tier 7 project rubric and defend design choices cleanly.",
  },
};

/**
 * Computes independent adaptive level strictly from this specific skill's verified evidence & checkpoints.
 * Never infers mastery in one skill (e.g. SQL) from another skill (e.g. Python).
 */
export function computeSkillAdaptiveProfile(params: {
  snapshot?: CandidateSkillMasterySnapshot | null;
  passedAssessmentCount?: number;
  failedRecentPredictionsCount?: number;
  manualOverride?: AdaptiveSkillLevel | "auto";
}): AdaptiveLevelProfile {
  if (params.manualOverride !== undefined && params.manualOverride !== "auto") {
    return ADAPTIVE_LEVEL_PROFILES[params.manualOverride];
  }

  const tier = params.snapshot?.highestTier || 0;
  const verifiedCount = params.snapshot?.verifiedEvidenceCount || 0;
  const fails = params.failedRecentPredictionsCount || 0;

  let level: AdaptiveSkillLevel = 0;
  if (tier >= 6 || (tier >= 5 && (params.passedAssessmentCount || 0) >= 2)) {
    level = 4;
  } else if (tier >= 4 || verifiedCount >= 4) {
    level = 3;
  } else if (tier >= 3 || verifiedCount >= 2) {
    level = 2;
  } else if (tier >= 2 || verifiedCount >= 1) {
    level = 1;
  } else {
    level = 0;
  }

  // If student just struggled on predictions, step down scaffolding one level gently without changing verified tier
  if (fails >= 2 && level > 0) {
    level = (level - 1) as AdaptiveSkillLevel;
  }

  return ADAPTIVE_LEVEL_PROFILES[level];
}
