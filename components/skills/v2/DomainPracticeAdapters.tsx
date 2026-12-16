"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Bug,
  Cpu,
  ExternalLink,
  Layers,
  Mic,
  MicOff,
  Play,
  Send,
  Shield,
  Sliders,
  Terminal,
} from "lucide-react";
import { SkillDefinition } from "@/lib/skills/v2/types";

interface AdapterProps {
  skill: SkillDefinition;
  codeDraft: string;
  onChangeCode: (nextCode: string) => void;
  lessonTitle: string;
}

export default function DomainPracticeAdapter({
  skill,
  codeDraft,
  onChangeCode,
  lessonTitle,
}: AdapterProps) {
  const mode = skill.practiceMode;
  const domain = skill.domainId;

  // ── 1. SYSTEM DESIGN ARCHITECTURE CANVAS & CAPACITY SIMULATOR ──
  const [archBlocks, setArchBlocks] = useState<string[]>([
    "Load Balancer",
    "Redis Cache",
    "Primary DB",
  ]);
  const [targetRps, setTargetRps] = useState(2500);
  const [cacheHitPct, setCacheHitPct] = useState(80);

  // ── 2. API / AUTH SANDBOX INSPECTOR ──
  const [httpMethod, setHttpMethod] = useState<"GET" | "POST" | "DELETE">("POST");
  const [httpRoute, setHttpRoute] = useState("/api/orders");
  const [authActor, setAuthActor] = useState<"valid_user" | "anonymous" | "other_user_idor">("valid_user");
  const [apiResponsePreview, setApiResponsePreview] = useState<{
    status: number;
    body: string;
  } | null>(null);

  // ── 3. ML / DATA NOTEBOOK CONFIGURATOR ──
  const [trainSplitPct, setTrainSplitPct] = useState(80);
  const [regularizationLambda, setRegularizationLambda] = useState(0.1);

  // ── 4. OS SCHEDULING / CS SIMULATION / TIMED DRILL ──
  const [quantumMs, setQuantumMs] = useState(4);
  const [drillSecondsLeft, setDrillSecondsLeft] = useState<number | null>(null);

  // ── 5. CODE TRACE / DEBUGGING LINE STEPPER ──
  const [traceStepIdx, setTraceStepIdx] = useState(0);

  // ── 6. STRUCTURED VIVA / SPOKEN COMMUNICATION ──
  const [vivaDraft, setVivaDraft] = useState("");
  const [isRecordingViva, setIsRecordingViva] = useState(false);

  const codeLines = useMemo(
    () => codeDraft.split("\n").filter((l) => l.trim().length > 0).slice(0, 10),
    [codeDraft]
  );

  // Compute deterministic architecture capacity readout (back-of-the-envelope formula, never random)
  const originDbRps = useMemo(() => {
    const hasCache = archBlocks.includes("Redis Cache");
    const missRatio = hasCache ? Math.max(0.02, 1 - cacheHitPct / 100) : 1;
    const hasLimiter = archBlocks.includes("Rate Limiter");
    const effectiveIngress = hasLimiter ? Math.min(targetRps, 8000) : targetRps;
    return Math.round(effectiveIngress * missRatio);
  }, [archBlocks, cacheHitPct, targetRps]);

  if (mode === "architecture_canvas") {
    const availableNodes = [
      "Rate Limiter",
      "Load Balancer",
      "Redis Cache",
      "Async Queue",
      "Primary DB",
      "Read Replica",
    ];
    const toggleNode = (node: string) => {
      setArchBlocks((prev) =>
        prev.includes(node) ? prev.filter((x) => x !== node) : [...prev, node]
      );
    };

    return (
      <div className="bg-white border border-[#DDD6FE] rounded-2xl p-3.5 shadow-sm space-y-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-extrabold text-[#162A43] inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#7C3AED]" /> System Architecture Canvas
          </span>
          {skill.legacyRoute && (
            <Link
              href={skill.legacyRoute}
              className="text-[11px] font-bold text-[#356AE6] inline-flex items-center gap-1 hover:underline"
            >
              Full Arena <ExternalLink className="w-3 h-3" />
            </Link>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {availableNodes.map((node) => {
            const active = archBlocks.includes(node);
            return (
              <button
                key={node}
                type="button"
                onClick={() => toggleNode(node)}
                className={`px-2 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                  active
                    ? "bg-[#7C3AED] text-white border-[#6D28D9]"
                    : "bg-[#FAF9F6] text-[#526074] border-[#E4E1DA]"
                }`}
              >
                {active ? "✓ " : "+ "} {node}
              </button>
            );
          })}
        </div>

        {/* Live Topology Pipeline */}
        <div className="p-2.5 rounded-xl bg-[#F5F3FF]/60 border border-[#DDD6FE] flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-[#162A43]">
          <span className="px-2 py-0.5 rounded bg-white border border-[#E4E1DA]">Client</span>
          {archBlocks.map((b) => (
            <React.Fragment key={b}>
              <ArrowRight className="w-3 h-3 text-[#7C3AED]" />
              <span className="px-2 py-0.5 rounded bg-white border border-[#C4B5FD] text-[#6D28D9]">
                {b}
              </span>
            </React.Fragment>
          ))}
        </div>

        {/* Deterministic Capacity Controls */}
        <div className="grid grid-cols-2 gap-2.5 bg-[#FAF9F6] p-2.5 rounded-xl border border-[#E4E1DA]">
          <label className="space-y-1">
            <div className="flex justify-between text-[10px] font-bold text-[#64748B]">
              <span>Ingress RPS</span>
              <span className="text-[#162A43]">{targetRps} req/s</span>
            </div>
            <input
              type="range"
              min={200}
              max={12000}
              step={200}
              value={targetRps}
              onChange={(e) => setTargetRps(Number(e.target.value))}
              className="w-full accent-[#7C3AED]"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-[10px] font-bold text-[#64748B]">
              <span>Cache Hit Ratio</span>
              <span className="text-[#162A43]">{cacheHitPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={98}
              step={2}
              value={cacheHitPct}
              onChange={(e) => setCacheHitPct(Number(e.target.value))}
              className="w-full accent-[#7C3AED]"
            />
          </label>
        </div>

        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono">
          <span>Estimated DB Read Load:</span>
          <strong className={originDbRps > 2000 ? "text-amber-400" : "text-emerald-400"}>
            {originDbRps} queries/sec {originDbRps > 2000 ? "(Add Replica/Cache)" : "(Healthy)"}
          </strong>
        </div>
      </div>
    );
  }

  if (mode === "api_sandbox") {
    const simulateRequest = () => {
      if (authActor === "anonymous") {
        setApiResponsePreview({
          status: 401,
          body: JSON.stringify({ error: "UNAUTHORIZED", message: "Missing verified session token." }, null, 2),
        });
      } else if (authActor === "other_user_idor") {
        setApiResponsePreview({
          status: 403,
          body: JSON.stringify({ error: "FORBIDDEN", message: "BOLA/IDOR guard blocked cross-user access." }, null, 2),
        });
      } else {
        setApiResponsePreview({
          status: httpMethod === "POST" ? 201 : 200,
          body: JSON.stringify(
            {
              ok: true,
              method: httpMethod,
              route: httpRoute,
              verifiedActor: "student_session_owner",
            },
            null,
            2
          ),
        });
      }
    };

    return (
      <div className="bg-white border border-[#DDD6FE] rounded-2xl p-3.5 shadow-sm space-y-2.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-extrabold text-[#162A43] inline-flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-[#7C3AED]" /> Interactive API & Auth Boundary Tester
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <select
            value={httpMethod}
            onChange={(e) => setHttpMethod(e.target.value as "GET" | "POST" | "DELETE")}
            className="px-2 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] font-bold"
          >
            <option value="GET">GET</option>
            <option value="POST">POST</option>
            <option value="DELETE">DELETE</option>
          </select>
          <input
            type="text"
            value={httpRoute}
            onChange={(e) => setHttpRoute(e.target.value)}
            className="col-span-2 px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] font-mono text-[11px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={authActor}
            onChange={(e) =>
              setAuthActor(e.target.value as "valid_user" | "anonymous" | "other_user_idor")
            }
            className="flex-1 px-2 py-1.5 rounded-lg border border-[#E4E1DA] bg-white text-[11px] font-semibold"
          >
            <option value="valid_user">Actor: Verified Session Owner</option>
            <option value="anonymous">Actor: Unauthenticated (No Cookie)</option>
            <option value="other_user_idor">Actor: Cross-User IDOR Attempt</option>
          </select>
          <button
            type="button"
            onClick={simulateRequest}
            className="px-3 py-1.5 rounded-lg bg-[#7C3AED] text-white font-bold inline-flex items-center gap-1 hover:bg-[#6D28D9]"
          >
            <Send className="w-3 h-3" /> Send Request
          </button>
        </div>

        {apiResponsePreview && (
          <pre className="p-2.5 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto">
            {`HTTP ${apiResponsePreview.status}\n${apiResponsePreview.body}`}
          </pre>
        )}
      </div>
    );
  }

  if (mode === "ml_notebook") {
    const testPct = 100 - trainSplitPct;
    const leakageWarning = trainSplitPct >= 95;
    return (
      <div className="bg-white border border-[#DDD6FE] rounded-2xl p-3.5 shadow-sm space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-extrabold text-[#162A43] inline-flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-[#7C3AED]" /> Interactive Notebook Lab Parameters
          </span>
          <Link
            href="/student/skills/ai-data"
            className="text-[11px] font-bold text-[#356AE6] inline-flex items-center gap-1 hover:underline"
          >
            AI & Data Studio <ExternalLink className="w-3 h-3" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2.5 bg-[#FAF9F6] p-2.5 rounded-xl border border-[#E4E1DA]">
          <label className="space-y-1">
            <div className="flex justify-between text-[10px] font-bold text-[#64748B]">
              <span>Train / Val Split</span>
              <span className="text-[#162A43]">{trainSplitPct}% / {testPct}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={98}
              step={2}
              value={trainSplitPct}
              onChange={(e) => setTrainSplitPct(Number(e.target.value))}
              className="w-full accent-[#7C3AED]"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-[10px] font-bold text-[#64748B]">
              <span>Regularization (L2)</span>
              <span className="text-[#162A43]">λ = {regularizationLambda}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={regularizationLambda}
              onChange={(e) => setRegularizationLambda(Number(e.target.value))}
              className="w-full accent-[#7C3AED]"
            />
          </label>
        </div>

        <div
          className={`px-3 py-2 rounded-xl border text-[11px] font-semibold ${
            leakageWarning
              ? "bg-amber-50 border-amber-200 text-amber-900"
              : "bg-emerald-50 border-emerald-200 text-emerald-900"
          }`}
        >
          {leakageWarning
            ? "Warning: Validation split <= 5% creates high variance evaluation noise; keep >= 15–20% held-out validation."
            : `Valid split (${trainSplitPct}/${testPct}) · Fit scalers strictly inside train fold before transforming validation rows.`}
        </div>
      </div>
    );
  }

  if (mode === "interactive_drill") {
    const isCsCore = domain === "dom-c-cs-core" || skill.slug.includes("operating") || skill.slug.includes("network");
    const processes = [
      { id: "P1", burst: 6 },
      { id: "P2", burst: 3 },
      { id: "P3", burst: 4 },
    ];
    const contextSwitchesEst = processes.reduce(
      (acc, p) => acc + Math.max(0, Math.ceil(p.burst / quantumMs) - 1),
      0
    );

    return (
      <div className="bg-white border border-[#DDD6FE] rounded-2xl p-3.5 shadow-sm space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-extrabold text-[#162A43] inline-flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-[#7C3AED]" />{" "}
            {isCsCore ? "OS Round-Robin CPU Simulator" : "Timed Interactive Drill Console"}
          </span>
          {skill.legacyRoute && (
            <Link
              href={skill.legacyRoute}
              className="text-[11px] font-bold text-[#356AE6] inline-flex items-center gap-1 hover:underline"
            >
              Open Arena <ExternalLink className="w-3 h-3" />
            </Link>
          )}
        </div>

        {isCsCore ? (
          <>
            <label className="block bg-[#FAF9F6] p-2.5 rounded-xl border border-[#E4E1DA] space-y-1">
              <div className="flex justify-between text-[11px] font-bold text-[#162A43]">
                <span>CPU Time Quantum (ms)</span>
                <span className="text-[#6D28D9]">{quantumMs} ms</span>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                step={1}
                value={quantumMs}
                onChange={(e) => setQuantumMs(Number(e.target.value))}
                className="w-full accent-[#7C3AED]"
              />
            </label>
            <div className="px-3 py-2 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono">
              Queue [P1:6ms, P2:3ms, P3:4ms] · Preemptions: <strong>{contextSwitchesEst}</strong>
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between gap-2 bg-[#FAF9F6] p-2.5 rounded-xl border border-[#E4E1DA]">
            <span className="text-[11px] text-[#526074]">
              {drillSecondsLeft !== null
                ? `Timed Focus Window: ${drillSecondsLeft}s remaining`
                : `Practice ${lessonTitle} under interview timing constraints.`}
            </span>
            <button
              type="button"
              onClick={() => setDrillSecondsLeft((s) => (s === null ? 90 : s === 0 ? 90 : Math.max(0, s - 15)))}
              className="px-2.5 py-1 rounded-lg bg-[#7C3AED] text-white font-bold inline-flex items-center gap-1 shrink-0"
            >
              <Play className="w-3 h-3" /> {drillSecondsLeft === null ? "Start 90s Sprint" : "-15s Step"}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (mode === "debugging_workspace") {
    const activeLine = codeLines[traceStepIdx % Math.max(1, codeLines.length)] || "// Inspect active snippet";
    return (
      <div className="bg-white border border-[#DDD6FE] rounded-2xl p-3.5 shadow-sm space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-extrabold text-[#162A43] inline-flex items-center gap-1.5">
            <Bug className="w-3.5 h-3.5 text-[#7C3AED]" /> Code Execution Line Tracer
          </span>
          <Link
            href="/student/skills/code-comprehension"
            className="text-[11px] font-bold text-[#356AE6] inline-flex items-center gap-1 hover:underline"
          >
            Code Comprehension Lab <ExternalLink className="w-3 h-3" />
          </Link>
        </div>

        <div className="p-2.5 rounded-xl bg-slate-900 text-emerald-300 font-mono text-[11px] truncate">
          Step {(traceStepIdx % Math.max(1, codeLines.length)) + 1}/{Math.max(1, codeLines.length)}: {activeLine.trim()}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTraceStepIdx((n) => (n + 1) % Math.max(1, codeLines.length))}
            className="px-3 py-1 rounded-lg bg-[#7C3AED] text-white font-bold inline-flex items-center gap-1"
          >
            <Terminal className="w-3 h-3" /> Step Line
          </button>
          <button
            type="button"
            onClick={() => setTraceStepIdx(0)}
            className="px-2.5 py-1 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] font-bold text-[#526074]"
          >
            Reset Trace
          </button>
        </div>
      </div>
    );
  }

  if (mode === "structured_viva") {
    const wordCount = vivaDraft.trim() ? vivaDraft.trim().split(/\s+/).length : 0;

    const handleToggleSpeech = () => {
      const w = window as unknown as {
        SpeechRecognition?: new () => {
          lang: string;
          onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
          onend: () => void;
          start: () => void;
          stop: () => void;
        };
        webkitSpeechRecognition?: new () => {
          lang: string;
          onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
          onend: () => void;
          start: () => void;
          stop: () => void;
        };
      };
      const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
      if (!SR || isRecordingViva) {
        setIsRecordingViva(false);
        return;
      }
      const rec = new SR();
      rec.lang = "en-IN";
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || "";
        if (transcript) {
          const next = `${vivaDraft} ${transcript}`.trim();
          setVivaDraft(next);
          onChangeCode(`// Structured Response (${lessonTitle})\n${next}`);
        }
      };
      rec.onend = () => setIsRecordingViva(false);
      setIsRecordingViva(true);
      rec.start();
    };

    return (
      <div className="bg-white border border-[#DDD6FE] rounded-2xl p-3.5 shadow-sm space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-extrabold text-[#162A43] inline-flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-[#7C3AED]" /> Viva & Spoken STAR Response Coach
          </span>
          {skill.legacyRoute && (
            <Link
              href={skill.legacyRoute}
              className="text-[11px] font-bold text-[#356AE6] inline-flex items-center gap-1 hover:underline"
            >
              Open Arena <ExternalLink className="w-3 h-3" />
            </Link>
          )}
        </div>

        <textarea
          rows={3}
          value={vivaDraft}
          onChange={(e) => {
            setVivaDraft(e.target.value);
            onChangeCode(`// Structured Response (${lessonTitle})\n${e.target.value}`);
          }}
          placeholder="Outline Situation, Task, Your Action, and Verified Outcome..."
          className="w-full p-2.5 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] text-xs"
        />

        <div className="flex items-center justify-between text-[11px]">
          <button
            type="button"
            onClick={handleToggleSpeech}
            className={`px-2.5 py-1 rounded-lg border font-bold inline-flex items-center gap-1 ${
              isRecordingViva
                ? "bg-rose-600 text-white border-rose-700"
                : "bg-white text-[#6D28D9] border-[#E4E1DA]"
            }`}
          >
            {isRecordingViva ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
            {isRecordingViva ? "Listening..." : "Speak Answer"}
          </button>
          <span className="font-semibold text-[#64748B]">
            {wordCount} word{wordCount === 1 ? "" : "s"} captured
          </span>
        </div>
      </div>
    );
  }

  return null;
}
