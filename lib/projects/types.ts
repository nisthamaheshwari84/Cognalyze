/**
 * lib/projects/types.ts
 * Canonical contracts for Cognalyze Project Intelligence Lab.
 */

export type ProjectLifecycleStage =
  | "DISCOVERY"
  | "FEASIBILITY"
  | "PLANNING"
  | "BUILDING"
  | "REVIEWED"
  | "DEFENCE_VERIFIED";

export type ProjectDomainType =
  | "beginner_web"
  | "full_stack_web"
  | "applied_ml_ai"
  | "data_engineering"
  | "systems_backend"
  | "mobile_app"
  | "cybersecurity"
  | "cli_tool"
  | "research_project"
  | "general_software";

export type ReviewScope =
  | "full"
  | "database"
  | "security"
  | "architecture"
  | "api"
  | "ml"
  | "testing";

export type DifficultyLevel =
  | "foundational"
  | "beginner"
  | "intermediate"
  | "advanced"
  | "expert"
  | "research";

export type EvaluatorPersona =
  | "college_faculty"
  | "supportive_mentor"
  | "college_viva"
  | "senior_engineer"
  | "technical_interviewer"
  | "hackathon_judge"
  | "startup_founder"
  | "startup_investor"
  | "research_reviewer"
  | "product_manager"
  | "client_stakeholder"
  | "security_reviewer"
  | "system_architect"
  | "open_custom";

export type PitchStage =
  | "INTRO"
  | "PRESENTATION"
  | "PROBLEM_SCREENING"
  | "TECHNICAL_SCREENING"
  | "LIVE_DEMO"
  | "CROSS_QUESTIONING"
  | "REAL_WORLD_SCENARIOS"
  | "INDIVIDUAL_CONTRIBUTION"
  | "FINAL_EVALUATION";

export type EvidenceProvenanceBucket =
  | "verified_observation"
  | "technical_inference"
  | "student_claim"
  | "ai_assessment"
  | "unverified_unknown";

export interface StructuralSymbolNode {
  id: string;
  kind:
    | "component"
    | "api_route"
    | "db_table"
    | "function"
    | "class"
    | "external_service"
    | "auth_guard"
    | "test_suite";
  name: string;
  filePath: string;
  details: string;
  connections: string[];
}

export interface DataFlowEdge {
  from: string;
  to: string;
  mechanism: string;
  filePath: string;
  verified: boolean;
}

export interface ExtractedApiEndpoint {
  method: string;
  path: string;
  filePath: string;
  hasAuthCheck: boolean;
  hasTryCatch: boolean;
  hasValidation: boolean;
}

export interface ExtractedDbTable {
  name: string;
  filePath: string;
  columns: string[];
  foreignKeys: string[];
}

export type AnswerVerdict =
  | "CORRECT"
  | "PARTIALLY_CORRECT"
  | "INCORRECT"
  | "UNSUPPORTED"
  | "INSUFFICIENT_EVIDENCE"
  | "NEEDS_CLARIFICATION";

export interface FactWithOrigin {
  statement: string;
  origin: "observed" | "inferred" | "unknown";
  evidenceRef?: string;
}

export interface ProjectContextGraph {
  purpose: string;
  problemStatement: string;
  targetUsers: string;
  domainType: ProjectDomainType;
  existingAlternatives: string[];
  coreFunctionality: string[];
  languages: string[];
  frameworks: string[];
  apis: string[];
  databases: string[];
  dependencies: string[];
  mlComponents: string[];
  securityMechanisms: string[];
  testingPresence: "verified_tests" | "partial_tests" | "none_observed";
  deploymentSignals: string[];
  limitations: string[];
  observedFacts: FactWithOrigin[];
  inferredFacts: FactWithOrigin[];
  unknownClarifications: string[];
  symbols?: StructuralSymbolNode[];
  dataFlowEdges?: DataFlowEdge[];
  apiEndpoints?: ExtractedApiEndpoint[];
  dbTables?: ExtractedDbTable[];
  errorHandlingCoverage?: {
    routesChecked: number;
    withTryCatch: number;
    withValidation: number;
    withAuthGuard: number;
    notes: string;
  };
  commitActivity?: {
    recentCommits: number;
    uniqueAuthors: string[];
    topAuthors: Array<{ author: string; commits: number }>;
  };
  lastUpdatedAt: string;
  snapshotSha?: string;
}

