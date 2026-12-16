/**
 * lib/skills/v2/packages/cpp-package.ts
 *
 * Production Batch 01 Curriculum Package: C++ Programming (PROG-003)
 * RAII, Smart Pointers (`unique_ptr`/`shared_ptr`), Move Semantics, STL & Virtual Destructors.
 * Grounded strictly in cppreference.com Modern C++ Reference (C++20).
 */

import { FullSkillPackage } from "../types";
import { getSkillBySlug } from "../catalog";
import { getVerifiedSourcesForSkill } from "../source-registry";

const cppSkill = getSkillBySlug("cpp")!;
const cppSources = getVerifiedSourcesForSkill("cpp");

export const CPP_SKILL_PACKAGE: FullSkillPackage = {
  skill: cppSkill,
  sources: cppSources,
  lessons: [
    {
      id: "cpp-v2-lesson-1",
      skillSlug: "cpp",
      moduleId: "cpp-mod-1",
      moduleTitle: "RAII, Ownership & Rule of Zero / Five",
      slug: "raii-and-smart-pointers",
      title: "RAII, `std::unique_ptr` & Move Semantics Instead of Raw `new`/`delete`",
      order: 1,
      practiceMode: "code_runner",
      prerequisites: ["c-programming"],
      estimatedMinutes: 35,
      sourceIds: ["src-cpp-cppref", "src-cpp-memory-raii"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "Resource Acquisition Is Initialization (RAII) binds every heap allocation, file handle, or mutex lock strictly to a C++ object's lifetime so its destructor releases the resource deterministically when scope exits—even during thrown exceptions.",
        whyItMatters:
          "Manual `new` / `delete` breaks whenever an early return or exception skips cleanup, and copying a raw-pointer class without custom copy/move constructors creates fatal double-frees.",
        whereUsed:
          "Systems engines, HFT trading backends, game engines (Unreal), LLVM/compilers, and ML inference runtimes.",
        howItWorksInternally:
          "`std::unique_ptr<T>` wraps a single owned heap pointer with zero runtime overhead over a raw pointer. Its copy constructor is deleted, while its move constructor (`std::move`) transfers ownership and nulls the source pointer. `std::shared_ptr<T>` maintains an atomic control-block reference count—pair cyclic back-links with `std::weak_ptr<T>` to break retain cycles.",
        detailedExplanation:
          "Follow the Rule of Zero first: compose standard RAII members (`std::vector`, `std::string`, `std::unique_ptr`, `std::lock_guard`) so the compiler generates safe default move/destroy operations automatically. Only write the Rule of Five (destructor, copy ctor/assign, move ctor/assign) when implementing a custom low-level resource wrapper. Pass large non-mutated containers by `const T&` (or `std::string_view`) to avoid needless O(n) deep copies.",
        syntaxAndTerminology: [
          "RAII: constructor acquires resource; destructor releases deterministically on scope exit.",
          "`std::unique_ptr<T>` (`std::make_unique`): exclusive single ownership, non-copyable, movable.",
          "`const std::vector<int>&`: zero-copy read-only reference parameter.",
        ],
        stepByStepExamples: [
          {
            title: "Zero-Copy `const&` & RAII Container Deduplication",
            code: `#include <unordered_set>\n#include <vector>\n\nint count_distinct_nums(const std::vector<int>& nums) {\n    std::unordered_set<int> seen(nums.begin(), nums.end());\n    return static_cast<int>(seen.size());\n}`,
            walkthrough: "`const std::vector<int>&` avoids copying caller memory, and `unordered_set` frees heap buckets deterministically when scope closes.",
            expectedOutput: `Count of distinct integers in O(n) expected time`,
          },
        ],
        visualDiagramAscii: `make_unique<Node>() --(single owner u1)--> std::move(u1) --> u2 owns heap, u1 == nullptr -> scope exit -> ~unique_ptr() frees!`,
        commonMistakes: [
          {
            mistake: "Passing `std::vector<int>` by value on hot paths instead of `const std::vector<int>&`.",
            fix: "Pass large STL containers by `const&` unless ownership transfer via `std::move` is intended.",
          },
          {
            mistake: "Leaving non-virtual destructors on polymorphic base classes (`Base* p = new Derived(); delete p;`).",
            fix: "Always declare `virtual ~Base() = default;` on any base class intended for polymorphic ownership.",
          },
        ],
        industryApplications: [
          "Exception-safe database connection & mutex guards (`std::scoped_lock`).",
          "Low-latency C++ engines avoiding garbage-collector pauses.",
        ],
        interviewRelevance: [
          "RAII, Rule of 0/3/5, `unique_ptr` vs `shared_ptr` + `weak_ptr`, and virtual destructors appear in virtually every C++ interview.",
        ],
        connectionToPrevious: "Eliminates manual `malloc`/`free` leak classes from C using deterministic stack destructors.",
      },
      hinglish: {
        whatIsIt:
          "RAII (Resource Acquisition Is Initialization) ka matlab hai har resource (heap memory, file, lock) ko C++ object ki scope-lifetime se jod dena taaki scope khatam hote hi destructor automatically cleanup kare—exception aane par bhi.",
        whyItMatters:
          "Manual `new`/`delete` early return ya exception par leak ho jaata hai, aur raw pointer classes copy karne par double-free crash karte hain.",
        whereUsed:
          "Trading engines, game engines, compilers aur C++ inference backends mein.",
        howItWorksInternally:
          "`std::unique_ptr<T>` strict single ownership deta hai (zero overhead)—iska copy constructor deleted hota hai, sirf `std::move` se ownership transfer hoti hai. `std::shared_ptr` reference count rakhta hai; cycles rokne ke liye `std::weak_ptr` use karte hain.",
        detailedExplanation:
          "Rule of Zero follow karein (`std::vector`, `std::unique_ptr` use karein taaki custom destructor na likhna pade). Large STL containers ko hamesha `const std::vector<T>&` reference se pass karein.",
        syntaxAndTerminology: [
          "RAII: scope exit par automatic destructor cleanup.",
          "`std::make_unique`: exception-safe exclusive smart pointer allocation.",
        ],
        stepByStepExamples: [
          {
            title: "Const-Reference STL Deduplication",
            code: `#include <unordered_set>\n#include <vector>\nint count_distinct_nums(const std::vector<int>& nums) {\n    std::unordered_set<int> seen(nums.begin(), nums.end());\n    return static_cast<int>(seen.size());\n}`,
            walkthrough: "`const&` copy rokta hai aur scope end par set khud clean ho jaata hai.",
            expectedOutput: `Distinct count`,
          },
        ],
        commonMistakes: [
          {
            mistake: "Polymorphic base class mein destructor ko `virtual` na banana.",
            fix: "Hamesha `virtual ~Base() = default;` declare karein warna derived cleanup skip ho jaata hai.",
          },
        ],
        industryApplications: ["Scope-guarded mutexes aur C++ resource lifecycles."],
        interviewRelevance: ["RAII, smart pointers, move semantics aur virtual destructors C++ interviews ka core hain."],
        connectionToPrevious: "C ke manual `malloc`/`free` ko deterministic destructors se safe banata hai.",
      },
      exercises: [
        {
          id: "cpp-v2-ex-distinct",
          kind: "guided_coding",
          difficulty: "guided",
          promptEn:
            "Implement `int count_distinct_nums(const std::vector<int>& nums)` in C++ using STL (`std::unordered_set<int>`) without copying the input vector.",
          promptHinglish:
            "C++ mein `int count_distinct_nums(const std::vector<int>& nums)` STL (`std::unordered_set<int>`) use karke likho bina input vector copy kiye.",
          starterCode: `#include <unordered_set>\n#include <vector>\n\nint count_distinct_nums(const std::vector<int>& nums) {\n    // Use std::unordered_set<int> for O(n) average deduplication\n    return 0;\n}\n`,
          entryFunction: "count_distinct_nums",
          language: "cpp",
          testCases: [
            { id: "cpp-t1", input: "{1, 2, 2, 3, 1}", args: [[1, 2, 2, 3, 1]], expected: 3, isHidden: false },
            { id: "cpp-t2", input: "{}", args: [[]], expected: 0, isHidden: false },
            { id: "cpp-t3", input: "{-5, -5, 10}", args: [[-5, -5, 10]], expected: 2, isHidden: true },
          ],
          explanationEn: "Construct `std::unordered_set<int> seen(nums.begin(), nums.end());` and return `static_cast<int>(seen.size())`.",
          explanationHinglish: "`std::unordered_set<int> seen(nums.begin(), nums.end());` se `seen.size()` return karein.",
        },
        {
          id: "cpp-v2-ex-mcq-1",
          kind: "assessment_mcq",
          difficulty: "beginner",
          promptEn: "What happens if `class Base` has a non-virtual destructor and a caller executes `Base* ptr = new Derived(); delete ptr;`?",
          promptHinglish: "Agar `Base` ka destructor `virtual` nahi hai aur `Base* ptr = new Derived(); delete ptr;` chalaya jaye toh kya hota hai?",
          options: [
            "`~Derived()` runs cleanly after `~Base()`",
            "Undefined Behavior — typically only `~Base()` runs and `Derived`'s members leak",
            "The compiler upgrades it automatically at runtime",
            "Throws `std::bad_alloc`",
          ],
          correctIndex: 1,
          explanationEn: "Deleting a derived object through a base pointer with a non-virtual destructor invokes Undefined Behavior in the C++ standard.",
          explanationHinglish: "Non-virtual destructor wale base pointer se `delete` karna Undefined Behavior hai aur `Derived` destructor skip ho sakta hai.",
        },
      ],
    },
    {
      id: "cpp-v2-lesson-2",
      skillSlug: "cpp",
      moduleId: "cpp-mod-2",
      moduleTitle: "STL Containers, Iterators & Safe Algorithms",
      slug: "stl-containers-and-invalidation",
      title: "STL Containers, Iterator Invalidation Rules & `<algorithm>` Idioms",
      order: 2,
      practiceMode: "code_runner",
      prerequisites: ["raii-and-smart-pointers"],
      estimatedMinutes: 35,
      sourceIds: ["src-cpp-cppref"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "The Standard Template Library (STL) decouples generic containers (`vector`, `deque`, `map`, `unordered_map`) from algorithms (`sort`, `lower_bound`, `erase_if`) through lightweight iterator abstractions.",
        whyItMatters:
          "Appending to a `std::vector` during iteration can trigger heap reallocation and silently invalidate every active pointer/iterator, causing crashes or corrupted traversals.",
        whereUsed:
          "Algorithmic problem solving, in-memory indexing, custom caches, and real-time analytics engines.",
        howItWorksInternally:
          "`std::vector` guarantees contiguous storage so random access `v[i]` is O(1) and CPU cache-friendly; however, `push_back` beyond `capacity()` allocates a larger contiguous buffer and moves elements—invalidating all iterators and references. In contrast, `std::unordered_map` hashes keys in amortized O(1) while `std::map` keeps keys sorted in a red-black tree in O(log n). Prefer `reserve(n)` when final capacity is known.",
        detailedExplanation:
          "Avoid writing manual `for` loops to delete elements from a vector—use `std::erase` / `std::erase_if` (C++20) or the erase-remove idiom cleanly. Watch out for `my_map[key]` lookups on `const` paths or missing keys: `operator[]` inserts a default value if `key` is missing, inflating container size! Use `.find(key)` or `.contains(key)` for read-only membership checks.",
        syntaxAndTerminology: [
          "Iterator invalidation: buffer reallocation voids old `begin()`/`end()` pointers.",
          "`map.find(k)` vs `map[k]`: `.find()` checks cleanly without default-inserting.",
          "`v.reserve(n)`: pre-allocates capacity to eliminate intermediate reallocations.",
        ],
        stepByStepExamples: [
          {
            title: "Non-Mutating Lookup Without Accidental Insertion",
            code: `#include <unordered_map>\n#include <string>\nint safe_lookup(const std::unordered_map<std::string, int>& scores, const std::string& k) {\n    auto it = scores.find(k);\n    return it != scores.end() ? it->second : 0;\n}`,
            walkthrough: "Works cleanly even on `const` maps and never inserts zero entries on cache misses.",
            expectedOutput: `Stored score or 0`,
          },
        ],
        visualDiagramAscii: `vector size == capacity -> push_back() allocates new 2x buffer -> OLD iterators & refs INVALIDATED!`,
        commonMistakes: [
          {
            mistake: "Checking `if (mp[k] > 0)` to test existence on an `unordered_map`, inserting `k -> 0` on misses.",
            fix: "Always use `auto it = mp.find(k); if (it != mp.end()) ...`.",
          },
          {
            mistake: "Calling `vec.push_back(...)` while holding an iterator `it` into `vec`.",
            fix: "Re-acquire iterators after capacity-changing calls or iterate by index cleanly.",
          },
        ],
        industryApplications: [
          "Cache-friendly vector pipelines in game & simulation loops.",
          "Predictable O(log n) range queries via `std::map::lower_bound`.",
        ],
        interviewRelevance: [
          "`vector` reallocation growth, iterator invalidation, and `map::find` vs `operator[]` appear consistently in C++ SDE interviews.",
        ],
        connectionToPrevious: "Combines RAII memory safety with high-throughput STL containers and zero-overhead iterators.",
      },
      hinglish: {
        whatIsIt:
          "STL generic containers (`vector`, `map`, `unordered_map`) ko generic algorithms (`sort`, `lower_bound`) se iterators ke through connect karta hai.",
        whyItMatters:
          "Iteration ke dauran `std::vector` mein `push_back` karne se buffer reallocate hokar saare iterators invalidate ho jaate hain, jisse crashes aate hain.",
        whereUsed:
          "DSA rounds, caches, range-indexed services aur performance pipelines mein.",
        howItWorksInternally:
          "`std::vector` memory contiguous rakhta hai—`capacity()` full hote hi naya buffer allocate hota hai aur saare purane pointers/iterators invalid ho jaate hain. Read-only lookup par `mp[key]` use karne se missing key default value `0` insert kar deti hai, isliye hamesha `mp.find(key)` use karein.",
        detailedExplanation:
          "Elements remove karne ke liye erase-remove ya `std::erase_if` use karein, aur agar size pehle se pata hai toh `v.reserve(n)` lagakar reallocations bachayein.",
        syntaxAndTerminology: [
          "`mp.find(k)`: lookup bina default insertion kiye.",
          "`reserve(n)`: vector capacity pehle fix karna.",
        ],
        stepByStepExamples: [
          {
            title: "Safe Read-Only Map Lookup",
            code: `int safe_lookup(const std::unordered_map<std::string, int>& m, const std::string& k) {\n    auto it = m.find(k);\n    return it != m.end() ? it->second : 0;\n}`,
            walkthrough: "`const` map par bhi kaam karta hai aur missing keys add nahi karta.",
            expectedOutput: `Value or 0`,
          },
        ],
        commonMistakes: [
          {
            mistake: "`if (mp[key])` check karke map mein garbage zeros bhar dena.",
            fix: "`mp.find(key) != mp.end()` ya `.contains(key)` use karein.",
          },
        ],
        industryApplications: ["High-speed caches aur range queries."],
        interviewRelevance: ["Iterator invalidation aur `unordered_map` vs `map` har C++ interview ka standard hai."],
        connectionToPrevious: "Lesson 1 ki RAII discipline ko STL container invariants se jodta hai.",
      },
      exercises: [
        {
          id: "cpp-v2-ex-window-max",
          kind: "practical_lab",
          difficulty: "intermediate",
          promptEn:
            "Implement `int max_k_subarray_sum(const std::vector<int>& nums, int k)` in C++ returning the maximum sum of any contiguous subarray of length `k`, or `0` if `k <= 0 || k > (int)nums.size()`.",
          promptHinglish:
            "C++ mein `int max_k_subarray_sum(const std::vector<int>& nums, int k)` likho jo length `k` ki contiguous subarray ka max sum return kare (`k <= 0 || k > nums.size()` par `0`).",
          starterCode: `#include <vector>\n\nint max_k_subarray_sum(const std::vector<int>& nums, int k) {\n    if (k <= 0 || k > static_cast<int>(nums.size())) return 0;\n    return 0;\n}\n`,
          entryFunction: "max_k_subarray_sum",
          language: "cpp",
          testCases: [
            { id: "cpp-w1", input: "{2, 1, 5, 1, 3, 2}, k=3", args: [[2, 1, 5, 1, 3, 2], 3], expected: 9, isHidden: false },
            { id: "cpp-w2", input: "{1, 2}, k=5", args: [[1, 2], 5], expected: 0, isHidden: false },
            { id: "cpp-w3", input: "{-4, -2, -1}, k=2", args: [[-4, -2, -1], 2], expected: -3, isHidden: true },
          ],
          explanationEn: "Maintain a sliding window `win` over indices `[0..k-1]`, initialize `best = win` (handling negatives cleanly!), then slide `win += nums[i] - nums[i - k]` in O(n) time.",
          explanationHinglish: "Sliding window se O(n) mein solve karein aur `best = win` initialize karein taaki all-negative sums bhi sahi aayein.",
        },
        {
          id: "cpp-v2-ex-mcq-2",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "What unintended side effect occurs if you check existence using `if (freq[key] > 0)` on a non-const `std::unordered_map<std::string, int>`?",
          promptHinglish: "Non-const `std::unordered_map` par `if (freq[key] > 0)` likhne se kya unintended side effect hota hai?",
          options: [
            "Throws `std::out_of_range` immediately",
            "`operator[]` silently inserts `{key, 0}` when `key` is missing, mutating map size",
            "Rehashes all keys to O(n)",
            "Returns `nullptr`",
          ],
          correctIndex: 1,
          explanationEn: "`std::unordered_map::operator[]` value-initializes and inserts a new entry if the key does not exist; use `.find()` or `.contains()` instead.",
          explanationHinglish: "`operator[]` key na milne par silently `{key, 0}` insert kar deta hai; read check ke liye `.find()` use karein.",
        },
        {
          id: "cpp-v2-ex-mcq-3",
          kind: "assessment_mcq",
          difficulty: "advanced",
          promptEn: "When calling `std::vector::push_back` beyond current `capacity()`, what happens to existing iterators pointing into that vector?",
          promptHinglish: "`std::vector` mein `capacity()` se zyada elements `push_back` karne par purane iterators ka kya hota hai?",
          options: [
            "They stay valid and shift automatically",
            "Only `end()` is invalidated",
            "All iterators, pointers, and references to elements in the vector are invalidated",
            "Nothing unless using `std::shared_ptr`",
          ],
          correctIndex: 2,
          explanationEn: "Reallocating contiguous storage moves all elements to a new heap buffer, invalidating every existing iterator and reference.",
          explanationHinglish: "Buffer reallocate hote hi saare purane iterators, pointers aur references invalid ho jaate hain.",
        },
      ],
    },
  ],
  projects: [
    {
      id: "cpp-v2-proj-freq-top",
      skillSlug: "cpp",
      title: "STL Sorted Threshold Counter (Zero-Copy `const&` Pipeline)",
      difficulty: "intermediate",
      problemStatement:
        "Implement `int sum_above_threshold_unique(const std::vector<int>& nums, int minVal)` in C++: collect unique values from `nums` strictly greater than `minVal` using `std::unordered_set<int>` without copying `nums`, and return their sum.",
      acceptanceCriteria: [
        "Accepts `const std::vector<int>&` with zero redundant input vector copy",
        "Deduplicates values deterministically with `std::unordered_set<int>` before summing",
        "Compiles cleanly under `-std=c++20 -Wall -Wextra` without warnings",
      ],
      starterTemplate: `#include <unordered_set>\n#include <vector>\n\nint sum_above_threshold_unique(const std::vector<int>& nums, int minVal) {\n    std::unordered_set<int> uniq;\n    for (int x : nums) {\n        if (x > minVal) uniq.insert(x);\n    }\n    int total = 0;\n    for (int x : uniq) total += x;\n    return total;\n}\n`,
      rubric: [
        { id: "cpp-r1", criterion: "Zero-copy `const&` & RAII STL usage", maxPoints: 35, evidenceRequirement: "Uses `const std::vector<int>&` and `std::unordered_set<int>` cleanly" },
        { id: "cpp-r2", criterion: "Strict inequality & deduplication", maxPoints: 35, evidenceRequirement: "Includes each distinct value `> minVal` exactly once" },
        { id: "cpp-r3", criterion: "C++20 compiler & test verification", maxPoints: 30, evidenceRequirement: "Passes public + hidden tests under clean C++20 compilation" },
      ],
      verificationType: "code_tests",
      publicationStatus: "published",
    },
  ],
  finalAssessmentQuestionIds: ["cpp-v2-ex-mcq-1", "cpp-v2-ex-mcq-2", "cpp-v2-ex-mcq-3"],
};
