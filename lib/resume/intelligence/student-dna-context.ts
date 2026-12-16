/**
 * lib/resume/intelligence/student-dna-context.ts
 * COGNALYZE — STUDENT DNA & ECOSYSTEM INTEGRATION BRIDGE
 *
 * Connects authenticated candidate identity cleanly to:
 * - Cognalyze Student DNA & verified Evidence Ledger
 * - Connected GitHub / LinkedIn / LeetCode accounts
 * - Cross-source discrepancy detection (flagging conflicts cleanly, never labeling fake)
 * - Real deep-links into Skill Practice Hub, Opportunity Radar, Project Lab, and Interview Arena
 */

import { getStudentProfileByUserId, getConnectedAccountsByUserId } from "@/lib/auth/store";
import {
  getStudentEvidence,
  getStudentIntelligenceProfile,
  recordStudentEvent,
} from "@/lib/intelligence/student-intelligence";
import { EvidenceObject } from "./types";
import { hashText } from "./store";

export interface StudentDnaHydrationResult {
  hasAuthorizedDna: boolean;
  studentName?: string;
  degree?: string;
  branch?: string;
  graduationYear?: string;
  primaryGoal?: string;
  githubUsername?: string;
  linkedinUrl?: string;
  leetcodeUsername?: string;
  verifiedSkills: string[];
  dnaEvidenceObjects: EvidenceObject[];
  discrepancyFlags: string[];
}

