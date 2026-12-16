/**
 * lib/skills/v2/types.ts
 *
 * Canonical domain, skill, pathway, bilingual lesson, project rubric,
 * source citation, CMS publishing, and 8-tier evidence ledger contracts
 * for Cognalyze Skill Practice v2.
 */

export type SkillPracticeMode =
  | "code_runner"
  | "frontend_live_preview"
  | "sql_lab"
  | "api_sandbox"
  | "ml_notebook"
  | "architecture_canvas"
  | "debugging_workspace"
  | "structured_viva"
  | "interactive_drill";

export type PublicationStatus =
  | "draft"
  | "in_review"
  | "approved"
  | "published"
  | "archived";

export type LessonLanguage = "en" | "hinglish";

export interface SkillDomainDefinition {
  id: string;
  code: string; // e.g. "DOMAIN A" .. "DOMAIN P"
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  accentColor: string;
  iconName: string;
  sortOrder: number;
  featuredRoute?: string;
}

export type SkillTechnologyType =
  | "language"
  | "framework"
  | "library"
  | "database"
  | "platform"
  | "concept"
  | "tool"
  | "practice_track";

export type ContentReadinessState =
  | "Not Authored"
  | "Curriculum Draft"
  | "Content In Progress"
  | "Technical Validation Pending"
  | "Human Review Pending"
  | "Approved"
  | "Published"
  | "Update Required"
  | "Execution Support Pending";

export type SkillAvailabilityStatus =
  | "Available"
  | "In Progress"
  | "Planned"
  | "Requires Diagnostic"
  | "Not Yet Published";

export type SkillDifficulty = "beginner" | "intermediate" | "advanced" | "progressive";

export interface SkillDefinition {
  id: string;
  slug: string;
  domainId: string;
  title: string;
  tagline: string;
  description: string;
  practiceMode: SkillPracticeMode;
  technologyType?: SkillTechnologyType;
  availabilityStatus?: SkillAvailabilityStatus;
  readinessState?: ContentReadinessState;
  difficulty: SkillDifficulty;
  levelRange?: string;
  estimatedHours: number;
  careerRelevance: string[];
  learningOutcomes: string[];
  prerequisites: string[]; // canonical skill slugs
  recommendedNext: string[]; // canonical skill slugs
  aliases: string[];
  legacyRoute?: string; // preserved module or domain workspace route
  publicationStatus: PublicationStatus;
  hasInteractiveWorkspace: boolean;
  isFeatured: boolean;
}

export type CareerPathwayCategory =
  | "software"
  | "data"
  | "ai"
  | "infrastructure"
  | "security_testing"
  | "specialized";

export interface CareerPathwayDefinition {
  id: string;
  slug: string;
  title: string;
  targetRole: string;
  category: CareerPathwayCategory;
  description: string;
  estimatedWeeks: number;
  entryLevel?: "Beginner Friendly" | "Intermediate / Experience Recommended" | "Adaptive Entry";
  orderedSkillSlugs: string[];
  optionalSkillSlugs?: string[];
  milestones: string[];
  aliases?: string[];
}

export type SourceType =
  | "official_docs"
  | "standard_spec"
  | "permitted_video"
  | "academic_text"
  | "benchmark_dataset"
  | "verified_repo";

export interface SkillSourceRecord {
  id: string;
  skillSlug: string;
  title: string;
  publisher: string;
  url: string;
  sourceType: SourceType;
  licenseOrPermission: string;
  verificationStatus: "verified" | "stale" | "broken" | "rejected";
  lastVerifiedAt: string;
  summary: string;
}

export interface TopicRevisionNotes {
  keyDefinitions: Array<{ term: string; definition: string }>;
  syntaxReference: string[];
  comparisonRows?: Array<{ aspect: string; leftLabel: string; leftValue: string; rightLabel: string; rightValue: string }>;
  formulasOrComplexity?: string[];
  interviewBullets: string[];
}

export type TopicVideoKind =
  | "original_instructor"
  | "curated_external"
  | "animated_explainer";

export interface TopicVideoChapter {
  timestampSec: number;
  title: string;
}

export interface TopicVideoResource {
  id: string;
  title: string;
  creator: string;
  url: string;
  durationMinutes: number;
  topicRelevance: string;
  verificationStatus: "verified" | "pending_review";
  videoKind?: TopicVideoKind;
  language?: "en" | "hinglish" | "both";
  learningObjective?: string;
  chapters?: TopicVideoChapter[];
  captionsUrl?: string;
  transcript?: string;
  attribution?: string;
}

