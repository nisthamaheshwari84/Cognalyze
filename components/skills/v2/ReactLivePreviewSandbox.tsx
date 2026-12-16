"use client";

import React, { useEffect, useState } from "react";
import { RefreshCw, AlertTriangle, Play } from "lucide-react";

interface Props {
  code: string;
}

function buildSandboxHtml(compiledJs: string): string {
  const safeScript = compiledJs.replace(/<\/script>/gi, "<\\/script>");
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #162A43; background: #ffffff; }
  button { padding: 6px 12px; border-radius: 6px; border: 1px solid #cbd5e1; background: #f8fafc; cursor: pointer; font-weight: 600; color: #162A43; }
  button:hover { background: #e2e8f0; }
  input { font-family: inherit; font-size: 13px; }
  #err { color: #b91c1c; background: #fef2f2; border: 1px solid #fecaca; padding: 12px; margin: 12px; border-radius: 8px; font-family: monospace; font-size: 12px; white-space: pre-wrap; }
</style>
</head>
<body>
<div id="root"></div>
<script>
(function() {
  var hooks = [];
  var hookIdx = 0;
  var rootContainer = null;
  var rootComponent = null;
  var pendingEffects = [];

  var React = {
    Fragment: "__FRAGMENT__",
    createElement: function(type, props) {
      var children = [];
      for (var i = 2; i < arguments.length; i++) {
        flattenChildren(arguments[i], children);
      }
      return { type: type, props: props || {}, children: children };
    },
    useState: function(initial) {
      var idx = hookIdx++;
      if (hooks[idx] === undefined) {
        hooks[idx] = typeof initial === "function" ? initial() : initial;
      }
      var setState = function(next) {
        var cur = hooks[idx];
        hooks[idx] = typeof next === "function" ? next(cur) : next;
        scheduleRender();
      };
      return [hooks[idx], setState];
    },
    useMemo: function(factory, deps) {
      var idx = hookIdx++;
      var prev = hooks[idx];
      var changed = !prev || !deps || deps.some(function(d, i) { return !Object.is(d, prev.deps[i]); });
      if (changed) {
        hooks[idx] = { value: factory(), deps: deps || [] };
      }
      return hooks[idx].value;
    },
    useEffect: function(fn, deps) {
      var idx = hookIdx++;
      var prev = hooks[idx];
      var changed = !prev || !deps || deps.some(function(d, i) { return !Object.is(d, prev.deps[i]); });
      if (changed) {
        pendingEffects.push({ idx: idx, fn: fn, deps: deps || [], prevCleanup: prev && prev.cleanup });
      }
    }
  };

  function flattenChildren(child, out) {
    if (child === null || child === undefined || child === false || child === true) return;
    if (Array.isArray(child)) {
      for (var i = 0; i < child.length; i++) flattenChildren(child[i], out);
    } else {
      out.push(child);
    }
  }

  function renderVNode(vnode) {
    if (vnode === null || vnode === undefined || typeof vnode === "boolean") {
      return document.createTextNode("");
    }
    if (typeof vnode === "string" || typeof vnode === "number") {
      return document.createTextNode(String(vnode));
    }
    if (vnode.type === "__FRAGMENT__") {
      var frag = document.createDocumentFragment();
      for (var i = 0; i < vnode.children.length; i++) frag.appendChild(renderVNode(vnode.children[i]));
      return frag;
    }
    if (typeof vnode.type === "function") {
      return renderVNode(vnode.type(Object.assign({}, vnode.props, { children: vnode.children })));
    }
    var el = document.createElement(vnode.type);
    var props = vnode.props || {};
    Object.keys(props).forEach(function(k) {
      var val = props[k];
      if (k === "key" || k === "children") return;
      if (k === "style" && val && typeof val === "object") {
        Object.keys(val).forEach(function(sk) { el.style[sk] = typeof val[sk] === "number" && !["fontWeight","opacity","zIndex","lineHeight"].includes(sk) ? val[sk] + "px" : val[sk]; });
      } else if (k === "className") {
        el.className = val;
      } else if (k === "htmlFor") {
        el.setAttribute("for", val);
      } else if (k === "onChange" && (vnode.type === "input" || vnode.type === "textarea" || vnode.type === "select")) {
        el.addEventListener("input", val);
        el.addEventListener("change", val);
      } else if (k.startsWith("on") && typeof val === "function") {
        el.addEventListener(k.slice(2).toLowerCase(), val);
      } else if (k === "checked") {
        el.checked = Boolean(val);
      } else if (k === "value") {
        el.value = val == null ? "" : String(val);
      } else if (typeof val === "boolean") {
        if (val) el.setAttribute(k, "");
      } else if (val !== undefined && val !== null) {
        el.setAttribute(k, String(val));
      }
    });
    for (var j = 0; j < vnode.children.length; j++) {
      el.appendChild(renderVNode(vnode.children[j]));
    }
    return el;
  }

  var renderQueued = false;
  function scheduleRender() {
    if (renderQueued) return;
    renderQueued = true;
    Promise.resolve().then(function() {
      renderQueued = false;
      doRender();
    });
  }

  function doRender() {
    if (!rootContainer || !rootComponent) return;
    var activeEl = document.activeElement;
    var activeId = activeEl && activeEl.id ? activeEl.id : null;
    var selStart = activeEl && typeof activeEl.selectionStart === "number" ? activeEl.selectionStart : null;

    hookIdx = 0;
    pendingEffects = [];
    try {
      var vnode = React.createElement(rootComponent, null);
      var dom = renderVNode(vnode);
      rootContainer.innerHTML = "";
      rootContainer.appendChild(dom);
      if (activeId) {
        var nextFocus = document.getElementById(activeId);
        if (nextFocus) {
          nextFocus.focus();
          if (selStart !== null && typeof nextFocus.setSelectionRange === "function") {
            try { nextFocus.setSelectionRange(selStart, selStart); } catch(e) {}
          }
        }
      }
      for (var i = 0; i < pendingEffects.length; i++) {
        var ef = pendingEffects[i];
        if (typeof ef.prevCleanup === "function") ef.prevCleanup();
        var cleanup = ef.fn();
        hooks[ef.idx] = { deps: ef.deps, cleanup: cleanup };
      }
    } catch (err) {
      rootContainer.innerHTML = '<div id="err">' + (err && err.stack ? err.stack : String(err)) + '</div>';
    }
  }

  var ReactDOM = {
    createRoot: function(el) {
      rootContainer = el;
      return {
        render: function(vnode) {
          rootComponent = vnode && typeof vnode.type === "function" ? vnode.type : function() { return vnode; };
          doRender();
        }
      };
    }
  };

  window.React = React;
  window.ReactDOM = ReactDOM;

  try {
    ${safeScript}
    if (typeof App !== "function") {
      throw new Error("Define a React component named function App() { ... } to preview.");
    }
    ReactDOM.createRoot(document.getElementById("root")).render(React.createElement(App, null));
  } catch (err) {
    document.getElementById("root").innerHTML = '<div id="err">' + (err && err.message ? err.message : String(err)) + '</div>';
  }
})();
</script>
</body>
</html>`;
}

export default function ReactLivePreviewSandbox({ code }: Props) {
  const [srcDoc, setSrcDoc] = useState<string>("");
  const [compileErrors, setCompileErrors] = useState<string[]>([]);
  const [compiling, setCompiling] = useState(false);

  const compileAndRender = async (source: string) => {
    setCompiling(true);
    try {
      const res = await fetch("/api/skills/v2/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "transpile_jsx", code: source }),
      });
      const json = await res.json();
      if (!json.success) {
        setCompileErrors(json.diagnostics || ["JSX syntax error"]);
      } else {
        setCompileErrors([]);
        setSrcDoc(buildSandboxHtml(json.compiledJs || ""));
      }
    } catch {
      setCompileErrors(["Unable to transpile JSX cleanly."]);
    } finally {
      setCompiling(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      void compileAndRender(code);
    }, 350);
    return () => clearTimeout(timer);
  }, [code]);

  return (
    <div className="border border-[#E4E1DA] rounded-xl overflow-hidden bg-white">
      <div className="px-3.5 py-2 bg-[#FAF9F6] border-b border-[#E4E1DA] flex items-center justify-between text-xs">
        <span className="font-bold text-[#162A43] inline-flex items-center gap-1.5">
          <Play className="w-3.5 h-3.5 text-[#7C3AED]" />
          Isolated Browser Preview Sandbox (`sandbox=&quot;allow-scripts&quot;`)
        </span>
        <button
          type="button"
          onClick={() => void compileAndRender(code)}
          className="px-2.5 py-1 rounded border border-[#E4E1DA] bg-white text-[11px] font-bold text-[#356AE6] inline-flex items-center gap-1 hover:bg-[#EFF4FE]"
        >
          <RefreshCw className={`w-3 h-3 ${compiling ? "animate-spin" : ""}`} /> Re-render
        </button>
      </div>

      {compileErrors.length > 0 ? (
        <div className="p-4 bg-red-50 text-red-800 text-xs font-mono space-y-1">
          <div className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" /> JSX Compilation Diagnostics
          </div>
          {compileErrors.map((err, i) => (
            <div key={i}>{err}</div>
          ))}
        </div>
      ) : (
        <iframe
          title="Cognalyze Live React Preview"
          sandbox="allow-scripts"
          srcDoc={srcDoc}
          className="w-full h-64 bg-white border-0"
        />
      )}
    </div>
  );
}
