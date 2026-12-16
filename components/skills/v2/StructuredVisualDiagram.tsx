"use client";

import React from "react";
import { DryRunTraceStep } from "@/lib/skills/v2/types";

interface FlowchartNode {
  id: string;
  label: string;
  type: "start" | "process" | "decision" | "end";
  branchLabel?: string;
}

interface SyntaxCallout {
  token: string;
  label: string;
  tone?: "purple" | "blue" | "emerald" | "amber";
}

interface Props {
  flowchartSteps?: FlowchartNode[];
  visualDiagramAscii?: string;
  dryRunTrace?: DryRunTraceStep[];
  syntaxCallouts?: SyntaxCallout[];
  htmlDomRows?: Array<{ tag: string; depth: number; detail: string }>;
}

const CALLOUT_TONES: Record<string, string> = {
  purple: "bg-[#F5F3FF] border-[#DDD6FE] text-[#6D28D9]",
  blue: "bg-[#EFF4FE] border-[#C7D7FE] text-[#1D4ED8]",
  emerald: "bg-[#EAF4EE] border-[#BBF7D0] text-[#15803D]",
  amber: "bg-[#FEF3C7] border-[#FDE68A] text-[#B45309]",
};

export function SyntaxCalloutBar({ callouts }: { callouts: SyntaxCallout[] }) {
  if (!callouts || callouts.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5 pt-2">
      {callouts.map((c, idx) => (
        <div
          key={idx}
          className={`px-2.5 py-1 rounded-lg border text-[11px] flex items-center gap-1.5 ${
            CALLOUT_TONES[c.tone || "purple"] || CALLOUT_TONES.purple
          }`}
        >
          <code className="font-mono font-extrabold">{c.token}</code>
          <span className="opacity-80">→</span>
          <span className="font-semibold">{c.label}</span>
        </div>
      ))}
    </div>
  );
}

export default function StructuredVisualDiagram({
  flowchartSteps,
  visualDiagramAscii,
  dryRunTrace,
  htmlDomRows,
}: Props) {
  return (
    <div className="space-y-4">
      {/* Structured Flowchart Visualization */}
      {flowchartSteps && flowchartSteps.length > 0 && (
        <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] space-y-2.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#6D28D9]">
            Visual Execution Flow
          </div>
          <div className="flex flex-col items-center gap-1.5 py-1">
            {flowchartSteps.map((node, i) => (
              <React.Fragment key={node.id}>
                <div
                  className={`px-4 py-2 text-xs font-bold text-center border shadow-xs max-w-xs w-full ${
                    node.type === "start" || node.type === "end"
                      ? "rounded-full bg-[#F5F3FF] border-[#C4B5FD] text-[#5B21B6]"
                      : node.type === "decision"
                      ? "rounded-xl bg-[#FEF3C7] border-[#F59E0B]/50 text-[#92400E]"
                      : "rounded-xl bg-[#EAF4EE] border-[#86EFAC] text-[#166534]"
                  }`}
                >
                  <div>{node.label}</div>
                  {node.branchLabel && (
                    <div className="text-[10px] font-semibold opacity-80 mt-0.5">
                      {node.branchLabel}
                    </div>
                  )}
                </div>
                {i < flowchartSteps.length - 1 && (
                  <div className="flex flex-col items-center text-[#7C3AED] text-xs font-bold leading-none">
                    <span>↓</span>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}

      {/* Live Parsed DOM Tree for HTML */}
      {htmlDomRows && htmlDomRows.length > 0 && (
        <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#356AE6]">
            Live DOM Nesting Tree (Synced with Active HTML)
          </div>
          <div className="font-mono text-[11px] space-y-1 bg-white p-3 rounded-lg border border-[#E4E1DA]">
            {htmlDomRows.map((node, idx) => (
              <div
                key={idx}
                style={{ paddingLeft: `${node.depth * 14}px` }}
                className="flex items-center gap-1.5"
              >
                <span className="text-[#94A3B8]">{node.depth > 0 ? "└─" : "●"}</span>
                <span className="text-[#7C3AED] font-bold">&lt;{node.tag}&gt;</span>
                {node.detail && <span className="text-[#64748B] truncate">{node.detail}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step-by-Step Execution State Table */}
      {dryRunTrace && dryRunTrace.length > 0 && (
        <div className="border border-[#E4E1DA] rounded-xl overflow-hidden bg-white">
          <div className="px-3.5 py-2 bg-[#FAF9F6] border-b border-[#E4E1DA] text-[11px] font-extrabold uppercase tracking-wider text-[#162A43]">
            Step-by-Step Execution Trace
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-[#FAF9F6] text-[#64748B] border-b border-[#F0EDE6]">
                <tr>
                  <th className="px-3 py-1.5">Step</th>
                  <th className="px-3 py-1.5">State / Variables</th>
                  <th className="px-3 py-1.5">Action / Output</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDE6] font-mono">
                {dryRunTrace.map((st) => (
                  <tr key={st.step}>
                    <td className="px-3 py-2 font-bold text-[#6D28D9]">{st.step}</td>
                    <td className="px-3 py-2 text-[#356AE6]">
                      {Object.entries(st.variables)
                        .map(([k, v]) => `${k}=${v}`)
                        .join(", ")}
                    </td>
                    <td className="px-3 py-2 text-[#162A43]">
                      {st.lineSummary}
                      {st.output ? ` -> ${st.output}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Fallback Structural ASCII / Architecture Map */}
      {visualDiagramAscii && !flowchartSteps?.length && (
        <pre className="p-4 rounded-xl bg-[#162A43] text-[#E2E8F0] font-mono text-[11px] leading-relaxed overflow-x-auto">
          {visualDiagramAscii}
        </pre>
      )}
    </div>
  );
}
