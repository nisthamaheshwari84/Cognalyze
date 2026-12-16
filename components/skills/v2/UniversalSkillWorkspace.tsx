"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  FileText,
  FolderGit2,
  HelpCircle,
  Languages,
  Layers,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { speakExactText, stopExactSpeech } from "@/lib/skills/v2/speech";
import {
  CandidateSkillMasterySnapshot,
  CurriculumModuleSpec,
  FullSkillPackage,
  InteractiveExerciseSpec,
  LessonLanguage,
  SkillLessonPackage,
  SkillSourceRecord,
} from "@/lib/skills/v2/types";
import { AdaptiveSkillLevel } from "@/lib/skills/v2/visual-types";
import { TopicQuestionClientItem } from "@/lib/skills/v2/question-bank-types";
import { computeSkillAdaptiveProfile } from "@/lib/skills/v2/adaptive-learning";
import { buildVisualBundleForLesson } from "@/lib/skills/v2/visual-adapters";
import {
  CodeFeedbackSnapshot,
  loadLessonPracticeState,
  loadSkillUiPrefs,
  PlaygroundOutputSnapshot,
  PracticeDrawerTab,
  saveLessonPracticeState,
  saveSkillUiPrefs,
  WorkspaceStateMode,
} from "@/lib/skills/v2/workspace-persistence";
import CurriculumSidebar from "./CurriculumSidebar";
import SkillAssessmentPanel from "./SkillAssessmentPanel";
import StructuredVisualDiagram, { SyntaxCalloutBar } from "./StructuredVisualDiagram";
import VisualLearningStudio from "./VisualLearningStudio";
import SkillGoalAssistant from "./SkillGoalAssistant";
import PracticeDrawer from "./PracticeDrawer";

interface Props {
  skillPackage: FullSkillPackage;
  sources: SkillSourceRecord[];
  candidateId: string;
  previewMode?: boolean;
  goalAnchorRef?: React.RefObject<HTMLDivElement | null>;
  initialGoalOpen?: boolean;
  onEvidenceUpdated?: () => void;
}

type CenterTab =
  | "learn"
  | "visualize"
  | "quiz"
  | "projects"
  | "notes"
  | "flashcards";

function RichInlineText({ text }: { text: string }) {
  if (!text) return null;
  const segments = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return (
    <>
      {segments.map((seg, i) => {
        if (seg.startsWith("`") && seg.endsWith("`") && seg.length > 2) {
          return (
            <code
              key={i}
              className="px-1.5 py-0.5 mx-0.5 rounded bg-[#F1F5F9] text-[#6D28D9] font-mono text-[11px] font-semibold"
            >
              {seg.slice(1, -1)}
            </code>
          );
        }
        if (seg.startsWith("**") && seg.endsWith("**") && seg.length > 4) {
          return (
            <strong key={i} className="font-extrabold text-[#162A43]">
              {seg.slice(2, -2)}
            </strong>
          );
        }
        return <React.Fragment key={i}>{seg}</React.Fragment>;
      })}
    </>
  );
}

function parseHtmlTreePreview(html: string): Array<{ tag: string; depth: number; detail: string }> {
  const tokens = html.match(/<\/?[a-zA-Z0-9-]+(?:\s[^>]*)?>/g) || [];
  const rows: Array<{ tag: string; depth: number; detail: string }> = [];
  const voidTags = new Set(["meta", "link", "br", "hr", "img", "input", "source", "track"]);
  let depth = 0;
  for (const tok of tokens.slice(0, 32)) {
    if (tok.startsWith("</")) {
      depth = Math.max(0, depth - 1);
      continue;
    }
    const nameMatch = tok.match(/^<([a-zA-Z0-9-]+)/);
    const tag = nameMatch ? nameMatch[1].toLowerCase() : "el";
    const attrSummary = tok
      .replace(/^<[a-zA-Z0-9-]+/, "")
      .replace(/\/?>$/, "")
      .trim()
      .slice(0, 48);
    rows.push({ tag, depth, detail: attrSummary });
    if (!tok.endsWith("/>") && !voidTags.has(tag)) {
      depth = Math.min(5, depth + 1);
    }
  }
  return rows;
}

