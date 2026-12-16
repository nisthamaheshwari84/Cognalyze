/**
 * lib/skills/v2/assessment-types.ts
 *
 * Canonical Contracts for Cognalyze Industry-Grade Skill Assessment,
 * 10-State Lifecycle, 8 Competency Dimensions (A..H), Role-Aware Blueprints,
 * 4-Layer Student DNA, Evidence-Backed Reports, Credentials & Governance.
 */

import { ExerciseTestCase, SkillPracticeMode } from "./types";
import { AdaptiveSkillLevel } from "./visual-types";

export type SkillVerificationState =
  | "NOT_STARTED"
  | "LEARNING_IN_PROGRESS"
  | "LEARNING_COMPLETED"
  | "PRACTICE_IN_PROGRESS"
  | "READY_FOR_ASSESSMENT"
  | "ASSESSMENT_IN_PROGRESS"
  | "ASSESSMENT_COMPLETED"
  | "VERIFIED"
  | "NEEDS_IMPROVEMENT"
  | "EXPIRED_OR_REASSESSMENT_REQUIRED";

export type CompetencyDimensionCode = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H";

export interface CompetencyDimensionSpec {
  code: CompetencyDimensionCode;
  name: string;
  weightPercent: number;
  criteria: string[];
  applicableStageIds: string[];
}

export type AssessmentStageFormat =
  | "conceptual"
  | "mcq"
  | "multiple_select"
  | "predict_output"
  | "code_writing"
  | "code_completion"
  | "debugging"
  | "error_diagnosis"
  | "practical_implementation"
  | "database_query"
  | "interactive_simulation"
  | "system_design_scenario"
  | "data_analysis"
  | "model_evaluation"
  | "technical_defense"
  | "case_study"
  | "situational_judgment"
  | "oral_response";

export interface AssessmentTaskSpec {
  id: string;
  stageId: string;
  dimensionCode: CompetencyDimensionCode;
  format: AssessmentStageFormat;
  difficulty: "beginner" | "intermediate" | "advanced" | "placement";
  competencyTarget: string;
  rationale: string; // Why this question exists
  prompt: string;
  codeOrScenario?: string;
  starterCode?: string;
  language?: string;
  entryFunction?: string;
  options?: string[];
  correctIndex?: number;
  correctIndices?: number[];
  acceptedKeywords?: string[];
  minWordCount?: number;
  testCases?: ExerciseTestCase[];
  expectedDomChecks?: string[];
  rubricCriteria: string[];
  explanation: string;
  sourceReference: string;
}

export interface ClientSafeAssessmentTask {
  id: string;
  stageId: string;
  dimensionCode: CompetencyDimensionCode;
  format: AssessmentStageFormat;
  difficulty: "beginner" | "intermediate" | "advanced" | "placement";
  competencyTarget: string;
  rationale: string;
  prompt: string;
  codeOrScenario?: string;
  starterCode?: string;
  language?: string;
  options?: string[];
  publicTestCases?: ExerciseTestCase[];
  hiddenTestCount: number;
  rubricCriteria: string[];
  sourceReference: string;
}

export interface AssessmentStageSpec {
  id: string;
  stageOrder: number;
  title: string;
  description: string;
  dimensionCodes: CompetencyDimensionCode[];
  formatRationale: string;
  requiresLiveExecution: boolean;
  isMandatoryToVerify: boolean;
  tasks: AssessmentTaskSpec[];
}

export interface ClientSafeAssessmentStage {
  id: string;
  stageOrder: number;
  title: string;
  description: string;
  dimensionCodes: CompetencyDimensionCode[];
  formatRationale: string;
  requiresLiveExecution: boolean;
  isMandatoryToVerify: boolean;
  tasks: ClientSafeAssessmentTask[];
}

export type AssessmentGovernanceStatus =
  | "DRAFT"
  | "IN_REVIEW"
  | "TECHNICALLY_VALIDATED"
  | "APPROVED"
  | "PUBLISHED"
  | "DEPRECATED"
  | "WITHDRAWN";

export type SkillFamilyKey =
  | "programming"
  | "dsa"
  | "web_frontend"
  | "web_backend"
  | "databases_sql"
  | "cs_fundamentals"
  | "system_design"
  | "data_analytics"
  | "ml_data_science"
  | "genai_engineering"
  | "cloud_devops"
  | "cybersecurity"
  | "testing_qa"
  | "ui_ux_design"
  | "aptitude"
  | "behavioral_hr"
  | "spoken_english";

export interface SkillAssessmentBlueprint {
  id: string;
  skillSlug: string;
  skillTitle: string;
  roleFlavor: string;
  roleTitle: string;
  skillFamily: SkillFamilyKey;
  practiceMode: SkillPracticeMode;
  version: number;
  governanceStatus: AssessmentGovernanceStatus;
  estimatedMinutes: number;
  passingScorePercent: number;
  minimumVerifiedLevel: AdaptiveSkillLevel;
  permittedResources: string[];
  rules: string[];
  retakePolicy: string;
  integrityLimitationsDisclosure: string;
  dimensions: CompetencyDimensionSpec[];
  stages: AssessmentStageSpec[];
  sourceReferences: string[];
}

