/**
 * lib/skills/v2/question-bank-types.ts
 *
 * Typed Contracts for Topic-Wise Question Banks (30-50 questions per substantial topic),
 * 12-Category Error Diagnostics, Inline Editor Markers, Candidate Question Telemetry,
 * and Admin Question Governance.
 */

import { ExerciseTestCase, LessonLanguage, SkillPracticeMode } from "./types";
import { AdaptiveSkillLevel } from "./visual-types";

export type TopicQuestionType =
  | "conceptual"
  | "mcq"
  | "predict_output"
  | "code_writing"
  | "debugging"
  | "code_completion"
  | "fill_blank"
  | "error_identification"
  | "edge_case"
  | "scenario"
  | "interview"
  | "optimization";

export type TopicQuestionDifficulty =
  | "beginner"
  | "intermediate"
  | "advanced"
  | "placement";

export type QuestionPublicationStatus =
  | "verified_published"
  | "draft"
  | "withdrawn";

export interface TopicQuestionItem {
  id: string;
  skillSlug: string;
  moduleId: string;
  moduleTitle: string;
  topicSlug: string;
  topicTitle: string;
  subtopic: string;
  learningObjective: string;
  difficulty: TopicQuestionDifficulty;
  questionType: TopicQuestionType;
  requiredKnowledge: string[];
  assessmentCriteria: string[];
  practiceMode: SkillPracticeMode;
  language?: string;
  promptEn: string;
  promptHinglish: string;
  codeSnippet?: string;
  starterCode?: string;
  entryFunction?: string;
  options?: string[];
  correctIndex?: number;
  acceptedKeywords?: string[];
  referenceSolution?: string;
  testCases?: ExerciseTestCase[];
  progressiveHints: [string, string, string];
  fullExplanationEn: string;
  fullExplanationHinglish: string;
  commonMistake: string;
  sourceRef: string;
  version: number;
  publicationStatus: QuestionPublicationStatus;
  verifiedByRuntime?: boolean;
}

/** Strict student-safe view: strips answer keys, referenceSolution, and hidden test cases. */
export interface TopicQuestionClientItem {
  id: string;
  skillSlug: string;
  moduleId: string;
  moduleTitle: string;
  topicSlug: string;
  topicTitle: string;
  subtopic: string;
  learningObjective: string;
  difficulty: TopicQuestionDifficulty;
  questionType: TopicQuestionType;
  requiredKnowledge: string[];
  assessmentCriteria: string[];
  practiceMode: SkillPracticeMode;
  language?: string;
  promptEn: string;
  promptHinglish: string;
  codeSnippet?: string;
  starterCode?: string;
  options?: string[];
  publicTestCases?: ExerciseTestCase[];
  hiddenTestCount: number;
  progressiveHints: [string, string, string];
  commonMistake: string;
  sourceRef: string;
  version: number;
  verifiedByRuntime?: boolean;
}

export type DiagnosticErrorCategory =
  | "syntax_error"
  | "compilation_error"
  | "runtime_error"
  | "type_error"
  | "logical_error"
  | "incorrect_output"
  | "boundary_failure"
  | "hidden_test_failure"
  | "timeout"
  | "memory_limit"
  | "invalid_input"
  | "security_violation";

export interface InlineCodeMarker {
  line: number;
  column?: number;
  endColumn?: number;
  severity: "error" | "warning" | "info";
  message: string;
}

export interface StructuredDiagnosticExplanation {
  errorCategory: DiagnosticErrorCategory;
  whatWentWrong: string;
  whereItHappened: {
    file: string;
    line?: number;
    column?: number;
    locationPrecision: "exact_line_col" | "exact_line" | "function_region" | "unavailable";
    limitationNote?: string;
  };
  whyItHappened: string;
  whatWasExpected: string;
  whatActuallyHappened: string;
  relatedConcept: string;
  whatToInspectNext: string;
  progressiveHints: [string, string, string];
  inlineMarkers: InlineCodeMarker[];
}

export interface QuestionAttemptTelemetryRecord {
  questionId: string;
  skillSlug: string;
  topicSlug: string;
  subtopic: string;
  questionType: TopicQuestionType;
  difficulty: TopicQuestionDifficulty;
  attempts: number;
  solved: boolean;
  firstAttemptSuccess: boolean;
  retries: number;
  bestScore: number;
  lastTestPassRate: number;
  debuggingSolved: boolean;
  totalTimeTakenMs: number;
  hintsRevealed: number;
  lastAttemptAt: string;
  lastSubmissionId?: string;
}

export interface TopicTelemetrySummary {
  skillSlug: string;
  topicSlug: string;
  questionsAttempted: number;
  questionsSolved: number;
  firstAttemptSuccessCount: number;
  totalRetries: number;
  averageTestPassRate: number;
  debuggingSuccessCount: number;
  totalTimeTakenMs: number;
  totalHintsUsed: number;
  topicMasteryPercent: number;
  checkpointReady: boolean;
  weakSubtopics: string[];
  subtopicBreakdown: Array<{
    subtopic: string;
    attempted: number;
    solved: number;
    accuracyPercent: number;
  }>;
}

export interface StudentQuestionErrorReport {
  id: string;
  candidateId: string;
  skillSlug: string;
  topicSlug: string;
  questionId: string;
  reason: string;
  reportedAt: string;
  status: "open" | "resolved" | "withdrawn_question";
}

export interface AdaptiveTopicPracticeRequest {
  skillSlug: string;
  topicSlug: string;
  adaptiveLevel: AdaptiveSkillLevel;
  lang: LessonLanguage;
}