export interface DryRunTraceStep {
  step: number;
  lineSummary: string;
  variables: Record<string, string>;
  output?: string;
}

export interface LocalizedTeachingBlock {
  whatIsIt: string;
  whyItMatters: string;
  whereUsed: string;
  howItWorksInternally: string;
  detailedExplanation: string;
  mentalModel?: string;
  analogySteps?: Array<{ title: string; detail: string }>;
  whenNotToUse?: string;
  syntaxAndTerminology: string[];
  syntaxCallouts?: Array<{ token: string; label: string; tone?: "purple" | "blue" | "emerald" | "amber" }>;
  attributeOrRuleTable?: Array<{ name: string; description: string; example: string }>;
  stepByStepExamples: Array<{
    title: string;
    code: string;
    walkthrough: string;
    expectedOutput: string;
  }>;
  dryRunTrace?: DryRunTraceStep[];
  flowchartSteps?: Array<{ id: string; label: string; type: "start" | "process" | "decision" | "end"; branchLabel?: string }>;
  visualDiagramAscii?: string;
  revisionNotes?: TopicRevisionNotes;
  commonMistakes: Array<{ mistake: string; fix: string }>;
  industryApplications: string[];
  interviewRelevance: string[];
  connectionToPrevious: string;
}

export type AssessmentTierType =
  | "diagnostic"
  | "checkpoint"
  | "module"
  | "level"
  | "final"
  | "placement";

export type QuizQuestionFormat =
  | "mcq"
  | "multiple_select"
  | "true_false_explain"
  | "fill_blank"
  | "output_prediction"
  | "code_trace"
  | "find_error"
  | "debugging"
  | "short_answer"
  | "scenario"
  | "practical_coding"
  | "application";

export interface QuizQuestionSpec {
  id: string;
  format: QuizQuestionFormat;
  difficulty: "beginner" | "intermediate" | "advanced";
  subtopicId?: string;
  conceptTag: string;
  promptEn: string;
  promptHinglish: string;
  codeSnippet?: string;
  options?: string[];
  correctIndex?: number;
  correctIndices?: number[];
  acceptedKeywords?: string[];
  explanationEn: string;
  explanationHinglish: string;
  remediationLessonSlug?: string;
}

export interface SkillAssessmentSpec {
  id: string;
  skillSlug: string;
  title: string;
  assessmentType: AssessmentTierType;
  moduleId?: string;
  levelNumber?: 0 | 1 | 2 | 3 | 4 | 5;
  passingPercent: number;
  estimatedMinutes: number;
  questions: QuizQuestionSpec[];
}

export interface CurriculumModuleSpec {
  id: string;
  levelNumber: 0 | 1 | 2 | 3 | 4 | 5;
  levelTitle: string;
  title: string;
  objective: string;
  prerequisiteModuleIds: string[];
  topics: Array<{
    id: string;
    slug: string;
    title: string;
    subtopics: string[];
    lessonSlug?: string;
  }>;
  checkpointAssessmentId?: string;
  moduleAssessmentId?: string;
}

export type ExerciseTestCase = {
  id: string;
  input: string;
  args: unknown[];
  expected: unknown;
  isHidden?: boolean;
};

export interface InteractiveExerciseSpec {
  id: string;
  kind: "guided_coding" | "code_comprehension" | "practical_lab" | "assessment_mcq";
  difficulty: "beginner" | "guided" | "intermediate" | "independent" | "advanced";
  promptEn: string;
  promptHinglish: string;
  starterCode?: string;
  starterCss?: string;
  starterJs?: string;
  entryFunction?: string;
  language?:
    | "python"
    | "java"
    | "javascript"
    | "typescript"
    | "c"
    | "cpp"
    | "jsx"
    | "html"
    | "sql"
    | "go"
    | "rust"
    | "kotlin"
    | "swift"
    | "php"
    | "csharp"
    | "dart"
    | "bash"
    | "conceptual";
  testCases?: Array<{
    id: string;
    input: string;
    args: unknown[];
    expected: unknown;
    isHidden?: boolean;
  }>;
  // For React / Frontend preview labs
  expectedDomChecks?: string[];
  // For MCQ / Comprehension checks
  options?: string[];
  correctIndex?: number; // Randomized, server-only graded; never hardcoded "a"
  explanationEn: string;
  explanationHinglish: string;
}

