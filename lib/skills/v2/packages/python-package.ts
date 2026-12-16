/**
 * lib/skills/v2/packages/python-package.ts
 *
 * Production Batch 1 Curriculum Package: Python (Progressive Mastery)
 * Grounded strictly in Python Software Foundation official documentation.
 */

import { FullSkillPackage } from "../types";
import { getSkillBySlug } from "../catalog";
import { getVerifiedSourcesForSkill } from "../source-registry";
import { PYTHON_ADVANCED_LESSONS } from "./python-advanced-lessons";
import { PYTHON_ASSESSMENTS, PYTHON_DIAGNOSTIC_ASSESSMENT } from "./python-assessments";

const pythonSkill = getSkillBySlug("python")!;
const pythonSources = getVerifiedSourcesForSkill("python");

export const PYTHON_SKILL_PACKAGE: FullSkillPackage = {
  skill: pythonSkill,
  sources: pythonSources,
  curriculumHierarchy: [
    {
      id: "py-mod-l0",
      levelNumber: 0,
      levelTitle: "Level 0: Entry Diagnostic",
      title: "Baseline Diagnostic (Competence Exemption Check)",
      objective: "Evaluate existing binding, loops, scope, and generator fluency to exempt mastered foundations.",
      prerequisiteModuleIds: [],
      topics: [{ id: "py-top-diag", slug: "entry-diagnostic", title: "Entry Competency Probe", subtopics: ["Object Binding", "Loop Else", "LEGB Defaults", "Generators & With"] }],
      moduleAssessmentId: "py-assess-diagnostic-l0",
    },
    {
      id: "py-mod-l1-m1",
      levelNumber: 1,
      levelTitle: "Level 1: Beginner Foundations",
      title: "Execution Model, References & Mutability",
      objective: "Understand CPython PyObjects, variable binding vs copying, and mutable default traps.",
      prerequisiteModuleIds: [],
      topics: [{ id: "py-top-1", slug: "object-references-and-mutability", title: "References & Mutability", subtopics: ["PyObject identity", "is vs ==", "Shallow vs Deep Copy", "Sentinel None Defaults"], lessonSlug: "object-references-and-mutability" }],
      checkpointAssessmentId: "py-chk-m1",
    },
    {
      id: "py-mod-l1-m2",
      levelNumber: 1,
      levelTitle: "Level 1: Beginner Foundations",
      title: "Hash Tables, Dictionaries & Sets",
      objective: "Apply O(1) dict/set lookups and bool-safe numeric defensive parsing.",
      prerequisiteModuleIds: ["py-mod-l1-m1"],
      topics: [{ id: "py-top-2", slug: "dicts-sets-and-aggregations", title: "Dictionaries & Sets", subtopics: ["Compact dict layout", "Hashability rules", "Safe .get() aggregation", "bool subclass of int"], lessonSlug: "dicts-sets-and-aggregations" }],
      checkpointAssessmentId: "py-chk-m1",
    },
    {
      id: "py-mod-l1-m3",
      levelNumber: 1,
      levelTitle: "Level 1: Beginner Foundations",
      title: "Control Flow, Truthiness & Safe Iteration",
      objective: "Write boundary-safe conditionals and idiomatic enumerate/zip/for-else loops.",
      prerequisiteModuleIds: ["py-mod-l1-m2"],
      topics: [{ id: "py-top-3", slug: "control-flow-and-iteration", title: "Control Flow & Loops", subtopics: ["is None vs not x", "enumerate & zip(strict=True)", "Loop else semantics"], lessonSlug: "control-flow-and-iteration" }],
      checkpointAssessmentId: "py-chk-m1",
    },
    {
      id: "py-mod-l2-m1",
      levelNumber: 2,
      levelTitle: "Level 2: Intermediate Engineering",
      title: "Functions, *args/**kwargs, LEGB Scope & Closures",
      objective: "Design modular keyword-only functions and reason about closure cells.",
      prerequisiteModuleIds: ["py-mod-l1-m3"],
      topics: [{ id: "py-top-4", slug: "functions-scope-and-closures", title: "Functions & Scope", subtopics: ["Positional/Keyword delimiters", "LEGB & nonlocal", "Late-binding closures"], lessonSlug: "functions-scope-and-closures" }],
      checkpointAssessmentId: "py-chk-m2",
    },
    {
      id: "py-mod-l2-m2",
      levelNumber: 2,
      levelTitle: "Level 2: Intermediate Engineering",
      title: "Comprehensions, Generators & Decorators",
      objective: "Stream large inputs lazily in O(1) memory with yield and wrap functions via @wraps.",
      prerequisiteModuleIds: ["py-mod-l2-m1"],
      topics: [{ id: "py-top-5", slug: "generators-decorators-and-dataclasses", title: "Generators & Decorators", subtopics: ["Generator suspension", "Single-pass exhaustion", "@functools.wraps"], lessonSlug: "generators-decorators-and-dataclasses" }],
      checkpointAssessmentId: "py-chk-m2",
    },
    {
      id: "py-mod-l2-m3",
      levelNumber: 2,
      levelTitle: "Level 2: Intermediate Engineering",
      title: "Exceptions, File I/O & Context Managers",
      objective: "Catch narrow failures, preserve traceback chains, and guarantee resource teardown via with.",
      prerequisiteModuleIds: ["py-mod-l2-m2"],
      topics: [{ id: "py-top-6", slug: "exceptions-and-context-managers", title: "Exceptions & With Protocol", subtopics: ["try/except/else/finally", "raise ... from err", "__enter__ / __exit__", "pathlib & JSON"], lessonSlug: "exceptions-and-context-managers" }],
      checkpointAssessmentId: "py-chk-m2",
    },
    {
      id: "py-mod-l3-m1",
      levelNumber: 3,
      levelTitle: "Level 3: Advanced Python & Internals",
      title: "Object-Oriented Python, C3 MRO & Dataclasses",
      objective: "Build isolated domain models, prevent shared class attributes, and trace C3 super().",
      prerequisiteModuleIds: ["py-mod-l2-m3"],
      topics: [{ id: "py-top-7", slug: "oop-mro-and-dataclasses", title: "OOP & C3 MRO", subtopics: ["@classmethod vs @staticmethod", "C3 MRO diamond order", "@dataclass(frozen, slots)", "Composition > inheritance"], lessonSlug: "oop-mro-and-dataclasses" }],
      moduleAssessmentId: "py-mod-assess-l3",
    },
    {
      id: "py-mod-l4-m1",
      levelNumber: 4,
      levelTitle: "Level 4: Specialized Production Engineering",
      title: "Typing Protocols, Safe SQL, Pytest & GIL / Asyncio",
      objective: "Distinguish static hints from runtime validation and pick GIL-safe CPU/I/O concurrency.",
      prerequisiteModuleIds: ["py-mod-l3-m1"],
      topics: [{ id: "py-top-8", slug: "typing-testing-and-concurrency", title: "Typing, SQL & Concurrency", subtopics: ["PEP 544 Protocol", "Parameterized sqlite3", "pytest fixtures", "CPython GIL vs asyncio/multiprocessing"], lessonSlug: "typing-testing-and-concurrency" }],
      moduleAssessmentId: "py-assess-final",
    },
    {
      id: "py-mod-l5-placement",
      levelNumber: 5,
      levelTitle: "Level 5: Placement & Interview Readiness",
      title: "Interview Semantics, Complexity Traps & Production Defence",
      objective: "Demonstrate interview mastery on CPython interning, tuple +=, O(1) vs O(n^2) scaling, and project rubrics.",
      prerequisiteModuleIds: ["py-mod-l4-m1"],
      topics: [{ id: "py-top-9", slug: "placement-overlay", title: "Python Placement Track", subtopics: ["Tuple += assignment trap", "Interning vs ==", "Complexity refactoring"] }],
      moduleAssessmentId: "py-assess-placement",
    },
  ],
  diagnosticAssessment: PYTHON_DIAGNOSTIC_ASSESSMENT,
  assessments: PYTHON_ASSESSMENTS,
  placementOverlayModuleIds: ["py-mod-l1-m1", "py-mod-l1-m2", "py-mod-l2-m1", "py-mod-l2-m2", "py-mod-l3-m1", "py-mod-l4-m1", "py-mod-l5-placement"],
  lessons: [
    {
      id: "py-v2-lesson-1",
      skillSlug: "python",
      moduleId: "py-mod-l1-m1",
      moduleTitle: "Execution Model, Binding & Mutability",
      slug: "object-references-and-mutability",
      title: "Names Are Labels, Not Boxes: Python References & Mutability",
      order: 1,
      levelNumber: 1,
      subtopics: ["PyObject identity", "is vs ==", "Shallow vs deep copy", "Sentinel None parameter defaults"],
      practiceMode: "code_runner",
      prerequisites: [],
      estimatedMinutes: 25,
      sourceIds: ["src-py-docs-tutorial", "src-py-datamodel"],
      checkpointAssessmentId: "py-chk-m1",
      publicationStatus: "published",
      en: {
        whatIsIt:
          "In Python, variables are not typed memory boxes holding raw values; every variable name is a reference label bound to a heap-allocated `PyObject` with an identity (`id()`), a type, and a reference count.",
        whyItMatters:
          "Misunderstanding aliasing and mutable default arguments causes silent state corruption in web handlers, data pipelines, and recursive algorithms.",
        whereUsed:
          "Backend request caches, ML feature transforms, DataFrame copy-vs-view operations, and clean state reducers.",
        howItWorksInternally:
          "CPython stores objects on the private heap (`PyObject` structs containing `ob_refcnt` and `ob_type`). Executing `b = a` only increments the target object's reference count and binds name `b` to the same address—zero byte copying occurs. Reassigning `a = ...` rebinds the name to a new object, whereas in-place methods like `a.append(x)` mutate the shared heap object visible through every active alias.",
        detailedExplanation:
          "Because integers, strings, and tuples are immutable, operations like `x += 1` create a fresh object and rebind `x`, leaving any other alias untouched. Lists, dicts, and sets are mutable: mutating one reference alters what every alias sees. The most notorious Python production trap is `def add_item(item, bucket=[])`: default expressions are evaluated once at function definition time (`__defaults__`), so all callers share the exact same list unless initialized with `None` inside the function body.",
        syntaxAndTerminology: [
          "`is` vs `==`: `is` checks object identity (`id(a) == id(b)`); `==` invokes `__eq__` for value equality.",
          "`copy.copy(obj)` creates a shallow copy (outer container is new, nested objects remain aliased).",
          "`copy.deepcopy(obj)` recursively clones nested mutable containers.",
          "Sentinel default: `bucket: list[str] | None = None` followed by `bucket = [] if bucket is None else list(bucket)`.",
        ],
        analogySteps: [
          { title: "Step 1: Name Label", detail: "Variable `a` is just a sticky note pointing to a heap object." },
          { title: "Step 2: Alias `b = a`", detail: "Second sticky note attached to the exact same object." },
          { title: "Step 3: Mutate vs Rebind", detail: "`.append()` edits the box; `a = ...` moves sticky note `a`." },
        ],
        syntaxCallouts: [
          { token: "id(a) == id(b)", label: "Same heap object (`a is b`)", tone: "purple" },
          { token: "a == b", label: "Equal value via `__eq__`", tone: "blue" },
          { token: "arg=None", label: "Safe non-aliased default", tone: "emerald" },
        ],
        flowchartSteps: [
          { id: "py1-s", label: "Create `a = [10, 20]` on Heap", type: "start" },
          { id: "py1-p", label: "Assign `b = a` (refcnt = 2)", type: "process" },
          { id: "py1-d", label: "In-place `b.append(30)`?", type: "decision", branchLabel: "Mutates shared list" },
          { id: "py1-e", label: "Both `a` and `b` see `[10, 20, 30]`", type: "end" },
        ],
        stepByStepExamples: [
          {
            title: "Preventing Shared Mutable Aliasing Across Requests",
            code: `def sanitize_tags(tags, extra=None):\n    clean = [t.strip().lower() for t in tags if isinstance(t, str) and t.strip()]\n    if extra:\n        clean.append(str(extra).strip().lower())\n    return clean\n\nprint(sanitize_tags([" Python ", ""], "API"))`,
            walkthrough:
              "Instead of mutating the caller's `tags` list or using `extra=[]`, we build a fresh normalized list in O(n) time.",
            expectedOutput: `['python', 'api']`,
          },
        ],
        visualDiagramAscii: `Stack Frame               Heap (PyObject)\n  a --------+----------> [10, 20, 30] (list, refcnt=2)\n  b --------+\n  b.append(40) mutates the shared list -> a sees [10, 20, 30, 40]`,
        dryRunTrace: [
          { step: 1, lineSummary: "a = [10, 20]", variables: { a: "ref#1", b: "-" } },
          { step: 2, lineSummary: "b = a", variables: { a: "ref#1", b: "ref#1 (aliased)" } },
          { step: 3, lineSummary: "b.append(30)", variables: { a: "[10, 20, 30]", b: "[10, 20, 30]" } },
        ],
        revisionNotes: {
          keyDefinitions: [
            { term: "`is` vs `==`", definition: "`is` checks heap identity (`id(a) == id(b)`); `==` invokes value equality (`__eq__`)." },
            { term: "Mutable Default Bug", definition: "`def f(arr=[])` shares one persistent list object across every call lacking explicit override." },
          ],
          syntaxReference: ["`arr: list[str] | None = None`", "`copy.copy()` (shallow) vs `copy.deepcopy()`"],
          comparisonRows: [
            { aspect: "Assignment semantics", leftLabel: "`b = a`", leftValue: "Binds label `b` to same object", rightLabel: "`b = list(a)`", rightValue: "Allocates distinct top-level list" },
          ],
          interviewBullets: ["Explain `[[]] * 3` aliasing", "Trace `t = (1, [2]); t[1] += [3]`"],
        },
        commonMistakes: [
          {
            mistake: "Using `def f(cache={}):` for optional dictionary parameters.",
            fix: "Always default mutable parameters to `None` and initialize a fresh dict inside the function.",
          },
          {
            mistake: "Assuming `[[]] * 3` creates 3 independent inner lists.",
            fix: "Use `[[] for _ in range(3)]` so each row gets a distinct list allocation.",
          },
        ],
        industryApplications: [
          "Isolating multi-tenant API configuration overrides without mutating global defaults.",
          "Defensive copying before normalizing user JSON payloads.",
        ],
        interviewRelevance: [
          "Frequently tested in Python backend and ML engineering screens via mutable default traps and `is` vs `==` predictions.",
        ],
        connectionToPrevious: "Foundational entry unit for all Python collections, OOP, and FastAPI/NumPy modules.",
      },
      hinglish: {
        whatIsIt:
          "Python mein variable koi fixed memory dabba nahi hota; har variable sirf ek label (reference pointer) hota hai jo heap par bane object ko point karta hai.",
        whyItMatters:
          "Agar aap aliasing aur mutable default arguments nahi samajhte, toh ek user ka data silently doosre function call mein leak ya corrupt ho sakta hai.",
        whereUsed:
          "FastAPI request handlers, DataFrame transformations, caching layers aur recursive DFS/DP code mein.",
        howItWorksInternally:
          "CPython har value ko heap par `PyObject` ke form mein rakhta hai (`ob_refcnt` aur `ob_type` ke saath). Jab aap `b = a` likhte hain toh copy nahi banti—bas `b` usi same heap address ko point karne lagta hai. Agar `a` ek list hai aur aap `a.append(5)` karte hain, toh `b` ko bhi `5` dikhega. Lekin `x = x + 1` integer naya banata hai kyunki `int` immutable hota hai.",
        detailedExplanation:
          "Sabse common interview aur production bug tab aata hai jab koi `def add(x, arr=[]):` likh deta hai. Python default list ko function define hote waqt sirf ek baar banata hai! Har agle call par wahi purani list reuse hoti rehti hai. Isliye hamesha `arr=None` use karein aur function ke andar `if arr is None: arr = []` likhein. Saath hi `[[0] * 3] * 3` likhne par teeno rows same reference share karti hain—use `[ [0]*3 for _ in range(3) ]`.",
        syntaxAndTerminology: [
          "`is` memory address (`id`) compare karta hai; `==` actual value compare karta hai.",
          "Shallow vs Deep copy: `obj.copy()` sirf top-level container naya banata hai; nested lists ab bhi share rehti hain.",
          "Safe default pattern: `target = [] if target is None else target`.",
        ],
        stepByStepExamples: [
          {
            title: "Safe Defensive Normalization Function",
            code: `def sanitize_tags(tags, extra=None):\n    clean = [t.strip().lower() for t in tags if isinstance(t, str) and t.strip()]\n    if extra:\n        clean.append(str(extra).strip().lower())\n    return clean\n\nprint(sanitize_tags([" Python ", ""], "API"))`,
            walkthrough:
              "Caller ki original list ko touch kiye bina nayi normalized list return hoti hai.",
            expectedOutput: `['python', 'api']`,
          },
        ],
        visualDiagramAscii: `a, b ---> same list object on heap\na.append(9) -> b bhi update hoga kyunki address same hai`,
        revisionNotes: {
          keyDefinitions: [
            { term: "Aliasing", definition: "Jab do names ek hi mutable object ko point karte hain." },
            { term: "Sentinel Default", definition: "Mutable default ke bajaye `arr=None` rakhkar body mein nayi list banana." },
          ],
          syntaxReference: ["`is None` / `is not None`", "`[[] for _ in range(n)]`"],
          interviewBullets: ["`is` vs `==` aur `[[]] * 3` bug"],
        },
        commonMistakes: [
          {
            mistake: "`def append_score(s, items=[]):` likhna.",
            fix: "`items=None` likh kar body ke andar nayi list banayein.",
          },
          {
            mistake: "Caller ke passed dict/list ko bina `.copy()` ke directly mutate kar dena.",
            fix: "Pure function banayein ya explicit shallow/deep copy banayein.",
          },
        ],
        industryApplications: [
          "Backend APIs mein shared config objects ko request pollution se bachana.",
        ],
        interviewRelevance: [
          "Python screening mein predictable bug-spotting aur `[[]] * 3` output prediction baar-baar poocha jata hai.",
        ],
        connectionToPrevious: "Ye pehla core mental model hai jo dictionaries, OOP aur Pandas par build karta hai.",
      },
      exercises: [
        {
          id: "py-v2-ex-dedupe",
          kind: "guided_coding",
          difficulty: "guided",
          promptEn:
            "Implement `dedupe_preserve_order(items: list) -> list` returning unique items in their exact first-seen order without mutating the caller's input list.",
          promptHinglish:
            "`dedupe_preserve_order(items)` likho jo original order preserve karte hue duplicates hataye aur caller ki list ko mutate na kare.",
          starterCode: `def dedupe_preserve_order(items: list) -> list:\n    # Return unique elements preserving first-seen order without mutating items\n    pass\n`,
          entryFunction: "dedupe_preserve_order",
          language: "python",
          testCases: [
            { id: "t1", input: "[3, 1, 3, 2, 1]", args: [[3, 1, 3, 2, 1]], expected: [3, 1, 2], isHidden: false },
            { id: "t2", input: "['a', 'b', 'a']", args: [["a", "b", "a"]], expected: ["a", "b"], isHidden: false },
            { id: "t3", input: "[]", args: [[]], expected: [], isHidden: true },
          ],
          explanationEn: "Track seen elements in a `set` for O(1) average lookup while appending new items to a fresh output list in O(n).",
          explanationHinglish: "`seen = set()` use karein O(1) lookup ke liye aur sirf naye items ko nayi list mein append karein.",
        },
        {
          id: "py-v2-ex-mcq-1",
          kind: "assessment_mcq",
          difficulty: "beginner",
          promptEn: "What does `matrix = [[0] * 2] * 2; matrix[0][1] = 9; print(matrix)` output in Python?",
          promptHinglish: "Python mein `matrix = [[0] * 2] * 2; matrix[0][1] = 9` karne ke baad `matrix` kya print karega?",
          options: [
            "[[0, 9], [0, 0]]",
            "[[0, 9], [0, 9]]",
            "[[9, 0], [0, 0]]",
            "TypeError: list multiplication is unsupported",
          ],
          correctIndex: 1,
          explanationEn: "`[[0] * 2] * 2` duplicates the reference to the same inner row list twice, so modifying row 0 mutates row 1 too.",
          explanationHinglish: "`* 2` dono rows ke liye ek hi inner list ka reference copy karta hai, isliye ek row badalne se dono badalti hain.",
        },
      ],
    },
    {
      id: "py-v2-lesson-2",
      skillSlug: "python",
      moduleId: "py-mod-l1-m2",
      moduleTitle: "Hash Tables, Aggregations & Exception Contracts",
      slug: "dicts-sets-and-aggregations",
      title: "Dictionaries, Sets & Defensive Data Aggregation",
      order: 2,
      levelNumber: 1,
      subtopics: ["Compact dict layout", "O(1) hash lookup", "bool subclass of int", "Safe .get() aggregation"],
      practiceMode: "code_runner",
      prerequisites: ["object-references-and-mutability"],
      estimatedMinutes: 30,
      sourceIds: ["src-py-collections", "src-py-docs-tutorial"],
      checkpointAssessmentId: "py-chk-m1",
      publicationStatus: "published",
      en: {
        whatIsIt:
          "Python dictionaries (`dict`) and sets (`set`) are open-addressed hash tables implemented in C (compact dict layout since Python 3.6+) that preserve insertion order while delivering amortized O(1) key lookups.",
        whyItMatters:
          "Replacing O(n²) nested list scans with single-pass `dict`/`set` indexing is the single highest-leverage optimization in real Python backend and ETL code.",
        whereUsed:
          "Grouping analytics events, deduplicating IDs, inverted search indexes, rate-limit buckets, and memoization caches.",
        howItWorksInternally:
          "Since CPython 3.6, `dict` separates a dense `dk_entries` array (storing `[hash, key, value]` in insertion order) from a sparse hash index table `dk_indices`. Hash collisions probe alternative slots using CPython's perturbation schedule, and dicts resize automatically when load factor exceeds ~2/3 to guarantee O(1) amortized insertions and lookups.",
        detailedExplanation:
          "Never use `d[key]` on untrusted keys without `.get(key, default)` or `try/except KeyError`—prefer `.get()` or `collections.defaultdict` when aggregating streams. Remember that only hashable objects (`__hash__` + `__eq__`, e.g., `int`, `str`, `tuple` of immutables) can be keys; lists and dicts raise `TypeError: unhashable type`. Iterating over a dict while deleting or inserting keys raises `RuntimeError: dictionary changed size during iteration`—always collect keys to remove first.",
        syntaxAndTerminology: [
          "`d.get(k, 0)`: safe lookup returning fallback `0` without inserting `k`.",
          "`setdefault(k, []).append(v)`: inserts default only when `k` is absent.",
          "Membership in `set` (`x in seen`) is O(1) vs O(n) for `list` (`x in arr`).",
        ],
        stepByStepExamples: [
          {
            title: "Safe Two-Key Rollup Ignoring Malformed Records",
            code: `def rollup_totals(rows):\n    totals = {}\n    for row in rows:\n        dept = row.get("dept")\n        pts = row.get("points")\n        if isinstance(dept, str) and dept and isinstance(pts, (int, float)) and not isinstance(pts, bool):\n            totals[dept] = totals.get(dept, 0) + pts\n    return totals\n\nprint(rollup_totals([{"dept": "eng", "points": 10}, {"dept": "eng", "points": 5}]))`,
            walkthrough:
              "Notice `not isinstance(pts, bool)` because `bool` subclasses `int` in Python (`isinstance(True, int)` is `True`!).",
            expectedOutput: `{'eng': 15}`,
          },
        ],
        visualDiagramAscii: `Key ("eng") -> hash("eng") & mask -> slot index in dk_indices -> dk_entries[slot]\nO(1) Lookup regardless of 10 rows or 1,000,000 rows`,
        revisionNotes: {
          keyDefinitions: [
            { term: "Hashability Requirement", definition: "Dict keys and set members need stable `__hash__` + `__eq__` (lists/dicts fail with `TypeError`)." },
            { term: "`bool` is `int`", definition: "`isinstance(True, int)` is `True`; always add `not isinstance(v, bool)` for numeric validation." },
          ],
          syntaxReference: ["`d.get(k, 0)`", "`collections.defaultdict(int)`", "`set_a & set_b` intersection"],
          interviewBullets: ["Compact CPython 3.7+ ordered dict layout", "O(1) set lookup vs O(n) list scan"],
        },
        commonMistakes: [
          {
            mistake: "Checking `isinstance(val, int)` without guarding `not isinstance(val, bool)`.",
            fix: "Explicitly exclude `bool` because `True == 1` is an `int` subclass in Python.",
          },
          {
            mistake: "Mutating a dictionary (`del d[k]`) inside `for k in d:`.",
            fix: "Use dict comprehension `{k: v for k, v in d.items() if ...}` or iterate `list(d.keys())`.",
          },
        ],
        industryApplications: [
          "Real-time API telemetry aggregation per customer tenant.",
          "Joining two large datasets in memory in O(n + m) via ID lookup dictionaries.",
        ],
        interviewRelevance: [
          "Core foundation for frequency maps, Two Sum, LRU Cache, and log aggregation rounds.",
        ],
        connectionToPrevious: "Applies immutability rules from Lesson 1 to explain why dictionary keys and set elements must be hashable.",
      },
      hinglish: {
        whatIsIt:
          "Python ka `dict` aur `set` C mein bani compact hash tables hain jo insertion order preserve karte hue amortized O(1) lookup deti hain.",
        whyItMatters:
          "Nested loops se O(n²) slow code likhne ki jagah single-pass `dict`/`set` indexing real APIs aur data pipelines ko 100x fast bana deti hai.",
        whereUsed:
          "Event grouping, duplicate filtering, caching, aur in-memory joins mein.",
        howItWorksInternally:
          "Python 3.6+ mein `dict` do structures use karta hai: ek dense `dk_entries` array jo keys/values order mein rakhta hai, aur ek sparse `dk_indices` table jo hash slot map karta hai. Load factor ~66% se upar jaate hi resize hota hai taaki lookup O(1) rahe.",
        detailedExplanation:
          "Kabhi bhi untrusted dictionary par direct `d[k]` bina check ke mat chalaiye—`.get(k, default)` safe hota hai. Aur dhyan rakhein: Python mein `bool`, `int` ki subclass hai! Toh `isinstance(True, int)` `True` aata hai. Iteration ke dauran `del d[k]` karne par `RuntimeError` aata hai, isliye comprehension ya `list(d.keys())` use karein.",
        syntaxAndTerminology: [
          "`d.get(k, 0)`: safe default lookup.",
          "`x in my_set` O(1) hai jabki `x in my_list` O(n) linear scan hai.",
        ],
        stepByStepExamples: [
          {
            title: "Department Totals with Safe Bool Guard",
            code: `def rollup_totals(rows):\n    totals = {}\n    for row in rows:\n        dept = row.get("dept")\n        pts = row.get("points")\n        if isinstance(dept, str) and dept and isinstance(pts, (int, float)) and not isinstance(pts, bool):\n            totals[dept] = totals.get(dept, 0) + pts\n    return totals`,
            walkthrough: "Har valid string department ke numbers safe tarike se sum hote hain.",
            expectedOutput: `{'eng': 15}`,
          },
        ],
        revisionNotes: {
          keyDefinitions: [{ term: "Hash Table O(1)", definition: "Dict aur set key ko hash karke direct slot par lookup karte hain." }],
          syntaxReference: ["`d.get(k, default)`", "`not isinstance(val, bool)`"],
          interviewBullets: ["List/dict unhashable kyon hain", "`bool` numeric trap"],
        },
        commonMistakes: [
          {
            mistake: "List ko dict key banane ki koshish karna (`{[1, 2]: 'a'}`).",
            fix: "Immutable tuple `(1, 2)` use karein.",
          },
        ],
        industryApplications: ["API log grouping aur O(n) record matching."],
        interviewRelevance: ["Frequency maps, caching aur aggregation tasks mein directly tested."],
        connectionToPrevious: "Lesson 1 ki immutability knowledge batati hai ki keys kyon hashable honi chahiye.",
      },
      exercises: [
        {
          id: "py-v2-ex-agg",
          kind: "practical_lab",
          difficulty: "independent",
          promptEn:
            "Implement `aggregate_department_scores(records: list[dict]) -> dict[str, float]` computing the rounded mean score (2 decimal places) per department for records where `dept` is a non-empty string and `score` is a finite number (`0 <= score <= 100`, excluding booleans).",
          promptHinglish:
            "`aggregate_department_scores(records)` implement karein jo har valid department (`0 <= score <= 100`, booleans ignore karke) ka 2-decimal rounded average score return kare.",
          starterCode: `def aggregate_department_scores(records: list) -> dict:\n    # Return {dept: round(avg, 2)} ignoring invalid/boolean scores\n    pass\n`,
          entryFunction: "aggregate_department_scores",
          language: "python",
          testCases: [
            {
              id: "t1",
              input: "[{'dept':'AI','score':80},{'dept':'AI','score':90},{'dept':'AI','score':True},{'dept':'','score':50}]",
              args: [[{ dept: "AI", score: 80 }, { dept: "AI", score: 90 }, { dept: "AI", score: true }, { dept: "", score: 50 }]],
              expected: { AI: 85.0 },
              isHidden: false,
            },
            {
              id: "t2",
              input: "[{'dept':'Data','score':75},{'dept':'Data','score':120}]",
              args: [[{ dept: "Data", score: 75 }, { dept: "Data", score: 120 }]],
              expected: { Data: 75.0 },
              isHidden: true,
            },
          ],
          explanationEn: "Accumulate `[sum, count]` per valid department while filtering `not isinstance(score, bool)` and range `0 <= score <= 100`.",
          explanationHinglish: "Har valid record ke liye `[total, count]` store karein aur `bool` ya out-of-range scores filter out karein.",
        },
        {
          id: "py-v2-ex-mcq-2",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "Why does Python evaluate `isinstance(True, int)` as `True`?",
          promptHinglish: "Python mein `isinstance(True, int)` ka result `True` kyon aata hai?",
          options: [
            "Because `isinstance` converts arguments implicitly with `int()`",
            "Only inside Python 2 legacy compatibility mode",
            "Because `bool` inherits directly from `int` (`issubclass(bool, int)` is True)",
            "It actually raises a TypeError at runtime",
          ],
          correctIndex: 2,
          explanationEn: "In Python, `bool` subclasses `int` (`True == 1`, `False == 0`). Always guard with `not isinstance(x, bool)` when validating numeric inputs.",
          explanationHinglish: "Python mein `bool` class `int` ko inherit karti hai (`True == 1`), isliye strict numeric checks ke liye `not isinstance(x, bool)` lagana zaroori hai.",
        },
        {
          id: "py-v2-ex-mcq-3",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "Which data structure delivers amortized O(1) membership checks `x in container` for 500,000 items?",
          promptHinglish: "500,000 items mein `x in container` ko amortized O(1) mein check karne ke liye kaunsa container sahi hai?",
          options: [
            "`set` or `dict` (hash table lookup)",
            "`list` (contiguous array)",
            "`tuple` (immutable sequence)",
            "`collections.deque` (doubly-linked blocks)",
          ],
          correctIndex: 0,
          explanationEn: "Hash tables (`set` / `dict`) compute `hash(x)` in O(1) average time instead of scanning all N elements sequentially.",
          explanationHinglish: "`set` aur `dict` hash lookup use karte hain jisse N elements scan kiye bina O(1) mein result milta hai.",
        },
      ],
    },
    ...PYTHON_ADVANCED_LESSONS,
  ],
  projects: [
    {
      id: "py-v2-proj-beginner-gradebook",
      skillSlug: "python",
      title: "Project 1 (Beginner): Defensive Student Marks Summarizer",
      difficulty: "beginner",
      problemStatement:
        "Implement `summarize_student_marks(records: list) -> dict` processing `{ 'name': str, 'marks': int }` dictionaries. Ignore invalid non-dict entries, booleans, negative or >100 marks, and empty names. Return `{'count': int, 'top_student': str | None, 'average': float}` with average rounded to 2 decimals (`{'count': 0, 'top_student': None, 'average': 0.0}` when empty).",
      acceptanceCriteria: [
        "Guards empty input and malformed/out-of-range scores cleanly",
        "Identifies top scoring student deterministically without mutating inputs",
        "Excludes `bool` values using explicit `not isinstance(marks, bool)`",
      ],
      starterTemplate: `def summarize_student_marks(records: list) -> dict:\n    valid = []\n    for r in records:\n        if not isinstance(r, dict):\n            continue\n        name = r.get("name")\n        marks = r.get("marks")\n        if isinstance(name, str) and name.strip() and isinstance(marks, (int, float)) and not isinstance(marks, bool) and 0 <= marks <= 100:\n            valid.append((name.strip(), float(marks)))\n    if not valid:\n        return {"count": 0, "top_student": None, "average": 0.0}\n    top_name = max(valid, key=lambda item: item[1])[0]\n    avg = round(sum(item[1] for item in valid) / len(valid), 2)\n    return {"count": len(valid), "top_student": top_name, "average": avg}\n`,
      verificationType: "code_tests",
      publicationStatus: "published",
      rubric: [
        { id: "pb1", criterion: "Boundary validation & bool trap guard", maxPoints: 40, evidenceRequirement: "Ignores negative marks and boolean values safely" },
        { id: "pb2", criterion: "Zero-empty invariant", maxPoints: 30, evidenceRequirement: "Returns clean zeroed dict when count == 0" },
        { id: "pb3", criterion: "Verified execution", maxPoints: 30, evidenceRequirement: "Passes public & hidden Python sandbox suites" },
      ],
    },
    {
      id: "proj-python-log-aggregator",
      skillSlug: "python",
      title: "Project 2 (Intermediate): Production Telemetry & Error Summarizer",
      difficulty: "intermediate",
      problemStatement:
        "Build a Python function `summarize_service_logs(lines: list[str]) -> dict` that parses raw server log lines formatted as `'LEVEL|SERVICE|LATENCY_MS'` (e.g. `'ERROR|auth|420'`), ignores malformed lines cleanly, and returns `{total_valid, error_count, avg_latency_ms, by_service}` sorted deterministically.",
      acceptanceCriteria: [
        "Safely skip blank lines, wrong field counts, and non-numeric or negative latencies without raising exceptions.",
        "Return exact `total_valid`, `error_count` (where `LEVEL == 'ERROR'`), `avg_latency_ms` rounded to 2 decimals, and per-service count map `by_service`.",
        "Return `{total_valid: 0, error_count: 0, avg_latency_ms: 0.0, by_service: {}}` when zero valid lines exist.",
      ],
      starterTemplate: `def summarize_service_logs(lines: list) -> dict:\n    # Format: "LEVEL|SERVICE|LATENCY_MS"\n    pass\n`,
      verificationType: "code_tests",
      automatedChecks: [
        { id: "chk-valid", label: "Parses valid pipe-delimited logs", patternOrExpectation: "summarize_service_logs" },
        { id: "chk-malformed", label: "Ignores negative latencies and malformed entries", patternOrExpectation: "error_count" },
      ],
      publicationStatus: "published",
      rubric: [
        { id: "r1", criterion: "Contract & Aggregate Accuracy", maxPoints: 45, evidenceRequirement: "All valid lines summed accurately with rounded mean." },
        { id: "r2", criterion: "Defensive Parsing", maxPoints: 35, evidenceRequirement: "Malformed/empty/negative lines ignored without crashing." },
        { id: "r3", criterion: "Empty Input Edge Case", maxPoints: 20, evidenceRequirement: "Empty or all-invalid input returns clean zeroed schema." },
      ],
    },
    {
      id: "py-v2-proj-advanced-pipeline",
      skillSlug: "python",
      title: "Project 3 (Advanced): Idempotent Rate-Limited Event Dispatcher",
      difficulty: "advanced",
      problemStatement:
        "Implement `process_rate_limited_events(events: list, max_per_user: int) -> dict`: validate `{ 'event_id': str, 'user': str, 'ok': bool }`, reject invalid records (`invalid`), deduplicate repeated `event_id`s (`duplicates`), accept at most `max_per_user` valid events per user (`accepted` list preserving order), count overflow rejections (`rejected_rate`), and return exact counts.",
      acceptanceCriteria: [
        "Enforces idempotent deduplication across all valid event IDs in O(1) lookup via `set`",
        "Applies per-user rate limit cap cleanly using dictionary counters without global state leaks",
        "Separates invalid schema, duplicates, and rate-limited rejections accurately",
      ],
      starterTemplate: `def process_rate_limited_events(events: list, max_per_user: int) -> dict:\n    seen_ids = set()\n    user_counts = {}\n    accepted = []\n    rejected_rate = 0\n    duplicates = 0\n    invalid = 0\n    for ev in events:\n        if not isinstance(ev, dict):\n            invalid += 1\n            continue\n        eid, user, ok = ev.get("event_id"), ev.get("user"), ev.get("ok")\n        if not (isinstance(eid, str) and eid and isinstance(user, str) and user and ok is True):\n            invalid += 1\n            continue\n        if eid in seen_ids:\n            duplicates += 1\n            continue\n        seen_ids.add(eid)\n        count = user_counts.get(user, 0)\n        if count >= max_per_user:\n            rejected_rate += 1\n        else:\n            user_counts[user] = count + 1\n            accepted.append(eid)\n    return {"accepted": accepted, "rejected_rate": rejected_rate, "duplicates": duplicates, "invalid": invalid}\n`,
      verificationType: "code_tests",
      publicationStatus: "published",
      rubric: [
        { id: "pa1", criterion: "O(1) Set Deduplication & Schema Validation", maxPoints: 40, evidenceRequirement: "Cleanly isolates invalid records and duplicate event IDs" },
        { id: "pa2", criterion: "Per-User Rate Limit Accounting", maxPoints: 35, evidenceRequirement: "Caps accepted items at max_per_user per tenant cleanly" },
        { id: "pa3", criterion: "Determinism & Edge Safety", maxPoints: 25, evidenceRequirement: "Passes public + empty/malformed hidden suites" },
      ],
    },
  ],
  finalAssessmentQuestionIds: ["py-fin-q1", "py-fin-q2", "py-fin-q3", "py-fin-q4"],
};
