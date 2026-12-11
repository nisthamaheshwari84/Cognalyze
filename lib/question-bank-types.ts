export type QuestionType =
  | "Coding"
  | "DSA"
  | "MCQ"
  | "Conceptual"
  | "Debugging"
  | "Output prediction"
  | "SQL"
  | "System Design"
  | "AI/ML"
  | "GenAI"
  | "OOP"
  | "DBMS"
  | "Operating Systems"
  | "Computer Networks"
  | "Web Development"
  | "Aptitude"
  | "Logical Reasoning"
  | "HR / Behavioral"
  | "Situational"
  | "Resume-based"
  | "Project-based";

export type CompanyRound =
  | "Online Assessment"
  | "Coding Round"
  | "Technical Screen"
  | "Technical Round 1"
  | "Technical Round 2"
  | "Technical Round 3"
  | "Technical Interview"
  | "System Design"
  | "System Architecture"
  | "Machine Coding"
  | "Machine Coding (LLD)"
  | "Integration Round"
  | "Online Assessment (HackWithInfy)"
  | "Onsite Loop"
  | "Managerial"
  | "HR"
  | "Behavioral"
  | "Group Discussion"
  | "Aptitude"
  | "Other";

export type QuestionSourceType =
  | "Verified Company Question"
  | "Reported Question"
  | "Community-Sourced Question"
  | "AI-Generated Practice Question";

export type AttributionTier =
  | "verified_company_question"
  | "reported_interview_experience"
  | "known_company_pattern"
  | "cognalyze_practice";

export type QuestionQualityStatus =
  | "draft"
  | "reviewed"
  | "verified"
  | "needs_revision"
  | "deprecated";

export type QuestionDifficulty = "Easy" | "Medium" | "Hard";

export interface TestCase {
  input: string;
  expectedOutput: string;
  explanation?: string;
  isHidden?: boolean;
  args?: any[];
}

export interface ProgressiveHintStage {
  stage: 1 | 2 | 3 | 4 | 5;
  label: "Direction" | "Pattern" | "Key Observation" | "Pseudocode" | "Partial Implementation";
  content: string;
}

export interface QuestionItem {
  id: string;
  title: string;
  question: string;
  type: QuestionType;
  company?: string;
  role?: string;
  round?: CompanyRound;
  domain: string;
  topic: string;
  subtopic?: string;
  difficulty: QuestionDifficulty;
  sourceType: QuestionSourceType;
  attributionTier?: AttributionTier;
  evidenceConfidence?: "High" | "Medium" | "Pattern";
  source?: string;
  sourceUrl?: string;
  lastVerifiedAt?: string;
  verified: boolean;
  qualityStatus?: QuestionQualityStatus;
  qualityScore?: number;
  version?: number;
  codeSnippet?: string;
  functionName?: string;
  starterCode?: Record<string, string>; // e.g. python, java, cpp, javascript, typescript, sql
  testCases?: TestCase[];
  hiddenTestCases?: TestCase[];
  constraints?: string[];
  answerOptions?: string[];
  correctOptionIndex?: number;
  hints?: string[];
  hintStages?: ProgressiveHintStage[];
  explanation: string;
  solution: string;
  timeComplexity?: string;
  spaceComplexity?: string;
  tags: string[];
  recommendedForRoles?: string[];
  whyRecommended?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyPrepGuide {
  company: string;
  logoText: string;
  overview: string;
  rolesAvailable: string[];
  hiringRounds: {
    round: CompanyRound;
    description: string;
    keyFocusTopics: string[];
    typicalEliminationRate: string;
  }[];
  topicWeightage: { topic: string; percentage: number }[];
  difficultyDistribution: { easy: number; medium: number; hard: number };
  sampleQuestionIds: string[];
}