export default function UniversalSkillWorkspace({
  skillPackage,
  sources,
  candidateId,
  previewMode = false,
  goalAnchorRef,
  initialGoalOpen = false,
  onEvidenceUpdated,
}: Props) {
  const effectiveCandidateId = previewMode ? "" : candidateId;
  const [activeLessonIdx, setActiveLessonIdx] = useState(0);
  const [centerTab, setCenterTab] = useState<CenterTab>("learn");
  const [mobilePane, setMobilePane] = useState<"curriculum" | "lesson" | "practice">("lesson");
  const [lang, setLang] = useState<LessonLanguage>("en");

  // Three explicit workspace states — ALWAYS opens in State A ('learning_only') by default
  const [workspaceState, setWorkspaceState] = useState<WorkspaceStateMode>("learning_only");
  const [drawerTab, setDrawerTab] = useState<PracticeDrawerTab>("sandbox");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [rightWidthPct, setRightWidthPct] = useState(40);
  const [editorHeightPx, setEditorHeightPx] = useState(240);
  const draggingSplitRef = useRef(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [copiedSyntax, setCopiedSyntax] = useState(false);

  const openDrawer = (tab: PracticeDrawerTab = "sandbox", expanded = false) => {
    setDrawerTab(tab);
    setWorkspaceState(expanded ? "expanded_practice" : "learning_practice");
    setMobilePane("practice");
  };

  const closeDrawer = () => {
    setWorkspaceState("learning_only");
    setMobilePane("lesson");
  };

  const toggleExpandDrawer = () => {
    setWorkspaceState((prev) =>
      prev === "expanded_practice" ? "learning_practice" : "expanded_practice"
    );
  };

  const lesson: SkillLessonPackage =
    skillPackage.lessons[activeLessonIdx] || skillPackage.lessons[0];
  const block = lang === "hinglish" ? lesson.hinglish : lesson.en;

  const modules: CurriculumModuleSpec[] = useMemo(() => {
    if (skillPackage.curriculumHierarchy && skillPackage.curriculumHierarchy.length > 0) {
      return skillPackage.curriculumHierarchy;
    }
    return skillPackage.lessons.map((l, idx) => ({
      id: l.moduleId || `mod-${idx + 1}`,
      levelNumber: (l.levelNumber || (idx === 0 ? 1 : 2)) as 1 | 2 | 3 | 4 | 5,
      levelTitle: `Level ${l.levelNumber || (idx === 0 ? 1 : 2)}`,
      title: l.moduleTitle,
      objective: l.en.whatIsIt,
      prerequisiteModuleIds: idx > 0 ? [skillPackage.lessons[idx - 1].moduleId || `mod-${idx}`] : [],
      topics: [
        {
          id: `top-${l.id}`,
          slug: l.slug,
          title: l.title,
          subtopics: l.subtopics || l.en.syntaxAndTerminology.slice(0, 3),
          lessonSlug: l.slug,
        },
      ],
      checkpointAssessmentId: l.checkpointAssessmentId,
    }));
  }, [skillPackage]);

  // Coding / Lab State
  const codingExercises = useMemo(
    () =>
      lesson.exercises.filter(
        (e) => e.kind === "guided_coding" || e.kind === "practical_lab"
      ),
    [lesson]
  );
  const [selectedExId, setSelectedExId] = useState<string>(codingExercises[0]?.id || "");
  const activeExercise: InteractiveExerciseSpec | undefined =
    codingExercises.find((e) => e.id === selectedExId) || codingExercises[0];

  const [codeDraft, setCodeDraft] = useState<string>(
    activeExercise?.starterCode || block.stepByStepExamples[0]?.code || ""
  );
  const [cssDraft, setCssDraft] = useState<string>(
    activeExercise?.starterCss || "body { font-family: system-ui, sans-serif; }"
  );
  const [jsDraft, setJsDraft] = useState<string>(activeExercise?.starterJs || "");
  const [customInput, setCustomInput] = useState<string>("");
  const [hintRevealLevel, setHintRevealLevel] = useState<number>(0);
  const [submittingCode, setSubmittingCode] = useState(false);
  const [runningPlayground, setRunningPlayground] = useState(false);
  const [activeQbQuestion, setActiveQbQuestion] = useState<TopicQuestionClientItem | null>(null);
  const execAbortRef = useRef<AbortController | null>(null);
  const latestSubmissionIdRef = useRef<string>("");
  const [playgroundOutput, setPlaygroundOutput] = useState<PlaygroundOutputSnapshot | null>(null);
  const [codeFeedback, setCodeFeedback] = useState<CodeFeedbackSnapshot | null>(null);

  // Quick Check Quiz & Assessment State
  const allMcqs = useMemo(
    () =>
      skillPackage.lessons
        .flatMap((l) => l.exercises)
        .filter((e) => e.kind === "assessment_mcq"),
    [skillPackage]
  );
  const [quickQuizIdx, setQuickQuizIdx] = useState(0);
  const quickMcq = allMcqs[quickQuizIdx % Math.max(1, allMcqs.length)];
  const [selectedQuickOpt, setSelectedQuickOpt] = useState<number | null>(null);
  const [quickQuizFeedback, setQuickQuizFeedback] = useState<{
    isCorrect: boolean;
    explanation: string;
  } | null>(null);

  // Student Progress, Verified Badges, Adaptive Level, Notes & Flashcard Spaced Review
  const [passedAssessmentIds, setPassedAssessmentIds] = useState<string[]>([]);
  const [exemptedModuleIds, setExemptedModuleIds] = useState<string[]>([]);
  const [skillMasterySnapshot, setSkillMasterySnapshot] = useState<CandidateSkillMasterySnapshot | null>(null);
  const [adaptiveOverride, setAdaptiveOverride] = useState<AdaptiveSkillLevel | "auto">("auto");
  const [failedPredictionsCount, setFailedPredictionsCount] = useState<number>(0);
  const [completedLessonSlugs, setCompletedLessonSlugs] = useState<string[]>([]);
  const [verifiedExerciseIds, setVerifiedExerciseIds] = useState<Set<string>>(new Set());
  const [personalNote, setPersonalNote] = useState<string>("");
  const [noteStatus, setNoteStatus] = useState<string>("");
  const [flashcardIdx, setFlashcardIdx] = useState(0);
  const [flashcardFlipped, setFlashcardFlipped] = useState(false);
  const [flashcardStates, setFlashcardStates] = useState<Record<string, { status: string; reviewCount: number }>>({});

  // Projects State
  const [activeProjectIdx, setActiveProjectIdx] = useState(0);
  const activeProject =
    skillPackage.projects[activeProjectIdx] || skillPackage.projects[0];
  const [projectCode, setProjectCode] = useState<string>(
    activeProject?.starterTemplate || ""
  );
  const [projectFeedback, setProjectFeedback] = useState<{
    passed: boolean;
    score: number;
    verdict: string;
  } | null>(null);

  const [exampleIdx, setExampleIdx] = useState(0);

  // Hydrate UI preferences (drawer width, collapsed sidebar) on skill load — ALWAYS stays in State A on initial open
  useEffect(() => {
    const prefs = loadSkillUiPrefs(effectiveCandidateId, skillPackage.skill.slug);
    setRightWidthPct(prefs.drawerWidthPct);
    if (typeof prefs.editorHeightPx === "number") setEditorHeightPx(prefs.editorHeightPx);
    setSidebarCollapsed(prefs.sidebarCollapsed);
    setDrawerTab(prefs.lastDrawerTab || "sandbox");
  }, [effectiveCandidateId, skillPackage.skill.slug]);

  useEffect(() => {
    saveSkillUiPrefs(effectiveCandidateId, skillPackage.skill.slug, {
      drawerWidthPct: rightWidthPct,
      editorHeightPx,
      sidebarCollapsed,
      lastDrawerTab: drawerTab,
      lastLessonSlug: lesson.slug,
      preferredOpenState: workspaceState === "expanded_practice" ? "expanded_practice" : "learning_practice",
    });
  }, [effectiveCandidateId, skillPackage.skill.slug, rightWidthPct, editorHeightPx, sidebarCollapsed, drawerTab, lesson.slug, workspaceState]);

  // Restore saved practice state when opening a lesson (never destroys code/inputs on drawer close)
  useEffect(() => {
    const saved = loadLessonPracticeState(effectiveCandidateId, skillPackage.skill.slug, lesson.slug);
    if (saved) {
      if (saved.selectedExId) setSelectedExId(saved.selectedExId);
      setCodeDraft(saved.codeDraft ?? (activeExercise?.starterCode || block.stepByStepExamples[0]?.code || ""));
      setCssDraft(saved.cssDraft ?? (activeExercise?.starterCss || "body { font-family: system-ui, sans-serif; }"));
      setJsDraft(saved.jsDraft ?? (activeExercise?.starterJs || ""));
      setCustomInput(saved.customInput ?? "");
      setPlaygroundOutput(saved.playgroundOutput ?? null);
      setCodeFeedback(saved.codeFeedback ?? null);
      setQuickQuizIdx(saved.quickQuizIdx ?? 0);
      setSelectedQuickOpt(saved.selectedQuickOpt ?? null);
      setHintRevealLevel(saved.hintRevealLevel ?? 0);
      if (typeof window !== "undefined" && typeof saved.scrollTop === "number" && saved.scrollTop > 0) {
        requestAnimationFrame(() => {
          window.scrollTo({ top: saved.scrollTop, behavior: "instant" as ScrollBehavior });
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveCandidateId, skillPackage.skill.slug, lesson.slug]);

  // Continuously persist active practice draft & outputs so closing drawer / switching states loses zero work
  useEffect(() => {
    saveLessonPracticeState(effectiveCandidateId, skillPackage.skill.slug, lesson.slug, {
      selectedExId,
      codeDraft,
      cssDraft,
      jsDraft,
      customInput,
      playgroundOutput,
      codeFeedback,
      quickQuizIdx,
      selectedQuickOpt,
      hintRevealLevel,
      scrollTop: typeof window !== "undefined" ? window.scrollY : 0,
      updatedAt: new Date().toISOString(),
    });
  }, [
    effectiveCandidateId,
    skillPackage.skill.slug,
    lesson.slug,
    selectedExId,
    codeDraft,
    cssDraft,
    jsDraft,
    customInput,
    playgroundOutput,
    codeFeedback,
    quickQuizIdx,
    selectedQuickOpt,
    hintRevealLevel,
  ]);

  // Keyboard shortcuts: Escape returns Expanded -> Split -> Learning-Only; Ctrl/Cmd + \ toggles drawer
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        setWorkspaceState((prev) =>
          prev === "learning_only" ? "learning_practice" : "learning_only"
        );
        return;
      }
      if (e.key === "Escape") {
        const tag = (document.activeElement?.tagName || "").toLowerCase();
        if (tag === "textarea" || tag === "input") return;
        setWorkspaceState((prev) =>
          prev === "expanded_practice"
            ? "learning_practice"
            : prev === "learning_practice"
            ? "learning_only"
            : prev
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Drag-resize support on desktop split layout
  useEffect(() => {
    const handleMove = (e: MouseEvent) => {
      if (!draggingSplitRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const fromRightPct = ((rect.right - e.clientX) / Math.max(1, rect.width)) * 100;
      setRightWidthPct(Math.min(62, Math.max(28, Math.round(fromRightPct))));
    };
    const handleUp = () => {
      draggingSplitRef.current = false;
    };
    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, []);

  const refreshServerProgress = (cId: string) => {
    if (!cId) return;
    fetch(
      `/api/skills/v2/practice?candidateId=${encodeURIComponent(cId)}&skillSlug=${encodeURIComponent(
        skillPackage.skill.slug
      )}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.unlockedState) {
          setPassedAssessmentIds(json.unlockedState.passedAssessmentIds || []);
          setExemptedModuleIds(json.unlockedState.exemptedModuleIds || []);
        }
      })
      .catch(() => {});

    fetch(
      `/api/skills/v2/evidence?candidateId=${encodeURIComponent(cId)}&skillSlug=${encodeURIComponent(
        skillPackage.skill.slug
      )}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.snapshots && typeof json.snapshots === "object") {
          const matched = Array.isArray(json.snapshots)
            ? json.snapshots.find((s: any) => s.skillSlug === skillPackage.skill.slug) || null
            : json.snapshots[skillPackage.skill.slug] || null;
          setSkillMasterySnapshot(matched);
        }
        if (Array.isArray(json?.records)) {
          const verifiedIds = new Set<string>(
            json.records
              .filter((rec: any) => rec.verifiedOnServer && rec.evidenceTier >= 2)
              .map((rec: any) => String(rec.referenceId || ""))
          );
          setVerifiedExerciseIds(verifiedIds);
          const doneLessons = skillPackage.lessons
            .filter(
              (l) =>
                l.exercises.some((ex) => verifiedIds.has(ex.id)) ||
                verifiedIds.has(`complete:${l.slug}`)
            )
            .map((l) => l.slug);
          setCompletedLessonSlugs(doneLessons);
        }
      })
      .catch(() => {});

    fetch(
      `/api/skills/v2/memory?candidateId=${encodeURIComponent(cId)}&skillSlug=${encodeURIComponent(
        skillPackage.skill.slug
      )}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success) {
          const cardMap: Record<string, { status: string; reviewCount: number }> = {};
          for (const fc of json.flashcards || []) {
            cardMap[fc.cardId] = { status: fc.status, reviewCount: fc.reviewCount };
          }
          setFlashcardStates(cardMap);
          const matchedNote = (json.notes || []).find(
            (n: any) => n.lessonSlug === lesson.slug
          );
          if (matchedNote?.noteText) setPersonalNote(matchedNote.noteText);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshServerProgress(candidateId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidateId, skillPackage.skill.slug, lesson.slug]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const lessonParam = params.get("lesson");
    if (lessonParam) {
      const idx = skillPackage.lessons.findIndex((l) => l.slug === lessonParam);
      if (idx >= 0) handleSelectLessonBySlug(lessonParam);
    }
    const tabParam = params.get("tab");
    if (tabParam === "practice") {
      openDrawer("sandbox");
    } else if (tabParam === "quiz") {
      openDrawer("quiz");
    } else if (tabParam === "projects" || tabParam === "flashcards" || tabParam === "notes" || tabParam === "visualize") {
      setCenterTab(tabParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skillPackage.skill.slug]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = `cg_notes_${candidateId || "anon"}_${skillPackage.skill.slug}_${lesson.slug}`;
    const localVal = localStorage.getItem(key) || "";
    if (!candidateId) setPersonalNote(localVal);
    setFlashcardIdx(0);
    setFlashcardFlipped(false);
    setExampleIdx(0);
  }, [candidateId, skillPackage.skill.slug, lesson.slug]);

  const noteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleSavePersonalNote = (text: string) => {
    setPersonalNote(text);
    setNoteStatus("Saving...");
    if (typeof window !== "undefined") {
      const key = `cg_notes_${candidateId || "anon"}_${skillPackage.skill.slug}_${lesson.slug}`;
      localStorage.setItem(key, text);
    }
    if (candidateId) {
      if (noteTimerRef.current) clearTimeout(noteTimerRef.current);
      noteTimerRef.current = setTimeout(async () => {
        try {
          const res = await fetch("/api/skills/v2/memory", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "save_note",
              candidateId,
              skillSlug: skillPackage.skill.slug,
              lessonSlug: lesson.slug,
              noteText: text,
            }),
          });
          setNoteStatus(res.ok ? "Synced" : "Saved locally");
        } catch {
          setNoteStatus("Saved locally");
        }
      }, 450);
    } else {
      setNoteStatus("Saved locally");
    }
  };

  const handleSelectLessonBySlug = (slug: string) => {
    const idx = skillPackage.lessons.findIndex((l) => l.slug === slug);
    if (idx < 0) return;
    setActiveLessonIdx(idx);
    const nextLesson = skillPackage.lessons[idx];
    const nextCoding = nextLesson.exercises.find(
      (e) => e.kind === "guided_coding" || e.kind === "practical_lab"
    );
    setSelectedExId(nextCoding?.id || "");
    setCodeDraft(
      nextCoding?.starterCode ||
        (lang === "hinglish" ? nextLesson.hinglish : nextLesson.en).stepByStepExamples[0]?.code ||
        ""
    );
    setCssDraft(nextCoding?.starterCss || "body { font-family: system-ui, sans-serif; }");
    setJsDraft(nextCoding?.starterJs || "");
    setCodeFeedback(null);
    setPlaygroundOutput(null);
    setMobilePane("lesson");
  };

  const handleCancelExecution = () => {
    if (execAbortRef.current) {
      execAbortRef.current.abort();
      execAbortRef.current = null;
    }
    latestSubmissionIdRef.current = `cancelled_${Date.now()}`;
    setRunningPlayground(false);
    setSubmittingCode(false);
  };

  const handleResetEditor = () => {
    handleCancelExecution();
    setCodeDraft(
      activeQbQuestion?.starterCode ||
        activeExercise?.starterCode ||
        block.stepByStepExamples[0]?.code ||
        ""
    );
    setCssDraft(
      activeExercise?.starterCss || "body { font-family: system-ui, sans-serif; }"
    );
    setJsDraft(activeExercise?.starterJs || "");
    setCodeFeedback(null);
    setPlaygroundOutput(null);
  };

  const handleRunPlayground = async () => {
    const targetLang =
      activeQbQuestion?.language ||
      activeExercise?.language ||
      (skillPackage.skill.slug === "python" ? "python" : "javascript");

    handleCancelExecution();
    const controller = new AbortController();
    execAbortRef.current = controller;
    const submissionId = `play_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    latestSubmissionIdRef.current = submissionId;

    setRunningPlayground(true);
    setPlaygroundOutput(null);
    try {
      const res = await fetch("/api/skills/v2/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          action: "run_playground",
          candidateId: candidateId || undefined,
          skillSlug: skillPackage.skill.slug,
          language: targetLang,
          code: codeDraft,
          stdin: customInput,
          submissionId,
        }),
      });
      const json = await res.json();
      if (latestSubmissionIdRef.current !== submissionId) return;
      setPlaygroundOutput({
        stdout: json.stdout || "",
        stderr: json.stderr || "",
        verdict: json.verdict || (json.success ? "Ran" : "Error"),
        executionStatus: json.executionStatus,
        exitCode: json.exitCode,
        executionTimeMs: json.executionTimeMs,
        runtimeAvailable: json.runtimeAvailable,
        runtimeSpec: json.runtimeSpec,
        submissionId: json.submissionId,
        correlationId: json.correlationId,
        codeSha256: json.codeSha256,
        diagnostic: json.diagnostic || null,
      });
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      if (latestSubmissionIdRef.current !== submissionId) return;
      setPlaygroundOutput({ stdout: "", stderr: "Execution request failed.", verdict: "Error" });
    } finally {
      if (latestSubmissionIdRef.current === submissionId) {
        setRunningPlayground(false);
      }
    }
  };

  const handleRunServerTests = async () => {
    if ((!activeExercise && !activeQbQuestion) || !candidateId) return;
    handleCancelExecution();
    const controller = new AbortController();
    execAbortRef.current = controller;
    const submissionId = `test_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    latestSubmissionIdRef.current = submissionId;

    setSubmittingCode(true);
    setCodeFeedback(null);
    try {
      const endpoint = activeQbQuestion
        ? "/api/skills/v2/question-bank"
        : "/api/skills/v2/practice";
      const payload = activeQbQuestion
        ? {
            action: "submit_question",
            candidateId,
            skillSlug: skillPackage.skill.slug,
            topicSlug: lesson.slug,
            questionId: activeQbQuestion.id,
            code: codeDraft,
            submissionId,
            lang,
          }
        : {
            action: "submit_exercise",
            candidateId,
            skillSlug: skillPackage.skill.slug,
            exerciseId: activeExercise!.id,
            code: codeDraft,
            submissionId,
          };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (latestSubmissionIdRef.current !== submissionId) return;
      setCodeFeedback(json);
      if (json.passed) {
        refreshServerProgress(candidateId);
        if (onEvidenceUpdated) onEvidenceUpdated();
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
    } finally {
      if (latestSubmissionIdRef.current === submissionId) {
        setSubmittingCode(false);
      }
    }
  };

  const handleCheckQuickQuiz = async () => {
    if (!quickMcq || selectedQuickOpt === null || !candidateId) return;
    const res = await fetch("/api/skills/v2/practice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "submit_mcq",
        candidateId,
        skillSlug: skillPackage.skill.slug,
        exerciseId: quickMcq.id,
        selectedIndex: selectedQuickOpt,
      }),
    });
    const json = await res.json();
    setQuickQuizFeedback({
      isCorrect: Boolean(json.isCorrect),
      explanation: lang === "hinglish" ? json.explanationHinglish : json.explanationEn,
    });
    if (json.isCorrect) {
      refreshServerProgress(candidateId);
      if (onEvidenceUpdated) onEvidenceUpdated();
    }
  };

  const handleRateFlashcard = async (status: "know" | "revise" | "difficult") => {
    const card = flashcards[flashcardIdx];
    if (!card) return;
    if (candidateId) {
      const res = await fetch("/api/skills/v2/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "rate_flashcard",
          candidateId,
          skillSlug: skillPackage.skill.slug,
          lessonSlug: lesson.slug,
          cardId: card.id,
          status,
        }),
      });
      if (res.ok) {
        setFlashcardStates((prev) => ({
          ...prev,
          [card.id]: {
            status,
            reviewCount: (prev[card.id]?.reviewCount || 0) + 1,
          },
        }));
      }
    }
    setFlashcardIdx((n) => (n + 1) % Math.max(1, flashcards.length));
    setFlashcardFlipped(false);
  };

  const handleSubmitProject = async () => {
    if (!activeProject || !candidateId) return;
    const res = await fetch("/api/skills/v2/practice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "submit_project",
        candidateId,
        skillSlug: skillPackage.skill.slug,
        projectId: activeProject.id,
        code: projectCode,
      }),
    });
    const json = await res.json();
    setProjectFeedback(json);
    if (json.passed) {
      refreshServerProgress(candidateId);
      if (onEvidenceUpdated) onEvidenceUpdated();
    }
  };

  const flashcards = useMemo(() => {
    const list: Array<{ id: string; front: string; back: string; badge: string }> = [];
    if (block.revisionNotes?.keyDefinitions?.length) {
      block.revisionNotes.keyDefinitions.forEach((d, idx) => {
        list.push({
          id: `${lesson.slug}:def:${idx}`,
          front: d.term,
          back: d.definition,
          badge: "Definition",
        });
      });
    }
    block.commonMistakes.slice(0, 2).forEach((m, idx) => {
      list.push({
        id: `${lesson.slug}:mistake:${idx}`,
        front: `Common Mistake: ${m.mistake}`,
        back: `Fix: ${m.fix}`,
        badge: "Mistake Guard",
      });
    });
    if (list.length === 0) {
      block.syntaxAndTerminology.forEach((s, idx) => {
        list.push({
          id: `${lesson.slug}:syn:${idx}`,
          front: `Syntax Rule ${idx + 1}`,
          back: s,
          badge: "Syntax",
        });
      });
    }
    return list;
  }, [block, lesson.slug]);

  const currentExample =
    block.stepByStepExamples[exampleIdx] || block.stepByStepExamples[0];
  const nextLesson = skillPackage.lessons[activeLessonIdx + 1] || null;
  const htmlDomRows = useMemo(
    () =>
      skillPackage.skill.slug === "html" || activeExercise?.language === "html"
        ? parseHtmlTreePreview(codeDraft)
        : [],
    [skillPackage.skill.slug, activeExercise?.language, codeDraft]
  );

  const isHtmlSandbox =
    skillPackage.skill.slug === "html" || activeExercise?.language === "html";
  const isSqlSandbox =
    skillPackage.skill.slug === "sql" || activeExercise?.language === "sql";

  const adaptiveProfile = useMemo(
    () =>
      computeSkillAdaptiveProfile({
        snapshot: skillMasterySnapshot,
        passedAssessmentCount: passedAssessmentIds.length,
        failedRecentPredictionsCount: failedPredictionsCount,
        manualOverride: adaptiveOverride,
      }),
    [skillMasterySnapshot, passedAssessmentIds.length, failedPredictionsCount, adaptiveOverride]
  );

  const visualBundle = useMemo(
    () =>
      buildVisualBundleForLesson({
        skill: skillPackage.skill,
        lesson,
        adaptiveLevel: adaptiveProfile.level,
      }),
    [skillPackage.skill, lesson, adaptiveProfile.level]
  );

  const [isReadingLesson, setIsReadingLesson] = useState(false);

  const handleReadLessonOrSelection = () => {
    if (isReadingLesson) {
      stopExactSpeech();
      setIsReadingLesson(false);
      return;
    }
    const selected =
      typeof window !== "undefined" ? window.getSelection()?.toString().trim() || "" : "";
    const textToRead =
      selected ||
      [
        lesson.title,
        block.whyItMatters,
        block.whatIsIt,
        block.mentalModel,
        block.detailedExplanation,
      ]
        .filter(Boolean)
        .join(". ");

    speakExactText({
      text: textToRead,
      language: lang,
      onStart: () => setIsReadingLesson(true),
      onDone: () => setIsReadingLesson(false),
    });
  };

  return (
    <div className="space-y-3">
      {previewMode && (
        <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Admin Student-Preview Mode</strong> — Rendering unsaved/draft curriculum for{" "}
            <strong>{skillPackage.skill.title}</strong> exactly as a student sees it. Practice/evidence writes are disabled.
          </span>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-amber-300">
            Status: {skillPackage.skill.publicationStatus}
          </span>
        </div>
      )}

      {/* Per-Skill Draggable Goal Assistant */}
      {!previewMode && (
        <SkillGoalAssistant
          skillSlug={skillPackage.skill.slug}
          skillTitle={skillPackage.skill.title}
          lessonSlug={lesson.slug}
          lessonTitle={lesson.title}
          language={lang}
          candidateId={effectiveCandidateId}
          codeDraft={codeDraft}
          errorOutput={
            codeFeedback?.passed === false
              ? codeFeedback.verdict
              : playgroundOutput?.stderr || ""
          }
          anchorRef={goalAnchorRef}
          initialOpen={initialGoalOpen}
        />
      )}
      {/* Mobile / Tablet Pane Switcher */}
      <div className="lg:hidden grid grid-cols-3 gap-1 bg-white border border-[#E4E1DA] p-1 rounded-xl">
        {(
          [
            { id: "curriculum", label: "Curriculum" },
            { id: "lesson", label: "Lesson" },
            { id: "practice", label: "Practice" },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setMobilePane(m.id);
              if (m.id === "practice" && workspaceState === "learning_only") {
                setWorkspaceState("learning_practice");
              } else if (m.id === "lesson" && workspaceState !== "learning_only") {
                setWorkspaceState("learning_only");
              }
            }}
            className={`py-2 rounded-lg text-xs font-bold ${
              mobilePane === m.id
                ? "bg-[#7C3AED] text-white"
                : "text-[#526074]"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Content-First Workspace: Left Sidebar + Full-Width Learning Area + On-Demand Practice Drawer */}
      <div
        ref={containerRef}
        className="flex flex-col lg:flex-row gap-4 items-start relative"
      >
        {/* LEFT SIDEBAR: COLLAPSIBLE CURRICULUM NAVIGATOR */}
        {!sidebarCollapsed && workspaceState !== "expanded_practice" && (
          <div
            className={`w-full lg:w-[270px] shrink-0 ${
              mobilePane === "curriculum" ? "block" : "hidden lg:block"
            }`}
          >
            <CurriculumSidebar
              skillTitle={skillPackage.skill.title}
              modules={modules}
              lessons={skillPackage.lessons}
              sources={sources}
              activeLessonSlug={lesson.slug}
              completedLessonSlugs={completedLessonSlugs}
              passedAssessmentIds={passedAssessmentIds}
              exemptedModuleIds={exemptedModuleIds}
              nextIncompleteLessonSlug={
                skillPackage.lessons.find((l) => !completedLessonSlugs.includes(l.slug))?.slug || null
              }
              onCollapseSidebar={() => setSidebarCollapsed(true)}
              onSelectLesson={handleSelectLessonBySlug}
              onSelectAssessment={() => {
                openDrawer("quiz");
              }}
            />
          </div>
        )}

        {/* CENTER LEARNING WORKSPACE (Default State A owns full screen cleanly) */}
        <div
          className={`flex-1 min-w-0 space-y-4 ${
            mobilePane === "lesson" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="bg-white border border-[#E4E1DA] rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
            {/* Topic Breadcrumb & Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {sidebarCollapsed && (
                  <button
                    type="button"
                    onClick={() => setSidebarCollapsed(false)}
                    title="Show Curriculum Sidebar"
                    className="hidden lg:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] text-[11px] font-bold text-[#162A43] hover:border-[#7C3AED]"
                  >
                    <PanelLeftOpen className="w-3.5 h-3.5 text-[#7C3AED]" /> Syllabus
                  </button>
                )}
                <div className="text-[11px] font-semibold text-[#64748B] truncate">
                  {skillPackage.skill.title} &rsaquo; {lesson.moduleTitle} &rsaquo;{" "}
                  <span className="text-[#6D28D9] font-bold">{lesson.title}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-[#64748B]">
                  {lesson.estimatedMinutes} min
                </span>
                {completedLessonSlugs.includes(lesson.slug) && (
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EAF4EE] text-[#2E7D5B] border border-[#C8E4D3] inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Verified
                  </span>
                )}
                <select
                  aria-label="Adaptive learning level"
                  value={adaptiveOverride}
                  onChange={(e) => {
                    const val = e.target.value;
                    setAdaptiveOverride(val === "auto" ? "auto" : (Number(val) as AdaptiveSkillLevel));
                  }}
                  className="px-2 py-1 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] text-[#162A43] text-[11px] font-bold"
                >
                  <option value="auto">Auto ({adaptiveProfile.shortLabel})</option>
                  <option value={0}>Level 0 · Foundations</option>
                  <option value={1}>Level 1 · Beginner</option>
                  <option value={2}>Level 2 · Intermediate</option>
                  <option value={3}>Level 3 · Advanced</option>
                  <option value={4}>Level 4 · Interview Ready</option>
                </select>
                <button
                  type="button"
                  onClick={() => setLang((prev) => (prev === "en" ? "hinglish" : "en"))}
                  className="px-2.5 py-1 rounded-lg bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <Languages className="w-3 h-3" />
                  {lang === "en" ? "English" : "Hinglish"}
                </button>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-extrabold text-[#162A43] tracking-tight">
                  {lesson.title}
                </h2>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openDrawer("quick_practice")}
                    title="Open Topic Question Bank (30+ practice & debugging questions for this topic)"
                    className="px-2.5 py-1.5 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9] text-[11px] font-bold inline-flex items-center gap-1 hover:bg-[#EDE9FE]"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Topic Bank (30+)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      workspaceState === "learning_only"
                        ? openDrawer("sandbox")
                        : closeDrawer()
                    }
                    title={
                      workspaceState === "learning_only"
                        ? "Open interactive Practice Drawer alongside lesson (Ctrl/Cmd + \\)"
                        : "Close Practice Drawer (return to Learning-Only mode)"
                    }
                    className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors ${
                      workspaceState === "learning_only"
                        ? "bg-[#7C3AED] text-white border-[#6D28D9] hover:bg-[#6D28D9]"
                        : "bg-white border-[#E4E1DA] text-[#162A43] hover:border-[#7C3AED]"
                    }`}
                  >
                    {workspaceState === "learning_only" ? (
                      <>
                        <PanelRightOpen className="w-3.5 h-3.5" /> Open Practice
                      </>
                    ) : (
                      <>
                        <PanelRightClose className="w-3.5 h-3.5 text-[#7C3AED]" /> Close Practice
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleReadLessonOrSelection}
                    title="Read selected screen text or this lesson aloud word-for-word"
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                      isReadingLesson
                        ? "bg-[#7C3AED] text-white border-[#6D28D9]"
                        : "bg-[#FAF9F6] border-[#E4E1DA] text-[#6D28D9] hover:border-[#7C3AED]"
                    }`}
                  >
                    {isReadingLesson ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5" /> Stop Reading
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" /> Read Aloud
                      </>
                    )}
                  </button>
                </div>
              </div>
              <p className="text-xs text-[#526074] mt-1">{block.whyItMatters}</p>
            </div>

            {/* Single-Row Compact Navigation Tabs (Practice & Quiz seamlessly launch Practice Drawer!) */}
            <div className="flex items-center gap-1 bg-[#F6F5F1] p-1 rounded-xl border border-[#E4E1DA] overflow-x-auto whitespace-nowrap">
              <button
                type="button"
                onClick={() => setCenterTab("learn")}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors ${
                  centerTab === "learn"
                    ? "bg-[#7C3AED] text-white shadow-sm"
                    : "text-[#526074] hover:text-[#162A43]"
                }`}
              >
                <BookOpen className="w-3 h-3" /> Learn
              </button>
              <button
                type="button"
                onClick={() => setCenterTab("visualize")}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors ${
                  centerTab === "visualize"
                    ? "bg-[#7C3AED] text-white shadow-sm"
                    : "text-[#526074] hover:text-[#162A43]"
                }`}
              >
                <Eye className="w-3 h-3" /> Visualize
              </button>
              <button
                type="button"
                onClick={() => openDrawer("sandbox")}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors ${
                  workspaceState !== "learning_only" &&
                  (drawerTab === "sandbox" || drawerTab === "quick_practice")
                    ? "bg-[#7C3AED] text-white shadow-sm"
                    : "text-[#526074] hover:text-[#162A43]"
                }`}
              >
                <Play className="w-3 h-3" /> Practice
              </button>
              <button
                type="button"
                onClick={() => openDrawer("quiz")}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors ${
                  workspaceState !== "learning_only" && drawerTab === "quiz"
                    ? "bg-[#7C3AED] text-white shadow-sm"
                    : "text-[#526074] hover:text-[#162A43]"
                }`}
              >
                <HelpCircle className="w-3 h-3" /> Quiz
              </button>
              <button
                type="button"
                onClick={() => setCenterTab("notes")}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors ${
                  centerTab === "notes"
                    ? "bg-[#7C3AED] text-white shadow-sm"
                    : "text-[#526074] hover:text-[#162A43]"
                }`}
              >
                <FileText className="w-3 h-3" /> Notes
              </button>
              <button
                type="button"
                onClick={() => setCenterTab("flashcards")}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors ${
                  centerTab === "flashcards"
                    ? "bg-[#7C3AED] text-white shadow-sm"
                    : "text-[#526074] hover:text-[#162A43]"
                }`}
              >
                <Layers className="w-3 h-3" /> Flashcards
              </button>
              <button
                type="button"
                onClick={() => setCenterTab("projects")}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors ${
                  centerTab === "projects"
                    ? "bg-[#7C3AED] text-white shadow-sm"
                    : "text-[#526074] hover:text-[#162A43]"
                }`}
              >
                <FolderGit2 className="w-3 h-3" /> Projects
              </button>
            </div>

            {/* ── TAB: LEARN ── */}
            {centerTab === "learn" && (
              <div className="space-y-3.5 text-xs leading-relaxed">
                {/* 1. What Is It? (Clean Lavender Concept Box — zero inner box nesting) */}
                <div className="p-4 rounded-xl bg-[#F8F7FF] border border-[#E9D5FF] space-y-1.5">
                  <h3 className="text-sm font-extrabold text-[#162A43] flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-[#7C3AED]" /> What is this concept?
                  </h3>
                  <p className="text-[#334155]">
                    <RichInlineText text={block.whatIsIt} />
                  </p>
                </div>

                {/* 2. Separate Real-life Analogy Strip (Page 1 -> Page 2 -> Page 3) */}
                <div className="p-4 rounded-xl bg-[#FFFDF5] border border-[#FDE68A] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold text-[#92400E] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#D97706]" /> Real-life Analogy
                    </h3>
                    {block.mentalModel && (
                      <span className="text-[11px] font-semibold text-[#78350F]">
                        <RichInlineText text={block.mentalModel} />
                      </span>
                    )}
                  </div>
                  {block.analogySteps && block.analogySteps.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {block.analogySteps.map((st, idx) => (
                        <div key={idx} className="p-2.5 rounded-lg bg-white border border-[#FDE68A] flex flex-col justify-between">
                          <div className="font-extrabold text-[#6D28D9] text-[11px]">{st.title}</div>
                          <div className="text-[11px] text-[#475569] mt-0.5">
                            <RichInlineText text={st.detail} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2b. Hybrid Video Lessons (Non-Autoplaying, Chaptered & Source-Attributed) */}
                {lesson.videos && lesson.videos.length > 0 && (
                  <div className="p-4 rounded-xl bg-white border border-[#DDD6FE] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-extrabold text-[#162A43] flex items-center gap-1.5">
                        <Play className="w-3.5 h-3.5 text-[#7C3AED]" /> Video Explanation
                      </h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE]">
                        Hybrid Media · {lesson.videos.length} verified clip{lesson.videos.length > 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {lesson.videos.map((vid) => (
                        <div
                          key={vid.id}
                          className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-[#162A43] text-xs">{vid.title}</div>
                              <div className="text-[11px] text-[#64748B]">
                                {vid.creator} · {vid.durationMinutes} min ·{" "}
                                <span className="capitalize">
                                  {(vid.videoKind || "curated_external").replace(/_/g, " ")}
                                </span>
                                {vid.language ? ` · ${vid.language.toUpperCase()}` : ""}
                              </div>
                            </div>
                            <a
                              href={vid.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 rounded-lg bg-[#7C3AED] text-white text-[11px] font-bold inline-flex items-center gap-1 hover:bg-[#6D28D9] shrink-0"
                            >
                              <Play className="w-3 h-3" /> Watch Clip
                            </a>
                          </div>
                          {vid.learningObjective && (
                            <p className="text-[11px] text-[#475569]">
                              <strong>Objective:</strong> {vid.learningObjective}
                            </p>
                          )}
                          {vid.chapters && vid.chapters.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {vid.chapters.map((ch, idx) => (
                                <span
                                  key={idx}
                                  className="text-[10px] px-2 py-0.5 rounded bg-white border border-[#E4E1DA] text-[#526074] font-semibold"
                                >
                                  {Math.floor(ch.timestampSec / 60)}:
                                  {String(ch.timestampSec % 60).padStart(2, "0")} {ch.title}
                                </span>
                              ))}
                            </div>
                          )}
                          {vid.transcript && (
                            <details className="text-[11px] text-[#475569]">
                              <summary className="cursor-pointer font-bold text-[#6D28D9]">
                                Transcript Summary
                              </summary>
                              <p className="mt-1 whitespace-pre-line">{vid.transcript}</p>
                            </details>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Side-by-Side Syntax & Flowchart Diagram */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                  <div className="border border-[#E4E1DA] rounded-xl overflow-hidden bg-white">
                    <div className="px-3.5 py-2 bg-[#FAF9F6] border-b border-[#E4E1DA] flex items-center justify-between">
                      <span className="font-extrabold text-[#162A43]">&lt;/&gt; Syntax</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(block.syntaxAndTerminology.join("\n"));
                          setCopiedSyntax(true);
                          setTimeout(() => setCopiedSyntax(false), 1200);
                        }}
                        className="text-[11px] font-bold text-[#6D28D9] inline-flex items-center gap-1"
                      >
                        {copiedSyntax ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedSyntax ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <div className="p-3.5 space-y-2">
                      <ul className="space-y-1.5 text-[11px] text-[#162A43]">
                        {block.syntaxAndTerminology.map((line, i) => (
                          <li key={i} className="leading-snug">
                            • <RichInlineText text={line} />
                          </li>
                        ))}
                      </ul>
                      {block.syntaxCallouts && (
                        <SyntaxCalloutBar callouts={block.syntaxCallouts} />
                      )}
                    </div>
                  </div>

                  <StructuredVisualDiagram
                    flowchartSteps={block.flowchartSteps}
                    visualDiagramAscii={block.visualDiagramAscii}
                    htmlDomRows={htmlDomRows.slice(0, 10)}
                  />
                </div>

                {/* 3. Progressive Disclosure: Deep Technical Working */}
                <details className="rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] group">
                  <summary className="px-4 py-3 cursor-pointer font-extrabold text-[#162A43] flex items-center justify-between text-xs select-none">
                    <span>Deep Dive: How It Works Internally &amp; When Used</span>
                    <span className="text-[11px] font-bold text-[#6D28D9]">Expand details</span>
                  </summary>
                  <div className="px-4 pb-4 pt-2 border-t border-[#E4E1DA] grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-white border border-[#E4E1DA] space-y-1">
                      <div className="font-extrabold text-[#162A43]">How It Works Internally</div>
                      <p className="text-[#334155] whitespace-pre-line">{block.howItWorksInternally}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-white border border-[#E4E1DA] space-y-1">
                      <div className="font-extrabold text-[#162A43]">When &amp; Where Used</div>
                      <p className="text-[#334155]">{block.whereUsed}</p>
                      <p className="text-[#475569] pt-1">{block.detailedExplanation}</p>
                    </div>
                  </div>
                </details>

                {/* 4. Worked Example + Output side-by-side paired with Step-by-Step Trace */}
                {currentExample && (
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start">
                    <div className="border border-[#E4E1DA] rounded-xl overflow-hidden bg-white">
                      <div className="px-3.5 py-2 bg-[#FAF9F6] border-b border-[#E4E1DA] flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#162A43] truncate">
                          Example: {currentExample.title}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {block.stepByStepExamples.length > 1 &&
                            block.stepByStepExamples.map((_, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => setExampleIdx(i)}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                  i === exampleIdx
                                    ? "bg-[#7C3AED] border-[#7C3AED] text-white"
                                    : "bg-white border-[#E4E1DA] text-[#526074]"
                                }`}
                              >
                                #{i + 1}
                              </button>
                            ))}
                          <button
                            type="button"
                            onClick={() => {
                              setCodeDraft(currentExample.code);
                              setPlaygroundOutput(null);
                              openDrawer("sandbox");
                            }}
                            className="px-2 py-0.5 rounded-md bg-[#7C3AED] text-white text-[11px] font-bold hover:bg-[#6D28D9]"
                          >
                            Try It Yourself →
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-800 bg-[#0F172A] text-slate-100 font-mono text-[11px]">
                        <pre className="p-3 overflow-x-auto">{currentExample.code}</pre>
                        <div className="p-3 bg-[#1E293B]">
                          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-sans font-bold mb-1">
                            Output
                          </div>
                          <pre className="whitespace-pre-wrap text-emerald-300">
                            {currentExample.expectedOutput}
                          </pre>
                        </div>
                      </div>
                      <div className="px-3.5 py-2 bg-[#FAF9F6] border-t border-[#E4E1DA] text-[#475569] text-[11px]">
                        {currentExample.walkthrough}
                      </div>
                    </div>

                    {block.dryRunTrace && block.dryRunTrace.length > 0 && (
                      <StructuredVisualDiagram dryRunTrace={block.dryRunTrace} />
                    )}
                  </div>
                )}

                {block.attributeOrRuleTable && block.attributeOrRuleTable.length > 0 && (
                  <div className="border border-[#E4E1DA] rounded-xl overflow-hidden">
                    <div className="px-3.5 py-2 bg-[#FAF9F6] border-b border-[#E4E1DA] font-extrabold text-[#162A43]">
                      Key Reference Table
                    </div>
                    <div className="divide-y divide-[#F0EDE6]">
                      {block.attributeOrRuleTable.map((row, idx) => (
                        <div key={idx} className="grid grid-cols-3 gap-2 p-2.5 text-[11px]">
                          <div className="font-mono font-bold text-[#6D28D9]">{row.name}</div>
                          <div className="text-[#334155]">{row.description}</div>
                          <div className="font-mono text-[#162A43] break-all">{row.example}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5. Side-by-Side Key Takeaways vs Common Mistakes (clean styled inline badges) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] space-y-1.5">
                    <div className="font-extrabold text-[#166534] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Key Takeaways
                    </div>
                    <ul className="space-y-1 text-[#1E293B]">
                      {(block.revisionNotes?.interviewBullets || block.industryApplications).slice(0, 4).map((b, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-[#16A34A] font-bold shrink-0">✓</span>
                          <span><RichInlineText text={b} /></span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] space-y-1.5">
                    <div className="font-extrabold text-[#9F1239] flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" /> Common Mistakes
                    </div>
                    <ul className="space-y-1 text-[#4C0519]">
                      {block.commonMistakes.map((m, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-[#E11D48] font-bold shrink-0">✗</span>
                          <span>
                            <RichInlineText text={m.mistake} /> → <strong>Fix:</strong>{" "}
                            <RichInlineText text={m.fix} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* 6. Visual Learning & Run Studio (Compact Mode inside Learn Tab) */}
                <VisualLearningStudio
                  bundle={visualBundle}
                  adaptiveProfile={adaptiveProfile}
                  lang={lang}
                  candidateId={effectiveCandidateId}
                  mode="compact"
                  onOpenFullVisualize={() => setCenterTab("visualize")}
                  onOpenPracticeSandbox={() => openDrawer("sandbox")}
                  onPredictionRecorded={({ isCorrect, evidenceAwarded }) => {
                    if (!isCorrect) {
                      setFailedPredictionsCount((c) => c + 1);
                    } else if (evidenceAwarded) {
                      refreshServerProgress(candidateId);
                      if (onEvidenceUpdated) onEvidenceUpdated();
                    }
                  }}
                />
              </div>
            )}

            {/* ── TAB: VISUALIZE (Full Interactive Visual Learning & Run Studio) ── */}
            {centerTab === "visualize" && (
              <div className="space-y-4">
                <VisualLearningStudio
                  bundle={visualBundle}
                  adaptiveProfile={adaptiveProfile}
                  lang={lang}
                  candidateId={effectiveCandidateId}
                  mode="full"
                  onOpenPracticeSandbox={() => openDrawer("sandbox")}
                  onPredictionRecorded={({ isCorrect, evidenceAwarded }) => {
                    if (!isCorrect) {
                      setFailedPredictionsCount((c) => c + 1);
                    } else if (evidenceAwarded) {
                      refreshServerProgress(candidateId);
                      if (onEvidenceUpdated) onEvidenceUpdated();
                    }
                  }}
                />
                {htmlDomRows.length > 0 && (
                  <StructuredVisualDiagram
                    flowchartSteps={block.flowchartSteps}
                    visualDiagramAscii={block.visualDiagramAscii}
                    dryRunTrace={block.dryRunTrace}
                    htmlDomRows={htmlDomRows}
                  />
                )}
              </div>
            )}

            {/* ── TAB: QUIZ & MODULE ASSESSMENTS ── */}
            {centerTab === "quiz" && (
              <SkillAssessmentPanel
                skillSlug={skillPackage.skill.slug}
                candidateId={candidateId}
                lang={lang}
                assessments={[
                  ...(skillPackage.diagnosticAssessment ? [skillPackage.diagnosticAssessment] : []),
                  ...(skillPackage.assessments || []),
                ]}
                passedAssessmentIds={passedAssessmentIds}
                exemptedModuleIds={exemptedModuleIds}
                onJumpToLessonSlug={(slug) => {
                  handleSelectLessonBySlug(slug);
                  setCenterTab("learn");
                }}
                onAssessmentCompleted={() => {
                  refreshServerProgress(candidateId);
                  if (onEvidenceUpdated) onEvidenceUpdated();
                }}
              />
            )}

            {/* ── TAB: PROGRESSIVE PROJECTS ── */}
            {centerTab === "projects" && activeProject && (
              <div className="space-y-4 text-xs">
                {skillPackage.projects.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {skillPackage.projects.map((p, idx) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setActiveProjectIdx(idx);
                          setProjectCode(p.starterTemplate || "");
                          setProjectFeedback(null);
                        }}
                        className={`px-3 py-1.5 rounded-xl font-bold border capitalize ${
                          idx === activeProjectIdx
                            ? "bg-[#7C3AED] text-white border-[#7C3AED]"
                            : "bg-[#FAF9F6] text-[#475569] border-[#E4E1DA]"
                        }`}
                      >
                        {p.difficulty}: {p.title.split(":")[0]}
                      </button>
                    ))}
                  </div>
                )}

                <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] space-y-2">
                  <div className="text-[11px] font-extrabold uppercase text-[#7C3AED]">
                    Tier 7 Verified Capstone Rubric
                  </div>
                  <h3 className="text-sm font-extrabold text-[#162A43]">{activeProject.title}</h3>
                  <p className="text-[#334155]">{activeProject.problemStatement}</p>
                  <ul className="list-disc pl-4 space-y-1 text-[#475569] pt-1">
                    {activeProject.acceptanceCriteria.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>

                <textarea
                  rows={10}
                  value={projectCode}
                  onChange={(e) => setProjectCode(e.target.value)}
                  spellCheck={false}
                  className="w-full p-3.5 rounded-xl bg-[#0F172A] text-slate-100 font-mono text-xs"
                />

                <button
                  type="button"
                  onClick={() => void handleSubmitProject()}
                  disabled={!candidateId}
                  className="px-4 py-2 rounded-xl bg-[#7C3AED] text-white font-bold hover:bg-[#6D28D9] disabled:opacity-50"
                >
                  {candidateId ? "Verify Project Against Rubric" : "Sign in to Submit Project"}
                </button>

                {projectFeedback && (
                  <div
                    className={`p-3.5 rounded-xl border ${
                      projectFeedback.passed
                        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                        : "bg-amber-50 border-amber-200 text-amber-900"
                    }`}
                  >
                    <strong>{projectFeedback.passed ? "✓ Project Verified:" : "Needs Work:"}</strong>{" "}
                    {projectFeedback.verdict} ({projectFeedback.score}/100)
                  </div>
                )}
              </div>
            )}

            {/* ── TAB: NOTES ── */}
            {centerTab === "notes" && (
              <div className="space-y-4 text-xs">
                {block.revisionNotes && (
                  <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] space-y-2">
                    <div className="font-extrabold text-[#162A43]">Topic Revision Notes</div>
                    {block.revisionNotes.keyDefinitions.map((kd, i) => (
                      <div key={i}>
                        <strong>{kd.term}:</strong>{" "}
                        <span className="text-[#475569]">{kd.definition}</span>
                      </div>
                    ))}
                    {block.revisionNotes.syntaxReference.length > 0 && (
                      <div className="pt-2 border-t border-[#E4E1DA] font-mono text-[11px] text-[#6D28D9] space-y-1">
                        {block.revisionNotes.syntaxReference.map((sr, i) => (
                          <div key={i}>{sr}</div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-extrabold text-[#162A43]">
                      My Personal Study Notes
                    </label>
                    {noteStatus && (
                      <span className="text-[11px] font-semibold text-[#6D28D9]">{noteStatus}</span>
                    )}
                  </div>
                  <textarea
                    rows={5}
                    value={personalNote}
                    onChange={(e) => handleSavePersonalNote(e.target.value)}
                    placeholder="Write subtle edge cases or personal memory cues for revision..."
                    className="w-full p-3 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] text-xs text-[#162A43]"
                  />
                </div>
              </div>
            )}

            {/* ── TAB: ACTIVE RECALL FLASHCARDS ── */}
            {centerTab === "flashcards" && flashcards.length > 0 && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-[#162A43]">
                    Active Recall Flashcard ({flashcardIdx + 1}/{flashcards.length})
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#F5F3FF] text-[#6D28D9] font-bold text-[11px]">
                    {flashcards[flashcardIdx].badge}
                    {flashcardStates[flashcards[flashcardIdx].id]
                      ? ` · Marked: ${flashcardStates[flashcards[flashcardIdx].id].status}`
                      : ""}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setFlashcardFlipped((v) => !v)}
                  className="w-full min-h-[140px] p-5 rounded-2xl bg-[#FAF9F6] border-2 border-dashed border-[#DDD6FE] text-left flex flex-col justify-between hover:border-[#7C3AED] transition-colors"
                >
                  <div className="text-[11px] uppercase font-bold text-[#7C3AED]">
                    {flashcardFlipped ? "Answer / Explanation" : "Prompt (Click to Flip)"}
                  </div>
                  <div className="text-sm font-bold text-[#162A43] py-2">
                    {flashcardFlipped ? flashcards[flashcardIdx].back : flashcards[flashcardIdx].front}
                  </div>
                  <div className="text-[11px] text-[#64748B]">Click card to flip back/front</div>
                </button>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRateFlashcard("know")}
                    className="py-2 rounded-xl bg-[#EAF4EE] border border-[#C8E4D3] text-[#2E7D5B] font-bold hover:bg-[#DCFCE7]"
                  >
                    Know it
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRateFlashcard("revise")}
                    className="py-2 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] font-bold hover:bg-[#EDE9FE]"
                  >
                    Need revision
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRateFlashcard("difficult")}
                    className="py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-bold hover:bg-amber-100"
                  >
                    Difficult
                  </button>
                </div>
              </div>
            )}

            {/* Contextual Practice CTA Bar + Next Lesson Card */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EDE6]">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openDrawer("sandbox")}
                  className="px-3.5 py-2 rounded-xl bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" /> Try It Yourself in Practice Drawer
                </button>
                <button
                  type="button"
                  onClick={() => openDrawer("quiz")}
                  className="px-3.5 py-2 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-xs font-bold hover:bg-[#EDE9FE] inline-flex items-center gap-1.5"
                >
                  <HelpCircle className="w-3.5 h-3.5" /> Checkpoint Quiz
                </button>
              </div>
            </div>

            {nextLesson && (
              <button
                type="button"
                onClick={() => handleSelectLessonBySlug(nextLesson.slug)}
                className="w-full p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] hover:border-[#7C3AED] flex items-center justify-between text-left transition-colors"
              >
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-[#6D28D9]">
                    Next in Curriculum
                  </div>
                  <div className="text-xs font-extrabold text-[#162A43] mt-0.5">
                    {nextLesson.title}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#7C3AED] shrink-0" />
              </button>
            )}
          </div>
        </div>

        {/* ON-DEMAND PRACTICE DRAWER (State B Resizable Split | State C Expanded Practice | State A null) */}
        <PracticeDrawer
          workspaceState={workspaceState}
          drawerTab={drawerTab}
          onChangeDrawerTab={(tab) => setDrawerTab(tab)}
          onCloseDrawer={closeDrawer}
          onToggleExpand={toggleExpandDrawer}
          drawerWidthPct={rightWidthPct}
          onStartResize={() => {
            draggingSplitRef.current = true;
          }}
          editorHeightPx={editorHeightPx}
          onChangeEditorHeightPx={setEditorHeightPx}
          skill={skillPackage.skill}
          lesson={lesson}
          lang={lang}
          candidateId={effectiveCandidateId}
          isHtmlSandbox={isHtmlSandbox}
          isSqlSandbox={isSqlSandbox}
          codingExercises={codingExercises}
          activeExercise={activeExercise}
          selectedExId={selectedExId}
          onSelectExercise={(ex) => {
            setSelectedExId(ex.id);
            setCodeDraft(ex.starterCode || "");
            setCssDraft(ex.starterCss || "body { font-family: system-ui, sans-serif; }");
            setJsDraft(ex.starterJs || "");
            setCodeFeedback(null);
          }}
          verifiedExerciseIds={verifiedExerciseIds}
          codeDraft={codeDraft}
          onChangeCodeDraft={setCodeDraft}
          cssDraft={cssDraft}
          onChangeCssDraft={setCssDraft}
          jsDraft={jsDraft}
          onChangeJsDraft={setJsDraft}
          customInput={customInput}
          onChangeCustomInput={setCustomInput}
          onResetEditor={handleResetEditor}
          onRunPlayground={handleRunPlayground}
          onRunServerTests={handleRunServerTests}
          runningPlayground={runningPlayground}
          submittingCode={submittingCode}
          playgroundOutput={playgroundOutput}
          codeFeedback={codeFeedback}
          allMcqs={allMcqs}
          quickMcq={quickMcq}
          quickQuizIdx={quickQuizIdx}
          selectedQuickOpt={selectedQuickOpt}
          quickQuizFeedback={quickQuizFeedback}
          onSelectQuickOpt={(idx) => {
            setSelectedQuickOpt(idx);
            setQuickQuizFeedback(null);
          }}
          onCheckQuickQuiz={handleCheckQuickQuiz}
          onSkipQuickQuiz={() => {
            setQuickQuizIdx((n) => (n + 1) % Math.max(1, allMcqs.length));
            setSelectedQuickOpt(null);
            setQuickQuizFeedback(null);
          }}
          assessments={[
            ...(skillPackage.diagnosticAssessment ? [skillPackage.diagnosticAssessment] : []),
            ...(skillPackage.assessments || []),
          ]}
          passedAssessmentIds={passedAssessmentIds}
          exemptedModuleIds={exemptedModuleIds}
          onJumpToLessonSlug={(slug) => {
            handleSelectLessonBySlug(slug);
            setCenterTab("learn");
          }}
          onAssessmentCompleted={() => {
            refreshServerProgress(candidateId);
            if (onEvidenceUpdated) onEvidenceUpdated();
          }}
          hintRevealLevel={hintRevealLevel}
          onChangeHintRevealLevel={setHintRevealLevel}
          visualBundle={visualBundle}
          activeQbQuestion={activeQbQuestion}
          onSelectQbQuestion={setActiveQbQuestion}
          onCancelExecution={handleCancelExecution}
          onEvidenceUpdated={() => {
            refreshServerProgress(candidateId);
            if (onEvidenceUpdated) onEvidenceUpdated();
          }}
          onOpenAiTutor={() => {
            if (typeof window !== "undefined") {
              window.dispatchEvent(new CustomEvent("cognalyze:open-skill-goal-assistant"));
            }
          }}
        />
      </div>
    </div>
  );
}
