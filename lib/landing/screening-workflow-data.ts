/**
 * lib/landing/screening-workflow-data.ts
 *
 * Single Source of Truth for the Public Landing Page 5-Stage Screening Demonstration.
 * Preserves ONE consistent illustrative candidate (Aarav Sharma -> Senior Backend Intern)
 * across all 5 analytical stages, keeping candidate claims strictly separated from
 * corroborated evidence, role requirements, explainability reasoning, and final action.
 */

export type ClaimStatus =
  | "Candidate Claimed"
  | "Resume Sourced"
  | "Project Referenced"
  | "Awaiting Verification";

export type CorroborationStatus =
  | "Verified"
  | "Partially Verified"
  | "Unverified"
  | "Unable to Verify";

export type RoleMatchStatus =
  | "Demonstrated"
  | "Partially Demonstrated"
  | "Gap Identified";

export interface SampleClaimItem {
  id: string;
  skill: string;
  claimStatement: string;
  sourceChannel: "Resume Statement" | "Project Reference" | "Profile Intake";
  claimLabels: ClaimStatus[];
}

export interface SampleEvidenceItem {
  id: string;
  claimId: string;
  skill: string;
  originalClaim: string;
  evidenceSource: string;
  evidenceDescription: string;
  status: CorroborationStatus;
  limitations: string;
  outstandingVerification: string;
}

export interface SampleRoleRequirementItem {
  id: string;
  requirement: string;
  priority: "Must Have" | "Good to Have";
  weightPercent: number;
  candidateEvidence: string;
  matchStatus: RoleMatchStatus;
  explanation: string;
}

export interface SampleExplainabilityItem {
  id: string;
  requirement: string;
  priority: "Must Have" | "Good to Have";
  statusLabel: CorroborationStatus;
  supportingEvidence: string;
  evidenceSource: string;
  reasoning: string;
  missingOrLimitation: string;
  matchConclusion: string;
}

export interface ScreeningWorkflowDataset {
  isIllustrativeDemo: true;
  candidate: {
    name: string;
    education: string;
    targetRole: string;
    experienceSummary: string;
    projects: Array<{ name: string; summary: string; claimSource: string }>;
    resumeStatements: string[];
  };
  stagesMeta: Array<{
    num: 1 | 2 | 3 | 4 | 5;
    label: string;
    shortTitle: string;
    purpose: string;
  }>;
  stage1Claims: SampleClaimItem[];
  stage2Corroboration: {
    provenanceNote: string;
    items: SampleEvidenceItem[];
  };
  stage3RoleMatching: {
    roleTitle: string;
    requirements: SampleRoleRequirementItem[];
    computedMatchPercent: number;
    scoreCalculationNote: string;
  };
  stage4Explainability: SampleExplainabilityItem[];
  stage5Decision: {
    suitabilitySummary: string;
    verifiedStrengths: string[];
    partiallyDemonstrated: string[];
    identifiedGaps: string[];
    outstandingVerifications: string[];
    evidenceBackedAssessment: string;
    recommendedAction: string;
    alternativeActionsConsidered: Array<{ action: string; whenApplicable: string; selected: boolean }>;
    disclaimer: string;
  };
}

