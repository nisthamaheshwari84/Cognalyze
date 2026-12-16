"use client";

import React, { useState } from "react";
import { AlertTriangle, Bug, CheckCircle2, Compass, Eye, HelpCircle, Lightbulb, Target } from "lucide-react";
import { StructuredDiagnosticExplanation } from "@/lib/skills/v2/question-bank-types";

interface Props {
  diagnostic: StructuredDiagnosticExplanation;
  submissionId?: string;
  correlationId?: string;
}

export default function ErrorDiagnosticCard({ diagnostic, submissionId, correlationId }: Props) {
  const [unlockedHint, setUnlockedHint] = useState(0);
  const [showFullGuide, setShowFullGuide] = useState(false);

  const loc = diagnostic.whereItHappened;
  const locLabel = loc.line
    ? `${loc.file} · Line ${loc.line}${loc.column ? `, Col ${loc.column}` : ""}`
    : `${loc.file} (Location unavailable)`;

  return (
    <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/70 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-extrabold text-[#9A3412] inline-flex items-center gap-1.5">
          <Bug className="w-4 h-4 text-amber-700" />
          Diagnostic · {diagnostic.errorCategory.replace(/_/g, " ").toUpperCase()}
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-mono text-amber-900">
          <span className="px-2 py-0.5 rounded bg-white border border-amber-200 font-bold">{locLabel}</span>
          {submissionId && (
            <span className="px-1.5 py-0.5 rounded bg-white/80 border border-amber-200" title={`Correlation: ${correlationId || submissionId}`}>
              {submissionId}
            </span>
          )}
        </div>
      </div>

      {loc.limitationNote && (
        <div className="text-[11px] text-amber-800 bg-white/70 border border-amber-200 rounded-lg px-2.5 py-1.5">
          Note: {loc.limitationNote}
        </div>
      )}

      {/* 7-Part Beginner-Friendly Diagnosis */}
      <div className="grid sm:grid-cols-2 gap-2 text-[11px]">
        <div className="p-2.5 rounded-lg bg-white border border-amber-100 space-y-0.5">
          <div className="font-extrabold text-[#162A43]">1. What Went Wrong</div>
          <div className="text-[#334155]">{diagnostic.whatWentWrong}</div>
        </div>
        <div className="p-2.5 rounded-lg bg-white border border-amber-100 space-y-0.5">
          <div className="font-extrabold text-[#162A43]">2. Where It Happened</div>
          <div className="text-[#334155] font-mono">{locLabel}</div>
          <div className="text-[10px] text-[#64748B]">Precision: {loc.locationPrecision.replace(/_/g, " ")}</div>
        </div>
        <div className="p-2.5 rounded-lg bg-white border border-amber-100 space-y-0.5">
          <div className="font-extrabold text-[#162A43]">3. Why It Happened</div>
          <div className="text-[#334155]">{diagnostic.whyItHappened}</div>
        </div>
        <div className="p-2.5 rounded-lg bg-white border border-amber-100 space-y-0.5">
          <div className="font-extrabold text-[#162A43]">4 & 5. Expected vs Actual</div>
          <div className="text-emerald-800">
            <strong>Expected:</strong> {diagnostic.whatWasExpected}
          </div>
          <div className="text-rose-800">
            <strong>Actual:</strong> {diagnostic.whatActuallyHappened}
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-white border border-amber-100 space-y-0.5">
          <div className="font-extrabold text-[#162A43] inline-flex items-center gap-1">
            <Target className="w-3 h-3 text-[#7C3AED]" /> 6. Related Concept
          </div>
          <div className="text-[#6D28D9] font-semibold">{diagnostic.relatedConcept}</div>
        </div>
        <div className="p-2.5 rounded-lg bg-white border border-amber-100 space-y-0.5">
          <div className="font-extrabold text-[#162A43] inline-flex items-center gap-1">
            <Compass className="w-3 h-3 text-[#7C3AED]" /> 7. What To Inspect Next
          </div>
          <div className="text-[#334155]">{diagnostic.whatToInspectNext}</div>
        </div>
      </div>

      {/* Progressive Hints 1-3 + Optional Full Explanation */}
      <div className="pt-1 border-t border-amber-200 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold text-[#162A43] inline-flex items-center gap-1">
            <Lightbulb className="w-3.5 h-3.5 text-[#7C3AED]" /> Progressive Debug Hints
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[1, 2, 3].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setUnlockedHint((prev) => Math.max(prev, lvl))}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                  unlockedHint >= lvl
                    ? "bg-[#7C3AED] text-white border-[#7C3AED]"
                    : "bg-white text-[#6D28D9] border-[#DDD6FE]"
                }`}
              >
                Hint {lvl}: {lvl === 1 ? "Concept" : lvl === 2 ? "Operation" : "Fix"}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowFullGuide((s) => !s)}
              className="px-2 py-0.5 rounded-md text-[10px] font-bold border border-[#E4E1DA] bg-white text-[#526074] inline-flex items-center gap-1"
            >
              <Eye className="w-3 h-3" /> {showFullGuide ? "Hide Guide" : "Full Explanation"}
            </button>
          </div>
        </div>

        {unlockedHint > 0 && (
          <div className="space-y-1">
            {diagnostic.progressiveHints.slice(0, unlockedHint).map((hintText, idx) => (
              <div
                key={idx}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DDD6FE] text-[11px] text-[#162A43]"
              >
                <strong className="text-[#6D28D9]">Hint {idx + 1}:</strong> {hintText}
              </div>
            ))}
          </div>
        )}

        {showFullGuide && (
          <div className="p-2.5 rounded-lg bg-[#F5F3FF] border border-[#DDD6FE] text-[11px] text-[#162A43]">
            <strong>Debugging Strategy:</strong> Compare lines marked in the editor against{" "}
            <span className="font-mono">{diagnostic.whatWasExpected}</span>. Start with input validation, then confirm return type invariants cleanly.
          </div>
        )}
      </div>
    </div>
  );
}
