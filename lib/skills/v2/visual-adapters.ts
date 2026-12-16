/**
 * lib/skills/v2/visual-adapters.ts
 *
 * Subject-Specific Visualization Adapter Registry + 10 Representative Cross-Domain Pilots:
 * Builds authentic animations, step-debugger traces, before/after comparisons, interactive
 * experiments, 3-5 visual memory cards, and Predict-the-Output challenges matched to each skill.
 */

import { SkillDefinition, SkillLessonPackage } from "./types";
import {
  AdaptiveSkillLevel,
  BeforeAfterComparisonSpec,
  ConceptAnimationFrame,
  ExperimentAdapterKind,
  PredictOutputSpec,
  SkillVisualBundle,
  StepDebuggerFrame,
  VisualMemoryCardSpec,
} from "./visual-types";

function resolveAdapterKind(skill: SkillDefinition): ExperimentAdapterKind {
  const s = skill.slug;
  if (s === "python" || s === "programming-fundamentals") return "python_references";
  if (s === "html" || s === "accessibility") return "html_dom_builder";
  if (s === "css" || s === "responsive-web-design") return "css_box_flexbox";
  if (s === "javascript" || s === "typescript") return "js_event_loop";
  if (s === "react" || s === "nextjs" || s === "gatsby" || s === "state-management") return "react_state_tree";
  if (skill.domainId === "dom-b-dsa" || s.includes("binary-search") || s === "arrays") return "binary_search_array";
  if (skill.domainId === "dom-h-databases" || s.includes("sql") || s.includes("postgres")) return "sql_join_filter";
  if (s === "operating-systems" || s === "linux-fundamentals" || s === "concurrency") return "os_scheduler";
  if (skill.domainId === "dom-j-ai-ml" || skill.domainId === "dom-k-genai" || skill.domainId === "dom-i-data-analytics") {
    return "ml_train_regularization";
  }
  if (skill.domainId === "dom-g-system-design" || s === "computer-networks" || s.includes("architecture")) {
    return "system_design_lifecycle";
  }
  if (s.includes("spoken") || s.includes("english") || s.includes("communication")) return "spoken_rhythm";
  if (skill.domainId === "dom-r-career" || s.includes("behavioral") || s.includes("interview")) {
    return "behavioral_decision";
  }
  return "generic_contract_flow";
}

