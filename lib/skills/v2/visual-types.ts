/**
 * lib/skills/v2/visual-types.ts
 *
 * Typed contracts for the Cognalyze Visual Learning & Run Studio:
 * - 5 Adaptive Student Levels (0..4) per skill
 * - Improvement 1: Interactive Concept Animations (step playback + reduced motion)
 * - Improvement 2: Visual Step Debugger (lines, stack/heap, conceptual vs verified runtime)
 * - Improvement 3: Before-and-After Comparisons
 * - Improvement 4: Try It Visually Interactive Experiments
 * - Improvement 5: Visual Memory Cards (3-5 cards, recall separate from mastery)
 * - Improvement 6: Predict the Output Gate
 */

import { LessonLanguage, SkillDefinition, SkillLessonPackage } from "./types";

export type AdaptiveSkillLevel = 0 | 1 | 2 | 3 | 4;

export interface AdaptiveLevelProfile {
  level: AdaptiveSkillLevel;
  label: string;
  shortLabel: string;
  explanationFocus: string;
  defaultSpeedMultiplier: number;
  hintScaffolding: "full" | "guided" | "minimal" | "independent";
  recommendedAction: string;
}

export interface VisualEntityNode {
  id: string;
  label: string;
  value: string;
  zone?: "stack" | "heap" | "queue" | "dom" | "network" | "cpu" | "data";
  highlight?: "active" | "changed" | "error" | "idle";
  pointerTargetId?: string;
}

export interface ConceptAnimationFrame {
  stepIndex: number;
  title: string;
  captionEn: string;
  captionHinglish: string;
  highlightedNodeIds: string[];
  activeCodeLine?: number;
  codeLines?: string[];
  nodes: VisualEntityNode[];
  outputSoFar?: string;
}

export interface StepDebuggerFrame {
  step: number;
  lineNumber: number;
  codeLine: string;
  variables: Record<string, string>;
  stackFrame: string;
  heapSummary?: string;
  stdout?: string;
  explanationEn: string;
  explanationHinglish: string;
  isConceptualSimulation: boolean;
}

export interface BeforeAfterComparisonSpec {
  title: string;
  leftLabel: string;
  leftBadge: string;
  leftCode: string;
  leftOutcome: string;
  rightLabel: string;
  rightBadge: string;
  rightCode: string;
  rightOutcome: string;
  whatChanged: string;
  whyChanged: string;
  whenToUseLeft: string;
  whenToUseRight: string;
  interviewTakeaway: string;
}

export type ExperimentAdapterKind =
  | "python_references"
  | "html_dom_builder"
  | "css_box_flexbox"
  | "js_event_loop"
  | "react_state_tree"
  | "binary_search_array"
  | "sql_join_filter"
  | "os_scheduler"
  | "ml_train_regularization"
  | "system_design_lifecycle"
  | "spoken_rhythm"
  | "behavioral_decision"
  | "generic_contract_flow";

export interface VisualExperimentSpec {
  kind: ExperimentAdapterKind;
  title: string;
  subtitleEn: string;
  subtitleHinglish: string;
  limitationNote?: string;
}

export interface VisualMemoryCardSpec {
  id: string;
  tag: "Core Idea" | "Important Rule" | "Common Mistake" | "Real-World Use" | "Interview Takeaway";
  title: string;
  summary: string;
  visualCue: string;
}

export interface PredictOutputSpec {
  id: string;
  promptEn: string;
  promptHinglish: string;
  codeOrScenario: string;
  options: string[];
  correctIndex: number;
  explanationEn: string;
  explanationHinglish: string;
  simplerFallbackEn: string;
  simplerFallbackHinglish: string;
}

export interface SkillVisualBundle {
  skillSlug: string;
  lessonSlug: string;
  adapterKind: ExperimentAdapterKind;
  subjectLabel: string;
  isCodeSkill: boolean;
  animationFrames: ConceptAnimationFrame[];
  debuggerFrames: StepDebuggerFrame[];
  comparison?: BeforeAfterComparisonSpec;
  experiment: VisualExperimentSpec;
  memoryCards: VisualMemoryCardSpec[];
  prediction: PredictOutputSpec;
}

export interface VisualBundleBuildContext {
  skill: SkillDefinition;
  lesson: SkillLessonPackage;
  lang: LessonLanguage;
  adaptiveLevel: AdaptiveSkillLevel;
}