export interface FeasibilityReport {
  verdict: "FEASIBLE" | "FEASIBLE_WITH_SCOPE_CUTS" | "HIGH_RISK_OVERSCOPED";
  readinessScore: number; // Deterministic rubric blend based on skills/time/resources (0-100)
  skillGapSummary: string[];
  resourceRisks: string[];
  recommendedScopeCuts: string[];
  rationale: string;
  assumptionsToValidate: string[];
  evaluatedAt: string;
}

export interface TechnicalScopePlan {
  functionalRequirements: string[];
  nonFunctionalRequirements: string[];
  architectureStyle: string;
  architectureReasoning: string;
  databaseDesignNotes: string[];
  apiContractNotes: string[];
  securityChecklist: string[];
  testingStrategy: string[];
  deploymentPlan: string[];
  excludedOverengineeringNotes: string[];
  generatedAt: string;
}

export interface ProjectMilestone {
  id: string;
  projectId: string;
  studentId: string;
  orderIndex: number;
  title: string;
  description: string;
  tasks: string[];
  verificationCriteria: string[];
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED";
  completedAt?: string | null;
}

export interface RepoFileExcerpt {
  path: string;
  language: string;
  byteLength: number;
  truncated: boolean;
  content: string;
}

export interface DeterministicRepoSignals {
  totalFiles: number;
  hasReadme: boolean;
  hasTests: boolean;
  hasCiConfig: boolean;
  hasEnvExample: boolean;
  hasDockerfile: boolean;
  isFork: boolean;
  commitCountRecent: number;
  contributorCount: number;
  potentialSecretWarnings: Array<{ file: string; reason: string }>;
  entryPoints: string[];
}

export interface ProjectSnapshot {
  id: string;
  projectId: string;
  studentId: string;
  commitSha: string;
  sourceKind: "github" | "archive" | "manual_context";
  metadata: {
    owner?: string;
    repoName?: string;
    defaultBranch?: string;
    stars?: number;
    description?: string;
    isPrivate?: boolean;
    fetchedFilesCount: number;
    commitAuthors?: Array<{ author: string; commits: number }>;
  };
  fileTree: string[];
  manifests: Record<string, string[]>;
  fileExcerpts: RepoFileExcerpt[];
  deterministicSignals: DeterministicRepoSignals;
  createdAt: string;
}

export interface ProjectFinding {
  id: string;
  dimension:
    | "correctness"
    | "architecture"
    | "security"
    | "database"
    | "api"
    | "testing"
    | "performance"
    | "documentation"
    | "ml_rigor"
    | "deployment";
  severity: "critical" | "high" | "medium" | "low" | "info";
  title: string;
  evidenceRef: string;
  origin: "observed" | "inferred";
  provenanceBucket?: EvidenceProvenanceBucket;
  confidence?: "high" | "medium" | "low";
  whyItMatters?: string;
  whatBreaksInProd?: string;
  fixPriority?: number;
  explanation: string;
  suggestedImprovement: string;
  verificationMethod: string;
  status: "open" | "verified_fixed";
}

export interface ProjectAnalysisRun {
  id: string;
  projectId: string;
  snapshotId?: string | null;
  studentId: string;
  reviewScope: ReviewScope;
  summary: string;
  findings: ProjectFinding[];
  limitations: string[];
  rubricBreakdown: Array<{
    criterion: string;
    weightPercent: number;
    scorePercent: number;
    evidenceNote: string;
  }>;
  degradedMode: boolean;
  correlationId?: string;
  latencyMs?: number;
  tokensUsed?: number;
  estimatedCostUsd?: number;
  providerUsed?: string;
  createdAt: string;
}

export interface DefenceClaimItem {
  id: string;
  claim: string;
  verificationStatus: "VERIFIED_IN_REPO" | "PARTIAL" | "UNVERIFIED" | "CONTRADICTED" | "NOT_ASSESSABLE";
  evidenceNote: string;
  matchedFiles?: string[];
}

export interface SlidePageItem {
  slideNumber: number;
  title: string;
  textExcerpt: string;
}

export interface TurnBreakdownItem {
  turnIndex: number;
  questionAsked: string;
  studentResponse: string;
  evaluatorAssessment: string;
  whatWasCorrect: string;
  missingOrIncorrect: string;
  supportingEvidence: string;
  suggestedBetterReasoning: string;
  followUpExercise: string;
}

export interface VoiceDeliverySummary {
  totalSpokenTurns: number;
  avgWordsPerMinute: number;
  totalFillerWords: number;
  avgSpeakingDurationSec: number;
  clarityNote: string;
}

