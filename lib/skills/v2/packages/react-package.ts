/**
 * lib/skills/v2/packages/react-package.ts
 *
 * Production Batch 1 Curriculum Package: React.js (Interactive UI Engineering)
 * Grounded strictly in Meta React.dev official docs & MDN web standards.
 */

import { FullSkillPackage } from "../types";
import { getSkillBySlug } from "../catalog";
import { getVerifiedSourcesForSkill } from "../source-registry";

const reactSkill = getSkillBySlug("react")!;
const reactSources = getVerifiedSourcesForSkill("react");

export const REACT_SKILL_PACKAGE: FullSkillPackage = {
  skill: reactSkill,
  sources: reactSources,
  lessons: [
    {
      id: "react-v2-lesson-1",
      skillSlug: "react",
      moduleId: "react-mod-1",
      moduleTitle: "Components, JSX, Keys & State Snapshots",
      slug: "components-state-and-reconciliation",
      title: "Pure Components, Reconciliation Keys & Updater Functions",
      order: 1,
      practiceMode: "frontend_live_preview",
      prerequisites: [],
      estimatedMinutes: 25,
      sourceIds: ["src-react-learn", "src-react-reference-hooks"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "React models UI as a pure function of state (`UI = f(state)`): components return lightweight JSX descriptions, and React's reconciler diffs consecutive Fiber trees to apply minimal mutations to the real browser DOM.",
        whyItMatters:
          "Mutating arrays directly (`items.push(...)`), using array indexes as keys on reorderable lists, or calling `setCount(count + 1)` multiple times in one event causes lost updates and corrupted input focus.",
        whereUsed:
          "Every modern interactive dashboard, form wizard, filterable search view, and real-time collaborative client.",
        howItWorksInternally:
          "During a render pass, React invokes your component with the current snapshot of state and props. Calling `setState` does NOT mutate the local variable immediately—it enqueues an update in React's Fiber scheduler and triggers a re-render. Functional updaters (`setCount(c => c + 1)`) chain against the latest queued value rather than the stale render snapshot. During list reconciliation, stable `key` props let React match Fiber nodes across renders even when items are inserted, deleted, or sorted.",
        detailedExplanation:
          "Never store redundant state that can be computed directly during render (for example, `filteredItems = items.filter(...)` should be derived during render rather than duplicated into a separate `useState` synchronized by `useEffect`). Always keep state updates immutable (`[...items, next]` or `items.filter(...)`) so React's `Object.is` bailout check reliably detects changes.",
        syntaxAndTerminology: [
          "State snapshot: variables read inside an event handler stay fixed to that render's values.",
          "Updater function: `setCount(prev => prev + 1)` queues sequential transitions safely.",
          "Reconciliation `key`: must uniquely & stably identify the data item, never `Math.random()` and avoid raw index on dynamic lists.",
        ],
        stepByStepExamples: [
          {
            title: "Immutable Add/Toggle + Derived Filtering Without Extra State",
            code: `function TaskCounter() {\n  const [count, setCount] = React.useState(0);\n  return (\n    <div>\n      <p>Completed: {count}</p>\n      <button onClick={() => setCount((c) => c + 1)}>Increment</button>\n    </div>\n  );\n}`,
            walkthrough: "Passing `(c) => c + 1` ensures rapid clicks or batched updates never lose increments.",
            expectedOutput: "Displays 'Completed: 0', increments cleanly to 1, 2, ... on click.",
          },
        ],
        visualDiagramAscii: `State Update -> Enqueue Fiber Update -> Pure Render Phase (JSX -> Fiber Tree) -> Commit Minimal DOM Diff`,
        commonMistakes: [
          {
            mistake: "Mutating state arrays directly (`tasks.push(newTask); setTasks(tasks)`).",
            fix: "Create a new array reference (`setTasks(prev => [...prev, newTask])`) so React detects the state change.",
          },
          {
            mistake: "Using `key={Math.random()}` inside `.map()`.",
            fix: "Always use the entity's stable unique ID (`key={item.id}`); random keys destroy and recreate DOM nodes on every keystroke.",
          },
        ],
        industryApplications: ["Interactive forms, filters, carts, and component design systems."],
        interviewRelevance: ["Core React interview staples: stale closures in state batching, reconciliation keys, and immutable updates."],
        connectionToPrevious: "Foundational React unit connecting JavaScript closures directly to UI rendering.",
      },
      hinglish: {
        whatIsIt:
          "React UI ko state ka pure function maanta hai (`UI = f(state)`): component lightweight JSX return karta hai aur React Fiber tree diff karke browser DOM mein sirf zaroori changes update karta hai.",
        whyItMatters:
          "Array ko directly mutate karne (`items.push(...)`), dynamic list par `key={index}` lagane, ya ek click mein `setCount(count + 1)` do baar likhne se stale state aur UI focus bugs aate hain.",
        whereUsed:
          "Har interactive dashboard, filterable table, multi-step form aur real-time frontend app mein.",
        howItWorksInternally:
          "Render ke waqt state ek snapshot ki tarah freeze hoti hai. `setState` call karte hi variable turant nahi badalta—balki React scheduler ek agla render queue karta hai. Agar aap functional updater `setCount(c => c + 1)` dete hain toh har update latest queued state par chalta hai. List diffing ke waqt stable `key` React ko batata hai ki kaunsa DOM element wahi purana hai.",
        detailedExplanation:
          "Aisi values jo existing props/state se nikal sakti hain (jaise `filteredTasks`), unke liye alag `useState` aur `useEffect` mat banaiye—seedha render ke andar compute karein! Aur update karte waqt hamesha naya object/array reference banayein (`[...prev, item]`).",
        syntaxAndTerminology: [
          "Updater function: `setCount(c => c + 1)` stale closure aur batching loss se bachata hai.",
          "Stable `key`: item ki unique `id` honi chahiye, `Math.random()` ya changing index nahi.",
        ],
        stepByStepExamples: [
          {
            title: "Immutable Counter & Increment Batching",
            code: `<button onClick={() => setCount((c) => c + 1)}>Increment</button>`,
            walkthrough: "Har click safely latest counter increment karta hai.",
            expectedOutput: "Interactive counter updates cleanly inside live preview.",
          },
        ],
        commonMistakes: [
          {
            mistake: "State object ko directly mutate karke same reference pass karna.",
            fix: "Spread syntax `{ ...prev, field: val }` ya `[...prev, item]` use karein.",
          },
        ],
        industryApplications: ["High-responsiveness SaaS forms aur live filters."],
        interviewRelevance: ["Frontend interviews mein Fiber keys, state batching aur derived state baar-baar poocha jata hai."],
        connectionToPrevious: "JavaScript closures aur immutability ka direct UI application.",
      },
      exercises: [
        {
          id: "react-v2-ex-counter-lab",
          kind: "guided_coding",
          difficulty: "guided",
          promptEn:
            "Interactive React Preview Lab: Build `App` with `useState(0)`, a button that increments by 1 using a functional updater `(c) => c + 1`, a `+2 Safely` button calling updater twice, and a `Reset` button.",
          promptHinglish:
            "Live Preview Lab: `App` component banayein jisme `useState(0)`, `+1` button, `+2 Safely` button (functional updater ke saath) aur `Reset` button kaam kare.",
          starterCode: `function App() {\n  const [count, setCount] = React.useState(0);\n\n  return (\n    <div style={{ padding: 20, fontFamily: "sans-serif" }}>\n      <h2 style={{ margin: "0 0 12px" }}>Live Counter: {count}</h2>\n      <div style={{ display: "flex", gap: 8 }}>\n        <button onClick={() => setCount((c) => c + 1)}>+1</button>\n        <button onClick={() => { setCount((c) => c + 1); setCount((c) => c + 1); }}>+2 Safely</button>\n        <button onClick={() => setCount(0)}>Reset</button>\n      </div>\n    </div>\n  );\n}\n`,
          language: "jsx",
          expectedDomChecks: ["useState", "=>", "onClick"],
          explanationEn: "Functional updaters `(c) => c + 1` pass each queued increment sequentially even when batched in the same click handler.",
          explanationHinglish: "Functional updater `(c) => c + 1` batched clicks mein bhi dono increments lose kiye bina apply karta hai.",
        },
        {
          id: "react-v2-ex-mcq-1",
          kind: "assessment_mcq",
          difficulty: "beginner",
          promptEn: "What happens if an event handler runs `setScore(score + 1); setScore(score + 1);` when `score === 10`?",
          promptHinglish: "Agar `score === 10` hai aur handler `setScore(score + 1); setScore(score + 1);` chalaye toh agla render kya dikhayega?",
          options: [
            "`score` becomes `12` immediately on line 1",
            "`score` becomes `12` on next render",
            "`score` becomes `11` because both read the same `10` render snapshot",
            "React throws a `DuplicateStateUpdateError`",
          ],
          correctIndex: 2,
          explanationEn: "State variables remain snapshots fixed to the current render (`10`). Calling `setScore(10 + 1)` twice sets `11`. Use `setScore(s => s + 1)` twice to get `12`.",
          explanationHinglish: "`score` us render mein `10` par fixed rehta hai, isliye dono calls `setScore(11)` bhejti hain; `12` ke liye `s => s + 1` chahiye.",
        },
      ],
    },
    {
      id: "react-v2-lesson-2",
      skillSlug: "react",
      moduleId: "react-mod-2",
      moduleTitle: "Effects, Async Cleanup & Controlled Filtering",
      slug: "effects-cleanup-and-controlled-ui",
      title: "useEffect Synchronization, Race-Condition Cleanup & Accessible Forms",
      order: 2,
      practiceMode: "frontend_live_preview",
      prerequisites: ["components-state-and-reconciliation"],
      estimatedMinutes: 30,
      sourceIds: ["src-react-learn", "src-react-reference-hooks", "src-mdn-dom-events"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "`useEffect` synchronizes a React component with external systems (network requests, timers, subscriptions, DOM APIs) after commit—and runs a cleanup function before re-running or unmounting.",
        whyItMatters:
          "Missing cleanups cause memory leaks, leaked intervals, and stale API race conditions where a slower earlier fetch overwrites newer search results.",
        whereUsed:
          "Debounced search bars, WebSocket/SSE streams, focus traps, and abortable data fetches.",
        howItWorksInternally:
          "After React commits DOM updates, it executes any previous effect's cleanup callback and then runs the new effect if dependency values (`Object.is` check) changed. Returning `() => controller.abort()` or `() => { cancelled = true; clearInterval(id); }` prevents stale async responses from calling `setState` out of order.",
        detailedExplanation:
          "Before reaching for `useEffect`, ask: is this synchronizing with an external system, or just transforming data / handling a user event? Data filtering belongs in render (wrapped in `useMemo` only if measured slow), and submit logic belongs directly inside event handlers. Every interactive form field should pair a `<label htmlFor>` with its `<input id>` so keyboard and screen-reader users can operate it reliably.",
        syntaxAndTerminology: [
          "Dependency array `[query]`: re-runs cleanup + effect whenever `query` changes.",
          "`AbortController` / `cancelled` flag: prevents stale network race conditions.",
          "Controlled input: `value={query}` paired with `onChange={(e) => setQuery(e.target.value)}`.",
        ],
        stepByStepExamples: [
          {
            title: "Filterable List Without Redundant Effect State",
            code: `function SkillFilter() {\n  const [query, setQuery] = React.useState("");\n  const items = ["Python", "Java", "React.js", "PostgreSQL", "System Design"];\n  const visible = items.filter((i) => i.toLowerCase().includes(query.trim().toLowerCase()));\n  return (\n    <div>\n      <label htmlFor="skill-q">Filter Skills: </label>\n      <input id="skill-q" value={query} onChange={(e) => setQuery(e.target.value)} />\n      <ul>{visible.map((s) => <li key={s}>{s}</li>)}</ul>\n    </div>\n  );\n}`,
            walkthrough: "Zero `useEffect` needed—filtered list derives cleanly from `query` in one pass with semantic `<label>` accessibility.",
            expectedOutput: "Typing filters list instantaneously without extra render pass.",
          },
        ],
        commonMistakes: [
          {
            mistake: "Fetching in `useEffect` without a cancellation guard or `AbortController`.",
            fix: "Track `let cancelled = false` (or `controller.abort()`) in the returned cleanup function.",
          },
        ],
        industryApplications: ["Accessible enterprise search tables and dashboard filters."],
        interviewRelevance: ["'You Might Not Need an Effect' and stale fetch race condition elimination."],
        connectionToPrevious: "Builds controlled state and key discipline from Lesson 1 into synchronized side effects.",
      },
      hinglish: {
        whatIsIt:
          "`useEffect` component ko external systems (API fetch, timers, event listeners) se sync karne ke liye hota hai—aur har rerun/unmount par purane effect ko clean karne ke liye cleanup function return karta hai.",
        whyItMatters:
          "Cleanup na likhne se timer leak hote hain aur purani slow API request naye search result ko overwrite (race condition) kar sakti hai.",
        whereUsed:
          "Live search inputs, WebSocket listeners, aur abortable fetches mein.",
        howItWorksInternally:
          "Har dependency change par React pehle pichle effect ka cleanup function chalata hai, phir naya effect run karta hai. `let cancelled = false` ya `AbortController` use karne se stale response ignore ho jata hai.",
        detailedExplanation:
          "Har jagah `useEffect` mat lagaiye! Agar sirf array filter karna hai (`items.filter(...)`), toh use seedha render mein compute karein—extra `useState` + `useEffect` unnecessary re-render aur bugs lata hai.",
        syntaxAndTerminology: [
          "`return () => controller.abort()`: stale fetch cancel karne ka standard cleanup.",
          "Accessible input: `<label htmlFor='id'>` ke saath `<input id='id' />`.",
        ],
        stepByStepExamples: [
          {
            title: "Derived Filter List (Zero Effect Needed)",
            code: `const visible = items.filter((i) => i.toLowerCase().includes(query.toLowerCase()));`,
            walkthrough: "Ek hi render mein filtered UI cleanly update hota hai.",
            expectedOutput: "Instant filtered list in preview.",
          },
        ],
        commonMistakes: [
          {
            mistake: "Derived value ko mirror state mein copy karne ke liye `useEffect` lagana.",
            fix: "Seedha render mein derive karein.",
          },
        ],
        industryApplications: ["Accessible SaaS filter UIs aur live search bars."],
        interviewRelevance: ["Stale fetch race conditions aur effect cleanup rules."],
        connectionToPrevious: "Lesson 1 ki controlled state aur key identity ko async flows se jodta hai.",
      },
      exercises: [
        {
          id: "react-v2-ex-filter-lab",
          kind: "practical_lab",
          difficulty: "independent",
          promptEn:
            "Build a live controlled Skill Filter component with an accessible `<label>` + `<input>`, case-insensitive filtering over items, and an empty-state message when 0 items match.",
          promptHinglish:
            "Ek accessible `<label>` + controlled `<input>` ke saath live filterable list banayein jo match na milne par clear empty-state message dikhaye.",
          starterCode: `function App() {\n  const [query, setQuery] = React.useState("");\n  const skills = ["Python", "Java", "React.js", "SQL", "Docker"];\n  const filtered = skills.filter((s) => s.toLowerCase().includes(query.trim().toLowerCase()));\n\n  return (\n    <div style={{ padding: 20, fontFamily: "sans-serif" }}>\n      <label htmlFor="skill-search" style={{ display: "block", fontWeight: 700, marginBottom: 6 }}>\n        Search Skills\n      </label>\n      <input\n        id="skill-search"\n        value={query}\n        onChange={(e) => setQuery(e.target.value)}\n        placeholder="Type React, Python..."\n        style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1", width: "100%", marginBottom: 12 }}\n      />\n      {filtered.length === 0 ? (\n        <p>No skills matched "{query}".</p>\n      ) : (\n        <ul>{filtered.map((s) => <li key={s}>{s}</li>)}</ul>\n      )}\n    </div>\n  );\n}\n`,
          language: "jsx",
          expectedDomChecks: ["useState", "htmlFor", "onChange", ".filter(", "key="],
          explanationEn: "Derives `filtered` cleanly during render without mirroring into extra state and handles empty matches gracefully.",
          explanationHinglish: "Render ke andar hi `filtered` nikalta hai, accessible label deta hai aur empty state safely handle karta hai.",
        },
        {
          id: "react-v2-ex-mcq-2",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "How should you handle filtering a 200-item `products` prop by `searchText` state in React?",
          promptHinglish: "React mein `products` list ko `searchText` ke basis par filter karne ka best tarika kya hai?",
          options: [
            "Maintain a separate `filteredProducts` state synchronized inside `useEffect`",
            "Compute `filteredProducts` directly during render without an extra `useState` or `useEffect`",
            "Mutate `props.products` in-place inside `onChange`",
            "Trigger `window.location.reload()` when `searchText` changes",
          ],
          correctIndex: 1,
          explanationEn: "Filtering a prop by state is derived data: computing it during render eliminates extra render cycles and out-of-sync bugs.",
          explanationHinglish: "Derived filtering ko seedha render ke andar compute karne se redundant state aur double render bugs khatam hote hain.",
        },
        {
          id: "react-v2-ex-mcq-3",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "Why must you return a cleanup function (e.g., `AbortController.abort()` or `cancelled = true`) from an async `useEffect`?",
          promptHinglish: "Async `useEffect` mein cleanup (`AbortController` ya `cancelled = true`) return karna kyon zaroori hai?",
          options: [
            "So stale slow responses or unmounted timers cannot overwrite fresh UI state or leak memory",
            "Because React refuses to mount components without a return value inside `useEffect`",
            "To convert asynchronous promises into synchronous loops",
            "It only applies to class components, never functional hooks",
          ],
          correctIndex: 0,
          explanationEn: "Cleanup guarantees that if props change or the component unmounts mid-flight, earlier requests cannot commit stale updates.",
          explanationHinglish: "Cleanup guarantee karta hai ki agar component unmount ho ya query badal jaye toh purani slow request naye UI ko overwrite na kare.",
        },
      ],
    },
  ],
  projects: [
    {
      id: "proj-react-skill-board",
      skillSlug: "react",
      title: "Interactive Study & Practice Tracker Component",
      difficulty: "intermediate",
      problemStatement:
        "Build a live interactive `App` component where students can add a practice topic (validating non-empty input), toggle completed status immutably, filter by `All | Active | Done`, and see real completed counts.",
      acceptanceCriteria: [
        "Prevent adding empty/whitespace-only tasks.",
        "Toggle task completion immutably using `.map()` matched by unique `id` key.",
        "Derive `doneCount` and `visibleTasks` during render with accessible form `<label>` + `<button>` controls.",
      ],
      starterTemplate: `function App() {\n  const [tasks, setTasks] = React.useState([\n    { id: "t1", title: "Review useState snapshots", done: true },\n    { id: "t2", title: "Build controlled filter UI", done: false },\n  ]);\n  const [input, setInput] = React.useState("");\n  const [filter, setFilter] = React.useState("all");\n\n  const addTask = (e) => {\n    e.preventDefault();\n    const clean = input.trim();\n    if (!clean) return;\n    setTasks((prev) => [...prev, { id: String(Date.now()), title: clean, done: false }]);\n    setInput("");\n  };\n\n  const toggleTask = (id) => {\n    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));\n  };\n\n  const visible = tasks.filter((t) => (filter === "done" ? t.done : filter === "active" ? !t.done : true));\n  const doneCount = tasks.filter((t) => t.done).length;\n\n  return (\n    <div style={{ padding: 20, fontFamily: "sans-serif" }}>\n      <h3 style={{ margin: "0 0 8px" }}>Study Tracker ({doneCount}/{tasks.length} done)</h3>\n      <form onSubmit={addTask} style={{ display: "flex", gap: 8, marginBottom: 12 }}>\n        <label htmlFor="new-task-input" style={{ position: "absolute", left: -9999 }}>New Task</label>\n        <input id="new-task-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Add topic..." />\n        <button type="submit">Add</button>\n      </form>\n      <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>\n        {["all", "active", "done"].map((f) => (\n          <button key={f} type="button" onClick={() => setFilter(f)} style={{ fontWeight: filter === f ? 800 : 400 }}>{f}</button>\n        ))}\n      </div>\n      <ul>\n        {visible.map((t) => (\n          <li key={t.id}>\n            <label><input type="checkbox" checked={t.done} onChange={() => toggleTask(t.id)} /> {t.title}</label>\n          </li>\n        ))}\n      </ul>\n    </div>\n  );\n}\n`,
      verificationType: "react_component_checks",
      automatedChecks: [
        { id: "rchk-immutable", label: "Uses immutable .map() / spread updates", patternOrExpectation: ".map(" },
        { id: "rchk-keys", label: "Binds stable key prop on list items", patternOrExpectation: "key=" },
        { id: "rchk-label", label: "Includes accessible form label", patternOrExpectation: "htmlFor" },
      ],
      publicationStatus: "published",
      rubric: [
        { id: "rr1", criterion: "Immutable State Updates & Functional Updaters", maxPoints: 40, evidenceRequirement: "Uses spread `[...prev, ...]` and `prev.map(...)` without mutation." },
        { id: "rr2", criterion: "Reconciliation Keys & Derived Filtering", maxPoints: 35, evidenceRequirement: "Stable `key` on mapped items and derived `visible`/`doneCount`." },
        { id: "rr3", criterion: "Input Validation & Accessibility", maxPoints: 25, evidenceRequirement: "Guards blank input and associates `<label htmlFor>`." },
      ],
    },
  ],
  finalAssessmentQuestionIds: ["react-v2-ex-mcq-1", "react-v2-ex-mcq-2", "react-v2-ex-mcq-3"],
};
