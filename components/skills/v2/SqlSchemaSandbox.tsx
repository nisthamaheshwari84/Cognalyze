"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Database,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Table2,
  AlertTriangle,
} from "lucide-react";

interface Props {
  skillSlug: string;
  candidateId: string;
  query: string;
  onChangeQuery: (val: string) => void;
  onReset: () => void;
  onVerifySolution?: () => void;
  submittingVerify?: boolean;
  editorMode: "split" | "wide" | "fullscreen";
  onChangeEditorMode: (m: "split" | "wide" | "fullscreen") => void;
}

const SAMPLE_SCHEMA_TABLES = [
  { name: "users", cols: "user_id, email, signup_date, acquisition_channel" },
  { name: "orders", cols: "order_id, user_id, amount_cents, status, created_at" },
  { name: "products", cols: "product_id, category, title, price_cents" },
];

export default function SqlSchemaSandbox({
  skillSlug,
  candidateId,
  query,
  onChangeQuery,
  onReset,
  onVerifySolution,
  submittingVerify,
  editorMode,
  onChangeEditorMode,
}: Props) {
  const [showSchema, setShowSchema] = useState(true);
  const [runningScratch, setRunningScratch] = useState(false);
  const [scratchResult, setScratchResult] = useState<{
    success: boolean;
    verdict: string;
    columns?: string[];
    rows?: Record<string, unknown>[];
  } | null>(null);

  const handleRunQuery = async () => {
    setRunningScratch(true);
    try {
      const res = await fetch("/api/skills/v2/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "run_sql_scratch",
          candidateId: candidateId || undefined,
          skillSlug: skillSlug || "sql",
          code: query,
          datasetId: "ecommerce_analytics",
        }),
      });
      const json = await res.json();
      setScratchResult({
        success: Boolean(json.success),
        verdict: json.verdict || json.error || "Executed",
        columns: Array.isArray(json.columns) ? json.columns : [],
        rows: Array.isArray(json.rows) ? json.rows : [],
      });
    } catch {
      setScratchResult({
        success: false,
        verdict: "Network error running SQL scratchpad.",
      });
    } finally {
      setRunningScratch(false);
    }
  };

  return (
    <div
      className={`bg-white border border-[#E4E1DA] rounded-2xl shadow-sm overflow-hidden flex flex-col ${
        editorMode === "fullscreen" ? "fixed inset-3 z-50 shadow-2xl" : ""
      }`}
    >
      <div className="px-3.5 py-2.5 bg-[#FAF9F6] border-b border-[#E4E1DA] flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-[#162A43] inline-flex items-center gap-1.5">
          <Database className="w-3.5 h-3.5 text-[#7C3AED]" /> SQL Sandbox (SQLite E-Commerce DB)
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowSchema((s) => !s)}
            className="px-2 py-1 rounded-lg border border-[#E4E1DA] bg-white text-[11px] font-bold text-[#475569] inline-flex items-center gap-1"
          >
            <Table2 className="w-3 h-3" /> {showSchema ? "Hide Schema" : "Schema"}
          </button>
          <button
            type="button"
            onClick={onReset}
            className="px-2 py-1 rounded-lg border border-[#E4E1DA] bg-white text-[11px] font-bold text-[#475569] inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
          <button
            type="button"
            onClick={() => void handleRunQuery()}
            disabled={runningScratch}
            className="px-2.5 py-1 rounded-lg bg-[#356AE6] text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
          >
            <Play className="w-3 h-3" /> {runningScratch ? "Running..." : "Run SQL"}
          </button>
          {onVerifySolution && (
            <button
              type="button"
              onClick={onVerifySolution}
              disabled={submittingVerify}
              className="px-2.5 py-1 rounded-lg bg-[#7C3AED] text-white text-[11px] font-bold disabled:opacity-50"
            >
              {submittingVerify ? "Checking..." : "Check Exercise"}
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onChangeEditorMode(editorMode === "fullscreen" ? "split" : "fullscreen")
            }
            className="px-2 py-1 rounded-lg border border-[#E4E1DA] bg-white text-[11px] font-bold text-[#162A43]"
          >
            {editorMode === "fullscreen" ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {showSchema && (
        <div className="px-3.5 py-2 bg-[#FAF9F6]/70 border-b border-[#F0EDE6] grid grid-cols-1 sm:grid-cols-3 gap-2 text-[10px]">
          {SAMPLE_SCHEMA_TABLES.map((t) => (
            <div key={t.name} className="p-2 rounded-lg bg-white border border-[#E4E1DA]">
              <div className="font-mono font-extrabold text-[#6D28D9]">{t.name}</div>
              <div className="font-mono text-[#64748B] truncate" title={t.cols}>
                {t.cols}
              </div>
            </div>
          ))}
        </div>
      )}

      <textarea
        value={query}
        onChange={(e) => onChangeQuery(e.target.value)}
        spellCheck={false}
        className={`w-full p-3.5 bg-[#0F172A] text-slate-100 font-mono text-xs leading-relaxed focus:outline-none ${
          editorMode === "fullscreen" ? "flex-1 min-h-[240px]" : "h-44"
        }`}
      />

      {scratchResult && (
        <div className="border-t border-[#E4E1DA] bg-white max-h-56 overflow-auto">
          <div
            className={`px-3.5 py-2 text-[11px] font-bold flex items-center gap-1.5 border-b border-[#F0EDE6] ${
              scratchResult.success ? "text-emerald-800 bg-emerald-50" : "text-amber-900 bg-amber-50"
            }`}
          >
            {scratchResult.success ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{scratchResult.verdict}</span>
          </div>

          {scratchResult.columns && scratchResult.columns.length > 0 && scratchResult.rows && (
            <div className="cognalyze-table-wrap">
              <table className="w-full min-w-[420px] text-left text-[11px] font-mono">
                <thead className="bg-[#FAF9F6] text-[#475569] border-b border-[#E4E1DA]">
                  <tr>
                    {scratchResult.columns.map((c) => (
                      <th key={c} className="px-3 py-1.5 font-bold">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDE6] text-[#162A43]">
                  {scratchResult.rows.map((r, ri) => (
                    <tr key={ri}>
                      {scratchResult.columns!.map((col) => (
                        <td key={col} className="px-3 py-1.5">
                          {String(r[col] ?? "NULL")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