const ROLE_REQUIREMENTS: SampleRoleRequirementItem[] = [
  {
    id: "req-py",
    requirement: "Python / FastAPI",
    priority: "Must Have",
    weightPercent: 30,
    candidateEvidence: "14 linked GitHub repositories including typed FastAPI endpoints & Pydantic schemas",
    matchStatus: "Demonstrated",
    explanation: "Code history shows modular route handlers, schema validation, and passing Pytest suites.",
  },
  {
    id: "req-pg",
    requirement: "PostgreSQL & Data Modeling",
    priority: "Must Have",
    weightPercent: 20,
    candidateEvidence: "Normalized SQL migrations, indexed foreign keys & parameterized queries in Cognalyze API",
    matchStatus: "Demonstrated",
    explanation: "Database schema files and transactional query modules confirm relational modeling competence.",
  },
  {
    id: "req-dist",
    requirement: "Distributed Systems & Async Workers",
    priority: "Must Have",
    weightPercent: 25,
    candidateEvidence: "Cognalyze API architecture & PyTask Worker repository",
    matchStatus: "Partially Demonstrated",
    explanation: "Async retry queues and worker separation exist in code, but fault/load benchmarks were not inspected.",
  },
  {
    id: "req-test",
    requirement: "Automated API Testing & CI",
    priority: "Good to Have",
    weightPercent: 15,
    candidateEvidence: "Pytest endpoint suite in Cognalyze API repository",
    matchStatus: "Partially Demonstrated",
    explanation: "Unit and integration tests exist cleanly for core paths; concurrency edge tests remain sparse.",
  },
  {
    id: "req-aws",
    requirement: "AWS Deployment & Cloud Infra",
    priority: "Good to Have",
    weightPercent: 10,
    candidateEvidence: "Resume statement only — no verified cloud IaC, ECS/EC2 config, or live deploy log linked",
    matchStatus: "Gap Identified",
    explanation: "Self-declared on resume without inspectable deployment manifests or runtime infrastructure evidence.",
  },
];

function computeWeightedMatchPercent(reqs: SampleRoleRequirementItem[]): number {
  let totalWeight = 0;
  let earned = 0;
  for (const r of reqs) {
    totalWeight += r.weightPercent;
    if (r.matchStatus === "Demonstrated") earned += r.weightPercent;
    else if (r.matchStatus === "Partially Demonstrated") earned += r.weightPercent * 0.6;
  }
  return totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 0;
}

const COMPUTED_MATCH = computeWeightedMatchPercent(ROLE_REQUIREMENTS); // 30 + 20 + 15 + 9 + 0 = 74%

