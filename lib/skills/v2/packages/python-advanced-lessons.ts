/**
 * lib/skills/v2/packages/python-advanced-lessons.ts
 *
 * Levels 1–4 Progressive Deep Teaching Lessons (Lessons 3–8) for Python Vertical Slice:
 * - L1-M3: Control Flow, Truthiness & Loop Invariants
 * - L2-M1: Functions, *args/**kwargs, LEGB Scope & Closures
 * - L2-M2: Comprehensions, Generators (yield) & Decorators
 * - L2-M3: Exceptions, File I/O, pathlib & Context Managers
 * - L3-M1: Object-Oriented Python, C3 MRO & Dataclasses
 * - L4-M1: Static Typing (Protocol), SQLite Safety, Testing & Asyncio/GIL
 */

import { SkillLessonPackage } from "../types";

export const PYTHON_ADVANCED_LESSONS: SkillLessonPackage[] = [
  // ── LESSON 3: CONTROL FLOW & ITERATION INVARIANTS ───────────────────────────
  {
    id: "py-v2-lesson-3",
    skillSlug: "python",
    moduleId: "py-mod-l1-m3",
    moduleTitle: "Control Flow, Truthiness & Iteration",
    slug: "control-flow-and-iteration",
    title: "Truthiness Rules, Loop Invariants & Safe Iteration Idioms",
    order: 3,
    levelNumber: 1,
    subtopics: [
      "Truthiness vs explicit None checks",
      "Short-circuit evaluation & guard clauses",
      "enumerate, zip(strict=True) & range slicing",
      "Loop else semantics & break/continue tracing",
    ],
    practiceMode: "code_runner",
    prerequisites: ["dicts-sets-and-aggregations"],
    estimatedMinutes: 30,
    sourceIds: ["src-py-docs-tutorial", "src-py-datamodel"],
    checkpointAssessmentId: "py-chk-m1",
    publicationStatus: "published",
    en: {
      whatIsIt:
        "Python control flow relies on universal truthiness coercion (`__bool__` / `__len__`) for conditionals and uniform iterator protocols (`__iter__` / `__next__`) for `for` loops.",
      whyItMatters:
        "Conflating falsy values (`0`, `0.0`, `''`, `[]`) with missing values (`None`) breaks optional numeric settings like `timeout = 0` or `discount = 0`, while mutating a list while looping skips adjacent items silently.",
      whereUsed:
        "Input validators, pagination cursors, streaming retry loops (`for...else`), and financial threshold filtering.",
      howItWorksInternally:
        "Evaluating `if x:` invokes `bool(x)`, returning `False` for `None`, `False`, numeric zero (`0`, `0.0`), and empty sequences/mappings (`''`, `[]`, `{}`). `for item in iterable:` calls `iter(iterable)` once and steps via `next()` until `StopIteration`—when a `for` loop terminates without hitting `break`, its optional `else:` branch runs.",
      detailedExplanation:
        "Use `if val is None:` (never `if not val:`) whenever `0` or empty strings are legitimate data values. Replace manual C-style `for i in range(len(arr)):` counters with `enumerate(arr)` and `zip(left, right, strict=True)` (Python 3.10+) to catch length mismatches explicitly.",
      mentalModel: "Guard `None` explicitly with `is None`; treat truthiness strictly for 'is collection non-empty' checks.",
      whenNotToUse: "Never mutate a list's length forward inside `for item in items:`; construct a filtered copy instead.",
      syntaxAndTerminology: [
        "`val is None`: singleton identity check safe against `0`, `False`, and `''`.",
        "`enumerate(seq, start=0)`: yields `(index, element)` tuples lazily.",
        "`for ... else:`: `else` runs ONLY if the loop completes without `break`.",
      ],
      analogySteps: [
        { title: "Page 1 -> Page 2", detail: "Think of a `for` loop like reading every page of a book sequentially." },
        { title: "Stop Early (`break`)", detail: "Stop immediately when a target rule matches, skipping `else:`." },
        { title: "Finish All Items", detail: "When the iterator ends cleanly (`StopIteration`), `else:` executes." },
      ],
      syntaxCallouts: [
        { token: "for variable", label: "Current item binding", tone: "purple" },
        { token: "in sequence:", label: "Any Python iterable", tone: "blue" },
        { token: "val is None", label: "Zero-safe null check", tone: "emerald" },
      ],
      flowchartSteps: [
        { id: "cf-1", label: "Start: Call `iter(sequence)`", type: "start" },
        { id: "cf-2", label: "Fetch next item via `next()`", type: "process" },
        { id: "cf-3", label: "More items remaining?", type: "decision", branchLabel: "Yes -> Run body · No -> Exit" },
        { id: "cf-4", label: "End Loop (Run `else:` if no `break`)", type: "end" },
      ],
      stepByStepExamples: [
        {
          title: "Explicit `is not None` vs Truthiness Trap",
          code: `def effective_discount(override=None):\n    return 10 if override is None else override\n\nprint(effective_discount(0), effective_discount())`,
          walkthrough: "If written `override or 10`, passing `0` would silently coerce to `10`!",
          expectedOutput: `0 10`,
        },
        {
          title: "Early Search Exit with `for...else`",
          code: `def find_first_over(nums, limit):\n    for idx, val in enumerate(nums):\n        if val > limit:\n            return idx\n    return -1`,
          walkthrough: "`enumerate` cleanly exposes both position and element without manual counter increment.",
          expectedOutput: `First matching index or -1`,
        },
      ],
      dryRunTrace: [
        { step: 1, lineSummary: "Enter effective_discount(override=0)", variables: { override: "0" } },
        { step: 2, lineSummary: "Evaluate `override is None` -> False", variables: { override: "0" } },
        { step: 3, lineSummary: "Return `override` (preserves 0 cleanly)", variables: {}, output: "0" },
      ],
      visualDiagramAscii: `iterable -> iter() -> [__next__()] --item--> Loop Body --(break)--> Skip else:\n                                   \\--(StopIteration)--> Run else: branch`,
      revisionNotes: {
        keyDefinitions: [
          { term: "Falsy Values", definition: "`None`, `False`, `0`, `0.0`, `''`, `[]`, `()`, `{}`, `set()` evaluate to `False` in `bool()`." },
          { term: "Loop `else` Clause", definition: "Executes solely on normal exhaustion without encountering `break`." },
        ],
        syntaxReference: [
          "`if x is None:` over `if not x:` for nullable numbers/flags",
          "`for idx, val in enumerate(seq):` instead of `range(len(seq))`",
          "`zip(a, b, strict=True)` raises `ValueError` on mismatched lengths",
        ],
        comparisonRows: [
          { aspect: "Zero (`0`) handling", leftLabel: "`x is None`", leftValue: "Distinguishes `0` from `None`", rightLabel: "`not x`", rightValue: "Treats `0` identically to `None`" },
          { aspect: "Paired iteration", leftLabel: "`zip(a, b, strict=True)`", leftValue: "Errors on unequal lengths", rightLabel: "`zip(a, b)`", rightValue: "Silently drops trailing items" },
        ],
        interviewBullets: [
          "Explain why `val = arg or default` breaks when `arg` is valid `0` or `False`.",
          "Trace `for...else` when `break` triggers vs does not trigger.",
        ],
      },
      commonMistakes: [
        { mistake: "Using `if not port:` when `port = 0` or `retry = 0` is a valid zero setting.", fix: "Write `if port is None:` strictly." },
        { mistake: "Calling `items.remove(x)` inside `for x in items:`.", fix: "Build `[x for x in items if keep(x)]` instead." },
      ],
      industryApplications: ["API pagination guards & zero-safe billing discounts."],
      interviewRelevance: ["Loop tracing, truthiness bugs, and safe iteration idioms."],
      connectionToPrevious: "Uses object identity (`is None`) from Lesson 1 cleanly inside control structures.",
    },
    hinglish: {
      whatIsIt:
        "Python mein conditions truthiness (`__bool__`) par aur loops universal iterator protocol (`iter()` / `next()`) par kaam karte hain.",
      whyItMatters:
        "Agar aap `0` ya `''` aur `None` mein fark nahi rakhte (`if not discount:`), toh `0%` valid discount silent bug ban jaata hai.",
      whereUsed:
        "Validation guards, pagination loops aur financial rule checks mein.",
      howItWorksInternally:
        "`None`, `0`, `''`, `[]`, `{}` falsy hote hain. `for` loop ke baad lagaya gaya `else:` sirf tab chalta hai jab loop bina `break` ke poora khatam ho.",
      detailedExplanation:
        "Nullable integers ya booleans ke liye hamesha `if val is None:` likhein, kabhi `if not val:` nahi. Index aur value saath chahiye toh `enumerate()` use karein.",
      mentalModel: "`None` check ke liye `is None`; khali list check ke liye truthiness.",
      whenNotToUse: "Loop chalate waqt forward list ko `items.remove()` se mutate mat karein.",
      syntaxAndTerminology: [
        "`is None`: `0` aur `None` ko safely alag pehchanta hai.",
        "`enumerate(seq)`: index aur value ek saath deta hai.",
      ],
      stepByStepExamples: [
        {
          title: "Zero-Safe Override Helper",
          code: `def effective_discount(override=None):\n    return 10 if override is None else override`,
          walkthrough: "`override=0` dene par `10` nahi balki `0` hi return hota hai.",
          expectedOutput: `0`,
        },
      ],
      revisionNotes: {
        keyDefinitions: [
          { term: "Truthiness", definition: "`None`, `0`, `''`, `[]`, `{}` boolean context mein `False` maane jaate hain." },
        ],
        syntaxReference: ["`if val is None:` (never `or default` when `0` is valid)", "`enumerate(seq)`", "`zip(a, b, strict=True)`"],
        interviewBullets: ["`0` vs `None` bug samjhana", "`for...else` tracing"],
      },
      commonMistakes: [{ mistake: "`timeout or 30` likhna jab `timeout = 0` valid ho.", fix: "`30 if timeout is None else timeout` use karein." }],
      industryApplications: ["Billing configs aur pagination control flow."],
      interviewRelevance: ["Control-flow edge cases aur loop tracing questions."],
      connectionToPrevious: "Lesson 1 ki `is` identity check ko control statements mein apply karta hai.",
    },
    exercises: [
      {
        id: "py-v2-ex-first-streak",
        kind: "guided_coding",
        difficulty: "guided",
        promptEn:
          "Implement `first_n_above_threshold(values: list, threshold: int, limit: int) -> list` iterating safely in Python, collecting values strictly `> threshold` while stopping early once `limit` items are collected (if `limit <= 0`, return `[]`).",
        promptHinglish:
          "`first_n_above_threshold(values, threshold, limit)` likho jo `threshold` se bade items collect kare aur `limit` items milte hi break kar de.",
        starterCode: `def first_n_above_threshold(values: list, threshold: int, limit: int) -> list:\n    if limit <= 0:\n        return []\n    out = []\n    # Loop cleanly and break early once len(out) == limit\n    return out\n`,
        entryFunction: "first_n_above_threshold",
        language: "python",
        testCases: [
          { id: "py-cf1", input: "[1, 12, 5, 20, 30], thr=10, limit=2", args: [[1, 12, 5, 20, 30], 10, 2], expected: [12, 20], isHidden: false },
          { id: "py-cf2", input: "[0, -5], thr=0, limit=3", args: [[0, -5], 0, 3], expected: [], isHidden: false },
          { id: "py-cf3", input: "[15, 25], thr=10, limit=0", args: [[15, 25], 10, 0], expected: [], isHidden: true },
        ],
        explanationEn: "Check `limit <= 0` upfront, iterate `values`, skip non-numeric/bool entries, append when `v > threshold`, and `break` immediately once `len(out) == limit`.",
        explanationHinglish: "`limit <= 0` par empty return karein aur `len(out) == limit` hote hi `break` lagayein.",
      },
      {
        id: "py-v2-ex-mcq-cf",
        kind: "assessment_mcq",
        difficulty: "beginner",
        promptEn: "When a function uses `timeout = provided_timeout or 30`, what bug happens if the caller deliberately passes `provided_timeout = 0`?",
        promptHinglish: "`timeout = provided_timeout or 30` likhne par caller `provided_timeout = 0` bheje toh kya bug hoga?",
        options: [
          "Returns `0` cleanly",
          "Raises TypeError",
          "`0` is falsy in Python, so `or` silently overrides it to `30`",
          "Sets `timeout` to `None`",
        ],
        correctIndex: 2,
        explanationEn: "Because `bool(0)` is `False`, `0 or 30` evaluates to `30`. Use `30 if provided_timeout is None else provided_timeout` instead.",
        explanationHinglish: "`0` falsy hone ki wajah se `0 or 30` silently `30` ban jaata hai; hamesha `is None` check karein.",
      },
    ],
  },

  // ── LESSON 4: FUNCTIONS, LEGB SCOPE & CLOSURES ─────────────────────────────
  {
    id: "py-v2-lesson-4",
    skillSlug: "python",
    moduleId: "py-mod-l2-m1",
    moduleTitle: "Functions, Scope & Closures",
    slug: "functions-scope-and-closures",
    title: "Functions, `*args`/`**kwargs`, LEGB Lookup & Closure Binding",
    order: 4,
    levelNumber: 2,
    subtopics: [
      "Positional, keyword-only (*) & variadic (*args/**kwargs)",
      "LEGB rule & nonlocal vs global state",
      "Closures, cell objects & late-binding traps",
      "Sentinel defaults avoiding mutable parameter bugs",
    ],
    practiceMode: "code_runner",
    prerequisites: ["control-flow-and-iteration"],
    estimatedMinutes: 35,
    sourceIds: ["src-py-docs-tutorial", "src-py-datamodel"],
    checkpointAssessmentId: "py-chk-m2",
    publicationStatus: "published",
    en: {
      whatIsIt:
        "Functions are first-class objects in Python resolved dynamically across four scopes—Local, Enclosing, Global, Built-in (LEGB)—allowing closures to capture enclosing variables as shared `__closure__` cells.",
      whyItMatters:
        "Using mutable defaults (`items=[]`), unintentionally shadowing built-ins (`list`, `id`, `dict`), or misunderstanding late-binding closures inside loops creates subtle state corruption across requests.",
      whereUsed:
        "API retry factories, decorator wrappers, CLI helpers, and functional validators.",
      howItWorksInternally:
        "At compile time, Python classifies variables assigned inside a function as Local unless declared `nonlocal` (enclosing function scope) or `global`. Reading a name triggers LEGB lookup up to enclosing closure cell objects (`__closure__`). Crucially, default parameter expressions evaluate ONCE at `def` statement execution time and persist inside `__defaults__`.",
      detailedExplanation:
        "Use `/` (positional-only) and `*` (keyword-only) delimiters in public library signatures so callers cannot break future parameter reorders. Always bind loop closure variables early (`lambda x=i: x` or `functools.partial`) rather than capturing a changing loop counter.",
      mentalModel: "Every `def` creates a function object + binds defaults right then; closures store variable cells, not frozen snapshots.",
      whenNotToUse: "Avoid mutating global variables inside functions; prefer explicit inputs and return values.",
      syntaxAndTerminology: [
        "LEGB: Local -> Enclosing -> Global -> Built-in resolution order.",
        "`*args` collects extra positional args into a `tuple`; `**kwargs` collects extra keyword args into a `dict`.",
        "`nonlocal x`: permits rebinding a variable in the nearest enclosing function scope.",
      ],
      stepByStepExamples: [
        {
          title: "Keyword-Only Safety & Early-Bound Closure Factory",
          code: `def make_multiplier(factor, *, clamp_zero=False):\n    def apply(x):\n        res = x * factor\n        return max(0, res) if clamp_zero else res\n    return apply\n\ndouble_pos = make_multiplier(2, clamp_zero=True)\nprint(double_pos(-4), double_pos(5))`,
          walkthrough: "`*` forces callers to pass `clamp_zero=` by keyword for readability; inner `apply` closes over `factor` and `clamp_zero`.",
          expectedOutput: `0 10`,
        },
      ],
      visualDiagramAscii: `LEGB Search: Local Frame -> Enclosing Closure Cells -> Module Global Dict -> Builtins`,
      revisionNotes: {
        keyDefinitions: [
          { term: "LEGB", definition: "Exact lookup order Python uses to resolve unqualified variable names." },
          { term: "Late Binding", definition: "Closure cells look up variable values at call time, seeing the final value of loop counters unless bound early." },
        ],
        syntaxReference: ["`def fn(a, *, flag=False):`", "`def wrapper(*args, **kwargs):`", "`def add(item, bucket=None):`"],
        interviewBullets: [
          "Why does `[lambda: i for i in range(3)]` return `[2, 2, 2]`?",
          "Why avoid `global` and mutable default lists?",
        ],
      },
      commonMistakes: [
        { mistake: "Assigning inside a function (`count += 1`) when `count` lives in outer scope without `nonlocal count` -> raises `UnboundLocalError`.", fix: "Declare `nonlocal count` or return the updated state explicitly." },
      ],
      industryApplications: ["Middleware factories, SDK clients, and retry backoff wrappers."],
      interviewRelevance: ["Closures, `UnboundLocalError`, and `*args`/`**kwargs` design questions."],
      connectionToPrevious: "Extends Lesson 1 reference rules into function frames and closure cells.",
    },
    hinglish: {
      whatIsIt:
        "Python mein functions first-class objects hote hain aur variable lookup hamesha **LEGB** order (Local -> Enclosing -> Global -> Built-in) mein hota hai.",
      whyItMatters:
        "Mutable defaults (`cache={}`), built-ins ko overwrite karna (`list = ...`), aur loop closures mein late-binding bugs production code mein mysterious errors dete hain.",
      whereUsed:
        "Decorators, configurable validators, aur retry factories mein.",
      howItWorksInternally:
        "Function ke andar assignment hone par Python use Local maan leta hai—agar outer enclosing function ke variable ko change karna ho toh `nonlocal` lagana padta hai. Default arguments `def` ke waqt sirf ek baar evaluate hote hain.",
      detailedExplanation:
        "Clean APIs ke liye keyword-only flags (`*`) use karein aur kabhi loop counter ko bina default bind (`lambda x=i: x`) kiye closure mein mat capture karein.",
      mentalModel: "Closures outer variables ka reference cell rakhte hain, unki copy nahi.",
      whenNotToUse: "Global state mutate karne se bachein — clean pure inputs/outputs prefer karein.",
      syntaxAndTerminology: [
        "LEGB: Local, Enclosing, Global, Built-in lookup order.",
        "`nonlocal`: enclosing function variable ko modify karne deta hai.",
      ],
      stepByStepExamples: [
        {
          title: "Closure Multiplier with Keyword Flag",
          code: `def make_multiplier(factor, *, clamp_zero=False):\n    def apply(x):\n        res = x * factor\n        return max(0, res) if clamp_zero else res\n    return apply`,
          walkthrough: "`apply` function outer `factor` aur `clamp_zero` ko cleanly remember karta hai.",
          expectedOutput: `0 and 10`,
        },
      ],
      revisionNotes: {
        keyDefinitions: [{ term: "UnboundLocalError", definition: "Outer variable ko function ke andar assign karne se pehle read karne par aata hai." }],
        syntaxReference: ["`def f(x, *, strict=True):`", "`*args` (tuple), `**kwargs` (dict)"],
        interviewBullets: ["Late-binding loop closures aur `UnboundLocalError`."],
      },
      commonMistakes: [{ mistake: "Built-in names `id`, `list`, `sum` par variable bana lena.", fix: "Descriptive names `user_id`, `rows` use karein." }],
      industryApplications: ["API middleware aur reusable utilities."],
      interviewRelevance: ["Scope lookup aur closure cell questions."],
      connectionToPrevious: "Control flow loops aur reference rules ko modular functions mein combine karta hai.",
    },
    exercises: [
      {
        id: "py-v2-ex-closure-counter",
        kind: "guided_coding",
        difficulty: "intermediate",
        promptEn:
          "Implement `make_step_values(start: int, step: int, count: int) -> list` using a clean inner helper/closure or loop without mutable defaults, returning `[start, start+step, ...]` of length `count` (`[]` if `count <= 0`).",
        promptHinglish:
          "`make_step_values(start, step, count)` likho jo length `count` ki sequence `[start, start+step, ...]` return kare (`count <= 0` par `[]`).",
        starterCode: `def make_step_values(start: int, step: int, count: int) -> list:\n    if count <= 0:\n        return []\n    # Build cleanly without mutable state leakage across calls\n    return []\n`,
        entryFunction: "make_step_values",
        language: "python",
        testCases: [
          { id: "py-fn1", input: "start=5, step=3, count=4", args: [5, 3, 4], expected: [5, 8, 11, 14], isHidden: false },
          { id: "py-fn2", input: "start=0, step=-2, count=3", args: [0, -2, 3], expected: [0, -2, -4], isHidden: false },
          { id: "py-fn3", input: "count=0", args: [10, 5, 0], expected: [], isHidden: true },
        ],
        explanationEn: "Generate `[start + i * step for i in range(count)]` directly in O(count) with zero shared state.",
        explanationHinglish: "`[start + i * step for i in range(count)]` se har call completely independent rehti hai.",
      },
      {
        id: "py-v2-ex-mcq-fn",
        kind: "assessment_mcq",
        difficulty: "intermediate",
        promptEn: "Why does `x = 10; def inc(): x += 1; return x` raise `UnboundLocalError` when calling `inc()`?",
        promptHinglish: "`x = 10; def inc(): x += 1; return x` call karne par `UnboundLocalError` kyon aata hai?",
        options: [
          "`+=` requires importing math",
          "Integers cannot increment inside functions",
          "Assigning `x += 1` makes Python compile `x` as a local variable across the entire function body, so reading `x` before local assignment fails",
          "Because `x` was garbage collected",
        ],
        correctIndex: 2,
        explanationEn: "Any binding assignment to `x` inside `inc()` treats `x` as local for the whole function unless `global x` (or `nonlocal x`) is explicitly declared.",
        explanationHinglish: "`x += 1` hone ki wajah se compiler `x` ko poore function ke liye local maan leta hai aur read karte hi error deta hai.",
      },
    ],
  },

  // ── LESSON 5: COMPREHENSIONS, GENERATORS & DECORATORS ──────────────────────
  {
    id: "py-v2-lesson-5",
    skillSlug: "python",
    moduleId: "py-mod-l2-m2",
    moduleTitle: "Comprehensions, Generators & Decorators",
    slug: "generators-decorators-and-dataclasses",
    title: "Comprehensions, Lazy `yield` Generators & Decorators (`@wraps`)",
    order: 5,
    levelNumber: 2,
    subtopics: [
      "List/Dict/Set comprehensions vs nested readability",
      "Lazy generator functions (yield) vs O(n) list RAM",
      "Decorator wrappers & functools.wraps metadata preservation",
      "Parameterized caching (functools.lru_cache)",
    ],
    practiceMode: "code_runner",
    prerequisites: ["functions-scope-and-closures"],
    estimatedMinutes: 35,
    sourceIds: ["src-py-classes", "src-py-collections"],
    checkpointAssessmentId: "py-chk-m2",
    publicationStatus: "published",
    en: {
      whatIsIt:
        "Generators (`yield`) suspend and resume function stack execution frame-by-frame to emit items lazily in O(1) memory, while decorators cleanly wrap reusable cross-cutting behaviors (timing, auth, retry) around existing functions.",
      whyItMatters:
        "Loading a 10GB log file via list comprehension crashes containers with Out-Of-Memory (OOM), whereas lazy generator pipelines stream arbitrarily huge datasets cleanly in fixed memory.",
      whereUsed:
        "ETL file streaming, pagination generators, `@lru_cache` memoization, `@pytest.fixture`, and FastAPI/Flask route decorators.",
      howItWorksInternally:
        "Calling a function containing `yield` returns a generator object immediately without running its body. Each `next(gen)` advances bytecode until `yield val` suspends local variables in the frame and emits `val`, raising `StopIteration` at completion. Decorators evaluate `fn = decorator(fn)` at module load time; applying `@functools.wraps(fn)` copies `__name__`, `__doc__`, and `__wrapped__` onto the wrapper.",
      detailedExplanation:
        "Prefer `[f(x) for x in items if pred(x)]` over verbose `map`/`filter` lambdas, and switch brackets `[]` to generator parentheses `()` when aggregating (`any(...)`, `sum(...)`). When using `@functools.lru_cache`, verify inputs are hashable and watch memory limits if caching unbounded dynamic keys.",
      mentalModel: "A list builds every floor before handing over keys; a generator builds the next step only when `next()` asks.",
      whenNotToUse: "Avoid deep 3-level nested comprehensions that destroy readability, or generators when callers need random indexing or multiple passes.",
      syntaxAndTerminology: [
        "`yield value`: pauses generator frame state cleanly and yields next element.",
        "`(expr for x in seq)`: O(1) auxiliary memory generator expression.",
        "`@functools.wraps(fn)`: preserves wrapped function metadata inside decorators.",
      ],
      stepByStepExamples: [
        {
          title: "Lazy Running Filter vs Eager Materialization",
          code: `def positive_even_stream(nums):\n    for n in nums:\n        if isinstance(n, int) and not isinstance(n, bool) and n > 0 and n % 2 == 0:\n            yield n\n\nprint(list(positive_even_stream([-2, 3, 4, 6])))`,
          walkthrough: "Zero intermediate list is built inside `positive_even_stream`; elements stream one by one.",
          expectedOutput: `[4, 6]`,
        },
      ],
      visualDiagramAscii: `Caller calls next(gen) --> Runs until yield x --> Frame suspended (locals saved) --> Returns x --> Repeats until StopIteration`,
      revisionNotes: {
        keyDefinitions: [
          { term: "Generator Iterator", definition: "Single-pass lazy iterator implementing `__iter__` and `__next__`, exhausted permanently once done." },
        ],
        syntaxReference: ["`sum(x * x for x in seq)`", "`@functools.wraps(fn)`"],
        comparisonRows: [
          { aspect: "Memory footprint", leftLabel: "List comprehension `[...]`", leftValue: "O(n) full allocation upfront", rightLabel: "Generator `(...)`", rightValue: "O(1) per yielded item" },
        ],
        interviewBullets: ["Explain O(1) streaming advantage of `yield` + why single-pass generators empty after `sum()`."],
      },
      commonMistakes: [
        { mistake: "Iterating the same generator twice (`max(g)` then `min(g)`).", fix: "Either compute in one pass or convert bounded streams to `tuple` first." },
      ],
      industryApplications: ["Streaming large cloud storage logs & FastAPI endpoint guards."],
      interviewRelevance: ["Generators vs iterators, decorator closures, and `lru_cache` internals."],
      connectionToPrevious: "Combines closures (Lesson 4) with lazy iteration contracts (Lesson 3).",
    },
    hinglish: {
      whatIsIt:
        "Generators (`yield`) poori list memory mein banaye bina ek-ek item demand par produce karte hain (O(1) RAM), aur decorators `@wraps` ke saath existing functions par logging/caching wrap karte hain.",
      whyItMatters:
        "Badi files ya million rows par list comprehension RAM full (OOM crash) kar sakti hai, jabki generator pipeline steady constant memory mein chalti hai.",
      whereUsed:
        "Log streaming, API decorators, caching (`@lru_cache`) aur pytest fixtures mein.",
      howItWorksInternally:
        "`yield` hone par function seedha execute nahi hota—ek generator object return karta hai jo har `next()` par pichle saved local variables ke saath resume hota hai.",
      detailedExplanation:
        "`sum(...)`, `any(...)` ke andar generator expressions `(x for x in seq)` use karein aur decorator banate waqt hamesha `@functools.wraps(fn)` lagayein.",
      mentalModel: "List sab kuch ek saath load karti hai; generator tabhi nikalta hai jab maanga jaye.",
      whenNotToUse: "Jab data par indexing (`arr[3]`) ya multiple passes chahiye hon.",
      syntaxAndTerminology: ["`yield`: lazy emit with saved stack frame.", "`@functools.wraps`: metadata preserve wrapper."],
      stepByStepExamples: [
        {
          title: "Streaming Generator Helper",
          code: `def positive_even_stream(nums):\n    for n in nums:\n        if n > 0 and n % 2 == 0:\n            yield n`,
          walkthrough: "Har valid even value ek-ek karke stream hoti hai bina extra list banaye.",
          expectedOutput: `[4, 6]`,
        },
      ],
      revisionNotes: {
        keyDefinitions: [{ term: "Exhaustion", definition: "Generator ek baar poora chalne ke baad dubara values nahi deta." }],
        syntaxReference: ["`yield`", "`(x*x for x in seq)`", "`@functools.wraps(fn)`"],
        interviewBullets: ["`yield` memory efficiency aur decorator `@wraps`."],
      },
      commonMistakes: [{ mistake: "Exhausted generator ko dubara `list(gen)` mein pass karna.", fix: "Single pass mein aggregate karein." }],
      industryApplications: ["ETL streaming aur web route decorators."],
      interviewRelevance: ["Generators aur decorators mid/senior Python rounds mein zaroor aate hain."],
      connectionToPrevious: "Lesson 4 ke closures aur Lesson 3 ke iterators ka practical combination hai.",
    },
    exercises: [
      {
        id: "py-v2-ex-transform-scores",
        kind: "practical_lab",
        difficulty: "intermediate",
        promptEn:
          "Implement `top_unique_passing(scores: list, pass_mark: int) -> list` returning sorted descending unique integers from `scores` that are `>= pass_mark`, ignoring non-int/bool entries safely.",
        promptHinglish:
          "`top_unique_passing(scores, pass_mark)` likho jo `>= pass_mark` wale unique valid integers ko descending sorted list mein return kare.",
        starterCode: `def top_unique_passing(scores: list, pass_mark: int) -> list:\n    # Filter cleanly using comprehension / set and return sorted descending\n    return []\n`,
        entryFunction: "top_unique_passing",
        language: "python",
        testCases: [
          { id: "py-cmp1", input: "[70, 95, 70, 50, 88], pass=60", args: [[70, 95, 70, 50, 88], 60], expected: [95, 88, 70], isHidden: false },
          { id: "py-cmp2", input: "[True, '99', 40], pass=50", args: [[true, "99", 40], 50], expected: [], isHidden: true },
        ],
        explanationEn: "`sorted({s for s in scores if isinstance(s, int) and not isinstance(s, bool) and s >= pass_mark}, reverse=True)` handles filtering, deduplication, and ordering cleanly.",
        explanationHinglish: "Set comprehension + `not isinstance(s, bool)` + `sorted(..., reverse=True)` se ek line mein clean result milta hai.",
      },
      {
        id: "py-v2-ex-mcq-gen",
        kind: "assessment_mcq",
        difficulty: "intermediate",
        promptEn: "What distinguishes `(x * x for x in range(1_000_000))` from `[x * x for x in range(1_000_000)]`?",
        promptHinglish: "`(x*x for x in range(1_000_000))` aur `[x*x for x in range(1_000_000)]` mein main farq kya hai?",
        options: [
          "The generator expression allocates negligible constant memory and yields values lazily on demand",
          "The list comprehension is immutable",
          "Generators run across multiple CPU threads automatically",
          "Lists raise `StopIteration` immediately",
        ],
        correctIndex: 0,
        explanationEn: "Generator parentheses create a lazy iterator consuming O(1) memory, while square brackets allocate a 1-million-element list immediately.",
        explanationHinglish: "Generator O(1) memory mein lazy values deta hai jabki `[...]` turant 10 lakh items ki list RAM mein bana deta hai.",
      },
    ],
  },

  // ── LESSON 6: EXCEPTIONS, FILE I/O & CONTEXT MANAGERS ──────────────────────
  {
    id: "py-v2-lesson-6",
    skillSlug: "python",
    moduleId: "py-mod-l2-m3",
    moduleTitle: "Exceptions, File I/O & Resource Safety",
    slug: "exceptions-and-context-managers",
    title: "Exception Chaining, `pathlib` File I/O & Deterministic `with` Context Managers",
    order: 6,
    levelNumber: 2,
    subtopics: [
      "try / except / else / finally execution semantics",
      "Narrow exception catches & `raise ... from err` chaining",
      "with statement protocol (__enter__ / __exit__)",
      "Safe JSON/CSV parsing & pathlib portability",
    ],
    practiceMode: "code_runner",
    prerequisites: ["generators-decorators-and-dataclasses"],
    estimatedMinutes: 30,
    sourceIds: ["src-py-errors", "src-py-docs-tutorial"],
    checkpointAssessmentId: "py-mod-assess-l3",
    publicationStatus: "published",
    en: {
      whatIsIt:
        "Structured exception handling isolates recoverable error boundaries cleanly without masking bugs, while context managers (`with`) guarantee external resources (files, locks, DB transactions) close deterministically.",
      whyItMatters:
        "Bare `except:` blocks swallow `KeyboardInterrupt` and hide `NameError`/`TypeError` bugs, and unclosed files leak OS file descriptors under load.",
      whereUsed:
        "Config/JSON parsers, transaction managers, lock guards, and resilient file ingestion pipelines.",
      howItWorksInternally:
        "`try` executes happy-path operations; only the exact `except SpecificError:` handler matches failures. `else:` runs ONLY if `try` succeeded without raising (keeping unrelated post-processing outside the `try` catch net!). `finally:` ALWAYS executes cleanly. Entering `with mgr:` binds `mgr.__enter__()`, and exiting triggers `mgr.__exit__(exc_type, exc_val, tb)` regardless of return or exception.",
      detailedExplanation:
        "Never write `except Exception: return None` silently; always catch specific failures (`ValueError`, `KeyError`, `json.JSONDecodeError`, `OSError`) and log or wrap via `raise CustomError(...) from err`. Prefer `pathlib.Path` over string-concatenated slashes.",
      mentalModel: "Keep `try:` blocks tiny—wrap ONLY the line that can legitimately fail, then let `else:` run success logic safely.",
      whenNotToUse: "Never use broad `except:` as control flow for expected conditions that simple `if`/`.get()` checks prevent cleanly.",
      syntaxAndTerminology: [
        "`try / except E as err / else / finally`",
        "`raise DomainError(...) from err`: preserves causal traceback chain (`__cause__`).",
        "`with open(path, encoding='utf-8') as f:`: guaranteed file descriptor close.",
      ],
      stepByStepExamples: [
        {
          title: "Resilient JSON Parsing Avoiding Broad Swallows",
          code: `import json\n\ndef safe_parse_config(raw_text):\n    if not isinstance(raw_text, str):\n        return {"ok": False, "error": "Expected text"}\n    try:\n        data = json.loads(raw_text)\n    except json.JSONDecodeError as err:\n        return {"ok": False, "error": f"Invalid JSON at pos {err.pos}"}\n    else:\n        return {"ok": True, "data": data}`,
          walkthrough: "Only `json.loads` sits inside `try:`; `TypeError` bugs elsewhere are NOT masked.",
          expectedOutput: `Structured ok/error envelope`,
        },
      ],
      visualDiagramAscii: `with acquire() -> __enter__() -> body runs -> [normal exit OR exception] -> __exit__() ALWAYS runs`,
      revisionNotes: {
        keyDefinitions: [
          { term: "Context Manager", definition: "Object implementing `__enter__` and `__exit__` (or `@contextlib.contextmanager`) for deterministic cleanup." },
        ],
        syntaxReference: ["`except ValueError as err:` (never bare `except:`)", "`raise ... from err`", "`pathlib.Path`"],
        interviewBullets: ["Why keep `else:` separate from `try:`?", "Why never swallow `BaseException` / bare `except:`?"],
      },
      commonMistakes: [{ mistake: "Writing bare `except:` which hides syntax/programming bugs and system interrupts.", fix: "Always specify exact expected exception classes." }],
      industryApplications: ["Database transaction commits/rollbacks and atomic file writers."],
      interviewRelevance: ["Context manager `__exit__` signature and exception chaining."],
      connectionToPrevious: "Prepares resource teardown discipline ahead of OOP protocols in Lesson 7.",
    },
    hinglish: {
      whatIsIt:
        "Exceptions expected runtime failures ko cleanly handle karti hain, aur `with` context managers file/lock/DB cleanup guarantee karte hain.",
      whyItMatters:
        "Khali `except:` lagane se `KeyboardInterrupt` aur typo bugs (`NameError`) bhi chup jaate hain, aur open files band na karne par server file descriptors exhaust ho jaate hain.",
      whereUsed:
        "JSON parsing, DB transactions, locks aur file pipelines mein.",
      howItWorksInternally:
        "`try` ke success hone par hi `else:` chalta hai, aur `finally:` hamesha run hota hai. `with` block exit hote hi `__exit__()` guaranteed call hota hai—chahe error aaye ya return ho.",
      detailedExplanation:
        "`try:` block chhota rakhein—sirf wohi line dalein jahan network/JSON failure expect hai. Re-raise karte waqt `raise CustomError(...) from err` zaroor likhein.",
      mentalModel: "Specific error catch karo, kabhi blindly bugs mat chhupao.",
      whenNotToUse: "Simple `.get()` ya `isinstance()` validation ki jagah `try/except` use mat karein.",
      syntaxAndTerminology: ["`raise ... from err`: root traceback maintain rakhta hai.", "`with open(..., encoding='utf-8')`."],
      stepByStepExamples: [
        {
          title: "Safe JSON Decoder with `else:`",
          code: `import json\ndef parse_obj(txt):\n    try:\n        data = json.loads(txt)\n    except json.JSONDecodeError as e:\n        return None\n    else:\n        return data`,
          walkthrough: "Sirf `json.loads` failure handle hota hai, baaki logic bugs mask nahi hote.",
          expectedOutput: `Parsed dict or None`,
        },
      ],
      revisionNotes: {
        keyDefinitions: [{ term: "Bare `except:` hazard", definition: "`SystemExit` aur `KeyboardInterrupt` tak ko catch karke process terminate hone se rok sakta hai." }],
        syntaxReference: ["`try / except SpecificError / else / finally`", "`with open(...)`"],
        interviewBullets: ["`__enter__` / `__exit__` contract aur `else` vs `try` placement."],
      },
      commonMistakes: [{ mistake: "`except Exception: pass` likh kar silent bugs chhodna.", fix: "Log/surface error cleanly." }],
      industryApplications: ["Atomic DB transactions aur safe parsers."],
      interviewRelevance: ["Context manager teardown aur exception hierarchy."],
      connectionToPrevious: "Lesson 7 mein class dunder methods `__enter__`/`__exit__` implement karne ki base banata hai.",
    },
    exercises: [
      {
        id: "py-v2-ex-safe-json-sum",
        kind: "practical_lab",
        difficulty: "intermediate",
        promptEn:
          "Implement `sum_valid_numeric_strings(items: list) -> int`: parse integer strings (`'42'`, `'-5'`) cleanly using narrow `ValueError`/`TypeError` handling (rejecting booleans/floats/invalid words) and return their exact sum.",
        promptHinglish:
          "`sum_valid_numeric_strings(items)` likho jo valid integer strings (`'42'`, `'-5'`) aur plain ints ko safely sum kare aur invalid text/bools ignore kare.",
        starterCode: `def sum_valid_numeric_strings(items: list) -> int:\n    total = 0\n    for item in items:\n        if isinstance(item, bool):\n            continue\n        if isinstance(item, int):\n            total += item\n        elif isinstance(item, str):\n            try:\n                total += int(item.strip())\n            except ValueError:\n                continue\n    return total\n`,
        entryFunction: "sum_valid_numeric_strings",
        language: "python",
        testCases: [
          { id: "py-ex1", input: "['10', 'bad', '-3', True, 5]", args: [["10", "bad", "-3", true, 5]], expected: 12, isHidden: false },
          { id: "py-ex2", input: "['3.14', ' 7 ']", args: [["3.14", " 7 "]], expected: 7, isHidden: true },
        ],
        explanationEn: "Guarding `isinstance(item, bool)` first prevents `True` adding `1`, and narrow `except ValueError:` cleanly ignores malformed numeric tokens.",
        explanationHinglish: "Sirf `ValueError` catch karne se bad strings safely skip hoti hain aur `bool` check `True == 1` rokta hai.",
      },
      {
        id: "py-v2-ex-mcq-ctx",
        kind: "assessment_mcq",
        difficulty: "intermediate",
        promptEn: "In a `try / except ValueError / else / finally` block, when does the `else:` suite execute?",
        promptHinglish: "`try / except ValueError / else / finally` block mein `else:` kab execute hota hai?",
        options: [
          "Only when `ValueError` is caught",
          "Only if `try:` finishes normally without raising ANY exception (and always before `finally:`)",
          "Always right after `finally:`",
          "Only when `finally:` raises",
        ],
        correctIndex: 1,
        explanationEn: "`else:` runs strictly when no exception left the `try:` body, followed unconditionally by `finally:`.",
        explanationHinglish: "`else:` tabhi chalta hai jab `try:` bina error ke complete ho jaye, uske baad `finally:` chalta hai.",
      },
    ],
  },

  // ── LESSON 7: OOP, C3 MRO & DATACLASSES ────────────────────────────────────
  {
    id: "py-v2-lesson-7",
    skillSlug: "python",
    moduleId: "py-mod-l3-m1",
    moduleTitle: "Object-Oriented Python & Internals",
    slug: "oop-mro-and-dataclasses",
    title: "Object Model, C3 Linearization MRO, Composition & `@dataclass`",
    order: 7,
    levelNumber: 3,
    subtopics: [
      "Instance `__dict__` vs class namespace & `@classmethod`/`@staticmethod`",
      "Mutable class attribute trap vs `field(default_factory=...)`",
      "Multiple inheritance, `super()`, and C3 linearization MRO",
      "`@dataclass(frozen=True, slots=True)` & composition over inheritance",
    ],
    practiceMode: "code_runner",
    prerequisites: ["exceptions-and-context-managers"],
    estimatedMinutes: 35,
    sourceIds: ["src-py-classes", "src-py-datamodel"],
    checkpointAssessmentId: "py-mod-assess-l3",
    publicationStatus: "published",
    en: {
      whatIsIt:
        "Python OOP is built on dynamic attribute dictionaries (`__dict__`), descriptor protocol binding for methods/properties, C3 linearization (`__mro__`) for cooperative multiple inheritance, and `@dataclass` code generation for clean domain models.",
      whyItMatters:
        "Storing a mutable `items = []` directly at class scope causes every object instance to accidentally share one list, while brittle deep inheritance trees create fragile overrides where composition excels.",
      whereUsed:
        "Domain models (`@dataclass`), Pydantic schemas, Django/SQLAlchemy ORM models, and pluggable client interfaces.",
      howItWorksInternally:
        "Attribute lookup `obj.attr` checks data descriptors on `type(obj)`, then `obj.__dict__`, then class/base namespaces following `cls.__mro__`. Cooperative `super().method()` advances strictly to the NEXT class in the subclass's `__mro__`, NOT blindly to a syntactic superclass—allowing diamond hierarchies to run each ancestor cleanly once. Using `slots=True` replaces per-instance dicts with fixed memory slots.",
      detailedExplanation:
        "Prefer `@dataclass(frozen=True, slots=True)` for value objects and `@dataclass` with `field(default_factory=list)` for mutable collections. Favor composition ('has-a' injected dependency) + duck typing / `Protocol` over deep inheritance hierarchies.",
      mentalModel: "A Python class is a live template/namespace storing shared methods, while each instance owns its own state dict/slots.",
      whenNotToUse: "Avoid classes holding a single stateless function—plain module functions are simpler and cleaner in Python.",
      syntaxAndTerminology: [
        "`@classmethod` receives `cls` (respects subclasses); `@staticmethod` receives no implicit self/cls.",
        "`__mro__`: C3-linearized tuple of classes checked during method resolution.",
        "`field(default_factory=list)`: generates a fresh list per `@dataclass` instance.",
      ],
      stepByStepExamples: [
        {
          title: "Safe `@dataclass` Value Object vs Class Mutable Bug",
          code: `from dataclasses import dataclass, field\n\n@dataclass\nclass LedgerAccount:\n    owner: str\n    entries: list[int] = field(default_factory=list)\n    def balance(self) -> int:\n        return sum(self.entries)\n\na = LedgerAccount("Asha"); b = LedgerAccount("Ravi")\na.entries.append(100)\nprint(a.balance(), b.balance())`,
          walkthrough: "`field(default_factory=list)` gives `a` and `b` completely isolated entry lists.",
          expectedOutput: `100 0`,
        },
      ],
      visualDiagramAscii: `Diamond: A -> B(A), C(A) -> D(B, C)\nD.__mro__ = (D, B, C, A, object)  <-- super() walks strictly right in this tuple!`,
      revisionNotes: {
        keyDefinitions: [
          { term: "C3 MRO", definition: "Deterministic linearization algorithm ensuring subclasses appear before parents and shared ancestors run once." },
          { term: "`__slots__`", definition: "Fixed attribute array disabling dynamic `__dict__` allocation to save memory on millions of objects." },
        ],
        syntaxReference: ["`@dataclass(frozen=True, slots=True)`", "`field(default_factory=list)`", "`cls.__mro__`"],
        comparisonRows: [
          { aspect: "Implicit first arg", leftLabel: "`@classmethod`", leftValue: "`cls` (subclass-aware factory)", rightLabel: "`@staticmethod`", rightValue: "None (namespaced utility)" },
        ],
        interviewBullets: ["Explain C3 MRO on diamond inheritance", "Class attribute sharing vs `__init__` instance attributes"],
      },
      commonMistakes: [{ mistake: "Defining `items = []` inside `class Bag:` without assigning per-instance in `__init__`.", fix: "Use `self.items = []` inside `__init__` or `field(default_factory=list)`." }],
      industryApplications: ["ORM domain records, AST nodes, and pluggable strategy architectures."],
      interviewRelevance: ["MRO, `@dataclass`, `__slots__`, `@classmethod` vs `@staticmethod`, and dunder protocols."],
      connectionToPrevious: "Deepens object model & mutability concepts introduced in Lesson 1.",
    },
    hinglish: {
      whatIsIt:
        "Python OOP dynamic `__dict__` namespaces, C3 linearization (`__mro__`), aur concise value objects ke liye `@dataclass` par kaam karta hai.",
      whyItMatters:
        "Class level par `tags = []` likhne se saare objects ek hi list share karne lagte hain, jo silent cross-user state corruption kar sakta hai.",
      whereUsed:
        "DTOs, ORM models, AST structures aur plugin interfaces mein.",
      howItWorksInternally:
        "`super()` sirf parent class nahi balki runtime ke `cls.__mro__` list mein agle class ko call karta hai, jisse diamond inheritance mein bhi common ancestor sirf ek baar chalta hai. `slots=True` har object ka `__dict__` hatakar RAM bachata hai.",
      detailedExplanation:
        "Value objects ke liye `@dataclass(frozen=True, slots=True)` aur list/dict fields ke liye `field(default_factory=list)` use karein.",
      mentalModel: "Class shared methods rakhta hai; har instance apna state `__init__` / `__slots__` mein rakhta hai.",
      whenNotToUse: "Bina state wale single-function wrappers ke liye unnecessary classes mat banayein.",
      syntaxAndTerminology: ["`field(default_factory=list)`: har instance ko nayi list deta hai.", "`__mro__`: exact method resolution chain."],
      stepByStepExamples: [
        {
          title: "Isolated Dataclass Accounts",
          code: `from dataclasses import dataclass, field\n@dataclass\nclass Account:\n    owner: str\n    txns: list = field(default_factory=list)`,
          walkthrough: "Har object ki apni independent `txns` list banti hai.",
          expectedOutput: `Isolated balances`,
        },
      ],
      revisionNotes: {
        keyDefinitions: [{ term: "C3 MRO", definition: "Diamond hierarchy mein base classes ko order-preserving sequence mein resolve karne ka rule." }],
        syntaxReference: ["`@dataclass(frozen=True, slots=True)`", "`field(default_factory=list)`"],
        interviewBullets: ["Class vs instance attributes aur MRO order."],
      },
      commonMistakes: [{ mistake: "Class body par mutable `cache = {}` banana.", fix: "`__init__` mein `self.cache = {}` rakhein." }],
      industryApplications: ["Service configs, immutable domain DTOs, aur API models."],
      interviewRelevance: ["`__slots__`, `super()` MRO aur dataclasses."],
      connectionToPrevious: "Lesson 1 ke object aliasing concept ko classes aur instances par laagu karta hai.",
    },
    exercises: [
      {
        id: "py-v2-ex-dataclass-ledger",
        kind: "practical_lab",
        difficulty: "advanced",
        promptEn:
          "Implement `compute_account_balances(txns: list) -> dict`: given `{'account': str, 'amount': int}` records where negative withdrawals are rejected if balance would drop below 0, build isolated account balances cleanly using `collections.defaultdict(int)` or an Account class, returning sorted-key balances.",
        promptHinglish:
          "`compute_account_balances(txns)` likho jo valid integer deposits/withdrawals track kare (balance 0 se neeche na girne de) aur final account balances return kare.",
        starterCode: `def compute_account_balances(txns: list) -> dict:\n    balances = {}\n    for row in txns:\n        if not isinstance(row, dict):\n            continue\n        acct = row.get("account")\n        amt = row.get("amount")\n        if isinstance(acct, str) and acct and isinstance(amt, int) and not isinstance(amt, bool):\n            cur = balances.get(acct, 0)\n            if cur + amt >= 0:\n                balances[acct] = cur + amt\n    return balances\n`,
        entryFunction: "compute_account_balances",
        language: "python",
        testCases: [
          { id: "py-oop1", input: "deposits + overdraft guard", args: [[{"account": "a1", "amount": 100}, {"account": "a1", "amount": -150}, {"account": "a1", "amount": -40}]], expected: {"a1": 60}, isHidden: false },
          { id: "py-oop2", input: "empty list", args: [[]], expected: {}, isHidden: true },
        ],
        explanationEn: "Maintain per-account isolated state and reject negative transitions that break the non-negative balance invariant (`cur + amt >= 0`).",
        explanationHinglish: "Har account ka state isolate rakhein aur `cur + amt >= 0` invariant violate karne wali withdrawal skip karein.",
      },
      {
        id: "py-v2-ex-mcq-oop",
        kind: "assessment_mcq",
        difficulty: "advanced",
        promptEn: "What separates `@classmethod` from `@staticmethod` in a class inheritance hierarchy?",
        promptHinglish: "Inheritance hierarchy mein `@classmethod` aur `@staticmethod` ke beech kya farq hai?",
        options: [
          "They are completely identical aliases",
          "`@classmethod` receives the invoking class (`cls`) dynamically (enabling subclass-aware constructors), while `@staticmethod` receives no class or instance argument",
          "`@staticmethod` can modify `self.x` directly",
          "`@classmethod` runs faster in Cython",
        ],
        correctIndex: 1,
        explanationEn: "Calling `Sub.from_json(raw)` on a `@classmethod` passes `cls = Sub`, constructing a `Sub` instance rather than hardcoding the base class.",
        explanationHinglish: "`Sub.from_json()` par `@classmethod` ko `cls = Sub` milta hai, jabki `@staticmethod` plain utility function ki tarah chalta hai.",
      },
    ],
  },

  // ── LESSON 8: TYPING, SQLITE SAFETY, PYTEST & ASYNC CONCURRENCY ─────────────
  {
    id: "py-v2-lesson-8",
    skillSlug: "python",
    moduleId: "py-mod-l4-m1",
    moduleTitle: "Typing, Persistence, Testing & Concurrency",
    slug: "typing-testing-and-concurrency",
    title: "Structural Protocols (`typing`), Parameterized SQL, `pytest` & GIL / `asyncio`",
    order: 8,
    levelNumber: 4,
    subtopics: [
      "Static type hints (`Protocol`, `TypeVar`, `| None`) vs runtime guarantees",
      "SQLite parameterized queries & preventing SQL injection",
      "Pytest fixtures, parametrize & boundary assertions",
      "CPython GIL: multiprocessing (CPU) vs asyncio/threads (I/O)",
    ],
    practiceMode: "code_runner",
    prerequisites: ["oop-mro-and-dataclasses"],
    estimatedMinutes: 40,
    sourceIds: ["src-py-asyncio-typing", "src-py-docs-tutorial"],
    checkpointAssessmentId: "py-assess-final",
    publicationStatus: "published",
    en: {
      whatIsIt:
        "Production Python pairs static structural typing (`typing.Protocol`, `mypy`/`pyright`), parameterized DB execution, repeatable `pytest` regression suites, and concurrency awareness calibrated around CPython's Global Interpreter Lock (GIL).",
      whyItMatters:
        "Using Python threads for CPU loops gets ZERO speedup due to the GIL, interpolating user input directly into SQL strings opens critical security holes, and Python type annotations do NOT validate untrusted runtime JSON automatically.",
      whereUsed:
        "FastAPI microservices, async webhook dispatchers, ETL database loaders, and production ML serving APIs.",
      howItWorksInternally:
        "In standard CPython, the GIL is a mutex protecting Python bytecode object reference counts so only ONE thread executes Python bytecode at an instant—making `threading` shine ONLY when threads block on network/disk I/O (where C extensions release the GIL) and `asyncio` scale thousands of sockets on one event loop. For CPU-bound math, offload to `multiprocessing` (separate interpreter processes) or released-GIL native C libraries (NumPy). Meanwhile, Python type annotations sit in `__annotations__` for static checkers—always pair them with runtime validation (e.g., Pydantic) on external inputs.",
      detailedExplanation:
        "Structure production apps cleanly under `src/` with dependency pinning (`pyproject.toml`), structured `logging` (never `print()` in servers), parameterized SQL placeholders (`?`), and `pytest` tests verifying edge cases deterministically.",
      mentalModel: "GIL = single bytecode highway; `asyncio`/threads pause politely at I/O tollbooths, while `multiprocessing` opens parallel highways for CPU work.",
      whenNotToUse: "Never reach for complex `asyncio` coroutines for simple sequential scripts or pure CPU math; keep synchronous code clean until concurrency solves a measured I/O bottleneck.",
      syntaxAndTerminology: [
        "`typing.Protocol`: structural subtyping ('static duck typing') checking method shapes without base-class coupling.",
        "`async def` + `await asyncio.gather(...)`: cooperative single-thread concurrency for non-blocking I/O.",
        "Parameterized SQL: `cur.execute('SELECT ... WHERE id = ?', (user_id,))`.",
      ],
      stepByStepExamples: [
        {
          title: "Structural `Protocol` Decoupling Without Rigid Inheritance",
          code: `from typing import Protocol\n\nclass Scorable(Protocol):\n    def score(self) -> int: ...\n\ndef pass_count(items: list[Scorable], cutoff: int) -> int:\n    return sum(1 for item in items if item.score() >= cutoff)`,
          walkthrough: "Any class implementing `.score() -> int` satisfies `Scorable` statically without inheriting from a shared base.",
          expectedOutput: `Count of items >= cutoff`,
        },
      ],
      visualDiagramAscii: `Workload -> [CPU-Bound Python] ---> multiprocessing / NumPy C-ext (bypass GIL)\n         -> [I/O-Bound Network] ---> asyncio / ThreadPoolExecutor (GIL released during wait)`,
      revisionNotes: {
        keyDefinitions: [
          { term: "CPython GIL", definition: "Mutex ensuring thread-safe refcounting by letting only one OS thread run Python bytecode at a time; released during blocking I/O & C math." },
          { term: "Structural `Protocol`", definition: "PEP 544 type annotation validating method/attribute interface without inheritance." },
        ],
        syntaxReference: ["`cursor.execute('... WHERE k = ?', (val,))`", "`await asyncio.gather(*tasks)`", "`def fn(x: int | None) -> int:`"],
        comparisonRows: [
          { aspect: "Best workload", leftLabel: "`multiprocessing`", leftValue: "CPU-bound parallel compute", rightLabel: "`asyncio`", rightValue: "High-concurrency non-blocking I/O" },
        ],
        interviewBullets: [
          "Does `def f(x: int):` raise an error if caller passes a string at runtime? (No! Annotations are static unless checked explicitly.)",
          "Why does CPython have the GIL and when is it released?",
        ],
      },
      commonMistakes: [
        { mistake: "Expecting `def add(a: int, b: int)` to raise `TypeError` if someone passes strings at runtime.", fix: "Run `mypy`/`pyright` in CI AND validate external inputs explicitly with `isinstance`/Pydantic." },
      ],
      industryApplications: ["Async microservices, safe Postgres/SQLite services, and CI-verified test harnesses."],
      interviewRelevance: ["GIL mechanics, `asyncio` vs threads vs multiprocessing, static vs runtime type checking, SQL injection prevention."],
      connectionToPrevious: "Brings OOP interfaces (`Protocol`), safe exceptions, and generators together into production-grade engineering.",
    },
    hinglish: {
      whatIsIt:
        "Production Python mein static type checking (`Protocol`, `mypy`), SQL injection rokne wali parameterized queries, `pytest` suites aur GIL-aware concurrency (`multiprocessing` vs `asyncio`) ek saath aate hain.",
      whyItMatters:
        "CPU-heavy code par `threading` chalane se GIL ki wajah se speed zero badhti hai, f-string SQL se SQL injection hota hai, aur type hints runtime par checks nahi lagate.",
      whereUsed:
        "FastAPI APIs, async HTTP pipelines, database services aur automated QA suites mein.",
      howItWorksInternally:
        "CPython mein GIL refcounting safe rakhne ke liye ek waqt par sirf ek thread ko bytecode chalane deta hai—network I/O wait ke dauran GIL release hota hai (tabhi `asyncio`/threads fast hoti hain), jabki CPU math ke liye `multiprocessing` chahiye.",
      detailedExplanation:
        "External data ko runtime par validate zaroor karein (sirf `x: int` likhna kaafi nahi), SQL mein hamesha `?` placeholders use karein, aur synchronous loops mein heavy CPU work `asyncio` event loop par mat chalayein (loop block ho jayega).",
      mentalModel: "CPU tasks -> `multiprocessing`; thousands of I/O waits -> `asyncio`.",
      whenNotToUse: "Simple short scripts mein unnecessary `asyncio` complexity mat laayein.",
      syntaxAndTerminology: [
        "GIL: Global Interpreter Lock in CPython.",
        "Parameterized query: user values ko SQL text se alag pass karna (`(val,)`).",
      ],
      stepByStepExamples: [
        {
          title: "Safe Parameterized Filter Logic",
          code: `def filter_min_score(records, min_score):\n    return [r for r in records if isinstance(r.get("score"), (int, float)) and not isinstance(r.get("score"), bool) and r["score"] >= min_score]`,
          walkthrough: "Har record par explicit runtime type validation hoti hai.",
          expectedOutput: `Validated records >= min_score`,
        },
      ],
      revisionNotes: {
        keyDefinitions: [{ term: "Runtime vs Static Types", definition: "`x: int` sirf static IDE/`mypy` check deta hai — runtime par crash rokne ke liye `isinstance`/Pydantic lagana padta hai." }],
        syntaxReference: ["`cur.execute('... WHERE id = ?', (uid,))`", "`asyncio.gather()`", "`Protocol`"],
        interviewBullets: ["GIL vs multiprocessing vs asyncio.", "Static type hints runtime par enforce kyon nahi hote?"],
      },
      commonMistakes: [{ mistake: "Slow synchronous `time.sleep` ya heavy CPU `asyncio` coroutine ke andar rakhna (event loop freeze).", fix: "Non-blocking `await asyncio.sleep` ya thread/process executor use karein." }],
      industryApplications: ["Async web servers aur data pipelines."],
      interviewRelevance: ["GIL, asyncio event-loop blocking, aur parameterized SQL."],
      connectionToPrevious: "Batch 01 Python track ko production architecture aur placement assessment ready banata hai.",
    },
    exercises: [
      {
        id: "py-v2-ex-batch-filter",
        kind: "practical_lab",
        difficulty: "advanced",
        promptEn:
          "Implement `validate_api_events(events: list) -> dict` verifying runtime schema (do not assume type hints validate runtime!): count `valid` dicts having non-empty string `id` and finite int/float `latency_ms >= 0` (excluding booleans), count `rejected` otherwise, and return `{'valid': int, 'rejected': int}`.",
        promptHinglish:
          "`validate_api_events(events)` likho jo runtime checks se valid dicts (`id` non-empty str aur `latency_ms` finite >= 0 int/float, non-bool) count kare aur `{'valid': v, 'rejected': r}` return kare.",
        starterCode: `def validate_api_events(events: list) -> dict:\n    valid = 0\n    rejected = 0\n    for ev in events:\n        # Explicit runtime checks required in Python\n        rejected += 1\n    return {"valid": valid, "rejected": rejected}\n`,
        entryFunction: "validate_api_events",
        language: "python",
        testCases: [
          { id: "py-ty1", input: "mixed valid + bool trap + bad neg", args: [[{"id": "a", "latency_ms": 12.5}, {"id": "b", "latency_ms": true}, {"id": "", "latency_ms": 5}, null]], expected: {"valid": 1, "rejected": 3}, isHidden: false },
          { id: "py-ty2", input: "all valid", args: [[{"id": "r1", "latency_ms": 0}]], expected: {"valid": 1, "rejected": 0}, isHidden: true },
        ],
        explanationEn: "Check `isinstance(ev, dict)`, `isinstance(ev.get('id'), str) and bool(ev['id'].strip())`, and `isinstance(lat, (int, float)) and not isinstance(lat, bool) and lat >= 0`.",
        explanationHinglish: "Runtime par `dict`, non-empty `str`, aur non-bool numeric `>= 0` verify karein.",
      },
      {
        id: "py-v2-ex-mcq-gil",
        kind: "assessment_mcq",
        difficulty: "advanced",
        promptEn: "If a Python function signature is declared `def total_cents(price: int) -> int:`, what happens if an untyped caller runs `total_cents('abc')` at runtime?",
        promptHinglish: "Agar signature `def total_cents(price: int) -> int:` hai aur runtime par `total_cents('abc')` call ho toh Python kya karega?",
        options: [
          "Python automatically raises TypeError at function entry based on the `: int` annotation",
          "Python converts `'abc'` to integer `0` automatically",
          "Python does NOT enforce type annotations at runtime — `'abc'` passes straight into the body unless checked by `isinstance` or validated separately",
          "Python refuses to parse the file at import time",
        ],
        correctIndex: 2,
        explanationEn: "PEP 484 annotations store metadata for static checkers (`mypy`/`pyright`) and runtime frameworks like Pydantic, NOT automatic runtime enforcement by CPython.",
        explanationHinglish: "CPython function annotations ko runtime par automatically enforce nahi karta; explicit check ya Pydantic zaroori hai.",
      },
    ],
  },
];