export interface DefenceTurn {
  id: string;
  turnIndex: number;
  role: "evaluator" | "student";
  content: string;
  stageAtTurn?: PitchStage;
  questionType?: string;
  difficultyAtTurn?: DifficultyLevel;
  referencedFiles?: string[];
  verdict?: AnswerVerdict;
  feedback?: string;
  correctElements?: string;
  missingOrIncorrectReason?: string;
  betterReasoningExample?: string;
  followUpExercise?: string;
  screenInspected?: boolean;
  screenObservation?: string | null;
  extractedConcepts?: string[];
  missedPoints?: string[];
  hintProvided?: boolean;
  modality?: "text" | "voice_transcript";
  voiceMetrics?: {
    wordsPerMinute: number;
    fillerWordCount: number;
    speakingDurationSec: number;
  };
  createdAt: string;
}

export interface DefenceEvaluationReport {
  sessionId: string;
  persona: EvaluatorPersona;
  overallVerdict: "STRONG_DEFENCE" | "DEVELOPING_DEFENCE" | "NEEDS_DEEPENING" | "INCOMPLETE";
  weightedOverallScore?: number;
  rubricWeights?: Record<string, number>;
  rubricScores: {
    technicalUnderstanding: number;
    architectureReasoning: number;
    problemSolving: number;
    projectOwnership: number;
    communicationClarity: number;
  };
  strengths: Array<{ point: string; evidence: string }>;
  weaknesses: Array<{ point: string; evidence: string }>;
  unsupportedClaims: string[];
  uncertainAreas?: string[];
  recommendedImprovements: string[];
  turnByTurnBreakdown?: TurnBreakdownItem[];
  voiceDeliverySummary?: VoiceDeliverySummary;
  demoInspectionSummary?: string;
  recommendedNextPersona: EvaluatorPersona;
  limitationsNote: string;
  confidenceLabel: "HIGH_GROUNDING" | "PARTIAL_REPO_GROUNDING" | "CONCEPT_ONLY_GROUNDING";
  generatedAt: string;
}

export interface ProjectDefenceSession {
  id: string;
  projectId: string;
  studentId: string;
  persona: EvaluatorPersona;
  customPersonaLabel?: string | null;
  adversarialMode: boolean;
  simulationFocus: "full_pitch" | "code_comprehension" | "incident_scenario" | "mixed";
  difficultyLevel: DifficultyLevel;
  durationMinutes: number;
  languagePreference?: "en" | "hinglish";
  currentStage?: PitchStage;
  status: "ACTIVE" | "COMPLETED" | "PAUSED";
  turns: DefenceTurn[];
  askedQuestionHashes: string[];
  claimsLedger: DefenceClaimItem[];
  slideDeck?: { fileName: string; totalSlides: number; slides: SlidePageItem[] } | null;
  demoUrl?: string | null;
  consentSnapshot?: {
    voiceEnabled: boolean;
    cameraEnabled: boolean;
    screenShareEnabled: boolean;
    consentedAt: string;
  } | null;
  evaluationReport?: DefenceEvaluationReport | null;
  snapshotShaAtStart?: string | null;
  version?: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string | null;
}

export interface ProjectLearningGap {
  id: string;
  projectId: string;
  sessionId?: string | null;
  studentId: string;
  topic: string;
  explanation: string;
  recommendedFix: string;
  verificationPrompt: string;
  status: "OPEN" | "IN_REMEDIATION" | "VERIFIED_RESOLVED";
  dnaEvidenceId?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectContribution {
  id: string;
  projectId: string;
  studentId: string;
  declaredRole: string;
  ownedModules: string[];
  commitSignals: {
    observedAuthorMatches?: number;
    totalRecentCommits?: number;
    note?: string;
  };
  verifiedModules: string[];
  notes: string;
  updatedAt: string;
}

export interface ProjectWorkspace {
  id: string;
  studentId: string;
  title: string;
  stage: ProjectLifecycleStage;
  domainType: ProjectDomainType;
  sourceType: "idea" | "github" | "archive";
  problemStatement: string;
  targetUsers: string;
  repoUrl?: string | null;
  lastCommitSha?: string | null;
  aiUsageDeclared: boolean;
  teamSize: number;
  academicYear?: string | null;
  availableHoursPerWeek?: number | null;
  contextGraph: ProjectContextGraph;
  feasibilityReport?: FeasibilityReport | null;
  scopePlan?: TechnicalScopePlan | null;
  version?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ComprehensionChallenge {
  id: string;
  questionType: "trace_execution" | "explain_code" | "find_bug" | "modify_requirement" | "architecture_choice";
  targetFile: string;
  codeSnippet: string;
  prompt: string;
  expectedKeyIdeas: string[];
  difficulty: DifficultyLevel;
}
