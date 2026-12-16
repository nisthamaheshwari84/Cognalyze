/**
 * lib/skills/v2/workspace-persistence.ts
 *
 * Client-safe state persistence for Cognalyze Content-First Learning Workspace & Practice Drawer.
 * Preserves editor code, custom stdin, execution outputs, quiz selections, scroll position,
 * active drawer tab, and drawer width cleanly per candidate + skill + lesson so closing
 * the Practice Drawer or switching between split/expanded modes never destroys student work.
 */

export type WorkspaceStateMode = "learning_only" | "learning_practice" | "expanded_practice";

export type PracticeDrawerTab = "sandbox" | "quick_practice" | "quiz" | "hints" | "results";

import type { StructuredDiagnosticExplanation } from "./question-bank-types";

export interface RuntimeSpecSnapshot {
  language: string;
  runtimeLabel: string;
  version: string;
  timeoutMs?: number;
  memoryLimitKb?: number;
}

export interface PlaygroundOutputSnapshot {
  stdout: string;
  stderr: string;
  verdict: string;
  executionStatus?: string;
  exitCode?: number | null;
  executionTimeMs?: number;
  runtimeAvailable?: boolean;
  runtimeSpec?: RuntimeSpecSnapshot;
  submissionId?: string;
  correlationId?: string;
  codeSha256?: string;
  diagnostic?: StructuredDiagnosticExplanation | null;
}

export interface CodeFeedbackSnapshot {
  passed: boolean;
  score: number;
  verdict: string;
  executionStatus?: string;
  exitCode?: number | null;
  runtimeSpec?: RuntimeSpecSnapshot;
  submissionId?: string;
  correlationId?: string;
  codeSha256?: string;
  diagnostic?: StructuredDiagnosticExplanation | null;
  results?: Array<{
    id: string;
    passed: boolean;
    expected?: unknown;
    actual?: unknown;
    error?: string;
    isHidden?: boolean;
  }>;
}

export interface PersistedLessonPracticeState {
  selectedExId: string;
  codeDraft: string;
  cssDraft: string;
  jsDraft: string;
  customInput: string;
  playgroundOutput: PlaygroundOutputSnapshot | null;
  codeFeedback: CodeFeedbackSnapshot | null;
  quickQuizIdx: number;
  selectedQuickOpt: number | null;
  hintRevealLevel: number;
  scrollTop: number;
  updatedAt: string;
}

export interface PersistedSkillUiPrefs {
  drawerWidthPct: number;
  editorHeightPx?: number;
  sidebarCollapsed: boolean;
  lastDrawerTab: PracticeDrawerTab;
  lastLessonSlug?: string;
  /** Note: Default entry is always State A ('learning_only'); UI tracks width & tab for next open */
  preferredOpenState?: "learning_practice" | "expanded_practice";
}

const memDraftStore = new Map<string, PersistedLessonPracticeState>();
const memUiPrefsStore = new Map<string, PersistedSkillUiPrefs>();

function scopeKey(candidateId: string, skillSlug: string, suffix: string): string {
  const actor = (candidateId || "anon").trim() || "anon";
  return `cg_ws2_${actor}_${skillSlug}_${suffix}`;
}

export function loadLessonPracticeState(
  candidateId: string,
  skillSlug: string,
  lessonSlug: string
): PersistedLessonPracticeState | null {
  const key = scopeKey(candidateId, skillSlug, `lesson_${lessonSlug}`);
  if (typeof window === "undefined") {
    return memDraftStore.get(key) || null;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedLessonPracticeState;
      if (parsed && typeof parsed === "object") {
        memDraftStore.set(key, parsed);
        return parsed;
      }
    }
  } catch {
    // Graceful fallback if storage unavailable or malformed
  }
  return memDraftStore.get(key) || null;
}

export function saveLessonPracticeState(
  candidateId: string,
  skillSlug: string,
  lessonSlug: string,
  state: PersistedLessonPracticeState
): void {
  const key = scopeKey(candidateId, skillSlug, `lesson_${lessonSlug}`);
  memDraftStore.set(key, state);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode failures gracefully
  }
}

export function loadSkillUiPrefs(
  candidateId: string,
  skillSlug: string
): PersistedSkillUiPrefs {
  const defaults: PersistedSkillUiPrefs = {
    drawerWidthPct: 40,
    editorHeightPx: 240,
    sidebarCollapsed: false,
    lastDrawerTab: "sandbox",
    preferredOpenState: "learning_practice",
  };
  const key = scopeKey(candidateId, skillSlug, "uiprefs");
  if (typeof window === "undefined") {
    return memUiPrefsStore.get(key) || defaults;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedSkillUiPrefs>;
      const merged: PersistedSkillUiPrefs = {
        drawerWidthPct:
          typeof parsed.drawerWidthPct === "number"
            ? Math.min(62, Math.max(28, parsed.drawerWidthPct))
            : defaults.drawerWidthPct,
        editorHeightPx:
          typeof parsed.editorHeightPx === "number"
            ? Math.min(680, Math.max(110, parsed.editorHeightPx))
            : defaults.editorHeightPx,
        sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
        lastDrawerTab: parsed.lastDrawerTab || defaults.lastDrawerTab,
        lastLessonSlug: parsed.lastLessonSlug,
        preferredOpenState: parsed.preferredOpenState || defaults.preferredOpenState,
      };
      memUiPrefsStore.set(key, merged);
      return merged;
    }
  } catch {}
  return memUiPrefsStore.get(key) || defaults;
}

export function saveSkillUiPrefs(
  candidateId: string,
  skillSlug: string,
  prefs: PersistedSkillUiPrefs
): void {
  const key = scopeKey(candidateId, skillSlug, "uiprefs");
  memUiPrefsStore.set(key, prefs);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(prefs));
  } catch {}
}
