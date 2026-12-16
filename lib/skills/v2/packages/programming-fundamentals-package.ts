/**
 * lib/skills/v2/packages/programming-fundamentals-package.ts
 *
 * Production Batch 01 Curriculum Package: Programming Fundamentals (PROG-001)
 * Language-neutral algorithmic thinking, state/control flow, modularity & defensive testing.
 * Grounded strictly in MIT OpenCourseWare & Harvard CS50 curricula.
 */

import { FullSkillPackage } from "../types";
import { getSkillBySlug } from "../catalog";
import { getVerifiedSourcesForSkill } from "../source-registry";

const pfSkill = getSkillBySlug("programming-fundamentals")!;
const pfSources = getVerifiedSourcesForSkill("programming-fundamentals");

export const PROGRAMMING_FUNDAMENTALS_SKILL_PACKAGE: FullSkillPackage = {
  skill: pfSkill,
  sources: pfSources,
  lessons: [
    {
      id: "pf-v2-lesson-1",
      skillSlug: "programming-fundamentals",
      moduleId: "pf-mod-1",
      moduleTitle: "Computational Thinking, State & Control Flow",
      slug: "decomposition-and-invariants",
      title: "Problem Decomposition, Trace Tables & Loop Invariants",
      order: 1,
      practiceMode: "code_runner",
      prerequisites: [],
      estimatedMinutes: 25,
      sourceIds: ["src-pf-mit-ocw", "src-pf-harvard-cs50"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "Computational thinking turns an ambiguous real-world task into deterministic state transitions: clear inputs, constrained intermediate variables, explicit branch decisions, and loop invariants that remain true on every iteration.",
        whyItMatters:
          "Jumping directly into syntax without identifying inputs, boundary cases, and state transitions produces fragile code that passes one sample case and fails on negative numbers, empty collections, or zero divisors.",
        whereUsed:
          "Every software engineering problem—from billing engines and rate limiters to ATM state machines and input validators.",
        howItWorksInternally:
          "Every program executes step-by-step on stored state. Before running code, constructing a dry-run trace table lists each variable column (`i`, `acc`, `best`) and evaluates exact boolean guard transitions (`<` vs `<=`). Defining a loop invariant—what stays true before the loop, during each step, and at termination—proves off-by-one correctness.",
        detailedExplanation:
          "Effective problem decomposition follows four disciplined steps: (1) isolate exact input domains and constraints (empty list, negative totals, tie-breaking rules); (2) write plain pseudocode before language-specific syntax; (3) identify early-return guards for invalid inputs; and (4) trace boundary iterations (`n = 0`, `n = 1`, maximum values). Short-circuit evaluation (`A and B` stopping early when `A` is false) is essential for guarding unsafe checks like `len(items) > 0 and items[0] > 0`.",
        syntaxAndTerminology: [
          "Decomposition: breaking a broad specification into small, independently verifiable sub-problems.",
          "Loop invariant: a property guaranteed before iteration 0, preserved by each iteration, and implying correctness when the loop exits.",
          "Short-circuit evaluation: skipping the right-hand operand of `and`/`&&` or `or`/`||` once the left operand determines truth.",
          "Boundary case: edge inputs (`0`, `[]`, `null`, max/min limits) where off-by-one bugs usually hide.",
        ],
        stepByStepExamples: [
          {
            title: "Trace-Table Verified Running Maximum with Empty Guard",
            code: `def safe_max_streak(scores):\n    if not scores:\n        return 0\n    current = 0\n    best = 0\n    for s in scores:\n        if s > 0:\n            current += 1\n            if current > best:\n                best = current\n        else:\n            current = 0\n    return best\n\nprint(safe_max_streak([10, 20, -1, 5, 6, 7]))`,
            walkthrough:
              "Before loop: current=0, best=0. After [10,20] -> current=2, best=2. On -1 -> current resets to 0 while best stays 2. After [5,6,7] -> current=3, best=3.",
            expectedOutput: `3`,
          },
        ],
        visualDiagramAscii: `Input Spec -> Validate Boundaries -> Step Trace Table (State Cols) -> Code -> Verify Edge Cases`,
        commonMistakes: [
          {
            mistake: "Initializing `best = 0` when searching for the maximum of an all-negative array `[-5, -2, -9]`.",
            fix: "Handle empty inputs cleanly first, then initialize `best = nums[0]` (or return a sentinel when empty).",
          },
          {
            mistake: "Confusing `<` vs `<=` in loop termination, missing the final element or stepping out of bounds.",
            fix: "Always dry-run with length 0, 1, and 2 inputs.",
          },
        ],
        industryApplications: [
          "Rule-based loan eligibility & pricing engines.",
          "Finite state machines in payment & order fulfillment workflows.",
        ],
        interviewRelevance: [
          "Foundational expectation in campus interviews: writing clean loop invariants and catching empty/single-item edges before coding.",
        ],
        connectionToPrevious: "This is the entry module of Batch 01—all language tracks (Python, C, C++, JS, Java) refine these exact fundamentals.",
      },
      hinglish: {
        whatIsIt:
          "Computational thinking kisi real-world problem ko clear inputs, predictable state variables, valid conditions aur step-by-step loop invariants mein todne ka tareeka hai.",
        whyItMatters:
          "Bina dry-run aur edge cases soche seedhe code likhne par code happy path pe chalta hai par empty input ya negative numbers par toot jaata hai.",
        whereUsed:
          "Billing calculators, ATM checks, eligibility rules aur har production workflow mein.",
        howItWorksInternally:
          "Har loop iteration par variables (`i`, `current`, `best`) ek fixed rule follow karte hain jise loop invariant kehte hain. Short-circuit logic (`len(arr) > 0 and arr[0] > 0`) runtime crash hone se bachata hai.",
        detailedExplanation:
          "Problem solve karne ke 4 pakke steps rakhein: pehle constraints aur empty/zero edge cases likhein, phir pseudocode banayein, early-return guards lagayein, aur loop ke pehle aur aakhri step ko trace table se verify karein.",
        syntaxAndTerminology: [
          "Decomposition: bade task ko chote testable functions mein todna.",
          "Boundary case: `0`, `[]`, ya extreme inputs jahan off-by-one bugs aate hain.",
        ],
        stepByStepExamples: [
          {
            title: "Positive Streak Counter with Trace Check",
            code: `def safe_max_streak(scores):\n    if not scores:\n        return 0\n    current = 0\n    best = 0\n    for s in scores:\n        if s > 0:\n            current += 1\n            if current > best:\n                best = current\n        else:\n            current = 0\n    return best`,
            walkthrough: "Zero ya negative aane par `current` reset hota hai par `best` maximum ko yaad rakhta hai.",
            expectedOutput: `3`,
          },
        ],
        commonMistakes: [
          {
            mistake: "All-negative array ka max dhoondhte waqt `best = 0` rakhna.",
            fix: "Empty check ke baad `best = arr[0]` se start karein.",
          },
        ],
        industryApplications: ["Order pricing logic aur validation rule engines."],
        interviewRelevance: ["Dry-run aur edge-case hygiene har coding interview ka pehla check hota hai."],
        connectionToPrevious: "Ye pure Batch 01 programming curriculum ka foundational step hai.",
      },
      exercises: [
        {
          id: "pf-v2-ex-eligibility",
          kind: "guided_coding",
          difficulty: "beginner",
          promptEn:
            "Implement `classify_grade(score)` returning `'A'` for >=90, `'B'` for 80..89, `'C'` for 70..79, `'F'` for 0..69, and `'INVALID'` if `score` is below 0 or above 100.",
          promptHinglish:
            "`classify_grade(score)` implement karein: >=90 par `'A'`, 80..89 par `'B'`, 70..79 par `'C'`, 0..69 par `'F'`, aur 0..100 se bahar hone par `'INVALID'` return karein.",
          starterCode: `def classify_grade(score: int) -> str:\n    # Guard invalid ranges first, then branch cleanly from highest to lowest threshold\n    return "INVALID"\n`,
          entryFunction: "classify_grade",
          language: "python",
          testCases: [
            { id: "pf-t1", input: "95", args: [95], expected: "A", isHidden: false },
            { id: "pf-t2", input: "80", args: [80], expected: "B", isHidden: false },
            { id: "pf-t3", input: "-5", args: [-5], expected: "INVALID", isHidden: true },
            { id: "pf-t4", input: "101", args: [101], expected: "INVALID", isHidden: true },
          ],
          explanationEn: "Validate range boundaries (`score < 0 or score > 100`) before cascading descending `elif` thresholds.",
          explanationHinglish: "Pehle `< 0` ya `> 100` guard karein, phir descending order mein threshold check karein.",
        },
        {
          id: "pf-v2-ex-mcq-1",
          kind: "assessment_mcq",
          difficulty: "beginner",
          promptEn: "In a loop `for i in range(n)` scanning an empty array `n = 0`, why should `arr[0]` NEVER be read before checking `n == 0`?",
          promptHinglish: "Empty array (`n = 0`) par `arr[0]` check kiye bina read karne se kya hota hai?",
          options: [
            "The loop converts it automatically to 0",
            "Index out-of-bounds crash occurs because index 0 does not exist",
            "The compiler pads extra elements automatically",
            "It silently returns None in every programming language",
          ],
          correctIndex: 1,
          explanationEn: "An empty collection has valid indices strictly from `0` to `-1` (none); reading `arr[0]` without a length guard triggers an IndexError/crash.",
          explanationHinglish: "Empty collection mein index 0 exist hi nahi karta, isliye length check ke bina crash hota hai.",
        },
      ],
    },
    {
      id: "pf-v2-lesson-2",
      skillSlug: "programming-fundamentals",
      moduleId: "pf-mod-2",
      moduleTitle: "Modularity, Data Structures & Algorithmic Complexity",
      slug: "modularity-and-complexity",
      title: "Functions, Data Structure Selection & Big-O Reasoning",
      order: 2,
      practiceMode: "code_runner",
      prerequisites: ["decomposition-and-invariants"],
      estimatedMinutes: 30,
      sourceIds: ["src-pf-mit-ocw", "src-pf-harvard-cs50"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "Software engineering combines small, single-responsibility functions with the right data structures (arrays, stacks, queues, hash maps, sets) and asymptotic complexity awareness (time & space scaling as input `n` grows).",
        whyItMatters:
          "Choosing an O(n²) nested loop where an O(n) hash set lookup fits can turn a 10ms API endpoint into a 30-second timeout at 100,000 items.",
        whereUsed:
          "Search indexing, duplicate detection, undo stacks, request queues, and modular backend services.",
        howItWorksInternally:
          "Big-O measures operation growth relative to input size `n`, ignoring constant CPU speed factors: O(1) constant hash/array access, O(log n) halving binary search, O(n) single pass, O(n log n) comparison sorting, O(n²) pairwise scans. Functions encapsulate reusable state transformations while minimizing shared global mutations.",
        detailedExplanation:
          "A function should have clear inputs (parameters), zero hidden side effects unless explicitly documented, and one coherent job. When storing records, ask what query runs most often: fast positional indexing (`Array/List`), LIFO history (`Stack`), FIFO processing (`Queue`), uniqueness/membership (`Set`), or key->value lookup (`Hash Map`).",
        syntaxAndTerminology: [
          "Time Complexity: growth rate of primitive operations relative to input size `n`.",
          "Space Complexity: auxiliary memory allocated beyond the input itself.",
          "Pure helper: output depends solely on its arguments with no mutation of external state.",
        ],
        stepByStepExamples: [
          {
            title: "Upgrading O(n²) Duplicate Check to O(n) Set Lookup",
            code: `def has_duplicate_fast(items):\n    seen = set()\n    for item in items:\n        if item in seen:\n            return True\n        seen.add(item)\n    return False\n\nprint(has_duplicate_fast([4, 1, 9, 4]))`,
            walkthrough: "Each `in seen` check runs in O(1) average time instead of scanning earlier items linearly.",
            expectedOutput: `True`,
          },
        ],
        visualDiagramAscii: `O(n^2) Nested Loops (10k items -> ~100,000,000 ops)  VS  O(n) Hash Set (10k items -> ~10,000 ops)`,
        commonMistakes: [
          {
            mistake: "Checking membership repeatedly inside an unsorted list (`if x in visited_list`).",
            fix: "Switch `visited_list` to a `set` / hash structure for O(1) membership queries.",
          },
          {
            mistake: "Recomputing invariant values or calling full sorts inside a loop body.",
            fix: "Hoist constant work outside the loop or pre-index once.",
          },
        ],
        industryApplications: [
          "Detecting duplicate webhook deliveries at scale.",
          "Binary searching sorted timestamp logs in O(log n).",
        ],
        interviewRelevance: [
          "Almost every optimization follow-up in interviews tests replacing O(n²) scans with O(n) maps or O(log n) binary search.",
        ],
        connectionToPrevious: "Builds directly on decomposition by organizing logic into clean functions backed by appropriate containers.",
      },
      hinglish: {
        whatIsIt:
          "Modular programming ka matlab hai chote single-purpose functions likhna, sahi data structure (List, Stack, Queue, Map, Set) chunna, aur Big-O time/space scaling samajhna.",
        whyItMatters:
          "100 items par O(n²) aur O(n) dono fast lagte hain, par 100,000 items par O(n²) program hang kar deta hai jabki O(n) milliseconds mein chalta hai.",
        whereUsed:
          "Duplicate filtering, search engines, undo/redo stacks aur backend pipelines mein.",
        howItWorksInternally:
          "Big-O input size `n` ke saath operations ki growth batata hai: O(1) hash lookup, O(log n) binary search, O(n) single pass, aur O(n²) double nested loops.",
        detailedExplanation:
          "Hamesha sochein ki sabse zyada kaunsa operation chahiye: key se fast value nikaalni hai toh Hash Map, uniqueness check karni hai toh Set, aur FIFO order chahiye toh Queue use karein.",
        syntaxAndTerminology: [
          "Auxiliary Space: input ke alawa code kitni extra memory use kar raha hai.",
          "FIFO vs LIFO: Queue pehle aaye pehle jaaye; Stack aakhri aaye pehle jaaye.",
        ],
        stepByStepExamples: [
          {
            title: "O(n) Duplicate Detection Using a Set",
            code: `def has_duplicate_fast(items):\n    seen = set()\n    for item in items:\n        if item in seen:\n            return True\n        seen.add(item)\n    return False`,
            walkthrough: "Har element sirf ek baar hash set mein check aur insert hota hai.",
            expectedOutput: `True`,
          },
        ],
        commonMistakes: [
          {
            mistake: "Loop ke andar list par `in` use karna jisse total time O(n²) ho jaata hai.",
            fix: "Fast lookup ke liye `set` ya hash map use karein.",
          },
        ],
        industryApplications: ["High-throughput duplicate event prevention aur sorted log lookup."],
        interviewRelevance: ["Har interview follow-up puchta hai: 'Can you optimize this below O(n²)?'"],
        connectionToPrevious: "Lesson 1 ki invariants ko reusable functions aur efficient structures mein dalta hai.",
      },
      exercises: [
        {
          id: "pf-v2-ex-two-sum-exists",
          kind: "practical_lab",
          difficulty: "intermediate",
          promptEn:
            "Implement `pair_exists_with_sum(nums, target)` in O(n) average time returning `True` if two distinct indices add up to `target`, otherwise `False`.",
          promptHinglish:
            "`pair_exists_with_sum(nums, target)` O(n) time mein likho jo bataye ki kya do alag indices ka sum `target` ke barabar hai (`True`/`False`).",
          starterCode: `def pair_exists_with_sum(nums: list, target: int) -> bool:\n    # Use a set for O(n) single-pass lookup\n    return False\n`,
          entryFunction: "pair_exists_with_sum",
          language: "python",
          testCases: [
            { id: "pf-2s-1", input: "[2, 7, 11, 15], 9", args: [[2, 7, 11, 15], 9], expected: true, isHidden: false },
            { id: "pf-2s-2", input: "[3, 2, 4], 6", args: [[3, 2, 4], 6], expected: true, isHidden: false },
            { id: "pf-2s-3", input: "[3], 6", args: [[3], 6], expected: false, isHidden: true },
            { id: "pf-2s-4", input: "[5, 1, 9], 100", args: [[5, 1, 9], 100], expected: false, isHidden: true },
          ],
          explanationEn: "Before adding `x` to `seen`, check whether `target - x` is already in `seen`—this prevents pairing an element with itself.",
          explanationHinglish: "`x` ko `seen` mein dalne se PEHLE `target - x` check karne se same element khud se pair nahi hota.",
        },
        {
          id: "pf-v2-ex-mcq-2",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "You must process incoming print jobs strictly in arrival order (first-in, first-out). Which data structure models this behavior directly?",
          promptHinglish: "Incoming print jobs ko strictly arrival order (FIFO) mein process karne ke liye kaunsa structure sahi hai?",
          options: [
            "Stack (LIFO)",
            "Binary Search Tree",
            "Queue (FIFO)",
            "Adjacency Matrix",
          ],
          correctIndex: 2,
          explanationEn: "A Queue guarantees First-In First-Out scheduling, whereas a Stack reverses order (LIFO).",
          explanationHinglish: "Queue FIFO guarantees deta hai jabki Stack order ulta (LIFO) kar deta hai.",
        },
        {
          id: "pf-v2-ex-mcq-3",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "If an algorithm halves the remaining search space (`n -> n/2 -> n/4 -> ...`) on each step, what is its worst-case time complexity?",
          promptHinglish: "Agar ek algorithm har step mein search space ko aadha (`n/2`) kar deta hai, toh uski worst-case complexity kya hogi?",
          options: ["O(1)", "O(n)", "O(n log n)", "O(log n)"],
          correctIndex: 3,
          explanationEn: "Halving `n` takes at most `log2(n)` iterations, giving `O(log n)` time complexity.",
          explanationHinglish: "`n` ko bar-bar half karne par max `log2(n)` steps lagte hain (`O(log n)`).",
        },
      ],
    },
  ],
  projects: [
    {
      id: "pf-v2-proj-inventory",
      skillSlug: "programming-fundamentals",
      title: "Modular Transaction & Inventory Ledger Summary",
      difficulty: "beginner",
      problemStatement:
        "Implement `apply_inventory_events(events)` taking a list of `{'sku': str, 'delta': int}` dicts. Accumulate stock per SKU in a clean dictionary, ignore negative or malformed entries without mutating callers' inputs or letting stock fall below 0, and return a dictionary of valid SKUs mapped to their final non-negative stock.",
      acceptanceCriteria: [
        "Skips malformed dicts or non-string empty SKUs gracefully",
        "Prevents inventory counts from dropping below 0 (`max(0, current + delta)`)",
        "Returns clean integer stock totals per SKU without mutating input objects",
      ],
      starterTemplate: `def apply_inventory_events(events: list) -> dict:\n    stock = {}\n    for ev in events:\n        if not isinstance(ev, dict):\n            continue\n        sku = ev.get("sku")\n        delta = ev.get("delta")\n        if isinstance(sku, str) and sku and isinstance(delta, int) and not isinstance(delta, bool):\n            next_val = stock.get(sku, 0) + delta\n            stock[sku] = next_val if next_val > 0 else 0\n    return stock\n`,
      rubric: [
        { id: "r1", criterion: "Boundary & malformed input defense", maxPoints: 35, evidenceRequirement: "Ignores non-dict events, bools, and empty SKUs" },
        { id: "r2", criterion: "Non-negative invariant", maxPoints: 35, evidenceRequirement: "Floors SKU stock cleanly at 0" },
        { id: "r3", criterion: "Deterministic O(n) hash accumulation", maxPoints: 30, evidenceRequirement: "Single-pass dict updates passing public + hidden suites" },
      ],
      verificationType: "code_tests",
      publicationStatus: "published",
    },
  ],
  finalAssessmentQuestionIds: ["pf-v2-ex-mcq-1", "pf-v2-ex-mcq-2", "pf-v2-ex-mcq-3"],
};