function buildPilotBundle(
  kind: ExperimentAdapterKind,
  skill: SkillDefinition,
  lesson: SkillLessonPackage,
  level: AdaptiveSkillLevel
): SkillVisualBundle {
  const block = lesson.en;

  if (kind === "python_references") {
    const codeLines = [
      "a = ['py', 'api']",
      "b = a",
      "b.append('sql')",
      "c = a.copy()",
    ];
    return {
      skillSlug: skill.slug,
      lessonSlug: lesson.slug,
      adapterKind: kind,
      subjectLabel: "Python Memory & Reference Model",
      isCodeSkill: true,
      animationFrames: [
        {
          stepIndex: 0,
          title: "Step 1 · Allocate list object",
          captionEn: "`a` binds as a name label pointing to Heap list #101 `['py', 'api']`.",
          captionHinglish: "`a` naam ka label Heap list #101 `['py', 'api']` ko point karta hai.",
          highlightedNodeIds: ["label-a", "heap-101"],
          activeCodeLine: 1,
          codeLines,
          nodes: [
            { id: "label-a", label: "Stack: a", value: "ref -> #101", zone: "stack", highlight: "active", pointerTargetId: "heap-101" },
            { id: "heap-101", label: "Heap List #101", value: "['py', 'api']", zone: "heap", highlight: "active" },
          ],
        },
        {
          stepIndex: 1,
          title: "Step 2 · Alias assignment `b = a`",
          captionEn: "`b` does NOT copy the list — both `a` and `b` point to the exact same Heap list #101.",
          captionHinglish: "`b = a` naya list copy nahi banata — dono labels ek hi #101 object ko point karte hain.",
          highlightedNodeIds: ["label-a", "label-b", "heap-101"],
          activeCodeLine: 2,
          codeLines,
          nodes: [
            { id: "label-a", label: "Stack: a", value: "ref -> #101", zone: "stack", highlight: "idle", pointerTargetId: "heap-101" },
            { id: "label-b", label: "Stack: b", value: "ref -> #101", zone: "stack", highlight: "changed", pointerTargetId: "heap-101" },
            { id: "heap-101", label: "Heap List #101", value: "['py', 'api']", zone: "heap", highlight: "idle" },
          ],
        },
        {
          stepIndex: 2,
          title: "Step 3 · Mutate via `b.append('sql')`",
          captionEn: "In-place mutation modifies Heap #101, so BOTH `a` and `b` now read `['py', 'api', 'sql']`.",
          captionHinglish: "In-place mutation se Heap #101 badalta hai, isliye `a` aur `b` dono mein `'sql'` dikhta hai.",
          highlightedNodeIds: ["label-b", "heap-101"],
          activeCodeLine: 3,
          codeLines,
          nodes: [
            { id: "label-a", label: "Stack: a", value: "ref -> #101", zone: "stack", highlight: "active", pointerTargetId: "heap-101" },
            { id: "label-b", label: "Stack: b", value: "ref -> #101", zone: "stack", highlight: "active", pointerTargetId: "heap-101" },
            { id: "heap-101", label: "Heap List #101", value: "['py', 'api', 'sql']", zone: "heap", highlight: "changed" },
          ],
          outputSoFar: "a == ['py', 'api', 'sql']",
        },
        {
          stepIndex: 3,
          title: "Step 4 · Shallow Copy `c = a.copy()`",
          captionEn: "`a.copy()` allocates a separate outer list #204; outer `.append` on `c` will NOT touch `a`.",
          captionHinglish: "`a.copy()` ek naya Heap list #204 banata hai, toh `c` mein outer changes `a` ko nahi chhedte.",
          highlightedNodeIds: ["label-c", "heap-204"],
          activeCodeLine: 4,
          codeLines,
          nodes: [
            { id: "label-a", label: "Stack: a", value: "ref -> #101", zone: "stack", highlight: "idle", pointerTargetId: "heap-101" },
            { id: "label-c", label: "Stack: c", value: "ref -> #204", zone: "stack", highlight: "changed", pointerTargetId: "heap-204" },
            { id: "heap-101", label: "Heap List #101", value: "['py', 'api', 'sql']", zone: "heap", highlight: "idle" },
            { id: "heap-204", label: "Heap List #204", value: "['py', 'api', 'sql']", zone: "heap", highlight: "changed" },
          ],
          outputSoFar: "id(a) != id(c)",
        },
      ],
      debuggerFrames: [
        { step: 1, lineNumber: 1, codeLine: "a = ['py', 'api']", variables: { a: "list@101['py','api']" }, stackFrame: "<module>", heapSummary: "#101 (refcount=1)", explanationEn: "Binds name `a` to new heap list.", explanationHinglish: "`a` ko heap list #101 se joda.", isConceptualSimulation: true },
        { step: 2, lineNumber: 2, codeLine: "b = a", variables: { a: "list@101", b: "list@101" }, stackFrame: "<module>", heapSummary: "#101 (refcount=2)", explanationEn: "Copies reference only; same id(a) == id(b).", explanationHinglish: "Sirf pointer copy hua; id same hai.", isConceptualSimulation: true },
        { step: 3, lineNumber: 3, codeLine: "b.append('sql')", variables: { a: "['py','api','sql']", b: "['py','api','sql']" }, stackFrame: "<module>", heapSummary: "#101 mutated in-place", stdout: "['py', 'api', 'sql']", explanationEn: "Caller's list `a` changed via alias `b`.", explanationHinglish: "`b` ke zariye `a` bhi update ho gaya.", isConceptualSimulation: true },
      ],
      comparison: {
        title: "Shallow Reference Alias vs Safe Independent Copy",
        leftLabel: "Direct Alias (`b = a`)",
        leftBadge: "Shared Mutation Risk",
        leftCode: "b = a\nb.append('x')\nprint(a) # ['py', 'api', 'x']!",
        leftOutcome: "Caller data silently mutates",
        rightLabel: "Explicit Copy (`list(a)` / `copy.deepcopy`)",
        rightBadge: "Isolated State",
        rightCode: "b = a.copy()\nb.append('x')\nprint(a) # ['py', 'api'] untouched",
        rightOutcome: "Caller data remains intact",
        whatChanged: "Replaced reference aliasing with a dedicated outer/deep heap allocation.",
        whyChanged: "Prevents unexpected cross-function side effects when mutating inputs.",
        whenToUseLeft: "When an in-place O(1)-space algorithm explicitly documents mutation (like `list.sort()`).",
        whenToUseRight: "In API handlers, reducers, default arguments, and multi-caller pipelines.",
        interviewTakeaway: "Always know whether `list(x)` is shallow (nested lists still share inner objects) vs `copy.deepcopy(x)`.",
      },
      experiment: {
        kind: "python_references",
        title: "Try It Visually: Alias vs Copy Lab",
        subtitleEn: "Switch between `b = a`, `a.copy()`, and `copy.deepcopy()`, then append or mutate nested items to watch heap IDs react.",
        subtitleHinglish: "`b = a`, `a.copy()`, aur `deepcopy` toggle karke heap objects aur mutation dekh kar samjho.",
      },
      memoryCards: [
        { id: "mc-py-1", tag: "Core Idea", title: "Names Are Labels", summary: "Python variables bind names to heap objects (`PyObject`), not typed boxes.", visualCue: "a ──► [#101]" },
        { id: "mc-py-2", tag: "Important Rule", title: "Assignment Never Copies", summary: "`b = a` copies only the reference address (`a is b` becomes `True`).", visualCue: "a, b ──► [#101]" },
        { id: "mc-py-3", tag: "Common Mistake", title: "Mutable Default Argument", summary: "`def add(x, buf=[]):` shares ONE list across every function call. Use `buf=None`.", visualCue: "buf=None -> [] inside body" },
        { id: "mc-py-4", tag: "Real-World Use", title: "Safe Request Pipelines", summary: "Use `.copy()` or `deepcopy()` before enriching caller payloads in FastAPI/Django.", visualCue: "new_obj = payload.copy()" },
        { id: "mc-py-5", tag: "Interview Takeaway", title: "`==` vs `is`", summary: "`==` compares value equality; `is` compares heap identity (`None` checks always use `is None`).", visualCue: "x is None" },
      ],
      prediction: {
        id: "pred-py-refs",
        promptEn: "Predict what `print(x)` outputs after `y` mutates index `0`:",
        promptHinglish: "Batao `y[0] = 99` ke baad `print(x)` kya output dega:",
        codeOrScenario: "x = [1, 2]\ny = x\ny[0] = 99\nprint(x)",
        options: ["[1, 2]", "[99, 2]", "[1, 99]", "TypeError"],
        correctIndex: 1,
        explanationEn: "`y = x` creates another reference to the SAME list object, so `y[0] = 99` updates `x` to `[99, 2]`.",
        explanationHinglish: "`y = x` ek hi list object ka alias hai, isliye `y[0] = 99` se `x` bhi `[99, 2]` ho jayega.",
        simplerFallbackEn: "Remember: assignment (`=`) never duplicates a list — think of `x` and `y` as two sticky notes on the same notebook.",
        simplerFallbackHinglish: "`=` se list ki copy nahi banti; `x` aur `y` dono ek hi list par lage do sticky notes hain.",
      },
    };
  }

  if (kind === "js_event_loop") {
    const codeLines = [
      'console.log("sync-1");',
      'setTimeout(() => console.log("macro-4"), 0);',
      'Promise.resolve().then(() => console.log("micro-3"));',
      'console.log("sync-2");',
    ];
    return {
      skillSlug: skill.slug,
      lessonSlug: lesson.slug,
      adapterKind: kind,
      subjectLabel: "JS Call Stack, Microtasks & Macrotasks",
      isCodeSkill: true,
      animationFrames: [
        {
          stepIndex: 0,
          title: "Step 1 · Synchronous Call Stack",
          captionEn: "`sync-1` runs on the Call Stack first; `setTimeout` hands callback to Macrotask Queue and `Promise.then` schedules a Microtask.",
          captionHinglish: "Call Stack pehle synchronous `sync-1` run karta hai; timer Macrotask mein aur Promise callback Microtask mein jata hai.",
          highlightedNodeIds: ["stack", "sync1"],
          activeCodeLine: 1,
          codeLines,
          nodes: [
            { id: "stack", label: "Call Stack", value: 'log("sync-1")', zone: "stack", highlight: "active" },
            { id: "micro", label: "Microtask Queue", value: "empty", zone: "queue", highlight: "idle" },
            { id: "macro", label: "Macrotask Queue", value: "empty", zone: "queue", highlight: "idle" },
          ],
          outputSoFar: "sync-1",
        },
        {
          stepIndex: 1,
          title: "Step 2 · Finish Sync Phase Before Any Queue",
          captionEn: "`sync-2` prints BEFORE queued callbacks because the Event Loop waits until the Call Stack is empty.",
          captionHinglish: "Call Stack khali hone tak koi bhi queued callback nahi chalta — isliye `sync-2` pehle print hota hai.",
          highlightedNodeIds: ["stack", "micro", "macro"],
          activeCodeLine: 4,
          codeLines,
          nodes: [
            { id: "stack", label: "Call Stack", value: 'log("sync-2") -> empty', zone: "stack", highlight: "active" },
            { id: "micro", label: "Microtask Queue", value: '["micro-3"]', zone: "queue", highlight: "changed" },
            { id: "macro", label: "Macrotask Queue", value: '["macro-4"]', zone: "queue", highlight: "idle" },
          ],
          outputSoFar: "sync-1 -> sync-2",
        },
        {
          stepIndex: 2,
          title: "Step 3 · Drain ALL Microtasks Next",
          captionEn: "The Event Loop ALWAYS drains the entire Microtask Queue (`Promise.then`) before picking ONE Macrotask (`setTimeout`).",
          captionHinglish: "Event Loop Macrotask (`setTimeout`) uthane se pehle poora Microtask Queue (`Promise.then`) khatam karta hai.",
          highlightedNodeIds: ["micro", "stack"],
          activeCodeLine: 3,
          codeLines,
          nodes: [
            { id: "stack", label: "Call Stack", value: 'log("micro-3")', zone: "stack", highlight: "active" },
            { id: "micro", label: "Microtask Queue", value: "draining...", zone: "queue", highlight: "changed" },
            { id: "macro", label: "Macrotask Queue", value: '["macro-4"] waiting', zone: "queue", highlight: "idle" },
          ],
          outputSoFar: "sync-1 -> sync-2 -> micro-3",
        },
        {
          stepIndex: 3,
          title: "Step 4 · Execute Macrotask",
          captionEn: "Now that stack & microtask queue are empty, `setTimeout` (`macro-4`) runs cleanly.",
          captionHinglish: "Ab microtask queue empty hone par `setTimeout` callback (`macro-4`) execute hota hai.",
          highlightedNodeIds: ["macro", "stack"],
          activeCodeLine: 2,
          codeLines,
          nodes: [
            { id: "stack", label: "Call Stack", value: 'log("macro-4")', zone: "stack", highlight: "changed" },
            { id: "micro", label: "Microtask Queue", value: "empty", zone: "queue", highlight: "idle" },
            { id: "macro", label: "Macrotask Queue", value: "done", zone: "queue", highlight: "active" },
          ],
          outputSoFar: "sync-1 -> sync-2 -> micro-3 -> macro-4",
        },
      ],
      debuggerFrames: [
        { step: 1, lineNumber: 1, codeLine: 'console.log("sync-1");', variables: { stack: "main()", micro: "[]", macro: "[]" }, stackFrame: "main", stdout: "sync-1", explanationEn: "Synchronous execution runs immediately.", explanationHinglish: "Sync statement turant run hua.", isConceptualSimulation: true },
        { step: 2, lineNumber: 4, codeLine: 'console.log("sync-2");', variables: { micro: '["Promise.then"]', macro: '["setTimeout(0)"]' }, stackFrame: "main", stdout: "sync-1\\nsync-2", explanationEn: "Main frame finishes before queues.", explanationHinglish: "Main stack pehle poora hota hai.", isConceptualSimulation: true },
        { step: 3, lineNumber: 3, codeLine: 'Promise.resolve().then(...)', variables: { micro: "[]", macro: '["setTimeout(0)"]' }, stackFrame: "microtask", stdout: "sync-1\\nsync-2\\nmicro-3", explanationEn: "Microtasks always preempt timers.", explanationHinglish: "Promise microtask timer se pehle chalta hai.", isConceptualSimulation: true },
      ],
      comparison: {
        title: "`setTimeout(..., 0)` Macrotask vs `Promise.then` Microtask",
        leftLabel: "Timer Callback (`setTimeout 0ms`)",
        leftBadge: "Macrotask Queue",
        leftCode: "setTimeout(() => runNext(), 0);\n// Yields to paint & microtasks first",
        leftOutcome: "Runs in NEXT event-loop turn",
        rightLabel: "Promise Continuation (`.then` / `await`)",
        rightBadge: "Microtask Queue",
        rightCode: "Promise.resolve().then(() => runNext());\n// Drained right after current stack",
        rightOutcome: "Runs BEFORE any timer or browser paint",
        whatChanged: "Queue priority: microtasks preempt macrotasks and rendering ticks.",
        whyChanged: "Promises must settle deterministically within the current asynchronous turn.",
        whenToUseLeft: "Deferring heavy work so UI paint/clicks stay responsive.",
        whenToUseRight: "Chaining async state transitions after fetch/validation.",
        interviewTakeaway: "An infinite recursive microtask starves browser rendering & `setTimeout` forever.",
      },
      experiment: {
        kind: "js_event_loop",
        title: "Try It Visually: Event Loop Queue Simulator",
        subtitleEn: "Trigger Synchronous logs, `Promise.then` microtasks, and `setTimeout` macrotasks to see exact execution ordering.",
        subtitleHinglish: "Sync log, Promise aur setTimeout fire karke execution order live dekhein.",
      },
      memoryCards: [
        { id: "mc-js-1", tag: "Core Idea", title: "Single Main Call Stack", summary: "JS executes one frame at a time; queued callbacks wait until the stack empties.", visualCue: "Stack empty -> Event Loop runs" },
        { id: "mc-js-2", tag: "Important Rule", title: "Microtasks Before Macrotasks", summary: "`Promise.then` and `await` continuations run before `setTimeout(..., 0)`.", visualCue: "Sync -> Micro -> Macro" },
        { id: "mc-js-3", tag: "Common Mistake", title: "Assuming `0ms` Is Immediate", summary: "`setTimeout(fn, 0)` only means 'enqueue as soon as current stack + microtasks finish'.", visualCue: "0ms >= next turn" },
        { id: "mc-js-4", tag: "Real-World Use", title: "Non-Blocking APIs", summary: "Keep main thread fast by awaiting I/O cleanly instead of tight `while` loops.", visualCue: "await fetch(...) keeps UI responsive" },
        { id: "mc-js-5", tag: "Interview Takeaway", title: "Unhandled Rejections", summary: "Always attach `try/catch` around `await` or `.catch()` to prevent silent crashes.", visualCue: "try { await op() } catch (e)" },
      ],
      prediction: {
        id: "pred-js-loop",
        promptEn: "What is the exact output order?",
        promptHinglish: "Output kis exact sequence mein print hoga?",
        codeOrScenario: 'setTimeout(() => console.log("A"), 0);\nPromise.resolve().then(() => console.log("B"));\nconsole.log("C");',
        options: ["A, B, C", "C, A, B", "C, B, A", "B, C, A"],
        correctIndex: 2,
        explanationEn: "`C` (sync) runs first, then `B` (Microtask queue drains), then `A` (Macrotask timer).",
        explanationHinglish: "Pehle sync `C`, fir Microtask `B`, aur aakhir mein Macrotask `A` print hota hai.",
        simplerFallbackEn: "Rule: Sync code runs 1st -> Promises (`B`) run 2nd -> `setTimeout` (`A`) runs last.",
        simplerFallbackHinglish: "Simple rule: Sync (`C`) sabse pehle -> Promise (`B`) beech mein -> setTimeout (`A`) sabse baad.",
      },
    };
  }

  // Dedicated cross-domain pilot generator covering HTML, CSS, React, DSA, SQL, OS, ML, System Design, Non-Code + Universal fallback
  const experimentKind = kind;
  const codeSampleLines = (lesson.en.stepByStepExamples[0]?.code || "// example").split("\n").slice(0, 6);
  const flow = lesson.en.flowchartSteps?.length
    ? lesson.en.flowchartSteps
    : [
        { id: "n1", label: `Input (${skill.title})`, type: "start" as const },
        { id: "n2", label: lesson.subtopics?.[0] || "Validate & Process", type: "process" as const },
        { id: "n3", label: "Verify Boundary Invariants", type: "decision" as const },
        { id: "n4", label: "Deterministic Output", type: "end" as const },
      ];

  const animationFrames: ConceptAnimationFrame[] = flow.map((node, idx) => ({
    stepIndex: idx,
    title: `Step ${idx + 1} · ${node.label}`,
    captionEn:
      lesson.en.analogySteps?.[idx]?.detail ||
      `${node.label}: transitions state safely in ${skill.title} (${lesson.title}).`,
    captionHinglish:
      lesson.hinglish.analogySteps?.[idx]?.detail ||
      `${node.label}: ${skill.title} state ko safely aage badhata hai.`,
    highlightedNodeIds: [node.id],
    activeCodeLine: Math.min(codeSampleLines.length, idx + 1),
    codeLines: codeSampleLines,
    nodes: flow.map((fn, nIdx) => ({
      id: fn.id,
      label: fn.type.toUpperCase(),
      value: fn.label,
      zone: kind === "system_design_lifecycle" ? "network" : kind === "os_scheduler" ? "cpu" : "data",
      highlight: nIdx === idx ? "active" : nIdx < idx ? "changed" : "idle",
    })),
    outputSoFar: idx === flow.length - 1 ? lesson.en.stepByStepExamples[0]?.expectedOutput : undefined,
  }));

  const traceRows = lesson.en.dryRunTrace || [];
  const debuggerFrames: StepDebuggerFrame[] =
    traceRows.length > 0
      ? traceRows.map((tr, idx) => ({
          step: tr.step,
          lineNumber: Math.min(codeSampleLines.length, idx + 1),
          codeLine: codeSampleLines[idx % Math.max(1, codeSampleLines.length)] || tr.lineSummary,
          variables: tr.variables,
          stackFrame: skill.slug,
          stdout: tr.output,
          explanationEn: tr.lineSummary,
          explanationHinglish: lesson.hinglish.dryRunTrace?.[idx]?.lineSummary || tr.lineSummary,
          isConceptualSimulation: true,
        }))
      : [
          {
            step: 1,
            lineNumber: 1,
            codeLine: codeSampleLines[0] || lesson.title,
            variables: { stage: "init", status: "validating" },
            stackFrame: skill.slug,
            explanationEn: `Initialize clean inputs and invariants for ${lesson.title}.`,
            explanationHinglish: `${lesson.title} ke inputs aur rules initialize karein.`,
            isConceptualSimulation: true,
          },
          {
            step: 2,
            lineNumber: Math.min(codeSampleLines.length, 2),
            codeLine: codeSampleLines[1] || "process()",
            variables: { stage: "verified", output: "ready" },
            stackFrame: skill.slug,
            stdout: lesson.en.stepByStepExamples[0]?.expectedOutput || "Verified",
            explanationEn: `Produce deterministic result without side effects.`,
            explanationHinglish: `Boundary checks ke baad deterministic output return karein.`,
            isConceptualSimulation: true,
          },
        ];

  const comparison = buildComparisonForKind(kind, skill, lesson);
  const mistake0 = block.commonMistakes[0];
  const memoryCards: VisualMemoryCardSpec[] = [
    {
      id: `${lesson.slug}-mc-1`,
      tag: "Core Idea",
      title: lesson.subtopics?.[0] || lesson.title,
      summary: block.mentalModel || block.whatIsIt.slice(0, 120),
      visualCue: flow[0]?.label || skill.title,
    },
    {
      id: `${lesson.slug}-mc-2`,
      tag: "Important Rule",
      title: "Explicit Invariant Guard",
      summary: block.syntaxAndTerminology[0] || `Validate preconditions before modifying state in ${skill.title}.`,
      visualCue: block.syntaxCallouts?.[0]?.token || "guard()",
    },
    {
      id: `${lesson.slug}-mc-3`,
      tag: "Common Mistake",
      title: "Avoid Silent Pitfalls",
      summary: mistake0 ? `${mistake0.mistake} -> ${mistake0.fix}` : `Never ignore empty or out-of-range states.`,
      visualCue: "Validate -> Then Run",
    },
    {
      id: `${lesson.slug}-mc-4`,
      tag: "Real-World Use",
      title: "Production Application",
      summary: block.industryApplications[0] || block.whereUsed.slice(0, 120),
      visualCue: skill.careerRelevance[0] || "Production",
    },
    {
      id: `${lesson.slug}-mc-5`,
      tag: "Interview Takeaway",
      title: "Defend Trade-Offs",
      summary: block.interviewRelevance[0] || `Explain complexity, failure modes, and why this design beats alternatives.`,
      visualCue: "Why + Trade-off",
    },
  ];

  const mcq = lesson.exercises.find((e) => e.kind === "assessment_mcq");
  const prediction: PredictOutputSpec = buildPredictionForKind(kind, skill, lesson, mcq, level);

  return {
    skillSlug: skill.slug,
    lessonSlug: lesson.slug,
    adapterKind: experimentKind,
    subjectLabel: `${skill.title} Visual Studio`,
    isCodeSkill:
      kind !== "spoken_rhythm" &&
      kind !== "behavioral_decision" &&
      kind !== "system_design_lifecycle" &&
      kind !== "os_scheduler",
    animationFrames,
    debuggerFrames,
    comparison,
    experiment: {
      kind: experimentKind,
      title: `Try It Visually · ${skill.title}`,
      subtitleEn: getExperimentSubtitle(kind, "en", skill),
      subtitleHinglish: getExperimentSubtitle(kind, "hinglish", skill),
      limitationNote:
        kind === "ml_train_regularization" || kind === "system_design_lifecycle" || kind === "os_scheduler"
          ? "Deterministic conceptual simulator for rapid mental-model calibration."
          : undefined,
    },
    memoryCards,
    prediction,
  };
}