export function hydrateStudentDnaContext(params: {
  candidateId?: string;
  isAuthenticated: boolean;
  resumeText: string;
  explicitGithub?: string;
  allowRecruiterAuthorizedDna?: boolean;
}): StudentDnaHydrationResult {
  const empty: StudentDnaHydrationResult = {
    hasAuthorizedDna: false,
    verifiedSkills: [],
    dnaEvidenceObjects: [],
    discrepancyFlags: [],
  };

  if (!params.candidateId || (!params.isAuthenticated && !params.allowRecruiterAuthorizedDna)) {
    return empty;
  }

  const profile = getStudentProfileByUserId(params.candidateId);
  const intel = getStudentIntelligenceProfile(params.candidateId);
  const dnaEvidence = getStudentEvidence(params.candidateId);
  const accounts = getConnectedAccountsByUserId(params.candidateId);

  const ghAccount = accounts.find((a) => a.provider === "github");
  const liAccount = accounts.find((a) => a.provider === "linkedin");

  const now = new Date().toISOString();
  const dnaEvidenceObjects: EvidenceObject[] = [];

  for (const ev of dnaEvidence.slice(0, 12)) {
    dnaEvidenceObjects.push({
      evidence_id: `dna_${ev.id}`,
      source_type:
        ev.sourceType === "github"
          ? "github_repo"
          : ev.sourceType === "interview" || ev.sourceType === "assessment"
          ? "assessment"
          : "student_dna",
      source_reference: ev.provenance?.sourceName || ev.sourceId || "Cognalyze Student DNA",
      captured_at: ev.createdAt || now,
      observed_at: now,
      content_hash: hashText(`${ev.capability}:${ev.extractedEvidence}`),
      excerpt: `${ev.capability} (${ev.claim}): ${ev.extractedEvidence}`.slice(0, 260),
      accessibility_status: ev.verificationStatus === "verified" || ev.verificationStatus === "corroborated" ? "ACCESSIBLE" : "PARTIAL",
      verification_method: "cognalyze_student_dna_ledger",
      freshness_status: "RECENT",
    });
  }

  // Flag discrepancies gently instead of marking claims fake
  const discrepancyFlags: string[] = [];
  const expYearMatch = params.resumeText.match(/(\d+)\s*\+?\s*years?\s+of\s+([a-z0-9+#.\s]{2,25})\s+experience/i);
  const gradYr = profile?.graduationYear ? Number(profile.graduationYear) : undefined;
  if (expYearMatch && gradYr && gradYr >= 2027) {
    const claimedYrs = Number(expYearMatch[1]);
    if (claimedYrs >= 3) {
      discrepancyFlags.push(
        `Clarification requested: Resume states "${expYearMatch[0]}" while Student DNA indicates expected graduation ${gradYr}. Please clarify full-time vs coursework/hobby timeline.`
      );
    }
  }

  const profileGhHandle = profile?.githubUrl?.match(/github\.com\/([a-zA-Z0-9_-]+)/i)?.[1];
  const resumeGithubMatch = params.resumeText.match(/github\.com\/([a-zA-Z0-9_-]+)/i)?.[1];
  const githubUsername = params.explicitGithub || profileGhHandle || ghAccount?.providerUserId || resumeGithubMatch;

  const caps = intel?.capabilities ? Object.values(intel.capabilities) : [];

  return {
    hasAuthorizedDna: Boolean(profile || dnaEvidence.length > 0 || caps.length > 0),
    studentName: profile?.fullName,
    degree: profile?.degree,
    branch: profile?.branch,
    graduationYear: profile?.graduationYear,
    primaryGoal: intel?.intent?.primaryGoal || profile?.careerGoals?.targetRoles?.[0],
    githubUsername,
    linkedinUrl: profile?.linkedinUrl || (liAccount?.providerUserId ? `https://linkedin.com/in/${liAccount.providerUserId}` : undefined),
    leetcodeUsername: undefined,
    verifiedSkills: caps
      .filter((s) => s.evidenceCount > 0)
      .map((s) => s.name),
    dnaEvidenceObjects,
    discrepancyFlags,
  };
}

export async function recordResumeAnalysisIntoStudentDna(params: {
  candidateId: string;
  isAuthenticated: boolean;
  targetRole: string;
  demonstratedSkills: string[];
  overallScore: number;
  analysisId: string;
}): Promise<void> {
  if (!params.isAuthenticated || !params.candidateId) return;
  try {
    await recordStudentEvent({
      studentId: params.candidateId,
      eventType: "resume_uploaded",
      payload: {
        analysisId: params.analysisId,
        targetRole: params.targetRole,
        verifiedSkills: params.demonstratedSkills.slice(0, 12),
        resumeIntelligenceScore: params.overallScore,
        updatedAt: new Date().toISOString(),
      },
    });
    const { publishStudentIntelligenceEvent } = await import("@/lib/intelligence/unified-student-os");
    await publishStudentIntelligenceEvent({
      studentId: params.candidateId,
      eventType: "resume_updated",
      sourceModule: "resume_intelligence",
      idempotencyKey: `resume:${params.analysisId}`,
      payload: {
        analysisId: params.analysisId,
        targetRole: params.targetRole,
        overallScore: params.overallScore,
      },
    });
  } catch (err) {
    console.warn("[student-dna-context] Non-fatal Student DNA sync warning:", err);
  }
}

export const VERIFIED_LEARNING_RESOURCES: Record<
  string,
  Array<{ title: string; url: string; source: string }>
> = {
  Python: [{ title: "Official Python 3 Documentation & Tutorial", url: "https://docs.python.org/3/tutorial/", source: "python.org" }],
  TypeScript: [{ title: "TypeScript Handbook (Official)", url: "https://www.typescriptlang.org/docs/handbook/intro.html", source: "typescriptlang.org" }],
  React: [{ title: "React Official Learn Guide", url: "https://react.dev/learn", source: "react.dev" }],
  "Next.js": [{ title: "Next.js Official Documentation", url: "https://nextjs.org/docs", source: "nextjs.org" }],
  SQL: [{ title: "PostgreSQL Official SQL Tutorial", url: "https://www.postgresql.org/docs/current/tutorial.html", source: "postgresql.org" }],
  PostgreSQL: [{ title: "PostgreSQL Official Documentation", url: "https://www.postgresql.org/docs/", source: "postgresql.org" }],
  Docker: [{ title: "Docker Get Started Official Guide", url: "https://docs.docker.com/get-started/", source: "docs.docker.com" }],
  Kubernetes: [{ title: "Kubernetes Official Basics", url: "https://kubernetes.io/docs/tutorials/kubernetes-basics/", source: "kubernetes.io" }],
  PyTorch: [{ title: "PyTorch Official Tutorials", url: "https://pytorch.org/tutorials/", source: "pytorch.org" }],
  "Machine Learning": [{ title: "Scikit-Learn User Guide", url: "https://scikit-learn.org/stable/user_guide.html", source: "scikit-learn.org" }],
  FastAPI: [{ title: "FastAPI Official Tutorial", url: "https://fastapi.tiangolo.com/tutorial/", source: "fastapi.tiangolo.com" }],
  Git: [{ title: "Pro Git Official Book", url: "https://git-scm.com/book/en/v2", source: "git-scm.com" }],
  SystemDesign: [{ title: "Roadmap.sh System Design Guide", url: "https://roadmap.sh/system-design", source: "roadmap.sh" }],
};

export function resolveCognalyzeModuleForGap(gapName: string): {
  label: string;
  href: string;
  module: "skill_practice" | "opportunity_radar" | "interview_arena" | "project_lab" | "student_dna";
} {
  const lower = gapName.toLowerCase();
  if (/python|pytorch|machine learning|deep learning|llm|rag|sql|data science|pandas/.test(lower)) {
    return { label: `Practice ${gapName} in AI & Data Arena`, href: "/student/skills/ai-data", module: "skill_practice" };
  }
  if (/dsa|algorithm|data structure|c\+\+|java/.test(lower)) {
    return { label: "Practice DSA & Algorithms", href: "/student/skills/dsa", module: "skill_practice" };
  }
  if (/system design|architecture|docker|kubernetes|api|backend|react|next|project/.test(lower)) {
    return { label: `Build Verifiable Evidence in Project Lab`, href: `/student/projects?focus=${encodeURIComponent(gapName)}`, module: "project_lab" };
  }
  if (/opportunity|matching|job|internship/.test(lower)) {
    return { label: "Explore Role Matches in Opportunity Radar", href: "/opportunities", module: "opportunity_radar" };
  }
  return { label: "Explore Skill Practice Hub", href: "/student/skills", module: "skill_practice" };
}