export const SAMPLE_SCREENING_WORKFLOW: ScreeningWorkflowDataset = {
  isIllustrativeDemo: true,
  candidate: {
    name: "Aarav Sharma",
    education: "Pre-final Year B.Tech, Computer Science",
    targetRole: "Senior Backend Intern",
    experienceSummary: "Backend & Distributed Systems Student Developer (2 academic/open-source builds claimed)",
    projects: [
      {
        name: "Cognalyze API",
        summary: "Multi-endpoint backend service claimed for REST orchestration and schema validation.",
        claimSource: "Listed on Resume & Linked GitHub",
      },
      {
        name: "PyTask Worker",
        summary: "Background job queue prototype for idempotent retry handling.",
        claimSource: "Referenced in Resume Project Bullet",
      },
    ],
    resumeStatements: [
      "Engineered scalable Python / FastAPI microservices handling validation and auth workflows.",
      "Designed distributed systems queues and idempotent workers for async task processing.",
      "Configured AWS Deployment pipelines (ECS/EC2) for production API availability.",
    ],
  },
  stagesMeta: [
    { num: 1, label: "Candidate Claim", shortTitle: "Claims", purpose: "Extract & organize unverified candidate statements" },
    { num: 2, label: "Evidence Corroboration", shortTitle: "Corroborate", purpose: "Check claims against inspectable sources & flag limits" },
    { num: 3, label: "Role DNA Matching", shortTitle: "Role Match", purpose: "Compare verified evidence vs Must-Have & Good-to-Have criteria" },
    { num: 4, label: "Evidence Match (Why?)", shortTitle: "Why?", purpose: "Traceable reasoning behind every match & gap" },
    { num: 5, label: "Informed Decision", shortTitle: "Decision", purpose: "Actionable, evidence-backed screening outcome" },
  ],
  stage1Claims: [
    {
      id: "cl-py",
      skill: "Python / FastAPI",
      claimStatement: "3+ backend services built using FastAPI, Pydantic validation, and async endpoints.",
      sourceChannel: "Resume Statement",
      claimLabels: ["Resume Sourced", "Project Referenced", "Awaiting Verification"],
    },
    {
      id: "cl-dist",
      skill: "Distributed Systems",
      claimStatement: "Architected distributed async workers and queue retries across Cognalyze API & PyTask.",
      sourceChannel: "Project Reference",
      claimLabels: ["Candidate Claimed", "Project Referenced", "Awaiting Verification"],
    },
    {
      id: "cl-aws",
      skill: "AWS Deployment",
      claimStatement: "Managed production cloud deployments using AWS EC2, ECS, and security groups.",
      sourceChannel: "Resume Statement",
      claimLabels: ["Candidate Claimed", "Resume Sourced", "Awaiting Verification"],
    },
    {
      id: "cl-pg",
      skill: "PostgreSQL & Data Modeling",
      claimStatement: "Designed relational schemas, migrations, and indexed queries for application APIs.",
      sourceChannel: "Profile Intake",
      claimLabels: ["Resume Sourced", "Awaiting Verification"],
    },
  ],
  stage2Corroboration: {
    provenanceNote:
      "Illustrative Inspection Rule: Connected GitHub source code and project documentation are checked directly. Claims lacking accessible artifacts or deployment proofs stay marked Unverified — Cognalyze never infers repos or cloud access.",
    items: [
      {
        id: "ev-py",
        claimId: "cl-py",
        skill: "Python / FastAPI",
        originalClaim: "FastAPI microservices & validation workflows",
        evidenceSource: "GitHub (14 sample repositories) & Cognalyze API source",
        evidenceDescription: "Verified FastAPI routers, typed Pydantic request guards, and dependency injection across connected codebases.",
        status: "Verified",
        limitations: "Static repository inspection covers code authored in repo; production traffic telemetry not connected.",
        outstandingVerification: "None required for initial technical screen.",
      },
      {
        id: "ev-dist",
        claimId: "cl-dist",
        skill: "Distributed Systems",
        originalClaim: "Distributed queues and idempotent workers",
        evidenceSource: "Cognalyze API & PyTask Worker code structure",
        evidenceDescription: "Code implements worker queue abstraction, idempotency keys, and bounded retries.",
        status: "Partially Verified",
        limitations: "Repository demonstrates single-node queue logic; multi-node failure recovery or load-test benchmarks are absent.",
        outstandingVerification: "Probe distributed failure modes & race-condition handling in technical interview.",
      },
      {
        id: "ev-aws",
        claimId: "cl-aws",
        skill: "AWS Deployment",
        originalClaim: "AWS EC2 / ECS production deployment",
        evidenceSource: "No accessible cloud account, Terraform/IaC repo, or live health endpoint linked",
        evidenceDescription: "Resume bullet claims AWS deployment, but zero configuration manifests or cloud artifacts could be inspected.",
        status: "Unverified",
        limitations: "Cloud console & private deployment logs were unavailable for inspection.",
        outstandingVerification: "Request IaC/Dockerfile/deploy walkthrough or treat as unverified claim.",
      },
      {
        id: "ev-pg",
        claimId: "cl-pg",
        skill: "PostgreSQL & Data Modeling",
        originalClaim: "Relational schemas, migrations & indexed queries",
        evidenceSource: "SQL migration directory in Cognalyze API",
        evidenceDescription: "Verified normalized schema constraints, composite indexes, and parameterized SQL queries.",
        status: "Verified",
        limitations: "Verified on schema & query suite; high-concurrency lock contention profiling not present.",
        outstandingVerification: "None required before interview.",
      },
    ],
  },
  stage3RoleMatching: {
    roleTitle: "Senior Backend Intern",
    requirements: ROLE_REQUIREMENTS,
    computedMatchPercent: COMPUTED_MATCH,
    scoreCalculationNote: `Illustrative weighted fit (${COMPUTED_MATCH}%): Must-Have Python (30/30) + PostgreSQL (20/20) + Partial Distributed Systems (15/25) + Partial API Testing (9/15) + Unverified AWS (0/10).`,
  },
  stage4Explainability: [
    {
      id: "why-py",
      requirement: "Python / FastAPI",
      priority: "Must Have",
      statusLabel: "Verified",
      supportingEvidence: "14 connected repositories show structured FastAPI handlers, Pydantic models, and explicit exception paths.",
      evidenceSource: "Illustrative GitHub Repo Snapshot & Cognalyze API",
      reasoning: "Consistent code patterns across multiple modules prove practical Python & API contract fluency beyond resume keywords.",
      missingOrLimitation: "Runtime production latency under burst load is outside static repo scope.",
      matchConclusion: "Supports Must-Have Python/FastAPI requirement directly with verifiable code artifacts.",
    },
    {
      id: "why-dist",
      requirement: "Distributed Systems",
      priority: "Must Have",
      statusLabel: "Partially Verified",
      supportingEvidence: "Cognalyze API & PyTask Worker implement retry queues and idempotency keys cleanly.",
      evidenceSource: "Cognalyze API / PyTask Project Code",
      reasoning: "Demonstrates solid async decoupling design, though multi-broker partitioning and failure-injection proofs are not present.",
      missingOrLimitation: "No load-test logs or multi-instance consensus/partition test artifact attached.",
      matchConclusion: "Partially supports Distributed Systems; targeted architecture follow-up recommended in interview.",
    },
    {
      id: "why-aws",
      requirement: "AWS Deployment",
      priority: "Good to Have",
      statusLabel: "Unverified",
      supportingEvidence: "Single resume bullet mentioning EC2/ECS without inspectable IaC templates, Docker/CI deploy runs, or URL proofs.",
      evidenceSource: "Resume Claim Only (Unverified)",
      reasoning: "Without IaC manifests or deployment logs, a resume keyword cannot establish hands-on cloud operational competence.",
      missingOrLimitation: "Zero accessible AWS deployment manifests or live environment logs.",
      matchConclusion: "Identified as an unverified claim (Good-to-Have gap); excluded from Verified Fit credit.",
    },
    {
      id: "why-pg",
      requirement: "PostgreSQL & Data Modeling",
      priority: "Must Have",
      statusLabel: "Verified",
      supportingEvidence: "Migration scripts define foreign keys, unique constraints, and parameterized SELECT/JOIN queries.",
      evidenceSource: "Cognalyze API SQL Migrations",
      reasoning: "Directly confirms relational modeling discipline and SQL injection avoidance.",
      missingOrLimitation: "Query execution plans on >1M rows not verified.",
      matchConclusion: "Supports Must-Have PostgreSQL requirement cleanly.",
    },
  ],
  stage5Decision: {
    suitabilitySummary:
      `Sample Outcome (${COMPUTED_MATCH}% Illustrative Role Fit): Strong core backend engineering evidence (Python, FastAPI, PostgreSQL), partial async worker architecture proof, and one unverified Good-to-Have cloud deployment claim.`,
    verifiedStrengths: [
      "Python / FastAPI implementation corroborated across GitHub repositories",
      "PostgreSQL relational modeling, migrations & parameterized query safety verified",
    ],
    partiallyDemonstrated: [
      "Distributed Systems — queue/worker separation verified in code; multi-node scale behavior still requires probing",
      "Automated API Testing — core suites present; edge-case failure coverage limited",
    ],
    identifiedGaps: [
      "AWS Deployment lacks verifiable IaC, deployment workflow, or live environment artifacts",
    ],
    outstandingVerifications: [
      "Ask 2 architecture questions on async worker failure recovery & queue backpressure during technical screen",
      "Request Dockerfile / deployment script walkthrough if AWS deployment responsibility starts in Week 1",
    ],
    evidenceBackedAssessment:
      "Because all core Must-Have coding & SQL foundations are verified and the single completely unverified gap sits in a Good-to-Have requirement (AWS Deployment), rejecting purely on missing IaC would discard strong verified backend capability — while advancing blindly would overlook cloud readiness.",
    recommendedAction: "Proceed to Technical Interview (Focus: Distributed Failures & Request AWS Proof)",
    alternativeActionsConsidered: [
      { action: "Proceed to Technical Interview + Request AWS Proof", whenApplicable: "Must-Have core coding verified; Good-to-Have gap probeable", selected: true },
      { action: "Request Additional Evidence Before Screening", whenApplicable: "Use if AWS infra ownership is a strict Day-1 blocker", selected: false },
      { action: "Conduct Further Asynchronous Evaluation", whenApplicable: "Use if Python/SQL artifacts were only partially corroborated", selected: false },
      { action: "Reconsider Role Suitability", whenApplicable: "Use when core Must-Have requirements show verified gaps", selected: false },
    ],
    disclaimer:
      "Sample Demonstration Only — Illustrative analytical output showing how Cognalyze connects claims to evidence before human hiring decisions.",
  },
};