function getExperimentSubtitle(kind: ExperimentAdapterKind, lang: "en" | "hinglish", skill: SkillDefinition): string {
  const map: Record<ExperimentAdapterKind, { en: string; hinglish: string }> = {
    python_references: { en: "Toggle alias vs shallow copy vs deep copy and mutate items.", hinglish: "Alias vs copy toggle karke object mutation check karein." },
    html_dom_builder: { en: "Toggle semantic tags vs div soup and add child elements to inspect the live DOM tree.", hinglish: "Semantic tags vs div aur child nodes badalkar live DOM tree dekhein." },
    css_box_flexbox: { en: "Adjust padding, gap, and flex alignment live to see Box Model & layout geometry.", hinglish: "Padding, gap aur flex alignment badalkar live layout dekhein." },
    js_event_loop: { en: "Trigger sync logs, Promise microtasks & timers to inspect queue priority.", hinglish: "Sync, Promise aur Timer trigger karke execution order dekhein." },
    react_state_tree: { en: "Compare immutable state updates vs direct mutation across React re-renders.", hinglish: "Immutable `setState` vs direct mutation se re-render difference dekhein." },
    binary_search_array: { en: "Adjust search target and step `low / mid / high` pointers across sorted elements.", hinglish: "Target badal kar `low / mid / high` pointers step-by-step chalayein." },
    sql_join_filter: { en: "Toggle INNER vs LEFT JOIN and `ON` vs `WHERE` filters on `users` x `orders`.", hinglish: "INNER vs LEFT JOIN aur `ON`/`WHERE` filters toggle karke result rows dekhein." },
    os_scheduler: { en: "Adjust CPU time quantum & process queue to observe Round-Robin preemptions.", hinglish: "CPU time quantum adjust karke context switches aur wait time dekhein." },
    ml_train_regularization: { en: "Adjust Train Split & L2 penalty to observe underfitting, balanced generalization & overfitting.", hinglish: "Train Split aur L2 regularization badalkar Overfit vs Balanced fit dekhein." },
    system_design_lifecycle: { en: "Toggle Redis cache & replica read paths to trace latency and bottleneck hops.", hinglish: "Cache hit/miss aur DB replica toggle karke request lifecycle dekhein." },
    spoken_rhythm: { en: "Adjust speaking pace & pause phrasing to structure crisp STAR answers.", hinglish: "Speaking pace aur STAR structure practice karein." },
    behavioral_decision: { en: "Choose a stakeholder response and trace immediate vs long-term engineering impact.", hinglish: "Response choose karke stakeholder aur ownership impact trace karein." },
    generic_contract_flow: { en: `Test valid, empty & edge inputs through the ${skill.title} contract flow.`, hinglish: `${skill.title} contract mein valid vs edge inputs test karein.` },
  };
  return map[kind][lang];
}