export interface StudentSkillStateRecord {
  candidateId: string;
  skillSlug: string;
  lifecycleState: SkillVerificationState;
  learningProgress: {
    completedLessons: number;
    totalLessons: number;
    percent: number;
    completed: boolean;
  };
  practiceProgress: {
    questionsAttempted: number;
    questionsSolved: number;
    debuggingSolved: number;
    exercisesVerified: number;
  };
  assessmentStatus: {
    attemptsCount: number;
    latestSessionId?: string;
    latestSessionStatus?: "in_progress" | "submitted" | "abandoned" | "expired";
    latestBlueprintVersion?: number;
    latestSubmittedAt?: string;
  };
  verifiedProficiency: {
    status: "NOT_ESTABLISHED" | "INSUFFICIENT_EVIDENCE" | "ESTABLISHED" | "NEEDS_REASSESSMENT";
    level: AdaptiveSkillLevel | null;
    label: string;
    confidenceScore: number | null;
    credentialId?: string;
    verifiedAt?: string;
    roleFlavor?: string;
  };
  displayLabels: {
    learningLabel: string; // e.g. "Python — Learning Completed"
    verificationLabel: string; // e.g. "Python — Independent Verification Pending"
    proficiencyLabel: string; // e.g. "Python — Verified Proficiency: Not Established"
  };
  updatedAt: string;
}

export interface IntegrityEventRecord {
  id: string;
  eventType:
    | "visibility_hidden"
    | "window_blur"
    | "paste_large"
    | "fullscreen_exit"
    | "network_retry";
  detail?: string;
  occurredAt: string;
}

export interface StageSubmissionAnswer {
  taskId: string;
  selectedIndex?: number;
  selectedIndices?: number[];
  textAnswer?: string;
  codeAnswer?: string;
  executionResult?: {
    passed: boolean;
    score: number;
    executionStatus: string;
    verdict: string;
    submissionId?: string;
    correlationId?: string;
    codeSha256?: string;
    results?: Array<{ id: string; passed: boolean; isHidden?: boolean }>;
  };
}

export interface AssessmentConfidenceSummary {
  overallConfidenceScore: number; // 0..100
  reliabilityBand: "HIGH" | "MEDIUM" | "LOW" | "INSUFFICIENT_EVIDENCE";
  evidenceQuantity: number;
  evidenceRecency: "CURRENT" | "RECENT" | "AGING" | "STALE";
  competencyCoveragePercent: number;
  crossTaskConsistencyPercent: number;
  blueprintVersion: number;
  verificationMethod: string;
}

export interface EvidenceBackedAssessmentReport {
  sessionId: string;
  candidateId: string;
  skillSlug: string;
  skillTitle: string;
  roleFlavor: string;
  blueprintVersion: number;
  completedAt: string;
  outcome: "VERIFIED" | "NEEDS_IMPROVEMENT" | "INSUFFICIENT_EVIDENCE";
  overallScorePercent: number;
  verifiedLevel: AdaptiveSkillLevel | null;
  confidence: AssessmentConfidenceSummary;
  dimensionBreakdown: Array<{
    code: CompetencyDimensionCode;
    name: string;
    weightPercent: number;
    scorePercent: number;
    expectedStandardPercent: number;
    passedThreshold: boolean;
    evidenceIds: string[];
    improvementArea?: string;
  }>;
  practicalEvaluation: {
    tasksCompleted: number;
    totalTasks: number;
    codeTasksPassed: number;
    codeTasksTotal: number;
    debuggingTasksPassed: number;
    debuggingTasksTotal: number;
    executionProvenanceIds: string[];
  };
  strengths: string[];
  weaknesses: string[];
  recommendedNextSteps: string[];
  placementRelevance: {
    relevantRoles: string[];
    demonstratedCompetencies: string[];
    unverifiedRequirements: string[];
    limitationsStatement: string;
  };
  credentialEligibility: {
    eligible: boolean;
    credentialType: "VERIFIED_PROFICIENCY_CREDENTIAL" | "COMPLETION_ONLY" | "NONE";
    credentialId?: string;
    blockingReasons: string[];
  };
  integrityContext: {
    eventsCount: number;
    requiresHumanReview: boolean;
    limitationNote: string;
  };
}

export interface RoleCompetencyRequirement {
  skillSlug: string;
  skillTitle: string;
  roleFlavor: string;
  isMandatory: boolean;
  minimumVerifiedLevel: AdaptiveSkillLevel;
  weightPercent: number;
  professionalExpectation: string;
}

export interface RoleReadinessReport {
  roleSlug: string;
  roleTitle: string;
  candidateId: string;
  mandatoryCoveragePercent: number;
  overallReadinessPercent: number;
  readinessStatus: "NOT_READY" | "PARTIAL_VERIFIED" | "ROLE_READY_WITH_EVIDENCE" | "INSUFFICIENT_EVIDENCE";
  requirements: Array<{
    requirement: RoleCompetencyRequirement;
    state: StudentSkillStateRecord;
    satisfied: boolean;
    gapReason?: string;
  }>;
  missingMandatorySkills: string[];
  limitationsNote: string;
}

export interface VerifiedCredentialRecord {
  id: string;
  candidateId: string;
  skillSlug: string;
  roleFlavor: string;
  credentialType: "VERIFIED_PROFICIENCY_CREDENTIAL" | "COMPLETION_ONLY";
  proficiencyLevel: AdaptiveSkillLevel;
  blueprintVersion: number;
  sessionId: string;
  confidenceScore: number;
  evidenceIds: string[];
  issuedAt: string;
  status: "active" | "superseded" | "revoked";
}

export interface CompetencyChangeProposal {
  id: string;
  skillSlug: string;
  affectedRoles: string[];
  sourceCitation: string;
  changeSummary: string;
  status: AssessmentGovernanceStatus;
  proposedBy: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}
