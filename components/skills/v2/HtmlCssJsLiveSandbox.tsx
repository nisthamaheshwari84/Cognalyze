"use client";

import React, { useEffect, useState } from "react";
import {
  Copy,
  Check,
  Maximize2,
  Minimize2,
  Monitor,
  Play,
  RotateCcw,
  Smartphone,
  Terminal,
} from "lucide-react";

interface Props {
  html: string;
  css: string;
  js: string;
  onChangeHtml: (val: string) => void;
  onChangeCss: (val: string) => void;
  onChangeJs: (val: string) => void;
  onReset: () => void;
  editorMode: "split" | "wide" | "fullscreen";
  onChangeEditorMode: (mode: "split" | "wide" | "fullscreen") => void;
}

function buildLiveHtmlSrcDoc(html: string, css: string, js: string): string {
  const safeCss = css.replace(/<\/style>/gi, "<\\/style>");
  const safeJs = js.replace(/<\/script>/gi, "<\\/script>");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 14px; color: #162A43; line-height: 1.5; }
  a { color: #356AE6; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 10px; text-align: left; }
  ${safeCss}
</style>
</head>
<body>
${html}
<script>
(function() {
  function post(type, text) {
    try { parent.postMessage({ source: "cg-html-sandbox", type: type, text: String(text) }, "*"); } catch(e) {}
  }
  var origLog = console.log;
  console.log = function() {
    var msg = Array.prototype.slice.call(arguments).map(function(a) {
      return typeof a === "object" ? JSON.stringify(a) : String(a);
    }).join(" ");
    post("log", msg);
    if (origLog) origLog.apply(console, arguments);
  };
  window.addEventListener("error", function(ev) {
    post("error", ev.message || "Script error");
  });
  try {
    ${safeJs}
  } catch (err) {
    post("error", err && err.message ? err.message : String(err));
  }
})();
</script>
</body>
</html>`;
}

export default function HtmlCssJsLiveSandbox({
  html,
  css,
  js,
  onChangeHtml,
  onChangeCss,
  onChangeJs,
  onReset,
  editorMode,
  onChangeEditorMode,
}: Props) {
  const [activeCodeTab, setActiveCodeTab] = useState<"html" | "css" | "js">("html");
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [runNonce, setRunNonce] = useState(0);
  const [copied, setCopied] = useState(false);
  const [logs, setLogs] = useState<Array<{ type: "log" | "error"; text: string }>>([]);

  const srcDoc = React.useMemo(
    () => buildLiveHtmlSrcDoc(html, css, js),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [html, css, js, runNonce]
  );

  useEffect(() => {
    const handler = (ev: MessageEvent) => {
      if (ev.data && ev.data.source === "cg-html-sandbox") {
        setLogs((prev) => [...prev.slice(-14), { type: ev.data.type, text: ev.data.text }]);
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, []);

  const currentCode = activeCodeTab === "html" ? html : activeCodeTab === "css" ? css : js;
  const setCurrentCode =
    activeCodeTab === "html" ? onChangeHtml : activeCodeTab === "css" ? onChangeCss : onChangeJs;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div
      className={`bg-white border border-[#E4E1DA] rounded-2xl shadow-sm overflow-hidden flex flex-col ${
        editorMode === "fullscreen" ? "fixed inset-3 z-50 shadow-2xl" : ""
      }`}
    >
      {/* Runner Header */}
      <div className="px-3.5 py-2.5 bg-[#FAF9F6] border-b border-[#E4E1DA] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold text-[#162A43]">&lt;/&gt; Try It Yourself</span>
          <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-lg border border-[#E4E1DA]">
            {(["html", "css", "js"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setActiveCodeTab(t)}
                className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                  activeCodeTab === t
                    ? "bg-[#7C3AED] text-white"
                    : "text-[#64748B] hover:text-[#162A43]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleCopy()}
            title="Copy current code"
            className="p-1.5 rounded-lg border border-[#E4E1DA] bg-white text-[#475569] hover:text-[#162A43]"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setLogs([]);
              onReset();
            }}
            className="px-2 py-1 rounded-lg border border-[#E4E1DA] bg-white text-[11px] font-bold text-[#475569] hover:text-[#162A43] inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
          <button
            type="button"
            onClick={() => {
              setLogs([]);
              setRunNonce((n) => n + 1);
            }}
            className="px-2.5 py-1 rounded-lg bg-[#7C3AED] text-white text-[11px] font-bold inline-flex items-center gap-1 hover:bg-[#6D28D9]"
          >
            Run <Play className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeEditorMode(editorMode === "wide" ? "split" : "wide")
            }
            title="Toggle Wide Editor"
            className={`px-2 py-1 rounded-lg border text-[11px] font-bold ${
              editorMode === "wide"
                ? "bg-[#EFF4FE] border-[#356AE6] text-[#356AE6]"
                : "bg-white border-[#E4E1DA] text-[#475569]"
            }`}
          >
            {editorMode === "wide" ? "Split" : "Wide"}
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeEditorMode(editorMode === "fullscreen" ? "split" : "fullscreen")
            }
            title={editorMode === "fullscreen" ? "Return to Lesson" : "Full-Screen Editor"}
            className="px-2 py-1 rounded-lg border border-[#E4E1DA] bg-white text-[11px] font-bold text-[#162A43] inline-flex items-center gap-1 hover:border-[#7C3AED]"
          >
            {editorMode === "fullscreen" ? (
              <>
                <Minimize2 className="w-3 h-3" /> Return
              </>
            ) : (
              <>
                <Maximize2 className="w-3 h-3" /> Expand
              </>
            )}
          </button>
        </div>
      </div>

      {/* Code + Live Preview Panes */}
      <div
        className={`flex-1 grid ${
          editorMode === "fullscreen" || editorMode === "wide"
            ? "grid-cols-1 lg:grid-cols-2"
            : "grid-cols-1"
        }`}
      >
        <textarea
          value={currentCode}
          onChange={(e) => setCurrentCode(e.target.value)}
          spellCheck={false}
          aria-label={`${activeCodeTab.toUpperCase()} sandbox code editor`}
          className={`w-full p-3.5 bg-[#0F172A] text-slate-100 font-mono text-xs leading-relaxed focus:outline-none resize-none ${
            editorMode === "fullscreen" ? "min-h-[380px] h-full" : "h-48"
          }`}
        />

        <div className="border-t lg:border-t-0 lg:border-l border-[#E4E1DA] flex flex-col bg-[#FAF9F6]">
          <div className="px-3 py-1.5 border-b border-[#E4E1DA] flex items-center justify-between text-[11px] font-bold text-[#475569]">
            <span>Output (Live Preview)</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setViewport("desktop")}
                title="Desktop Viewport"
                className={`p-1 rounded ${viewport === "desktop" ? "bg-white text-[#7C3AED] shadow-sm" : ""}`}
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewport("mobile")}
                title="Mobile Viewport"
                className={`p-1 rounded ${viewport === "mobile" ? "bg-white text-[#7C3AED] shadow-sm" : ""}`}
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="p-2 flex-1 flex justify-center bg-[#FAF9F6] overflow-auto">
            <iframe
              key={runNonce}
              title="HTML Live Preview Output"
              sandbox="allow-scripts"
              srcDoc={srcDoc}
              className={`bg-white border border-[#E4E1DA] rounded-lg transition-all ${
                viewport === "mobile" ? "w-[320px]" : "w-full"
              } ${editorMode === "fullscreen" ? "min-h-[340px] h-full" : "h-44"}`}
            />
          </div>

          {logs.length > 0 && (
            <div className="px-3 py-2 border-t border-[#E4E1DA] bg-white max-h-24 overflow-y-auto space-y-1 font-mono text-[11px]">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[#64748B]">
                <span className="inline-flex items-center gap-1">
                  <Terminal className="w-3 h-3" /> Console
                </span>
                <button type="button" onClick={() => setLogs([])} className="hover:underline">
                  Clear
                </button>
              </div>
              {logs.map((entry, idx) => (
                <div
                  key={idx}
                  className={entry.type === "error" ? "text-red-700 font-semibold" : "text-[#334155]"}
                >
                  {entry.type === "error" ? "✗ " : "> "}
                  {entry.text}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