function buildComparisonForKind(
  kind: ExperimentAdapterKind,
  skill: SkillDefinition,
  lesson: SkillLessonPackage
): BeforeAfterComparisonSpec | undefined {
  const map: Partial<Record<ExperimentAdapterKind, BeforeAfterComparisonSpec>> = {
    spoken_rhythm: {
      title: "Rushed Monotone Delivery vs Paced Stress & Pause Framing",
      leftLabel: "Unpaced Filler-Heavy Speech",
      leftBadge: "Low Clarity / Hard to Follow",
      leftCode: '"Actually basically we like optimized the database and it became very fast."',
      leftOutcome: "Key metric gets buried; filler words reduce executive credibility.",
      rightLabel: "Paced Key Stress + Pause Framing",
      rightBadge: "Crisp & Persuasive",
      rightCode: '"In production, | we REDUCED query latency | by forty percent."',
      rightOutcome: "Strategic 400ms pauses highlight action verb and measurable outcome.",
      whatChanged: "Removed filler words and placed deliberate pauses + stress on the measurable metric.",
      whyChanged: "Listeners retain stressed numbers and verbs framed by brief breath pauses.",
      whenToUseLeft: "Never in technical demos, standups, or hiring interviews.",
      whenToUseRight: "Elevator pitches, system architecture walkthroughs, and interview summaries.",
      interviewTakeaway: "Slowing down by 15% around key metrics projects senior engineering composure.",
    },
    behavioral_decision: {
      title: "Vague Teamwork Claim vs Owned STAR + Metric Trade-off",
      leftLabel: "Unowned Generic Answer",
      leftBadge: "Low Hiring Signal",
      leftCode: '"We had a deadline conflict so we worked hard together and fixed it."',
      leftOutcome: "Interviewer cannot verify what you personally decided or measured.",
      rightLabel: "STAR Ownership + Concrete Metric",
      rightBadge: "High Hiring Signal",
      rightCode: '"I cut scope to P0 endpoints, added circuit-breaker retries, cutting 5xx errors by 82%."',
      rightOutcome: "Clear personal agency, engineering trade-off, and verifiable result.",
      whatChanged: "Shifted from passive 'we' phrasing to explicit 'I' decision + measurable result.",
      whyChanged: "Hiring rubrics evaluate individual judgment under constraints, not vague team effort.",
      whenToUseLeft: "Avoid in structured behavioral, leadership, or post-mortem interviews.",
      whenToUseRight: "Every conflict, failure-ownership, and tight-deadline interview question.",
      interviewTakeaway: "Always state one alternative you rejected and why before stating the final outcome.",
    },
    html_dom_builder: {
      title: "Non-Semantic `<div>` Soup vs Semantic HTML",
      leftLabel: "Non-Semantic Containers",
      leftBadge: "Poor Accessibility / SEO",
      leftCode: '<div class="top">Site</div>\n<div class="box"><div class="btn">Save</div></div>',
      leftOutcome: "Screen readers miss landmarks & keyboard click focus.",
      rightLabel: "Semantic HTML Landmarks",
      rightBadge: "Accessible & SEO-Clean",
      rightCode: '<header><h1>Site</h1></header>\n<main><button type="button">Save</button></main>',
      rightOutcome: "Built-in keyboard focus, ARIA landmarks & clean DOM outline.",
      whatChanged: "Replaced generic `<div>` blocks with `<header>`, `<main>`, `<h1>`, and native `<button>`.",
      whyChanged: "Browsers and assistive technology assign roles & keyboard handlers automatically to semantic tags.",
      whenToUseLeft: "`<div>` is strictly for pure layout wrappers with no landmark/interactive meaning.",
      whenToUseRight: "Every page header, nav, main section, article, and clickable action.",
      interviewTakeaway: "A `<button>` gets Enter/Space keyboard handlers free; a clickable `<div>` breaks keyboard users.",
    },
    css_box_flexbox: {
      title: "`content-box` Overflow vs `border-box` + Flexbox Gap",
      leftLabel: "Default `box-sizing: content-box`",
      leftBadge: "Width Overflow Surprise",
      leftCode: ".card { width: 300px; padding: 24px; border: 4px solid; }\n/* Total rendered width = 356px! */",
      leftOutcome: "Unexpected horizontal scrollbar on grid items.",
      rightLabel: "Predictable `border-box` + `flex`",
      rightBadge: "Production Layout Standard",
      rightCode: ".card { box-sizing: border-box; width: 300px; padding: 24px; }\n.row { display: flex; gap: 16px; }",
      rightOutcome: "Total width stays exact 300px with clean gutter spacing.",
      whatChanged: "Included padding & border inside declared width with `box-sizing: border-box`.",
      whyChanged: "Prevents multi-column percentages (like `width: 50%` + padding) from wrapping onto a second line.",
      whenToUseLeft: "Rarely needed; legacy browser default only.",
      whenToUseRight: "Every modern responsive design system (`* { box-sizing: border-box; }`).",
      interviewTakeaway: "Use **Flexbox** for 1D axis alignment (navbar/row) and **CSS Grid** for 2D rows x columns.",
    },
    react_state_tree: {
      title: "Direct State Mutation vs Immutable Update",
      leftLabel: "Mutating Array in Place",
      leftBadge: "UI Fails to Re-Render",
      leftCode: "items.push(newItem);\nsetItems(items); // Same reference -> skipped!",
      leftOutcome: "Object.is(prev, next) is true -> stale screen.",
      rightLabel: "New Array Reference",
      rightBadge: "Reliable Re-Render",
      rightCode: "setItems(prev => [...prev, newItem]);\n// Fresh array reference triggers render cleanly",
      rightOutcome: "Functional updater avoids stale closures cleanly.",
      whatChanged: "Constructed a new array via `[...prev, item]` + functional updater.",
      whyChanged: "React bails out when the next state reference equals the previous reference via `Object.is`.",
      whenToUseLeft: "Never mutate React state arrays/objects in place.",
      whenToUseRight: "All React state updates, especially batched state transitions.",
      interviewTakeaway: "Storing stable `key={item.id}` (not array index) prevents mismatched DOM state during reorders.",
    },
    binary_search_array: {
      title: "Linear Scan `O(n)` vs Binary Search `O(log n)`",
      leftLabel: "Linear Search",
      leftBadge: "1,000,000 Checks",
      leftCode: "for (let i = 0; i < arr.length; i++)\n  if (arr[i] === target) return i;",
      leftOutcome: "Scans every element up to N steps.",
      rightLabel: "Binary Search on Sorted Array",
      rightBadge: "At Most 20 Checks for 1M Items",
      rightCode: "while (lo <= hi) {\n  const mid = lo + Math.floor((hi - lo) / 2);\n  if (arr[mid] < target) lo = mid + 1; else ...\n}",
      rightOutcome: "Halves search space on every single comparison.",
      whatChanged: "Exploited sorted monotonicity to discard half the array each step.",
      whyChanged: "Turns exponential growth in runtime on 1M+ items into ~20 deterministic iterations.",
      whenToUseLeft: "Tiny unsorted lists (`N < 50`) or single-pass streaming data.",
      whenToUseRight: "Sorted arrays, rotated sorted searches, and monotonic answer spaces.",
      interviewTakeaway: "Use `lo + ((hi - lo) >> 1)` or `Math.floor` to prevent 32-bit `(lo + hi)` overflow.",
    },
    sql_join_filter: {
      title: "`LEFT JOIN` Filter in `WHERE` vs `ON` Clause",
      leftLabel: "Predicate Put in `WHERE` (Accidental Inner Join)",
      leftBadge: "Drops Users With Zero Orders",
      leftCode: "SELECT u.id, COUNT(o.id)\nFROM users u LEFT JOIN orders o ON u.id = o.user_id\nWHERE o.status = 'paid';",
      leftOutcome: "Users without paid orders are silently eliminated!",
      rightLabel: "Filter Inside `ON` Join Condition",
      rightBadge: "Preserves All Users + `0` Counts",
      rightCode: "SELECT u.id, COUNT(o.id)\nFROM users u LEFT JOIN orders o\n  ON u.id = o.user_id AND o.status = 'paid'\nGROUP BY u.id;",
      rightOutcome: "Keeps every user row accurately with `COUNT(o.id) = 0`.",
      whatChanged: "Moved nullable right-table filter from post-join `WHERE` into join `ON`.",
      whyChanged: "`WHERE` executes AFTER the join, discarding unmatched `NULL` rows created by `LEFT JOIN`.",
      whenToUseLeft: "Only when intentionally restricting to rows with matching non-null orders (`INNER JOIN`).",
      whenToUseRight: "Retention analytics, user conversion rates, and 'all entities with zero activity' reports.",
      interviewTakeaway: "Order of SQL execution: `FROM -> JOIN/ON -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY`.",
    },
    os_scheduler: {
      title: "Unpreemptive FIFO Convoy vs Round-Robin Time Slicing",
      leftLabel: "First-Come First-Served (FCFS)",
      leftBadge: "Convoy Effect Latency",
      leftCode: "P1 (24ms CPU) runs uninterrupted -> P2 (2ms) waits 24ms!",
      leftOutcome: "Short interactive tasks freeze behind one long CPU job.",
      rightLabel: "Round-Robin (Quantum = 4ms)",
      rightBadge: "Responsive Time-Sharing",
      rightCode: "P1 (4ms) -> P2 (2ms done!) -> P3 (4ms) -> P1 resumes",
      rightOutcome: "Fast tail response time; bounded context-switch overhead.",
      whatChanged: "Introduced preemption via a bounded CPU timer quantum.",
      whyChanged: "Guarantees interactive UI/network threads make prompt progress without starving.",
      whenToUseLeft: "Non-interactive offline batch queue throughput with zero context-switch overhead.",
      whenToUseRight: "Multi-tasking desktop/server OS kernels balancing responsiveness & fairness.",
      interviewTakeaway: "Too tiny quantum increases context-switch thrashing; too large degrades toward FCFS.",
    },
    ml_train_regularization: {
      title: "Unregularized Overfit vs Balanced Generalization",
      leftLabel: "High Variance (Overfit Model)",
      leftBadge: "Train 99% · Val 61%",
      leftCode: "# Degree-12 polynomial memorizes training noise\nreg_lambda = 0.0",
      leftOutcome: "Fails sharply on unseen validation/production inputs.",
      rightLabel: "L2 Regularized Model",
      rightBadge: "Train 89% · Val 87%",
      rightCode: "# Fit scaler inside train fold only + L2 penalty\nreg_lambda = 1.0",
      rightOutcome: "Smooth decision boundary generalizes reliably.",
      whatChanged: "Added L2 weight shrinkage and strict train-fold scaling isolation.",
      whyChanged: "Penalizing extreme weights avoids memorizing training noise.",
      whenToUseLeft: "Never deploy high-variance models without cross-validated generalization checks.",
      whenToUseRight: "Production tabular & regression models with noisy finite features.",
      interviewTakeaway: "Never call `fit_transform()` on the full dataset before `train_test_split` — that leaks test statistics.",
    },
    system_design_lifecycle: {
      title: "Un-cached Primary DB Read vs Cache-Aside Architecture",
      leftLabel: "Every Read Hits Primary DB",
      leftBadge: "DB CPU Saturation @ 10k RPS",
      leftCode: "Client -> API -> Primary DB (disk scan, 45ms p95)",
      leftOutcome: "Connection pool exhausts under traffic bursts.",
      rightLabel: "CDN + Redis Cache-Aside + Replica",
      rightBadge: "Sub-3ms Cache Hit Path",
      rightCode: "Client -> Gateway -> Redis Hit (2ms) / Miss -> Read Replica",
      rightOutcome: "90%+ reads offloaded cleanly; primary handles writes.",
      whatChanged: "Inserted read-through Redis cache + read replica routing.",
      whyChanged: "In-memory key lookups avoid expensive relational disk seeks on hot keys.",
      whenToUseLeft: "Strict strongly consistent single-user writes or tiny low-QPS admin tables.",
      whenToUseRight: "Read-heavy feeds, product catalogs, and user profile lookups.",
      interviewTakeaway: "Guard cache stampedes on hot expired keys using singleflight locks or staggered TTLs.",
    },
  };

  return (
    map[kind] || {
      title: `Brittle Ad-Hoc Approach vs Verified ${skill.title} Pattern`,
      leftLabel: "Unchecked Implementation",
      leftBadge: "Edge-Case Risk",
      leftCode: `// Skips null/empty validation & assumes happy path in ${skill.title}`,
      leftOutcome: "Breaks on malformed inputs or unexpected states.",
      rightLabel: `Verified ${skill.title} Contract`,
      rightBadge: "Production Safe",
      rightCode: lesson.en.stepByStepExamples[0]?.code || `// Explicit guard -> deterministic transition`,
      rightOutcome: lesson.en.stepByStepExamples[0]?.expectedOutput || "Predictable verified result.",
      whatChanged: `Added explicit precondition validation and deterministic output in ${skill.title}.`,
      whyChanged: "Eliminates silent corruption and makes behavior easy to test & reason about.",
      whenToUseLeft: "Never in production systems handling real external inputs.",
      whenToUseRight: "In all production codebases and technical interviews.",
      interviewTakeaway: lesson.en.interviewRelevance[0] || `Always articulate edge cases and failure recovery cleanly.`,
    }
  );
}