export interface SkillLessonPackage {
  id: string;
  skillSlug: string;
  moduleId: string;
  moduleTitle: string;
  slug: string;
  title: string;
  order: number;
  levelNumber?: 1 | 2 | 3 | 4 | 5;
  subtopics?: string[];
  practiceMode: SkillPracticeMode;
  prerequisites: string[]; // lesson slugs
  estimatedMinutes: number;
  en: LocalizedTeachingBlock;
  hinglish: LocalizedTeachingBlock;
  exercises: InteractiveExerciseSpec[];
  sourceIds: string[];
  videos?: TopicVideoResource[];
  videoUrl?: string;
  videoTitle?: string;
  checkpointAssessmentId?: string;
  publicationStatus: PublicationStatus;
}

export interface SkillProjectSpec {
  id: string;
  skillSlug: string;
  title: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  problemStatement: string;
  acceptanceCriteria: string[];
  starterTemplate: string;
  rubric: Array<{
    id: string;
    criterion: string;
    maxPoints: number;
    evidenceRequirement: string;
  }>;
  verificationType: "code_tests" | "react_component_checks" | "github_repo";
  automatedChecks?: Array<{
    id: string;
    label: string;
    patternOrExpectation: string;
  }>;
  publicationStatus: PublicationStatus;
}

export interface FullSkillPackage {
  skill: SkillDefinition;
  sources: SkillSourceRecord[];
  curriculumHierarchy?: CurriculumModuleSpec[];
  lessons: SkillLessonPackage[];
  projects: SkillProjectSpec[];
  diagnosticAssessment?: SkillAssessmentSpec;
  assessments?: SkillAssessmentSpec[];
  placementOverlayModuleIds?: string[];
  finalAssessmentQuestionIds: string[];
}

export interface AuthoringDraftPackage {
  skillSlug: string;
  packageData: FullSkillPackage;
  updatedBy: string;
  updatedAt: string;
  notes?: string;
}

export interface PublicationVersionSnapshot {
  id: string;
  skillSlug: string;
  version: number;
  status: PublicationStatus;
  publishedBy: string;
  publishedAt: string;
  rollbackOfId?: string;
  snapshotPackage: FullSkillPackage;
}

// ── 8-TIER EVIDENCE LEDGER ───────────────────────────────────────────────────

export type EvidenceTierNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export const EVIDENCE_TIERS: Record<
  EvidenceTierNumber,
  { tier: EvidenceTierNumber; key: string; label: string; weight: number; description: string }
> = {
  1: { tier: 1, key: "exposure", label: "Exposure", weight: 0.1, description: "Lesson or topic explored and conceptualized." },
  2: { tier: 2, key: "comprehension", label: "Conceptual Comprehension", weight: 0.25, description: "Passed code prediction, trace, or concept check." },
  3: { tier: 3, key: "guided_practice", label: "Guided Practice", weight: 0.4, description: "Completed guided implementation exercises." },
  4: { tier: 4, key: "independent_code", label: "Independent Code Execution", weight: 0.6, description: "Passed automated public & hidden tests independently." },
  5: { tier: 5, key: "debugging_refactoring", label: "Debugging & Refactoring", weight: 0.72, description: "Fixed defective logic or refactored slow/buggy code." },
  6: { tier: 6, key: "assessment_passed", label: "Assessment Passed", weight: 0.85, description: "Cleared timed or formal skill assessment without leaks." },
  7: { tier: 7, key: "verified_project", label: "Verified Project / Capstone", weight: 0.94, description: "Passed acceptance criteria and rubric checks on built project." },
  8: { tier: 8, key: "external_github", label: "External GitHub / Contribution", weight: 1.0, description: "Verified live repository, tests, or open-source commit." },
};

export interface SkillEvidenceRecord {
  id: string;
  candidateId: string;
  skillSlug: string;
  evidenceTier: EvidenceTierNumber;
  tierLabel: string;
  sourceModule: string;
  referenceId: string;
  score: number;
  verifiedOnServer: boolean;
  recordedAt: string;
  metadata?: Record<string, unknown>;
}

export interface CandidateSkillMasterySnapshot {
  skillSlug: string;
  highestTier: EvidenceTierNumber | 0;
  highestTierLabel: string;
  evidenceCount: number;
  verifiedEvidenceCount: number;
  readinessLabel: "Not Started" | "Exploring" | "Practicing" | "Proficient" | "Verified Mastery";
  masteryPercent: number;
  lastEvidenceAt: string | null;
}
