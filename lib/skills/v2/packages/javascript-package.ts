/**
 * lib/skills/v2/packages/javascript-package.ts
 *
 * Production Batch 01 Curriculum Package: JavaScript (PROG-006)
 * Closures, Prototypes, `this` Binding, Coercion Traps & Async Event-Loop Microtasks.
 * Grounded strictly in MDN Web Docs & Ecma International ECMA-262 Specification.
 */

import { FullSkillPackage } from "../types";
import { getSkillBySlug } from "../catalog";
import { getVerifiedSourcesForSkill } from "../source-registry";
import { JAVASCRIPT_ASSESSMENTS, JAVASCRIPT_DIAGNOSTIC_ASSESSMENT } from "./javascript-assessments";

const jsSkill = getSkillBySlug("javascript")!;
const jsSources = getVerifiedSourcesForSkill("javascript");

export const JAVASCRIPT_SKILL_PACKAGE: FullSkillPackage = {
  skill: jsSkill,
  sources: jsSources,
  curriculumHierarchy: [
    {
      id: "js-mod-0",
      levelNumber: 0,
      levelTitle: "Level 0: Entry Diagnostic",
      title: "Baseline JS Scope, Async & Coercion Check",
      objective: "Evaluate existing fluency with TDZ, strict equality, microtasks, and `this` binding.",
      prerequisiteModuleIds: [],
      topics: [{ id: "js-top-0", slug: "js-diagnostic", title: "Entry Competency Probe", subtopics: ["TDZ & Closures", "Microtasks vs Timers", "Lexical vs Dynamic this", "Coercion Guards"] }],
      moduleAssessmentId: "js-assess-diagnostic-l0",
    },
    {
      id: "js-mod-1",
      levelNumber: 1,
      levelTitle: "Level 1: Core Execution & Closures",
      title: "Module 1: Closures, TDZ & Strict Equality",
      objective: "Master Lexical Environments, closure memory retention, and coercion-free equality.",
      prerequisiteModuleIds: [],
      topics: [{ id: "js-top-1", slug: "closures-and-execution-context", title: "1.1 Closures, TDZ & `===` Semantics", subtopics: ["[[Environment]] link", "Temporal Dead Zone", "=== vs ==", "NaN & parseInt radix"], lessonSlug: "closures-and-execution-context" }],
      checkpointAssessmentId: "js-chk-m1",
    },
    {
      id: "js-mod-2",
      levelNumber: 2,
      levelTitle: "Level 2: Asynchronous JavaScript",
      title: "Module 2: Event Loop, Promises & Microtasks",
      objective: "Trace synchronous call stack, microtask queue priority, and parallel combinators.",
      prerequisiteModuleIds: ["js-mod-1"],
      topics: [{ id: "js-top-2", slug: "event-loop-and-promises", title: "2.1 Event Loop & `Promise.allSettled`", subtopics: ["Call Stack vs Queues", "Microtask drain rule", "Parallel fetching", "forEach async trap"], lessonSlug: "event-loop-and-promises" }],
      checkpointAssessmentId: "js-chk-m1",
    },
    {
      id: "js-mod-3",
      levelNumber: 3,
      levelTitle: "Level 3: Prototypes, Objects & Immutability",
      title: "Module 3: Prototypes, `this` Binding & Safe Cloning",
      objective: "Resolve prototype chains, bind method receivers explicitly, and apply immutable transforms.",
      prerequisiteModuleIds: ["js-mod-2"],
      topics: [{ id: "js-top-3", slug: "prototypes-classes-and-this", title: "3.1 Prototypes, `this` & `structuredClone`", subtopics: ["[[Prototype]] lookup", "Method receiver loss", "Arrow lexical this", "toSorted() & structuredClone()"], lessonSlug: "prototypes-classes-and-this" }],
      moduleAssessmentId: "js-mod-assess-proto",
    },
    {
      id: "js-mod-4",
      levelNumber: 4,
      levelTitle: "Level 4: Resilience, Performance & Placement",
      title: "Module 4: Race Prevention, Numeric Precision & Placement",
      objective: "Eliminate stale UI fetches, IEEE 754 float drift, and prototype pollution vulnerabilities.",
      prerequisiteModuleIds: ["js-mod-3"],
      topics: [{ id: "js-top-4", slug: "async-resilience-and-modules", title: "4.1 AbortController, Numeric Guard & Security", subtopics: ["AbortController races", "Number.isSafeInteger", "Object.create(null)", "ESM strict mode"], lessonSlug: "async-resilience-and-modules" }],
      moduleAssessmentId: "js-assess-final",
    },
  ],
  diagnosticAssessment: JAVASCRIPT_DIAGNOSTIC_ASSESSMENT,
  assessments: JAVASCRIPT_ASSESSMENTS,
  placementOverlayModuleIds: ["js-mod-1", "js-mod-2", "js-mod-3", "js-mod-4"],
  lessons: [
    {
      id: "js-v2-lesson-1",
      skillSlug: "javascript",
      moduleId: "js-mod-1",
      moduleTitle: "Scope, Closures, `this` & Coercion",
      slug: "closures-and-execution-context",
      title: "Lexical Closures, TDZ & Strict Equality Semantics",
      order: 1,
      practiceMode: "code_runner",
      prerequisites: [],
      estimatedMinutes: 30,
      sourceIds: ["src-js-mdn-guide", "src-js-ecma262"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "In JavaScript, functions carry a hidden `[[Environment]]` reference to the lexical scope in which they were created—forming a closure that remembers outer variables even after the outer function has returned.",
        whyItMatters:
          "Understanding closures, `let`/`const` Temporal Dead Zone (TDZ), and strict equality (`===` vs `==`) eliminates stale event handler state, accidental loop variable sharing (`var`), and silent coercion bugs.",
        whereUsed:
          "React hooks, memoizers, debouncers, private module counters, and Express middleware factories.",
        howItWorksInternally:
          "When an outer function finishes executing, its stack execution context pops, yet heap-allocated Lexical Environment records referenced by returned inner functions remain alive for the garbage collector as long as those inner closures exist. Using `var` inside a `for` loop creates one shared function-scoped binding across iterations, whereas `let` creates a fresh per-iteration lexical binding.",
        detailedExplanation:
          "Always prefer `const` by default and `let` when reassignment is genuinely needed. Reading a `let`/`const` variable before its initialization line triggers a `ReferenceError` (TDZ), avoiding `var`'s misleading `undefined` hoisting. Also enforce `===` / `!==` so `'0' == false` coercion anomalies cannot sneak into business conditions; use explicit conversions (`Number()`, `String()`, `Boolean()`).",
        syntaxAndTerminology: [
          "Closure: function + reference to its surrounding Lexical Environment.",
          "Temporal Dead Zone (TDZ): region between block entry and `let`/`const` initialization.",
          "Strict Equality (`===`): checks both type and value without coercion (note `NaN !== NaN`; use `Number.isNaN`).",
        ],
        syntaxCallouts: [
          { token: "const / let", label: "Block-scoped TDZ binding", tone: "purple" },
          { token: "===", label: "Strict no-coercion compare", tone: "blue" },
          { token: "new Set()", label: "O(1) order-preserving dedupe", tone: "emerald" },
        ],
        flowchartSteps: [
          { id: "js1-1", label: "Invoke outer factory `createBoundedCounter(2)`", type: "start" },
          { id: "js1-2", label: "Allocate Lexical Env `{ count: 0 }` on Heap", type: "process" },
          { id: "js1-3", label: "Return inner function retaining `[[Environment]]`", type: "end" },
        ],
        revisionNotes: {
          keyDefinitions: [
            { term: "Closure", definition: "Function bundled with its outer lexical scope `[[Environment]]` surviving outer return." },
            { term: "TDZ", definition: "Zone before `let`/`const` initialization line throwing `ReferenceError` if read early." },
          ],
          syntaxReference: ["`===` / `!==`", "`Number.isNaN(x)`", "`Number.isFinite(x)`"],
          interviewBullets: ["`var` vs `let` inside async loops", "Why `['1','7','11'].map(parseInt)` yields `[1, NaN, 3]`"],
        },
        stepByStepExamples: [
          {
            title: "Private State Counter via Closure Factory",
            code: `function createBoundedCounter(limit) {\n  let count = 0;\n  return function increment() {\n    if (count < limit) count += 1;\n    return count;\n  };\n}\nconst next = createBoundedCounter(2);\nconsole.log(next(), next(), next());`,
            walkthrough: "`count` lives inside the closed-over Lexical Environment of `createBoundedCounter` and cannot be tampered with externally.",
            expectedOutput: `1 2 2`,
          },
        ],
        visualDiagramAscii: `createBoundedCounter(2) returns -> [Closure Fn] --([[Environment]])--> { count: 0, limit: 2 } (Heap)`,
        commonMistakes: [
          {
            mistake: "Using `==` against untrusted string/boolean payloads (`' ' == 0` evaluates to `true`).",
            fix: "Use `===` strictly and validate/coerce inputs explicitly beforehand.",
          },
          {
            mistake: "Expecting an arrow function's `this` to rebind dynamically with `.call(obj)`.",
            fix: "Arrow functions inherit lexical `this` permanently; use a regular function expression when dynamic receiver binding is needed.",
          },
        ],
        industryApplications: [
          "Rate-limiting and debounce wrappers in frontend SPAs.",
          "Encapsulated SDK configuration clients.",
        ],
        interviewRelevance: [
          "Classic interview staples: `var` vs `let` inside `setTimeout` loops, closure memory behavior, and `this` rules.",
        ],
        connectionToPrevious: "Refines scope & lifetime rules from Programming Fundamentals onto ECMAScript lexical environments.",
      },
      hinglish: {
        whatIsIt:
          "JavaScript mein jab ek inner function apne bahar wale scope ke variables ko function return hone ke baad bhi yaad rakhta hai, toh use Closure kehte hain.",
        whyItMatters:
          "Closures, `let`/`const` Temporal Dead Zone (TDZ) aur `===` samajhne se stale state aur coercion bugs (`'0' == false`) door rehte hain.",
        whereUsed:
          "Hooks, memoization, debouncers, private counters aur middleware factories mein.",
        howItWorksInternally:
          "Outer function return hone par stack frame hat jaata hai, par jis Lexical Environment ko inner function reference kar raha hai woh heap mein zinda rehta hai. `for (var i...)` poore loop mein ek hi variable share karta hai, jabki `let` har iteration ke liye nayi binding banata hai.",
        detailedExplanation:
          "`const` default rakhein aur `let` sirf tab use karein jab value change ho. Declaration se pehle access karne par TDZ `ReferenceError` deta hai. Comparisons mein hamesha `===` lagayein taaki implicit type coercion unexpected bugs na laaye.",
        syntaxAndTerminology: [
          "Closure: function plus uska outer lexical scope reference.",
          "`===` vs `==`: `===` bina type convert kiye compare karta hai.",
        ],
        stepByStepExamples: [
          {
            title: "Closure Counter with Upper Limit",
            code: `function createBoundedCounter(limit) {\n  let count = 0;\n  return () => {\n    if (count < limit) count += 1;\n    return count;\n  };\n}`,
            walkthrough: "Har call closed-over `count` ko safe tarike se increment karti hai jab tak `limit` na aa jaye.",
            expectedOutput: `1 2 2`,
          },
        ],
        commonMistakes: [
          {
            mistake: "`==` use karna jahan `' ' == 0` true ho jaata hai.",
            fix: "Hamesha `===` aur explicit `Number()` conversions use karein.",
          },
        ],
        industryApplications: ["Frontend debouncers aur stateful SDK wrappers."],
        interviewRelevance: ["Closures aur loop `var` vs `let` sabse common JS interview questions hain."],
        revisionNotes: {
          keyDefinitions: [
            { term: "Closure", definition: "Inner function outer variables ko function return ke baad bhi retain rakhta hai." },
          ],
          syntaxReference: ["`===` vs `==`", "`const` default"],
          interviewBullets: ["Closure lexical memory aur TDZ error"],
        },
        connectionToPrevious: "Programming Fundamentals ke scope concept ko ECMAScript closures par apply karta hai.",
      },
      exercises: [
        {
          id: "js-v2-ex-memoize",
          kind: "guided_coding",
          difficulty: "guided",
          promptEn:
            "Implement `uniqueNormalizedTags(tags)` in JavaScript: keep only non-empty trimmed lowercase strings, deduplicated while preserving first-seen order (do NOT mutate the input array).",
          promptHinglish:
            "`uniqueNormalizedTags(tags)` JavaScript mein likho jo non-empty strings ko trim + lowercase karke unique order mein return kare (input array mutate mat karna).",
          starterCode: `function uniqueNormalizedTags(tags) {\n  // Return fresh deduplicated array of normalized lowercase tags\n  return [];\n}\n`,
          entryFunction: "uniqueNormalizedTags",
          language: "javascript",
          testCases: [
            { id: "js-t1", input: '[" JS ", "js", "", "Node"]', args: [[" JS ", "js", "", "Node"]], expected: ["js", "node"], isHidden: false },
            { id: "js-t2", input: '[null, " API", "api "]', args: [[null, " API", "api "]], expected: ["api"], isHidden: true },
            { id: "js-t3", input: "[]", args: [[]], expected: [], isHidden: true },
          ],
          explanationEn: "Filter `typeof t === 'string'`, trim & lowercase, then preserve order with a `Set` (`Array.from(seen)`).",
          explanationHinglish: "`typeof t === 'string'` check karein, `.trim().toLowerCase()` lagayein, aur `Set` se duplicates hatayein.",
        },
        {
          id: "js-v2-ex-mcq-1",
          kind: "assessment_mcq",
          difficulty: "beginner",
          promptEn: "What does `['1', '7', '11'].map(parseInt)` return in JavaScript, and why?",
          promptHinglish: "JavaScript mein `['1', '7', '11'].map(parseInt)` kya output deta hai?",
          options: [
            "[1, NaN, 3] because `.map` passes `(value, index)` as `(string, radix)` to `parseInt`",
            "[1, 7, 11] cleanly",
            "Throws SyntaxError during array iteration",
            "[1, NaN, NaN]",
          ],
          correctIndex: 0,
          explanationEn: "`Array.prototype.map` invokes `parseInt('1', 0)`, `parseInt('7', 1)` (`NaN` because radix 1 is invalid), and `parseInt('11', 2)` (`3` in binary).",
          explanationHinglish: "`.map` callback ko `(element, index)` bhejta hai jo `parseInt` ka radix ban jaata hai (`radix=1` -> `NaN`, `radix=2` -> `3`).",
        },
      ],
    },
    {
      id: "js-v2-lesson-2",
      skillSlug: "javascript",
      moduleId: "js-mod-2",
      moduleTitle: "Event Loop, Microtasks & Promise Combinators",
      slug: "event-loop-and-promises",
      title: "Event Loop Scheduling, Microtask Queue & Safe Async Patterns",
      order: 2,
      practiceMode: "code_runner",
      prerequisites: ["closures-and-execution-context"],
      estimatedMinutes: 35,
      sourceIds: ["src-js-mdn-guide", "src-js-ecma262"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "JavaScript executes code on a single main call stack while coordinating asynchronous callbacks through two prioritized queues: Microtasks (resolved Promise `.then`/`.catch`/await continuations) and Macrotasks (`setTimeout`, DOM/I/O events).",
        whyItMatters:
          "Misordering microtasks vs timers or calling `await` sequentially inside loops causes hidden waterfall latency, unhandled rejections, and race conditions when responses arrive out of order.",
        whereUsed:
          "Concurrent `fetch` aggregation (`Promise.allSettled`), cancelling stale searches with `AbortController`, and responsive browser rendering.",
        howItWorksInternally:
          "After synchronous call-stack frames empty, the JavaScript engine completely drains the Microtask queue—including newly queued microtasks—BEFORE running the next single Macrotask (like `setTimeout(..., 0)`) or repainting browser frames.",
        detailedExplanation:
          "Use `Promise.all` when all concurrent async steps must succeed together, and `Promise.allSettled` when partial failures should be reported cleanly without discarding fulfilled results. Never `await` independent HTTP calls one-by-one in a `for` loop when `Promise.all` can run them concurrently. Always guard `JSON.parse` and `async` chains inside `try/catch` blocks.",
        syntaxAndTerminology: [
          "Microtask queue: Promise reactions & `queueMicrotask`; drained completely after each synchronous task.",
          "`Promise.allSettled`: returns array of `{ status: 'fulfilled'|'rejected', value|reason }` without short-circuiting.",
          "`AbortController`: cancels obsolete `fetch` requests on component unmount or rapid re-queries.",
        ],
        stepByStepExamples: [
          {
            title: "Deterministic Sync -> Microtask -> Macrotask Ordering",
            code: `console.log("1: sync start");\nsetTimeout(() => console.log("4: macrotask"), 0);\nPromise.resolve().then(() => console.log("3: microtask"));\nconsole.log("2: sync end");`,
            walkthrough: "Synchronous logs run first (1, 2), then microtask queue drains completely (3), then the macrotask timer runs (4).",
            expectedOutput: `1: sync start\n2: sync end\n3: microtask\n4: macrotask`,
          },
        ],
        visualDiagramAscii: `Call Stack Empty -> Drain ALL Microtasks (Promises) -> Render Frame -> Run 1 Macrotask (setTimeout) -> Repeat`,
        flowchartSteps: [
          { id: "js2-1", label: "Execute Synchronous Call Stack Frames", type: "start" },
          { id: "js2-2", label: "Drain ENTIRE Microtask Queue (Promises/await)", type: "process" },
          { id: "js2-3", label: "Run ONE Macrotask (`setTimeout` / I/O)", type: "end" },
        ],
        revisionNotes: {
          keyDefinitions: [
            { term: "Microtask Priority", definition: "All queued Promise callbacks drain before the next timer macrotask runs." },
            { term: "`Promise.allSettled`", definition: "Waits cleanly for every promise regardless of partial failures." },
          ],
          syntaxReference: ["`Promise.all(urls.map(...))`", "`Promise.allSettled(...)`"],
          interviewBullets: ["Sync vs Promise vs setTimeout ordering", "Why `.forEach(async ...)` skips await"],
        },
        commonMistakes: [
          {
            mistake: "Sequential `await` inside `for (const url of urls)` turning 5 concurrent 100ms requests into 500ms.",
            fix: "Map URLs to Promises and await `Promise.all(urls.map(fetchOne))`.",
          },
          {
            mistake: "Assuming `.forEach(async item => ...)` waits for async operations to finish.",
            fix: "`Array.prototype.forEach` ignores returned Promises; use `for...of` (sequential) or `Promise.all(items.map(...))` (parallel).",
          },
        ],
        industryApplications: [
          "Fan-out API aggregation gateways.",
          "Race-safe autocomplete search bars using `AbortController`.",
        ],
        interviewRelevance: [
          "Event loop console-log order questions and `Promise.all` vs `Promise.allSettled` trade-offs are tested in nearly every JS/Frontend round.",
        ],
        connectionToPrevious: "Relies on closure capture inside Promise `.then()` and `async` continuations.",
      },
      hinglish: {
        whatIsIt:
          "JavaScript ek single call stack par chalta hai par asynchronous tasks ko do queues se schedule karta hai: Microtasks (Promises/`await`) aur Macrotasks (`setTimeout`, I/O).",
        whyItMatters:
          "Queue order ya loop mein `await` ki galti se APIs slow ho jaati hain (waterfall latency) aur unhandled rejection bugs aate hain.",
        whereUsed:
          "Parallel API fetching, `AbortController` search cancellation aur non-blocking UI updates mein.",
        howItWorksInternally:
          "Jab synchronous stack khaali hota hai, engine pehle poori Microtask queue khaali karta hai—tabhi jaakar agli Macrotask (`setTimeout(..., 0)`) chalti hai.",
        detailedExplanation:
          "Independent async calls ko `for` loop mein sequentially `await` karne ki bajaye `Promise.all` ya `Promise.allSettled` use karein. Dhyan rakhein `.forEach(async ...)` promises ka wait nahi karta.",
        syntaxAndTerminology: [
          "Microtask priority: Promises hamesha `setTimeout(fn, 0)` se pehle chalte hain.",
          "`Promise.allSettled`: kuch fail hone par bhi baaki results preserve rakhta hai.",
        ],
        stepByStepExamples: [
          {
            title: "Execution Order: Sync, Microtask, Macrotask",
            code: `console.log("sync-1");\nsetTimeout(() => console.log("timer"), 0);\nPromise.resolve().then(() => console.log("promise"));\nconsole.log("sync-2");`,
            walkthrough: "Order hamesha `sync-1 -> sync-2 -> promise -> timer` hota hai.",
            expectedOutput: `sync-1, sync-2, promise, timer`,
          },
        ],
        commonMistakes: [
          {
            mistake: "`.forEach(async ...)` ke baad agle line mein data ready maan lena.",
            fix: "`Promise.all(arr.map(async ...))` use karein.",
          },
        ],
        industryApplications: ["Parallel dashboard data loading aur UI cancelation."],
        interviewRelevance: ["Event-loop output prediction lagbhag har Frontend/JS interview mein aata hai."],
        connectionToPrevious: "Lesson 1 ke closures async callbacks mein variables kaise capture hote hain ye explain karte hain.",
        revisionNotes: {
          keyDefinitions: [
            { term: "Microtask vs Macrotask", definition: "Promise `.then` hamesha `setTimeout(..., 0)` se pehle execute hota hai." },
          ],
          syntaxReference: ["`Promise.allSettled`", "`AbortController`"],
          interviewBullets: ["Event loop order & sequential `await` trap"],
        },
      },
      exercises: [
        {
          id: "js-v2-ex-group-by-role",
          kind: "practical_lab",
          difficulty: "intermediate",
          promptEn:
            "Implement `summarizeByCategory(records)` in JS: given `{ category, amount }` entries, sum numeric finite `amount` per non-empty string `category`, returning `{}` safely if input is empty or non-array.",
          promptHinglish:
            "`summarizeByCategory(records)` JS mein likho: har valid non-empty string `category` ke finite numeric `amount` ko sum karke object return karein.",
          starterCode: `function summarizeByCategory(records) {\n  if (!Array.isArray(records)) return {};\n  return {};\n}\n`,
          entryFunction: "summarizeByCategory",
          language: "javascript",
          testCases: [
            { id: "js-g1", input: "valid items", args: [[{ category: "cloud", amount: 25 }, { category: "cloud", amount: 15 }, { category: "ai", amount: 10 }]], expected: { ai: 10, cloud: 40 }, isHidden: false },
            { id: "js-g2", input: "malformed guard", args: [[{ category: "", amount: 99 }, { category: "ai", amount: "bad" }, { category: "ai", amount: 5 }]], expected: { ai: 5 }, isHidden: true },
          ],
          explanationEn: "Validate `typeof r?.category === 'string' && r.category` and `Number.isFinite(r?.amount)` cleanly using `Object.create(null)` or fresh plain object.",
          explanationHinglish: "`Number.isFinite` aur non-empty string check lagayein taaki `NaN` ya string concatenation bugs na aayein.",
        },
        {
          id: "js-v2-ex-mcq-2",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "Between `setTimeout(() => log('T'), 0)` and `Promise.resolve().then(() => log('P'))`, which runs first after synchronous code completes?",
          promptHinglish: "`setTimeout(fn, 0)` aur resolved `Promise.then(fn)` mein se synchronous code ke baad pehle kaun chalta hai?",
          options: [
            "`T` runs first because timer delay is 0ms",
            "Execution order is random depending on CPU cores",
            "`P` runs first because Promise callbacks sit in the higher-priority Microtask queue",
            "Neither runs until the user moves the mouse",
          ],
          correctIndex: 2,
          explanationEn: "The JS engine drains the entire Microtask queue (`P`) before picking up the next Macrotask (`T`).",
          explanationHinglish: "Engine har tick ke baad pehle Microtask queue (`Promise`) poori khaali karta hai, phir `setTimeout` chalta hai.",
        },
        {
          id: "js-v2-ex-mcq-3",
          kind: "assessment_mcq",
          difficulty: "advanced",
          promptEn: "What does `Number.isFinite(value)` prevent that global `isFinite(value)` allows?",
          promptHinglish: "`Number.isFinite(value)`, global `isFinite(value)` ke comparison mein kaunsa bug rokta hai?",
          options: [
            "Implicit type coercion of `'42'`, `''`, or `true` into numbers",
            "Memory leaks in closures",
            "Prototype pollution",
            "Floating-point overflow above 32 bits",
          ],
          correctIndex: 0,
          explanationEn: "Global `isFinite('42')` and `isFinite('')` coerce strings to numbers (`true`), whereas `Number.isFinite` checks `typeof value === 'number'` strictly without coercion.",
          explanationHinglish: "Global `isFinite('')` string ko 0 mein coerce kar deta hai; `Number.isFinite` sirf actual valid numbers par `true` deta hai.",
        },
      ],
    },
    {
      id: "js-v2-lesson-3",
      skillSlug: "javascript",
      moduleId: "js-mod-3",
      moduleTitle: "Prototypes, `this` Binding & Safe Cloning",
      slug: "prototypes-classes-and-this",
      title: "Prototype Chain Resolution, `this` Receiver Rules & Non-Mutating Arrays",
      order: 3,
      levelNumber: 3,
      subtopics: ["[[Prototype]] delegation chain", "Receiver binding loss on detached methods", "ES2023 toSorted() vs sort()", "structuredClone() deep copies"],
      practiceMode: "code_runner",
      prerequisites: ["event-loop-and-promises"],
      estimatedMinutes: 30,
      sourceIds: ["src-js-mdn-guide", "src-js-ecma262"],
      checkpointAssessmentId: "js-mod-assess-proto",
      publicationStatus: "published",
      en: {
        whatIsIt:
          "JavaScript classes compile cleanly onto prototype delegation (`[[Prototype]]`), while regular functions determine `this` dynamically from the call site rather than declaration location.",
        whyItMatters:
          "Passing `obj.method` directly into callbacks drops its `this` receiver (`undefined` in strict mode), and calling `.sort()` / `{ ...nested }` mutates shared caller state silently.",
        whereUsed:
          "Class services, React event handler bindings, Redux/state reducers, and safe sorting utilities.",
        howItWorksInternally:
          "Property reads walk the instance object first, then follow its internal `[[Prototype]]` link up to `Class.prototype` and `Object.prototype` until resolved or reaching `null`. Method extraction `const f = svc.run; f()` calls `f` with no left-of-dot receiver, binding `this = undefined` in ES Modules.",
        detailedExplanation:
          "Bind methods safely with arrow properties, wrapper lambdas `() => svc.run()`, or `.bind(svc)`. Prefer `arr.toSorted(cmp)` or `[...arr].sort(cmp)` over mutating `arr.sort()`, and use native `structuredClone(obj)` for nested deep cloning instead of `{ ...obj }` spread.",
        syntaxAndTerminology: [
          "`this` call-site rule: determined by object left of dot at invocation (`obj.fn()`).",
          "`structuredClone(val)`: native recursive deep copy supporting nested Maps, Sets & Dates.",
          "`toSorted(cmp)`: returns fresh sorted array without modifying input.",
        ],
        stepByStepExamples: [
          {
            title: "Non-Mutating Top-N Sort Helper",
            code: `function topNScores(scores, n) {\n  return [...scores].sort((a, b) => b - a).slice(0, n);\n}\nconst orig = [10, 50, 20];\nconsole.log(topNScores(orig, 2), orig);`,
            walkthrough: "Spreading `[...scores]` before `.sort()` keeps `orig` in its original order cleanly.",
            expectedOutput: `[ 50, 20 ] [ 10, 50, 20 ]`,
          },
        ],
        visualDiagramAscii: `instance --([[Prototype]])--> MyService.prototype --([[Prototype]])--> Object.prototype -> null`,
        revisionNotes: {
          keyDefinitions: [
            { term: "Receiver Loss", definition: "Detaching `const fn = obj.method` sets `this = undefined` inside strict mode/ESM calls." },
            { term: "Shallow vs Deep Clone", definition: "Spread `{...obj}` aliases nested arrays; `structuredClone(obj)` copies deeply." },
          ],
          syntaxReference: ["`structuredClone(obj)`", "`[...arr].sort(cmp)`"],
          interviewBullets: ["Explain prototype chain lookup", "Arrow vs regular function `this`"],
        },
        commonMistakes: [
          { mistake: "Expecting `{ ...user }` to clone nested `user.roles` array.", fix: "Use `structuredClone(user)` whenever nested fields mutate." },
        ],
        industryApplications: ["Immutable Redux/React state updates & service class callbacks."],
        interviewRelevance: ["Prototype inheritance & `this` binding (`call`/`apply`/`bind`) core questions."],
        connectionToPrevious: "Extends closure capture rules into object method delegation and receiver binding.",
      },
      hinglish: {
        whatIsIt:
          "JavaScript classes internally Prototype delegation (`[[Prototype]]`) par kaam karti hain, aur normal functions ka `this` unke call-site (dot ke baayein object) se decide hota hai.",
        whyItMatters:
          "`const fn = service.save; fn()` karne par `this` kho jaata hai (`undefined`), aur direct `.sort()` caller ke original array ko bigaad deta hai.",
        whereUsed:
          "Service methods, state reducers aur immutability-safe frontend helpers mein.",
        howItWorksInternally:
          "Property access pehle object par check hota hai, phir `[[Prototype]]` chain ke zariye `Object.prototype` tak search hota hai. Deep clone ke liye `structuredClone()` nested arrays/Maps ko bhi naya banata hai.",
        detailedExplanation:
          "Original array safe rakhne ke liye `[...arr].sort(...)` ya `toSorted()` use karein, aur nested objects copy karne ke liye `structuredClone()` lagayein.",
        syntaxAndTerminology: [
          "`structuredClone(obj)`: safe native deep clone.",
          "`[...arr].sort((a,b) => b - a)`: original array ko untouched rakhta hai.",
        ],
        stepByStepExamples: [
          {
            title: "Immutable Top Scores Helper",
            code: `function topNScores(scores, n) {\n  return [...scores].sort((a, b) => b - a).slice(0, n);\n}`,
            walkthrough: "Spread copy par sort chalta hai isliye input array safe rehta hai.",
            expectedOutput: `Sorted slice with caller untouched`,
          },
        ],
        revisionNotes: {
          keyDefinitions: [{ term: "`this` rule", definition: "Normal function mein `this` call-site decide karta hai; arrow function mein outer lexical scope." }],
          syntaxReference: ["`structuredClone(x)`", "`fn.bind(ctx)`"],
          interviewBullets: ["Prototype lookup chain & shallow vs deep clone."],
        },
        commonMistakes: [{ mistake: "Nested objects ko `{ ...obj }` se cloned maan lena.", fix: "`structuredClone(obj)` use karein." }],
        industryApplications: ["Immutable React/Node data utilities."],
        interviewRelevance: ["JS `this` binding aur prototype inheritance interview staples."],
        connectionToPrevious: "Closures ke baad object delegation aur receiver rules explain karta hai.",
      },
      exercises: [
        {
          id: "js-v2-ex-immutable-top",
          kind: "practical_lab",
          difficulty: "intermediate",
          promptEn:
            "Implement `topKUniqueScores(scores, k)` in JS: filter finite numbers, deduplicate cleanly, return top `k` descending WITHOUT mutating `scores`.",
          promptHinglish:
            "`topKUniqueScores(scores, k)` JS mein likho jo valid numbers ko deduplicate karke bina original array mutate kiye top `k` descending return kare.",
          starterCode: `function topKUniqueScores(scores, k) {\n  if (!Array.isArray(scores) || k <= 0) return [];\n  return [];\n}\n`,
          entryFunction: "topKUniqueScores",
          language: "javascript",
          testCases: [
            { id: "js-top1", input: "[40, 95, 40, 80], k=2", args: [[40, 95, 40, 80], 2], expected: [95, 80], isHidden: false },
            { id: "js-top2", input: "malformed + k=0", args: [[10, "bad", null, 30], 1], expected: [30], isHidden: true },
          ],
          explanationEn: "Deduplicate finite numbers with `new Set(scores.filter(Number.isFinite))`, spread to sort descending `(a, b) => b - a`, and `.slice(0, k)`.",
          explanationHinglish: "`Number.isFinite` + `Set` se unique numbers nikal kar descending sort + `.slice(0, k)` return karein.",
        },
        {
          id: "js-v2-ex-mcq-4",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "Which expression avoids mutating `nums` while returning a sorted numeric copy `[1, 2, 10]` (note lexicographic sort traps!)?",
          promptHinglish: "`nums` ko mutate kiye bina numeric ascending sort `[1, 2, 10]` kaunsa expression dega?",
          options: [
            "`nums.sort()`",
            "`[...nums].sort((a, b) => a - b)`",
            "`nums.reverse()`",
            "`[...nums].sort()` (no comparator)",
          ],
          correctIndex: 1,
          explanationEn: "Default `.sort()` without comparator sorts strings (`'10' < '2'`); `[...nums].sort((a, b) => a - b)` copies and sorts numerically.",
          explanationHinglish: "Default `.sort()` string order (`'10'` pehle `'2'` se) deta hai; `[...nums].sort((a,b) => a - b)` safe numeric sort karta hai.",
        },
      ],
    },
    {
      id: "js-v2-lesson-4",
      skillSlug: "javascript",
      moduleId: "js-mod-4",
      moduleTitle: "Race Prevention, Numeric Precision & Security",
      slug: "async-resilience-and-modules",
      title: "AbortController Concurrency, Safe Integers & Prototype Pollution Defense",
      order: 4,
      levelNumber: 4,
      subtopics: ["AbortController signal cancellation", "Number.isSafeInteger & IEEE 754 precision", "Null-prototype dictionaries Object.create(null)", "Safe JSON parsing & ESM modules"],
      practiceMode: "code_runner",
      prerequisites: ["prototypes-classes-and-this"],
      estimatedMinutes: 30,
      sourceIds: ["src-js-mdn-guide", "src-js-ecma262"],
      checkpointAssessmentId: "js-assess-final",
      publicationStatus: "published",
      en: {
        whatIsIt:
          "Production JavaScript engineering guards against async stale-response races (`AbortController`), IEEE 754 floating-point drift (`Number.isSafeInteger`), and prototype-key collisions (`__proto__` / `constructor`) inside dynamic dictionaries.",
        whyItMatters:
          "Unbounded search requests flicker stale UI state, naive `amount += 0.1` accumulates rounding drift on invoices, and `counts[untrustedKey]` mutating a regular `{}` object fails when `untrustedKey === 'toString'` or `'constructor'`!",
        whereUsed:
          "Fintech billing engines, SaaS multi-tenant caches, search typeahead inputs, and Node.js API validators.",
        howItWorksInternally:
          "Passing dynamic untrusted keys into a standard `{}` object inherits keys from `Object.prototype` (`'constructor'` resolves to a function instead of `undefined`!). Using `new Map()` or `Object.create(null)` eliminates prototype inheritance entirely.",
        detailedExplanation:
          "Always aggregate untrusted string keys inside a `Map` or `Object.create(null)`. Guard currency totals in minor units (cents/paise) with `Number.isSafeInteger(val) && val >= 0`, and attach an `AbortController` to cancel superseded network calls.",
        syntaxAndTerminology: [
          "`Object.create(null)` / `new Map()`: immune to `'constructor'` & `'__proto__'` key collisions.",
          "`Number.isSafeInteger(x)`: checks integer within `[-2^53+1, 2^53-1]` without float rounding.",
        ],
        stepByStepExamples: [
          {
            title: "Prototype-Safe Key Frequency Counter",
            code: `function safeCount(words) {\n  const counts = Object.create(null);\n  for (const w of words) {\n    if (typeof w === "string" && w) counts[w] = (counts[w] || 0) + 1;\n  }\n  return { ...counts };\n}\nconsole.log(safeCount(["constructor", "toString", "constructor"]));`,
            walkthrough: "`Object.create(null)` starts completely empty, so `(counts['constructor'] || 0)` safely evaluates `0` instead of calling `Object` constructor function!",
            expectedOutput: `{ constructor: 2, toString: 1 }`,
          },
        ],
        visualDiagramAscii: `Standard {}: counts['constructor'] -> [Function Object]! (Bug)\nMap / Object.create(null): counts['constructor'] -> undefined (Safe)`,
        revisionNotes: {
          keyDefinitions: [
            { term: "Prototype-Safe Dictionary", definition: "Use `Map` or `Object.create(null)` whenever keys come from user input." },
            { term: "Minor Units Accounting", definition: "Store money as exact integers validated with `Number.isSafeInteger`." },
          ],
          syntaxReference: ["`new Map()`", "`Object.create(null)`", "`new AbortController()`"],
          interviewBullets: ["Why `obj['toString']` fails on `{}` counters", "Preventing floating-point invoice drift"],
        },
        commonMistakes: [
          { mistake: "Counting untrusted strings with `obj[k] = (obj[k] || 0) + 1` on `{}`.", fix: "Use `new Map()` or `Object.create(null)`." },
        ],
        industryApplications: ["High-reliability payment APIs & untrusted webhook telemetry aggregators."],
        interviewRelevance: ["Prototype pollution & race-condition defense questions for backend/fullstack roles."],
        connectionToPrevious: "Applies prototype-chain understanding (Lesson 3) directly to AppSec & numeric reliability.",
      },
      hinglish: {
        whatIsIt:
          "Production JavaScript mein stale async race (`AbortController`), float rounding (`0.1 + 0.2`) aur prototype collision (`obj['constructor']`) ko rokna zaroori hota hai.",
        whyItMatters:
          "Agar aap normal `{}` object mein dynamic user key `'constructor'` count karne lagte hain toh `counts['constructor']` number ki jagah function milta hai!",
        whereUsed:
          "Fintech payment aggregation, search bars aur backend validation layers mein.",
        howItWorksInternally:
          "Normal `{}` `Object.prototype` se `toString` aur `constructor` inherit karta hai; `new Map()` ya `Object.create(null)` mein koi inherited keys nahi hoti.",
        detailedExplanation:
          "Untrusted keys ke liye `new Map()` ya `Object.create(null)` lagayein aur money amounts ko cents/paise integers mein `Number.isSafeInteger` ke saath handle karein.",
        syntaxAndTerminology: [
          "`Object.create(null)`: zero inherited keys.",
          "`Number.isSafeInteger`: exact integer verification.",
        ],
        stepByStepExamples: [
          {
            title: "Safe Key Tally without Prototype Collision",
            code: `function safeCount(words) {\n  const m = Object.create(null);\n  for (const w of words) if (typeof w === "string") m[w] = (m[w] || 0) + 1;\n  return { ...m };\n}`,
            walkthrough: "`constructor` aur `toString` jaise shabdon par bhi cleanly count hota hai.",
            expectedOutput: `Safe key tally object`,
          },
        ],
        revisionNotes: {
          keyDefinitions: [{ term: "Safe Dictionary", definition: "User-supplied keys ke liye `new Map()` ya `Object.create(null)` best hai." }],
          syntaxReference: ["`Number.isSafeInteger`", "`AbortController`"],
          interviewBullets: ["Prototype key collisions aur IEEE 754 float safety."],
        },
        commonMistakes: [{ mistake: "Plain `{}` par untrusted keys se arithmetic karna.", fix: "`Map` ya `Object.create(null)` lagayein." }],
        industryApplications: ["Payment totals & search cancellation guards."],
        interviewRelevance: ["Full-stack security aur async correctness rounds."],
        connectionToPrevious: "Lesson 3 ke prototype chain concepts ko secure coding mein apply karta hai.",
      },
      exercises: [
        {
          id: "js-v2-ex-safe-freq",
          kind: "practical_lab",
          difficulty: "advanced",
          promptEn:
            "Implement `safeWordTally(tokens)` in JS using `Object.create(null)` or `Map` so even keys like `'constructor'` and `'toString'` count accurately (return plain JSON-safe object).",
          promptHinglish:
            "`safeWordTally(tokens)` `Map` ya `Object.create(null)` se likho taaki `'constructor'` aur `'toString'` jaise keys bhi accurately count hon.",
          starterCode: `function safeWordTally(tokens) {\n  const counts = Object.create(null);\n  return { ...counts };\n}\n`,
          entryFunction: "safeWordTally",
          language: "javascript",
          testCases: [
            { id: "js-sf1", input: "prototype collision tokens", args: [["constructor", "toString", "constructor"]], expected: { constructor: 2, toString: 1 }, isHidden: false },
            { id: "js-sf2", input: "filters non-strings/empty", args: [["", null, "ok", "ok"]], expected: { ok: 2 }, isHidden: true },
          ],
          explanationEn: "Using `Object.create(null)` (or `Map` + `Object.fromEntries`) avoids inheriting `Object.prototype.constructor`.",
          explanationHinglish: "`Object.create(null)` inherited keys ignore karta hai isliye arithmetic cleanly chalti hai.",
        },
        {
          id: "js-v2-ex-mcq-5",
          kind: "assessment_mcq",
          difficulty: "advanced",
          promptEn: "What does `counts['constructor'] = (counts['constructor'] || 0) + 1` produce on a plain `{}` object when `'constructor'` isn't set yet?",
          promptHinglish: "Khali `{}` par `counts['constructor'] = (counts['constructor'] || 0) + 1` karne par kya bug aata hai?",
          options: [
            "Throws TypeError immediately",
            "Coerces `Object` function to string `'function Object() { [native code] }1'` instead of numeric `1`",
            "Returns `1` cleanly",
            "Deletes `counts`",
          ],
          correctIndex: 1,
          explanationEn: "`({}).constructor` is truthy (`Object` constructor function!), so adding `1` stringifies it instead of defaulting to `0`.",
          explanationHinglish: "`{}.constructor` already function hota hai (truthy), isliye `+ 1` use corrupted string bana deta hai!",
        },
      ],
    },
  ],
  projects: [
    {
      id: "js-v2-proj-tag-cleaner",
      skillSlug: "javascript",
      title: "Project 1 (Beginner): Safe Array Filter & Normalization Engine",
      difficulty: "beginner",
      problemStatement:
        "Implement `normalizeHandles(rawHandles)` in JavaScript: keep only non-empty strings, trim whitespace, lowercase, strip leading `@` if present, deduplicate preserving first-seen order without mutating `rawHandles`.",
      acceptanceCriteria: [
        "Does not mutate input `rawHandles` array",
        "Trims, lowercases, and strips leading `@` safely",
        "Deduplicates via `Set` cleanly",
      ],
      starterTemplate: `function normalizeHandles(rawHandles) {\n  const seen = new Set();\n  for (const item of Array.isArray(rawHandles) ? rawHandles : []) {\n    if (typeof item !== "string") continue;\n    const clean = item.trim().replace(/^@+/, "").toLowerCase();\n    if (clean) seen.add(clean);\n  }\n  return Array.from(seen);\n}\n`,
      rubric: [
        { id: "jsp1-r1", criterion: "Non-mutating Set deduplication", maxPoints: 50, evidenceRequirement: "Preserves first-seen handles cleanly" },
        { id: "jsp1-r2", criterion: "Null & prefix normalization", maxPoints: 50, evidenceRequirement: "Guards non-strings & `@` prefixes" },
      ],
      verificationType: "code_tests",
      publicationStatus: "published",
    },
    {
      id: "js-v2-proj-ledger",
      skillSlug: "javascript",
      title: "Project 2 (Intermediate): Idempotent JS Order & Retry Normalizer",
      difficulty: "intermediate",
      problemStatement:
        "Implement `reconcileOrders(events)` in JavaScript: given an array of order events `{ id, status, cents }`, deduplicate repeated `id` events, only sum `cents` when `status === 'paid'` and `Number.isSafeInteger(cents) && cents >= 0`, and return `{ paidCount, uniqueIds, totalCents }`.",
      acceptanceCriteria: [
        "Deduplicates duplicate event IDs reliably using `Set`",
        "Uses strict `===` and `Number.isSafeInteger` checks (no coercion leaks)",
        "Preserves sorted/count consistency cleanly",
      ],
      starterTemplate: `function reconcileOrders(events) {\n  const seen = new Set();\n  let paidCount = 0;\n  let totalCents = 0;\n  for (const ev of Array.isArray(events) ? events : []) {\n    if (!ev || typeof ev.id !== "string" || !ev.id || seen.has(ev.id)) continue;\n    seen.add(ev.id);\n    if (ev.status === "paid" && Number.isSafeInteger(ev.cents) && ev.cents >= 0) {\n      paidCount += 1;\n      totalCents += ev.cents;\n    }\n  }\n  return { paidCount, uniqueIds: seen.size, totalCents };\n}\n`,
      rubric: [
        { id: "js-r1", criterion: "Strict deduplication & equality", maxPoints: 35, evidenceRequirement: "Uses `Set` and `===` with zero coercion traps" },
        { id: "js-r2", criterion: "Safe integer financial accounting", maxPoints: 35, evidenceRequirement: "Guards `Number.isSafeInteger(ev.cents) && ev.cents >= 0`" },
        { id: "js-r3", criterion: "Automated test verification", maxPoints: 30, evidenceRequirement: "Passes public and hidden order streams" },
      ],
      verificationType: "code_tests",
      publicationStatus: "published",
    },
    {
      id: "js-v2-proj-safe-router",
      skillSlug: "javascript",
      title: "Project 3 (Advanced): Prototype-Safe Request Metric Aggregator",
      difficulty: "advanced",
      problemStatement:
        "Implement `aggregateRouteStats(logs)` in JavaScript: given `{ route, status, ms }` records, ignore entries where `route` is non-string/empty, `status` is `< 100` or `ms` is not finite `>= 0`. Use a `Map` (prototype-safe even for `'constructor'`) returning `{ routes: { [route]: { hits, errorHits, avgMs } } }` with `avgMs` rounded to 1 decimal.",
      acceptanceCriteria: [
        "Immune to prototype keys (`constructor`, `toString`)",
        "Counts hits and `status >= 500` errorHits accurately",
        "Computes exact `avgMs` rounded to 1 decimal",
      ],
      starterTemplate: `function aggregateRouteStats(logs) {\n  const byRoute = new Map();\n  for (const row of Array.isArray(logs) ? logs : []) {\n    if (!row || typeof row.route !== "string" || !row.route) continue;\n    if (!Number.isInteger(row.status) || row.status < 100 || !Number.isFinite(row.ms) || row.ms < 0) continue;\n    const cur = byRoute.get(row.route) || { hits: 0, errorHits: 0, sumMs: 0 };\n    cur.hits += 1;\n    if (row.status >= 500) cur.errorHits += 1;\n    cur.sumMs += row.ms;\n    byRoute.set(row.route, cur);\n  }\n  const routes = {};\n  for (const [k, v] of byRoute.entries()) {\n    routes[k] = { hits: v.hits, errorHits: v.errorHits, avgMs: Math.round((v.sumMs / v.hits) * 10) / 10 };\n  }\n  return { routes };\n}\n`,
      rubric: [
        { id: "jsp3-r1", criterion: "Prototype-Safe Map Accumulation", maxPoints: 50, evidenceRequirement: "Handles `constructor`/`__proto__` keys safely" },
        { id: "jsp3-r2", criterion: "Validation & Rounded Latency Stats", maxPoints: 50, evidenceRequirement: "Filters malformed latency & aggregates errors accurately" },
      ],
      verificationType: "code_tests",
      publicationStatus: "published",
    },
  ],
  finalAssessmentQuestionIds: ["js-fin-q1", "js-fin-q2", "js-fin-q3", "js-fin-q4"],
};