function buildPredictionForKind(
  kind: ExperimentAdapterKind,
  skill: SkillDefinition,
  lesson: SkillLessonPackage,
  mcq: SkillLessonPackage["exercises"][number] | undefined,
  level: AdaptiveSkillLevel
): PredictOutputSpec {
  if (kind === "binary_search_array") {
    return {
      id: "pred-dsa-bsearch",
      promptEn: "Sorted array `[2, 5, 8, 12, 16, 23, 38]` (`lo=0, hi=6`), target `23`. What is the FIRST `mid` index and value inspected?",
      promptHinglish: "Sorted array `[2, 5, 8, 12, 16, 23, 38]` mein `target=23` par pehla `mid` index aur value kya hogi?",
      codeOrScenario: "lo = 0, hi = 6\nmid = lo + (hi - lo) // 2\n# check arr[mid]",
      options: ["index 2 (value 8)", "index 3 (value 12)", "index 4 (value 16)", "index 5 (value 23)"],
      correctIndex: 1,
      explanationEn: "`0 + (6 - 0) // 2 = 3`, inspecting `arr[3] = 12` before moving `lo = mid + 1 = 4`.",
      explanationHinglish: "`mid = 0 + (6-0)//2 = 3` (`arr[3] = 12`). Kyunki `12 < 23`, agle step mein `lo = 4` ho jayega.",
      simplerFallbackEn: "Hint: The middle of indices `0..6` is index `3`. Compare `arr[3]` (`12`) with `23`.",
      simplerFallbackHinglish: "Hint: `0` aur `6` ke exact beech `3` aata hai; `arr[3]` par `12` rakha hai.",
    };
  }
  if (kind === "sql_join_filter") {
    return {
      id: "pred-sql-left-join",
      promptEn: "`users` has 3 users (1 has 0 orders). What happens if `WHERE o.status = 'completed'` is added after a `LEFT JOIN`?",
      promptHinglish: "`users` mein 3 log hain (1 ka 0 order hai). `LEFT JOIN` ke baad `WHERE o.status = 'completed'` lagane se kya hoga?",
      codeOrScenario: "SELECT u.id FROM users u LEFT JOIN orders o ON u.id = o.user_id WHERE o.status = 'completed';",
      options: [
        "All 3 users stay returned with NULL orders",
        "The user with 0 orders is dropped from the result (behaves like INNER JOIN)",
        "SQL raises a syntax error",
        "Counts double automatically",
      ],
      correctIndex: 1,
      explanationEn: "Filtering the nullable right table in `WHERE` removes `NULL` rows produced for unmatched left users.",
      explanationHinglish: "`WHERE` clause join ke BAAD chalta hai, toh unmatched user ki `NULL` row filter out ho jati hai.",
      simplerFallbackEn: "Put right-table conditions inside `LEFT JOIN ... ON ... AND o.status = 'completed'` to preserve zero-order users.",
      simplerFallbackHinglish: "Unmatched users ko bachane ke liye condition `WHERE` ki jagah `ON` clause mein rakhein.",
    };
  }
  if (kind === "css_box_flexbox") {
    return {
      id: "pred-css-box",
      promptEn: "With `box-sizing: border-box`, `width: 200px`, `padding: 20px`, `border: 5px solid`, what is the total rendered outer width?",
      promptHinglish: "`box-sizing: border-box`, `width: 200px`, `padding: 20px`, `border: 5px` mein total width kitni hogi?",
      codeOrScenario: ".box { box-sizing: border-box; width: 200px; padding: 20px; border: 5px solid #7C3AED; }",
      options: ["200px (padding & border fit inside)", "250px", "225px", "240px"],
      correctIndex: 0,
      explanationEn: "`border-box` keeps the rendered outer box width fixed at `200px`, shrinking content area automatically.",
      explanationHinglish: "`border-box` mein padding aur border declared `200px` ke andar hi rehte hain.",
      simplerFallbackEn: "Unlike `content-box` (which adds 40+10=250px), `border-box` keeps total width = `200px`.",
      simplerFallbackHinglish: "`content-box` mein size badh jata, par `border-box` total outer width ko `200px` fix rakhta hai.",
    };
  }

  // Fallback uses verified MCQ on the lesson (or structured contract question if none)
  if (mcq && mcq.options && typeof mcq.correctIndex === "number") {
    return {
      id: `pred-${mcq.id}`,
      promptEn: mcq.promptEn,
      promptHinglish: mcq.promptHinglish,
      codeOrScenario: level >= 2 && lesson.en.stepByStepExamples[0]?.code
        ? lesson.en.stepByStepExamples[0].code.split("\n").slice(0, 5).join("\n")
        : `${skill.title} — ${lesson.title}`,
      options: mcq.options,
      correctIndex: mcq.correctIndex,
      explanationEn: mcq.explanationEn,
      explanationHinglish: mcq.explanationHinglish,
      simplerFallbackEn: lesson.en.mentalModel || lesson.en.whatIsIt,
      simplerFallbackHinglish: lesson.hinglish.mentalModel || lesson.hinglish.whatIsIt,
    };
  }

  return {
    id: `pred-${lesson.slug}`,
    promptEn: `Which statement best guarantees deterministic safety in ${lesson.title}?`,
    promptHinglish: `${lesson.title} mein kaun-sa rule bugs aur corrupted state se bachata hai?`,
    codeOrScenario: lesson.en.stepByStepExamples[0]?.code || lesson.title,
    options: [
      "Skip validation to run faster",
      "Validate preconditions explicitly & verify edge cases deterministically",
      "Ignore runtime failures silently",
      "Hardcode test outputs",
    ],
    correctIndex: 1,
    explanationEn: "Explicit precondition guards and deterministic verification eliminate silent state bugs.",
    explanationHinglish: "Explicit validation aur edge-case testing se silent failures khatam hote hain.",
    simplerFallbackEn: lesson.en.whatIsIt,
    simplerFallbackHinglish: lesson.hinglish.whatIsIt,
  };
}

export function buildVisualBundleForLesson(params: {
  skill: SkillDefinition;
  lesson: SkillLessonPackage;
  adaptiveLevel: AdaptiveSkillLevel;
}): SkillVisualBundle {
  const kind = resolveAdapterKind(params.skill);
  return buildPilotBundle(kind, params.skill, params.lesson, params.adaptiveLevel);
}
