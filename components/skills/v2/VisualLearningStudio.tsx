"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  Code2,
  Cpu,
  Eye,
  GitCompare,
  HelpCircle,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
} from "lucide-react";
import { LessonLanguage } from "@/lib/skills/v2/types";
import {
  AdaptiveLevelProfile,
  ConceptAnimationFrame,
  ExperimentAdapterKind,
  SkillVisualBundle,
} from "@/lib/skills/v2/visual-types";

interface Props {
  bundle: SkillVisualBundle;
  adaptiveProfile: AdaptiveLevelProfile;
  lang: LessonLanguage;
  candidateId: string;
  mode: "compact" | "full";
  onOpenFullVisualize?: () => void;
  onOpenPracticeSandbox?: () => void;
  onPredictionRecorded?: (result: { isCorrect: boolean; evidenceAwarded: boolean }) => void;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.5, 2] as const;

export default function VisualLearningStudio({
  bundle,
  adaptiveProfile,
  lang,
  candidateId,
  mode,
  onOpenFullVisualize,
  onOpenPracticeSandbox,
  onPredictionRecorded,
}: Props) {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(adaptiveProfile.defaultSpeedMultiplier || 1);

  const [debugIdx, setDebugIdx] = useState(0);
  const [showComparison, setShowComparison] = useState(mode === "full" || adaptiveProfile.level >= 2);
  const [showMemoryCards, setShowMemoryCards] = useState(true);
  const [activeStudioSubtab, setActiveStudioSubtab] = useState<
    "animator" | "debugger" | "experiment" | "compare"
  >("animator");

  // Predict the Output Gate state (never auto-revealed)
  const [selectedPredIdx, setSelectedPredIdx] = useState<number | null>(null);
  const [predSubmitting, setPredSubmitting] = useState(false);
  const [predFeedback, setPredFeedback] = useState<{
    isCorrect: boolean;
    actualOutputLabel?: string;
    explanation: string;
    simplerFallback?: string;
    evidenceAwarded?: boolean;
  } | null>(null);
  const [revealedWithoutCredit, setRevealedWithoutCredit] = useState(false);

  // Detect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const listener = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.("change", listener);
    return () => mq.removeEventListener?.("change", listener);
  }, []);

  // Reset per-lesson studio state when switching topics/skills
  useEffect(() => {
    setFrameIdx(0);
    setPlaying(false);
    setDebugIdx(0);
    setSelectedPredIdx(null);
    setPredFeedback(null);
    setRevealedWithoutCredit(false);
    setSpeed(adaptiveProfile.defaultSpeedMultiplier || 1);
  }, [bundle.skillSlug, bundle.lessonSlug, adaptiveProfile.defaultSpeedMultiplier]);

  const totalFrames = bundle.animationFrames.length;
  const activeFrame: ConceptAnimationFrame | undefined =
    bundle.animationFrames[Math.min(frameIdx, Math.max(0, totalFrames - 1))];

  const totalDebugFrames = bundle.debuggerFrames.length;
  const activeDebugFrame =
    bundle.debuggerFrames[Math.min(debugIdx, Math.max(0, totalDebugFrames - 1))];

  // Animation playback interval (respects reduced motion)
  useEffect(() => {
    if (!playing || reducedMotion || totalFrames <= 1) return;
    const intervalMs = Math.max(450, Math.round(1600 / speed));
    const timer = window.setInterval(() => {
      setFrameIdx((prev) => {
        if (prev + 1 >= totalFrames) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [playing, reducedMotion, speed, totalFrames]);

  const handleSubmitPrediction = async () => {
    if (selectedPredIdx === null || predSubmitting) return;
    setPredSubmitting(true);
    try {
      const res = await fetch("/api/skills/v2/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_prediction",
          candidateId,
          skillSlug: bundle.skillSlug,
          lessonSlug: bundle.lessonSlug,
          selectedIndex: selectedPredIdx,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPredFeedback({
          isCorrect: false,
          explanation: data?.error || "Could not verify prediction.",
          simplerFallback:
            lang === "hinglish"
              ? bundle.prediction.simplerFallbackHinglish
              : bundle.prediction.simplerFallbackEn,
        });
        return;
      }

      const isCorrect = Boolean(data.isCorrect);
      setPredFeedback({
        isCorrect,
        actualOutputLabel: data.actualOutputLabel,
        explanation:
          lang === "hinglish"
            ? data.explanationHinglish || bundle.prediction.explanationHinglish
            : data.explanationEn || bundle.prediction.explanationEn,
        simplerFallback: isCorrect
          ? undefined
          : lang === "hinglish"
          ? data.simplerFallbackHinglish || bundle.prediction.simplerFallbackHinglish
          : data.simplerFallbackEn || bundle.prediction.simplerFallbackEn,
        evidenceAwarded: Boolean(data.evidenceAwarded),
      });
      onPredictionRecorded?.({
        isCorrect,
        evidenceAwarded: Boolean(data.evidenceAwarded),
      });
    } finally {
      setPredSubmitting(false);
    }
  };

  const renderAnimator = () => (
    <div className="rounded-xl border border-[#DDD6FE] bg-white p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#6D28D9] flex items-center gap-1.5">
            <Play className="w-3.5 h-3.5" /> Interactive Concept Animation · Step {frameIdx + 1} of{" "}
            {Math.max(1, totalFrames)}
          </div>
          <div className="text-sm font-extrabold text-[#162A43] mt-0.5">
            {activeFrame?.title || bundle.subjectLabel}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {reducedMotion && (
            <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
              Reduced Motion · Manual Step
            </span>
          )}
          <div className="inline-flex items-center rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] p-0.5 text-[10px] font-bold">
            {SPEED_OPTIONS.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeed(sp)}
                className={`px-2 py-1 rounded-md transition ${
                  speed === sp
                    ? "bg-[#7C3AED] text-white"
                    : "text-[#526074] hover:text-[#162A43]"
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Transport Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setFrameIdx((i) => Math.max(0, i - 1));
          }}
          disabled={frameIdx === 0}
          className="px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-bold text-[#162A43] disabled:opacity-40 inline-flex items-center gap-1"
        >
          <SkipBack className="w-3.5 h-3.5" /> Prev
        </button>

        {!reducedMotion && (
          <button
            type="button"
            onClick={() => {
              if (frameIdx + 1 >= totalFrames && !playing) {
                setFrameIdx(0);
              }
              setPlaying((p) => !p);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] inline-flex items-center gap-1.5"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? "Pause" : frameIdx + 1 >= totalFrames ? "Replay" : "Play"}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setFrameIdx((i) => Math.min(totalFrames - 1, i + 1));
          }}
          disabled={frameIdx + 1 >= totalFrames}
          className="px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-bold text-[#162A43] disabled:opacity-40 inline-flex items-center gap-1"
        >
          Next <SkipForward className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setFrameIdx(0);
          }}
          className="px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-white text-xs font-bold text-[#526074] hover:text-[#162A43] inline-flex items-center gap-1"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Restart
        </button>

        <div className="ml-auto flex items-center gap-1">
          {bundle.animationFrames.map((f, idx) => (
            <button
              key={f.stepIndex}
              type="button"
              onClick={() => {
                setPlaying(false);
                setFrameIdx(idx);
              }}
              aria-label={`Step ${idx + 1}: ${f.title}`}
              className={`h-2 rounded-full transition-all ${
                idx === frameIdx
                  ? "w-6 bg-[#7C3AED]"
                  : idx < frameIdx
                  ? "w-2.5 bg-[#C4B5FD]"
                  : "w-2.5 bg-[#E4E1DA]"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Caption synced to selected language + adaptive depth */}
      <div className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] text-xs text-[#162A43]">
        {lang === "hinglish" ? activeFrame?.captionHinglish : activeFrame?.captionEn}
      </div>

      {/* Visual Nodes Grid + Optional Synchronized Code Line */}
      <div
        className={`grid gap-3 ${
          activeFrame?.codeLines && activeFrame.codeLines.length > 0
            ? "lg:grid-cols-12"
            : "grid-cols-1"
        }`}
      >
        <div
          className={`${
            activeFrame?.codeLines && activeFrame.codeLines.length > 0 ? "lg:col-span-7" : ""
          } grid sm:grid-cols-2 gap-2.5`}
        >
          {activeFrame?.nodes.map((node) => {
            const isHighlighted =
              activeFrame.highlightedNodeIds.includes(node.id) || node.highlight === "active";
            const styleClass =
              node.highlight === "error"
                ? "border-rose-300 bg-rose-50 text-rose-900"
                : node.highlight === "changed"
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : isHighlighted
                ? "border-[#7C3AED] bg-[#F5F3FF] text-[#162A43] ring-1 ring-[#C4B5FD]"
                : "border-[#E4E1DA] bg-white text-[#162A43]";
            return (
              <div
                key={node.id}
                className={`p-2.5 rounded-lg border transition-all ${styleClass}`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  <span>{node.label}</span>
                  {node.zone && (
                    <span className="px-1.5 py-0.5 rounded bg-white/80 border border-black/10 text-[#526074]">
                      {node.zone}
                    </span>
                  )}
                </div>
                <div className="text-xs font-extrabold font-mono mt-1 break-words">{node.value}</div>
                {node.pointerTargetId && (
                  <div className="text-[10px] text-[#6D28D9] font-semibold mt-1 inline-flex items-center gap-1">
                    <ArrowRight className="w-3 h-3" /> Points to: {node.pointerTargetId}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {activeFrame?.codeLines && activeFrame.codeLines.length > 0 && (
          <div className="lg:col-span-5 rounded-lg bg-[#0F172A] text-slate-100 p-2.5 font-mono text-[11px] space-y-1 overflow-x-auto">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-1">
              Active Execution Line
            </div>
            {activeFrame.codeLines.map((line, i) => {
              const ln = i + 1;
              const isActive = activeFrame.activeCodeLine === ln;
              return (
                <div
                  key={ln}
                  className={`px-2 py-0.5 rounded flex items-center gap-2 ${
                    isActive ? "bg-[#7C3AED]/40 text-white border-l-2 border-[#A78BFA]" : "text-slate-300"
                  }`}
                >
                  <span className="w-4 text-right text-slate-500 select-none">{ln}</span>
                  <span className="whitespace-pre">{line}</span>
                </div>
              );
            })}
            {activeFrame.outputSoFar && (
              <div className="mt-2 pt-2 border-t border-slate-700 text-emerald-300 text-[10px]">
                <strong>State / Output:</strong> {activeFrame.outputSoFar}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const renderDebugger = () => (
    <div className="rounded-xl border border-[#E4E1DA] bg-white p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#162A43] flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-[#7C3AED]" /> Step-by-Step Execution & Visual Debugger
          </div>
          <p className="text-[11px] text-[#64748B]">
            Inspect active lines, stack frames, heap references, and state transitions one step at a time.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#FAF9F6] border border-[#E4E1DA] text-[#526074]">
          {activeDebugFrame?.isConceptualSimulation
            ? "Conceptual Trace Simulation (Run Sandbox for live runtime)"
            : "Verified Trace"}
        </span>
      </div>

      {activeDebugFrame && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDebugIdx((i) => Math.max(0, i - 1))}
              disabled={debugIdx === 0}
              className="px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-bold disabled:opacity-40 inline-flex items-center gap-1"
            >
              <SkipBack className="w-3.5 h-3.5" /> Step Back
            </button>
            <button
              type="button"
              onClick={() => setDebugIdx((i) => Math.min(totalDebugFrames - 1, i + 1))}
              disabled={debugIdx + 1 >= totalDebugFrames}
              className="px-3 py-1.5 rounded-lg bg-[#7C3AED] text-white text-xs font-bold disabled:opacity-40 inline-flex items-center gap-1"
            >
              Step Into <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDebugIdx(0)}
              className="px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-white text-xs font-bold text-[#526074]"
            >
              Reset Trace
            </button>
            <span className="ml-auto text-[11px] font-bold text-[#64748B]">
              Frame {debugIdx + 1} / {totalDebugFrames}
            </span>
          </div>

          <div className="grid lg:grid-cols-12 gap-3">
            <div className="lg:col-span-6 rounded-lg bg-[#0F172A] text-slate-100 p-3 font-mono text-[11px] space-y-1.5 overflow-x-auto">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                Breakpoint Line {activeDebugFrame.lineNumber}
              </div>
              {bundle.debuggerFrames.map((df, idx) => {
                const isCurrent = idx === debugIdx;
                return (
                  <button
                    key={`${df.step}-${df.lineNumber}`}
                    type="button"
                    onClick={() => setDebugIdx(idx)}
                    className={`w-full text-left px-2 py-1 rounded flex items-center gap-2 transition ${
                      isCurrent
                        ? "bg-[#7C3AED]/45 text-white border-l-2 border-[#A78BFA]"
                        : "text-slate-300 hover:bg-slate-800/70"
                    }`}
                  >
                    <span className="w-5 text-slate-400 shrink-0">L{df.lineNumber}</span>
                    <span className="truncate">{df.codeLine}</span>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-6 space-y-2.5 text-xs">
              <div className="p-2.5 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA]">
                <div className="text-[10px] font-bold uppercase text-[#64748B]">Stack Frame</div>
                <div className="font-mono font-bold text-[#162A43] mt-0.5">
                  {activeDebugFrame.stackFrame}
                </div>
                {activeDebugFrame.heapSummary && (
                  <div className="text-[11px] text-[#526074] mt-1">
                    <strong>Heap / Context:</strong> {activeDebugFrame.heapSummary}
                  </div>
                )}
              </div>

              <div className="p-2.5 rounded-lg bg-white border border-[#E4E1DA]">
                <div className="text-[10px] font-bold uppercase text-[#64748B] mb-1.5">
                  Variables & State Snapshot
                </div>
                <div className="grid sm:grid-cols-2 gap-1.5">
                  {Object.entries(activeDebugFrame.variables).map(([k, v]) => (
                    <div
                      key={k}
                      className="px-2 py-1 rounded bg-[#F5F3FF] border border-[#DDD6FE] font-mono text-[11px] flex items-center justify-between gap-2"
                    >
                      <span className="font-bold text-[#6D28D9]">{k}</span>
                      <span className="text-[#162A43] truncate">{v}</span>
                    </div>
                  ))}
                </div>
              </div>

              {activeDebugFrame.stdout && (
                <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 font-mono text-[11px] text-emerald-900">
                  <strong>Trace Output:</strong> {activeDebugFrame.stdout}
                </div>
              )}

              <div className="p-2.5 rounded-lg bg-[#F8F7FF] border border-[#E9D5FF] text-[11px] text-[#162A43]">
                {lang === "hinglish"
                  ? activeDebugFrame.explanationHinglish
                  : activeDebugFrame.explanationEn}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );

  const renderComparison = () =>
    bundle.comparison ? (
      <div className="rounded-xl border border-[#E4E1DA] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#162A43] flex items-center gap-1.5">
            <GitCompare className="w-3.5 h-3.5 text-[#7C3AED]" /> Before vs After Comparison ·{" "}
            {bundle.comparison.title}
          </div>
          {mode === "compact" && (
            <button
              type="button"
              onClick={() => setShowComparison((s) => !s)}
              className="text-[11px] font-bold text-[#6D28D9] hover:underline"
            >
              {showComparison ? "Hide Comparison" : "Show Before/After"}
            </button>
          )}
        </div>

        {showComparison && (
          <div className="space-y-3">
            <div className="grid md:grid-cols-2 gap-3">
              <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#162A43]">
                    {bundle.comparison.leftLabel}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    {bundle.comparison.leftBadge}
                  </span>
                </div>
                <pre className="p-2.5 rounded-lg bg-[#0F172A] text-slate-100 font-mono text-[11px] overflow-x-auto">
                  {bundle.comparison.leftCode}
                </pre>
                <div className="text-[11px] text-amber-900 font-medium">
                  <strong>Outcome:</strong> {bundle.comparison.leftOutcome}
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#162A43]">
                    {bundle.comparison.rightLabel}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {bundle.comparison.rightBadge}
                  </span>
                </div>
                <pre className="p-2.5 rounded-lg bg-[#0F172A] text-slate-100 font-mono text-[11px] overflow-x-auto">
                  {bundle.comparison.rightCode}
                </pre>
                <div className="text-[11px] text-emerald-900 font-medium">
                  <strong>Outcome:</strong> {bundle.comparison.rightOutcome}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5 text-[11px]">
              <div className="p-2.5 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA]">
                <strong className="text-[#162A43]">What Changed:</strong>{" "}
                <span className="text-[#526074]">{bundle.comparison.whatChanged}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA]">
                <strong className="text-[#162A43]">Why It Matters:</strong>{" "}
                <span className="text-[#526074]">{bundle.comparison.whyChanged}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-[#E4E1DA]">
                <strong className="text-[#162A43]">When to Use Left vs Right:</strong>{" "}
                <span className="text-[#526074]">
                  {bundle.comparison.whenToUseLeft} | {bundle.comparison.whenToUseRight}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#F8F7FF] border border-[#E9D5FF]">
                <strong className="text-[#6D28D9]">Interview Takeaway:</strong>{" "}
                <span className="text-[#162A43]">{bundle.comparison.interviewTakeaway}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    ) : null;

  const renderMemoryCards = () => (
    <div className="rounded-xl border border-[#E4E1DA] bg-white p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#162A43] flex items-center gap-1.5">
            <BookmarkCheck className="w-3.5 h-3.5 text-[#7C3AED]" /> Visual Memory Cards (
            {bundle.memoryCards.length})
          </div>
          <div className="text-[10px] text-[#64748B]">
            Quick active-recall summary · Reviewing cards counts toward Recall only, never Verified Mastery.
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowMemoryCards((s) => !s)}
          className="text-[11px] font-bold text-[#6D28D9] hover:underline"
        >
          {showMemoryCards ? "Collapse Cards" : "Expand Cards"}
        </button>
      </div>

      {showMemoryCards && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {bundle.memoryCards.map((card) => (
            <div
              key={card.id}
              className="p-3 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] space-y-1.5 flex flex-col justify-between"
            >
              <div className="space-y-1">
                <span className="inline-block px-2 py-0.5 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-[10px] font-bold">
                  {card.tag}
                </span>
                <div className="text-xs font-extrabold text-[#162A43]">{card.title}</div>
                <p className="text-[11px] text-[#334155] leading-relaxed">{card.summary}</p>
              </div>
              <div className="pt-1.5 border-t border-[#E4E1DA] font-mono text-[10px] text-[#6D28D9]">
                {card.visualCue}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderPredictionGate = () => (
    <div className="rounded-xl border border-[#DDD6FE] bg-[#F8F7FF] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#6D28D9] flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5" /> Predict the Output Before Revealing
          </div>
          <p className="text-xs font-bold text-[#162A43] mt-0.5">
            {lang === "hinglish" ? bundle.prediction.promptHinglish : bundle.prediction.promptEn}
          </p>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-white border border-[#DDD6FE] text-[10px] font-bold text-[#6D28D9]">
          Server-Verified Tier 2 Understanding Check
        </span>
      </div>

      <pre className="p-3 rounded-lg bg-[#0F172A] text-slate-100 font-mono text-[11px] overflow-x-auto">
        {bundle.prediction.codeOrScenario}
      </pre>

      <div className="grid sm:grid-cols-2 gap-2">
        {bundle.prediction.options.map((opt, idx) => {
          const isPicked = selectedPredIdx === idx;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => {
                setSelectedPredIdx(idx);
                setPredFeedback(null);
              }}
              className={`p-2.5 rounded-lg border text-left text-xs font-medium transition ${
                isPicked
                  ? "border-[#7C3AED] bg-white text-[#162A43] ring-1 ring-[#7C3AED]"
                  : "border-[#E4E1DA] bg-white/80 text-[#334155] hover:border-[#C4B5FD]"
              }`}
            >
              <span className="font-extrabold text-[#6D28D9] mr-1.5">
                {String.fromCharCode(65 + idx)}.
              </span>
              {opt}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleSubmitPrediction}
          disabled={selectedPredIdx === null || predSubmitting}
          className="px-3.5 py-2 rounded-lg bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] disabled:opacity-40 inline-flex items-center gap-1.5"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          {predSubmitting ? "Verifying Prediction..." : "Lock Prediction & Check Output"}
        </button>

        {!predFeedback && (
          <button
            type="button"
            onClick={() => setRevealedWithoutCredit((v) => !v)}
            className="px-3 py-2 rounded-lg border border-[#E4E1DA] bg-white text-[11px] font-semibold text-[#526074] hover:text-[#162A43] inline-flex items-center gap-1"
          >
            <Eye className="w-3.5 h-3.5" />
            {revealedWithoutCredit ? "Hide Hint" : "Reveal Explanation (No Tier 2 Credit)"}
          </button>
        )}
      </div>

      {revealedWithoutCredit && !predFeedback && (
        <div className="p-3 rounded-lg bg-white border border-[#E4E1DA] text-xs text-[#334155]">
          <strong>Guided Explanation:</strong>{" "}
          {lang === "hinglish"
            ? bundle.prediction.simplerFallbackHinglish
            : bundle.prediction.simplerFallbackEn}
        </div>
      )}

      {predFeedback && (
        <div
          className={`p-3 rounded-lg border text-xs space-y-1.5 ${
            predFeedback.isCorrect
              ? "bg-emerald-50 border-emerald-200 text-emerald-950"
              : "bg-amber-50 border-amber-200 text-amber-950"
          }`}
        >
          <div className="font-extrabold flex items-center gap-1.5">
            {predFeedback.isCorrect ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Verified Prediction!{" "}
                {predFeedback.evidenceAwarded ? "(Tier 2 Evidence Recorded)" : ""}
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-600" /> Not quite — Actual:{" "}
                {predFeedback.actualOutputLabel || "See explanation below"}
              </>
            )}
          </div>
          <p>{predFeedback.explanation}</p>
          {predFeedback.simplerFallback && (
            <div className="p-2 rounded bg-white/90 border border-amber-200 text-[11px] text-[#162A43]">
              <strong>Adaptive Simpler Analogy:</strong> {predFeedback.simplerFallback}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Adaptive Level Banner + Studio Switcher */}
      <div className="rounded-xl border border-[#DDD6FE] bg-gradient-to-r from-[#FAF9F6] to-[#F8F7FF] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-[#7C3AED] text-white text-[10px] font-extrabold">
              {adaptiveProfile.shortLabel}
            </span>
            <span className="text-xs font-extrabold text-[#162A43]">
              {adaptiveProfile.label} · {bundle.subjectLabel}
            </span>
          </div>
          <p className="text-[11px] text-[#526074]">{adaptiveProfile.recommendedAction}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === "compact" && onOpenFullVisualize && (
            <button
              type="button"
              onClick={onOpenFullVisualize}
              className="px-3 py-1.5 rounded-lg bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" /> Open Full Visual & Run Studio
            </button>
          )}
          {onOpenPracticeSandbox && (
            <button
              type="button"
              onClick={onOpenPracticeSandbox}
              className="px-3 py-1.5 rounded-lg border border-[#DDD6FE] bg-white text-[#6D28D9] text-xs font-bold hover:bg-[#F5F3FF] inline-flex items-center gap-1.5"
            >
              <Code2 className="w-3.5 h-3.5" /> Open Practice Runner
            </button>
          )}
        </div>
      </div>

      {mode === "full" && (
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA]">
          {[
            { id: "animator" as const, label: "Concept Animation", icon: Play },
            { id: "debugger" as const, label: "Step Visual Debugger", icon: Cpu },
            { id: "experiment" as const, label: "Try It Visually", icon: Sliders },
            { id: "compare" as const, label: "Before vs After", icon: GitCompare },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeStudioSubtab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveStudioSubtab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition ${
                  active
                    ? "bg-[#7C3AED] text-white"
                    : "text-[#526074] hover:bg-white hover:text-[#162A43]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Content sections based on compact vs full mode */}
      {mode === "compact" ? (
        <>
          {renderAnimator()}
          {renderComparison()}
          {renderPredictionGate()}
          {renderMemoryCards()}
        </>
      ) : (
        <>
          {activeStudioSubtab === "animator" && renderAnimator()}
          {activeStudioSubtab === "debugger" && renderDebugger()}
          {activeStudioSubtab === "experiment" && (
            <InteractiveSubjectExperiment bundle={bundle} lang={lang} />
          )}
          {activeStudioSubtab === "compare" && renderComparison()}

          {/* Always keep Experiment + Prediction Gate + Memory Cards directly accessible below */}
          {activeStudioSubtab !== "experiment" && (
            <InteractiveSubjectExperiment bundle={bundle} lang={lang} />
          )}
          {renderPredictionGate()}
          {renderMemoryCards()}
        </>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* IMPROVEMENT 4: SUBJECT-SPECIFIC "TRY IT VISUALLY" INTERACTIVE EXPERIMENTS  */
/* -------------------------------------------------------------------------- */

function InteractiveSubjectExperiment({
  bundle,
  lang,
}: {
  bundle: SkillVisualBundle;
  lang: LessonLanguage;
}) {
  const kind: ExperimentAdapterKind = bundle.experiment.kind;

  // Python references state
  const [pyMode, setPyMode] = useState<"alias" | "copy" | "rebind">("alias");
  const [pyListA, setPyListA] = useState<number[]>([1, 2]);
  const [pyListB, setPyListB] = useState<number[]>([1, 2]);

  // HTML DOM builder state
  const [htmlParentTag, setHtmlParentTag] = useState<"main" | "section" | "article">("main");
  const [htmlChildren, setHtmlChildren] = useState<string[]>(["<h1>Profile</h1>", "<p>Bio</p>"]);

  // CSS Box + Flex state
  const [cssPad, setCssPad] = useState(16);
  const [cssBorder, setCssBorder] = useState(2);
  const [cssMargin, setCssMargin] = useState(12);
  const [cssJustify, setCssJustify] = useState<"flex-start" | "center" | "space-between">("space-between");

  // JS Event Loop state
  const [jsStack, setJsStack] = useState<string[]>(["main()"]);
  const [jsMicro, setJsMicro] = useState<string[]>(["Promise.then(cb)"]);
  const [jsMacro, setJsMacro] = useState<string[]>(["setTimeout(0)"]);
  const [jsLogs, setJsLogs] = useState<string[]>([]);

  // React state immutability
  const [reactMutationMode, setReactMutationMode] = useState<"immutable" | "mutate">("immutable");
  const [reactItems, setReactItems] = useState<string[]>(["A", "B"]);
  const [reactRenderCount, setReactRenderCount] = useState(1);
  const [reactStatus, setReactStatus] = useState("Initial render complete.");

  // Binary search state
  const bsArray = useMemo(() => [3, 7, 11, 15, 19, 24, 31, 42], []);
  const [bsTarget, setBsTarget] = useState(24);
  const [bsLeft, setBsLeft] = useState(0);
  const [bsRight, setBsRight] = useState(7);
  const bsMid = Math.floor((bsLeft + bsRight) / 2);

  // SQL JOIN + filter state
  const [sqlJoinType, setSqlJoinType] = useState<"INNER" | "LEFT">("INNER");
  const [sqlMinAmount, setSqlMinAmount] = useState(0);

  // OS Round-Robin state
  const [osQuantum, setOsQuantum] = useState(2);
  const [osRemaining, setOsRemaining] = useState<Record<string, number>>({ P1: 4, P2: 3, P3: 2 });
  const [osTickLog, setOsTickLog] = useState<string[]>([]);

  // ML Train/Val Regularization state
  const [mlLambda, setMlLambda] = useState(3);

  // System Design lifecycle state
  const [sdCacheEnabled, setSdCacheEnabled] = useState(true);
  const [sdReplicaEnabled, setSdReplicaEnabled] = useState(true);
  const [sdPrimaryDown, setSdPrimaryDown] = useState(false);
  const [sdActionLog, setSdActionLog] = useState("Ready: Click Simulate Read or Write.");

  // Spoken rhythm state
  const [spokenPause, setSpokenPause] = useState(true);
  const [spokenEmphasis, setSpokenEmphasis] = useState(true);

  // Behavioral STAR state
  const [behMode, setBehMode] = useState<"vague" | "evidence">("evidence");

  // Generic contract flow state
  const [genericCase, setGenericCase] = useState<"valid" | "empty" | "malformed">("valid");

  return (
    <div className="rounded-xl border border-[#DDD6FE] bg-white p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#6D28D9] flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5" /> Try It Visually · {bundle.experiment.title}
          </div>
          <p className="text-xs text-[#526074] mt-0.5">
            {lang === "hinglish" ? bundle.experiment.subtitleHinglish : bundle.experiment.subtitleEn}
          </p>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-[#FAF9F6] border border-[#E4E1DA] text-[10px] font-bold text-[#526074]">
          Adapter: {kind.replace(/_/g, " ")}
        </span>
      </div>

      {kind === "python_references" && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {(["alias", "copy", "rebind"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setPyMode(m);
                  setPyListA([1, 2]);
                  setPyListB([1, 2]);
                }}
                className={`px-3 py-1.5 rounded-lg font-bold border ${
                  pyMode === m
                    ? "bg-[#7C3AED] text-white border-[#7C3AED]"
                    : "bg-[#FAF9F6] text-[#162A43] border-[#E4E1DA]"
                }`}
              >
                {m === "alias" ? "b = a (Alias)" : m === "copy" ? "b = a.copy()" : "b = [10, 20] (Rebind)"}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                const nextVal = pyListA.length + 1;
                const nextA = [...pyListA, nextVal];
                setPyListA(nextA);
                if (pyMode === "alias") {
                  setPyListB(nextA);
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
            >
              Mutate a.append({pyListA.length + 1})
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 font-mono">
            <div className="p-3 rounded-lg bg-[#F5F3FF] border border-[#DDD6FE]">
              <div className="text-[10px] uppercase text-[#6D28D9] font-bold">
                a (id: 0x1040) · {pyMode === "alias" ? "Shared with b" : "Independent"}
              </div>
              <div className="text-sm font-extrabold text-[#162A43] mt-1">
                [{pyListA.join(", ")}]
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA]">
              <div className="text-[10px] uppercase text-[#64748B] font-bold">
                b (id: {pyMode === "alias" ? "0x1040" : "0x2088"})
              </div>
              <div className="text-sm font-extrabold text-[#162A43] mt-1">
                [{(pyMode === "rebind" ? [10, 20] : pyListB).join(", ")}]
              </div>
            </div>
          </div>
        </div>
      )}

      {kind === "html_dom_builder" && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {(["main", "section", "article"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setHtmlParentTag(t)}
                className={`px-2.5 py-1 rounded-lg font-mono font-bold border ${
                  htmlParentTag === t
                    ? "bg-[#7C3AED] text-white border-[#7C3AED]"
                    : "bg-[#FAF9F6] border-[#E4E1DA]"
                }`}
              >
                &lt;{t}&gt;
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                setHtmlChildren((c) => [...c, `<button>Action ${c.length}</button>`].slice(0, 5))
              }
              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
            >
              + Append Child
            </button>
            <button
              type="button"
              onClick={() => setHtmlChildren(["<h1>Profile</h1>", "<p>Bio</p>"])}
              className="px-2.5 py-1 rounded-lg border border-[#E4E1DA] text-[#526074] font-bold"
            >
              Reset Tree
            </button>
          </div>
          <div className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] font-mono space-y-1">
            <div className="font-bold text-[#6D28D9]">&lt;{htmlParentTag}&gt; (Parent Node)</div>
            <div className="pl-4 border-l-2 border-[#C4B5FD] space-y-1">
              {htmlChildren.map((ch, i) => (
                <div key={`${ch}-${i}`} className="text-[#162A43]">
                  ├─ {ch}
                </div>
              ))}
            </div>
            <div className="font-bold text-[#6D28D9]">&lt;/{htmlParentTag}&gt;</div>
          </div>
        </div>
      )}

      {kind === "css_box_flexbox" && (
        <div className="space-y-3 text-xs">
          <div className="grid sm:grid-cols-3 gap-2">
            <label className="block space-y-1">
              <span className="font-bold text-[#526074]">Padding: {cssPad}px</span>
              <input
                type="range"
                min={4}
                max={32}
                value={cssPad}
                onChange={(e) => setCssPad(Number(e.target.value))}
                className="w-full accent-[#7C3AED]"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-bold text-[#526074]">Border: {cssBorder}px</span>
              <input
                type="range"
                min={1}
                max={10}
                value={cssBorder}
                onChange={(e) => setCssBorder(Number(e.target.value))}
                className="w-full accent-[#7C3AED]"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-bold text-[#526074]">Margin: {cssMargin}px</span>
              <input
                type="range"
                min={0}
                max={24}
                value={cssMargin}
                onChange={(e) => setCssMargin(Number(e.target.value))}
                className="w-full accent-[#7C3AED]"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#526074]">justify-content:</span>
            {(["flex-start", "center", "space-between"] as const).map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => setCssJustify(j)}
                className={`px-2.5 py-1 rounded-lg font-mono font-bold border ${
                  cssJustify === j
                    ? "bg-[#7C3AED] text-white border-[#7C3AED]"
                    : "bg-[#FAF9F6] border-[#E4E1DA]"
                }`}
              >
                {j}
              </button>
            ))}
          </div>
          <div
            className="rounded-lg border border-dashed border-[#C4B5FD] bg-[#FAF9F6] p-2 flex"
            style={{ justifyContent: cssJustify }}
          >
            {[1, 2].map((n) => (
              <div
                key={n}
                className="bg-amber-100/60 border border-amber-300 rounded"
                style={{ padding: `${cssMargin}px` }}
              >
                <div
                  className="bg-[#F5F3FF] text-[#162A43] font-mono font-bold rounded"
                  style={{ padding: `${cssPad}px`, border: `${cssBorder}px solid #7C3AED` }}
                >
                  Item {n}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {kind === "js_event_loop" && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (jsStack.length > 0) {
                  const top = jsStack[0];
                  setJsStack((s) => s.slice(1));
                  setJsLogs((l) => [...l, `Sync: ${top}`]);
                } else if (jsMicro.length > 0) {
                  const m = jsMicro[0];
                  setJsMicro((q) => q.slice(1));
                  setJsLogs((l) => [...l, `Microtask: ${m}`]);
                } else if (jsMacro.length > 0) {
                  const ma = jsMacro[0];
                  setJsMacro((q) => q.slice(1));
                  setJsLogs((l) => [...l, `Macrotask: ${ma}`]);
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-[#7C3AED] text-white font-bold"
            >
              Tick Event Loop →
            </button>
            <button
              type="button"
              onClick={() => setJsMicro((q) => [...q, `Promise#${q.length + 1}`])}
              className="px-2.5 py-1.5 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9] font-bold"
            >
              + Microtask
            </button>
            <button
              type="button"
              onClick={() => setJsMacro((q) => [...q, `Timer#${q.length + 1}`])}
              className="px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] font-bold"
            >
              + setTimeout
            </button>
            <button
              type="button"
              onClick={() => {
                setJsStack(["main()"]);
                setJsMicro(["Promise.then(cb)"]);
                setJsMacro(["setTimeout(0)"]);
                setJsLogs([]);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] text-[#526074] font-bold"
            >
              Reset
            </button>
          </div>
          <div className="grid sm:grid-cols-3 gap-2 font-mono">
            <div className="p-2.5 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA]">
              <div className="text-[10px] font-bold text-[#64748B]">CALL STACK (LIFO)</div>
              <div className="mt-1 text-[#162A43]">{jsStack.join(", ") || "empty"}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#F5F3FF] border border-[#DDD6FE]">
              <div className="text-[10px] font-bold text-[#6D28D9]">MICROTASK QUEUE (First!)</div>
              <div className="mt-1 text-[#162A43]">{jsMicro.join(", ") || "empty"}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
              <div className="text-[10px] font-bold text-amber-800">TASK QUEUE (After)</div>
              <div className="mt-1 text-[#162A43]">{jsMacro.join(", ") || "empty"}</div>
            </div>
          </div>
          {jsLogs.length > 0 && (
            <div className="p-2.5 rounded-lg bg-[#0F172A] text-emerald-300 font-mono text-[11px]">
              Console Output: {jsLogs.join("  →  ")}
            </div>
          )}
        </div>
      )}

      {kind === "react_state_tree" && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {(["immutable", "mutate"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setReactMutationMode(m)}
                className={`px-3 py-1.5 rounded-lg font-bold border ${
                  reactMutationMode === m
                    ? "bg-[#7C3AED] text-white border-[#7C3AED]"
                    : "bg-[#FAF9F6] border-[#E4E1DA]"
                }`}
              >
                {m === "immutable" ? "Immutable [...prev, item]" : "Direct Mutation items.push()"}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                const nextChar = String.fromCharCode(65 + reactItems.length);
                if (reactMutationMode === "immutable") {
                  setReactItems((prev) => [...prev, nextChar]);
                  setReactRenderCount((c) => c + 1);
                  setReactStatus("New array reference created (Object.is === false) → UI re-rendered!");
                } else {
                  setReactStatus(
                    "Same array reference kept (Object.is === true) → React skipped re-render!"
                  );
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
            >
              Trigger State Update
            </button>
          </div>
          <div className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] space-y-1 font-mono">
            <div>
              <strong>Rendered Count:</strong> {reactRenderCount} · <strong>Items:</strong> [
              {reactItems.join(", ")}]
            </div>
            <div className="text-[11px] text-[#6D28D9]">{reactStatus}</div>
          </div>
        </div>
      )}

      {kind === "binary_search_array" && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#526074]">Target:</span>
            {[7, 15, 24, 42].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setBsTarget(t);
                  setBsLeft(0);
                  setBsRight(bsArray.length - 1);
                }}
                className={`px-2.5 py-1 rounded font-mono font-bold border ${
                  bsTarget === t
                    ? "bg-[#7C3AED] text-white border-[#7C3AED]"
                    : "bg-[#FAF9F6] border-[#E4E1DA]"
                }`}
              >
                {t}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                if (bsLeft > bsRight) return;
                if (bsArray[bsMid] < bsTarget) setBsLeft(bsMid + 1);
                else if (bsArray[bsMid] > bsTarget) setBsRight(bsMid - 1);
              }}
              disabled={bsArray[bsMid] === bsTarget || bsLeft > bsRight}
              className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold disabled:opacity-40"
            >
              Check Mid (arr[{bsMid}] = {bsArray[bsMid]})
            </button>
            <button
              type="button"
              onClick={() => {
                setBsLeft(0);
                setBsRight(bsArray.length - 1);
              }}
              className="px-2.5 py-1 rounded border border-[#E4E1DA] font-bold text-[#526074]"
            >
              Reset
            </button>
          </div>
          <div className="flex flex-wrap gap-2 font-mono">
            {bsArray.map((val, idx) => {
              const inWindow = idx >= bsLeft && idx <= bsRight;
              const isMid = idx === bsMid && inWindow;
              return (
                <div
                  key={val}
                  className={`px-3 py-2 rounded-lg border text-center min-w-[48px] ${
                    isMid
                      ? val === bsTarget
                        ? "bg-emerald-100 border-emerald-500 text-emerald-950 font-extrabold"
                        : "bg-[#F5F3FF] border-[#7C3AED] text-[#6D28D9] font-extrabold"
                      : inWindow
                      ? "bg-white border-[#E4E1DA] text-[#162A43]"
                      : "bg-slate-100 border-slate-200 text-slate-400 opacity-50"
                  }`}
                >
                  <div>{val}</div>
                  <div className="text-[9px]">
                    {idx === bsLeft ? "L" : ""}
                    {idx === bsMid ? " M" : ""}
                    {idx === bsRight ? " R" : ""}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {kind === "sql_join_filter" && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {(["INNER", "LEFT"] as const).map((jt) => (
              <button
                key={jt}
                type="button"
                onClick={() => setSqlJoinType(jt)}
                className={`px-3 py-1.5 rounded-lg font-mono font-bold border ${
                  sqlJoinType === jt
                    ? "bg-[#7C3AED] text-white border-[#7C3AED]"
                    : "bg-[#FAF9F6] border-[#E4E1DA]"
                }`}
              >
                {jt} JOIN
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSqlMinAmount((a) => (a === 0 ? 200 : 0))}
              className={`px-3 py-1.5 rounded-lg font-mono font-bold border ${
                sqlMinAmount > 0
                  ? "bg-amber-100 border-amber-400 text-amber-900"
                  : "bg-white border-[#E4E1DA]"
              }`}
            >
              {sqlMinAmount > 0 ? "WHERE amount >= 200 (Active!)" : "Add WHERE amount >= 200"}
            </button>
          </div>
          <div className="p-2.5 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] font-mono space-y-1">
            <div className="text-[11px] font-bold text-[#6D28D9]">
              Result Set ({sqlJoinType} JOIN {sqlMinAmount > 0 ? "+ WHERE filter" : ""})
            </div>
            {[
              { user: "Asha", amount: 350 },
              ...(sqlJoinType === "LEFT" && sqlMinAmount === 0
                ? [{ user: "Rohan", amount: null as number | null }]
                : []),
            ].map((row) => (
              <div key={row.user} className="text-[#162A43]">
                {row.user} | order_amount: {row.amount ?? "NULL (preserved by LEFT JOIN)"}
              </div>
            ))}
          </div>
        </div>
      )}

      {kind === "os_scheduler" && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 font-bold text-[#526074]">
              Quantum: {osQuantum}ms
              <input
                type="range"
                min={1}
                max={4}
                value={osQuantum}
                onChange={(e) => setOsQuantum(Number(e.target.value))}
                className="accent-[#7C3AED]"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                const nextPid = Object.keys(osRemaining).find((k) => osRemaining[k] > 0);
                if (!nextPid) return;
                const slice = Math.min(osQuantum, osRemaining[nextPid]);
                setOsRemaining((r) => ({ ...r, [nextPid]: r[nextPid] - slice }));
                setOsTickLog((l) => [...l, `${nextPid}(${slice}ms)`]);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#7C3AED] text-white font-bold"
            >
              Dispatch Next CPU Slice
            </button>
            <button
              type="button"
              onClick={() => {
                setOsRemaining({ P1: 4, P2: 3, P3: 2 });
                setOsTickLog([]);
              }}
              className="px-2.5 py-1.5 rounded border border-[#E4E1DA] font-bold text-[#526074]"
            >
              Reset Queue
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono">
            {Object.entries(osRemaining).map(([pid, rem]) => (
              <div key={pid} className="p-2 rounded bg-[#FAF9F6] border border-[#E4E1DA]">
                <strong>{pid}</strong>: {rem}ms left
              </div>
            ))}
          </div>
          {osTickLog.length > 0 && (
            <div className="p-2 rounded bg-[#0F172A] text-emerald-300 font-mono text-[11px]">
              Gantt Timeline: {osTickLog.join(" → ")}
            </div>
          )}
        </div>
      )}

      {kind === "ml_train_regularization" && (
        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="font-bold text-[#526074]">
              Regularization Penalty (lambda): {mlLambda}
            </span>
            <input
              type="range"
              min={0}
              max={8}
              value={mlLambda}
              onChange={(e) => setMlLambda(Number(e.target.value))}
              className="w-full accent-[#7C3AED]"
            />
          </label>
          <div className="grid sm:grid-cols-3 gap-2 font-mono">
            <div className="p-2.5 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA]">
              <div className="text-[10px] text-[#64748B]">TRAIN LOSS</div>
              <div className="font-extrabold text-[#162A43]">{(0.06 + mlLambda * 0.04).toFixed(2)}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#F5F3FF] border border-[#DDD6FE]">
              <div className="text-[10px] text-[#6D28D9]">VALIDATION LOSS</div>
              <div className="font-extrabold text-[#162A43]">
                {(mlLambda < 2 ? 0.34 - mlLambda * 0.08 : mlLambda <= 5 ? 0.14 : 0.28 + (mlLambda - 5) * 0.04).toFixed(2)}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-[#E4E1DA]">
              <div className="text-[10px] text-[#64748B]">REGIME</div>
              <div className="font-extrabold text-[#6D28D9]">
                {mlLambda < 2 ? "Overfitting" : mlLambda <= 5 ? "Balanced Fit ✓" : "Underfitting"}
              </div>
            </div>
          </div>
        </div>
      )}

      {kind === "system_design_lifecycle" && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSdCacheEnabled((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg font-bold border ${
                sdCacheEnabled ? "bg-emerald-50 border-emerald-300 text-emerald-900" : "bg-white border-[#E4E1DA]"
              }`}
            >
              Cache: {sdCacheEnabled ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              onClick={() => setSdReplicaEnabled((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg font-bold border ${
                sdReplicaEnabled ? "bg-emerald-50 border-emerald-300 text-emerald-900" : "bg-white border-[#E4E1DA]"
              }`}
            >
              Read Replica: {sdReplicaEnabled ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              onClick={() => setSdPrimaryDown((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg font-bold border ${
                sdPrimaryDown ? "bg-rose-50 border-rose-300 text-rose-900" : "bg-white border-[#E4E1DA]"
              }`}
            >
              {sdPrimaryDown ? "Primary DB: DEGRADED" : "Inject Primary Failure"}
            </button>
            <button
              type="button"
              onClick={() =>
                setSdActionLog(
                  sdCacheEnabled
                    ? "READ HIT: Served from Redis Cache in 4ms (0 DB load)."
                    : sdReplicaEnabled
                    ? "CACHE MISS: Routed to Read Replica in 22ms."
                    : sdPrimaryDown
                    ? "FAIL: Cache OFF + Primary Down → Request timed out!"
                    : "CACHE MISS: Hit Primary DB in 45ms."
                )
              }
              className="px-3 py-1.5 rounded-lg bg-[#7C3AED] text-white font-bold"
            >
              Simulate Read Request
            </button>
          </div>
          <div className="p-2.5 rounded-lg bg-[#0F172A] text-emerald-300 font-mono text-[11px]">
            {sdActionLog}
          </div>
        </div>
      )}

      {kind === "spoken_rhythm" && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSpokenPause((v) => !v)}
              className={`px-3 py-1.5 rounded-lg font-bold border ${
                spokenPause ? "bg-[#7C3AED] text-white border-[#7C3AED]" : "bg-white border-[#E4E1DA]"
              }`}
            >
              Pause Markers (|): {spokenPause ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              onClick={() => setSpokenEmphasis((v) => !v)}
              className={`px-3 py-1.5 rounded-lg font-bold border ${
                spokenEmphasis ? "bg-[#7C3AED] text-white border-[#7C3AED]" : "bg-white border-[#E4E1DA]"
              }`}
            >
              Key Stress Emphasis: {spokenEmphasis ? "ON" : "OFF"}
            </button>
          </div>
          <div className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] font-medium text-[#162A43]">
            {spokenPause ? "In production, | " : "In production "}
            we {spokenEmphasis ? <strong className="text-[#6D28D9]">REDUCED latency</strong> : "reduced latency"}
            {spokenPause ? " | by forty percent." : " by forty percent."}
          </div>
        </div>
      )}

      {kind === "behavioral_decision" && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {(["vague", "evidence"] as const).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBehMode(b)}
                className={`px-3 py-1.5 rounded-lg font-bold border ${
                  behMode === b
                    ? "bg-[#7C3AED] text-white border-[#7C3AED]"
                    : "bg-[#FAF9F6] border-[#E4E1DA]"
                }`}
              >
                {b === "vague" ? "Vague Claim Branch" : "STAR + Measured Ownership"}
              </button>
            ))}
          </div>
          <div className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] text-[#162A43]">
            {behMode === "vague"
              ? "Interviewer Follow-up: 'What exact action did YOU own, and how did you measure success?'"
              : "Interviewer Score: High Signal — Clear Situation, Owned Trade-off, and Quantified Result."}
          </div>
        </div>
      )}

      {kind === "generic_contract_flow" && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {(["valid", "empty", "malformed"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setGenericCase(c)}
                className={`px-3 py-1.5 rounded-lg font-bold border ${
                  genericCase === c
                    ? "bg-[#7C3AED] text-white border-[#7C3AED]"
                    : "bg-[#FAF9F6] border-[#E4E1DA]"
                }`}
              >
                {c === "valid"
                  ? "Valid Payload"
                  : c === "empty"
                  ? "Empty Boundary"
                  : "Malformed / Null"}
              </button>
            ))}
          </div>
          <div className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] font-mono text-[11px] text-[#162A43]">
            {genericCase === "valid"
              ? `Input Guard PASS → Core Logic Executed → Deterministic Result Verified for ${bundle.subjectLabel}`
              : genericCase === "empty"
              ? "Input Guard CATCH → Empty boundary detected → Safe zero-value / structured error returned."
              : "Input Guard REJECT → Invalid type/null blocked early before corrupting downstream state."}
          </div>
        </div>
      )}

      {bundle.experiment.limitationNote && (
        <div className="text-[11px] text-[#64748B] flex items-center gap-1.5 pt-1 border-t border-[#E4E1DA]">
          <Layers className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
          <span>{bundle.experiment.limitationNote}</span>
        </div>
      )}
    </div>
  );
}
