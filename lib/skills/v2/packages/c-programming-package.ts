/**
 * lib/skills/v2/packages/c-programming-package.ts
 *
 * Production Batch 01 Curriculum Package: C Programming (PROG-002)
 * Pointers, Array Decay, Heap Ownership (`malloc`/`free`), Struct Layout & Undefined Behavior Hygiene.
 * Grounded strictly in cppreference.com C17/C23 Standard Reference.
 */

import { FullSkillPackage } from "../types";
import { getSkillBySlug } from "../catalog";
import { getVerifiedSourcesForSkill } from "../source-registry";

const cSkill = getSkillBySlug("c-programming")!;
const cSources = getVerifiedSourcesForSkill("c-programming");

export const C_PROGRAMMING_SKILL_PACKAGE: FullSkillPackage = {
  skill: cSkill,
  sources: cSources,
  lessons: [
    {
      id: "c-v2-lesson-1",
      skillSlug: "c-programming",
      moduleId: "c-mod-1",
      moduleTitle: "Pointers, Arrays & Memory Scaling",
      slug: "pointers-and-array-decay",
      title: "Pointers, Pointer Arithmetic & Array-to-Pointer Decay",
      order: 1,
      practiceMode: "code_runner",
      prerequisites: ["programming-fundamentals"],
      estimatedMinutes: 30,
      sourceIds: ["src-c-cppref"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "A pointer in C stores the virtual memory address of a typed object (`int *p = &x`), and pointer arithmetic scales automatically by `sizeof(*p)` bytes rather than raw byte offsets.",
        whyItMatters:
          "Confusing `sizeof(arr)` with `sizeof(ptr)` inside a function or reading past the trailing `\0` byte of a C string causes silent buffer overruns, security vulnerabilities, and crashes.",
        whereUsed:
          "Operating system kernels, embedded drivers, network packet parsers, and high-efficiency C libraries.",
        howItWorksInternally:
          "When you pass an array `int arr[5]` into `void f(int *p)`, C performs array-to-pointer decay: `f` receives only the starting address (`&arr[0]`) and loses array length (`sizeof(p)` evaluates to pointer size, 8 bytes on 64-bit systems, NOT `5 * sizeof(int)`). Incrementing `p + 1` advances by `sizeof(int)` (typically 4 bytes). Always pass length `int n` explicitly alongside `arr` and guard null pointers before dereferencing.",
        detailedExplanation:
          "Respect `const` correctness (`const int *p` when reading without modifying pointee memory) and distinguish pointer types carefully: `int *p` cannot be dereferenced safely if `p == NULL`. Avoid Undefined Behavior (UB) such as signed integer overflow, out-of-bounds reads, or returning the address of a stack-local variable after a function returns.",
        syntaxAndTerminology: [
          "`&x` (address-of) vs `*p` (dereference).",
          "Array-to-pointer decay: arrays passed to functions convert to pointer to element 0.",
          "Null-terminated C string: `char s[]` requires length + 1 bytes to hold trailing `'\\0'`.",
        ],
        stepByStepExamples: [
          {
            title: "Pointer-Safe Array Sum with Explicit Length & Null Guard",
            code: `#include <stddef.h>\nint sum_valid(const int *arr, int n) {\n    if (arr == NULL || n <= 0) return 0;\n    int total = 0;\n    for (int i = 0; i < n; i++) {\n        total += *(arr + i);\n    }\n    return total;\n}`,
            walkthrough: "Passes `n` explicitly, checks `arr == NULL` first, and uses `const int *` to prevent accidental writes.",
            expectedOutput: `Sum of elements in arr[0..n-1]`,
          },
        ],
        visualDiagramAscii: `Stack: p [0x7ffe00] ---> Contiguous Array: [10 | 20 | 30] (each step p+i shifts +4 bytes)`,
        commonMistakes: [
          {
            mistake: "Computing element count inside a function via `sizeof(arr) / sizeof(arr[0])` on a decayed pointer parameter.",
            fix: "Always pass array length explicitly (`int n` or `size_t n`) at the call site.",
          },
          {
            mistake: "Returning pointer to a local stack array (`int buf[16]; return buf;`).",
            fix: "Return via caller-supplied output buffer or caller-freed heap allocation.",
          },
        ],
        industryApplications: [
          "Linux device drivers & zero-copy binary serializers.",
          "Embedded firmware for microcontrollers with tight RAM budgets.",
        ],
        interviewRelevance: [
          "`sizeof(arr)` vs `sizeof(ptr)`, `const int*` vs `int* const`, and stack dangling pointers are core C placement questions.",
        ],
        connectionToPrevious: "Maps abstract arrays from Programming Fundamentals onto raw byte addresses and pointer decay.",
      },
      hinglish: {
        whatIsIt:
          "C mein pointer kisi typed variable ka memory address store karta hai (`int *p = &x`), aur `p + 1` bytes mein `sizeof(*p)` ke hisaab se aage badhta hai.",
        whyItMatters:
          "Function ke andar array ka length `sizeof(arr)` se nikaalna ya `\0` ke baad memory read karna crash aur serious security bugs (buffer overflow) laata hai.",
        whereUsed:
          "OS kernels, embedded drivers, aur low-level performance systems mein.",
        howItWorksInternally:
          "Function mein array pass hote hi array-to-pointer decay hota hai—`arr` sirf pehle element ka address ban jaata hai, isliye length hamesha alag parameter `int n` se pass karni chahiye. Dereference karne se pehle `arr == NULL` zaroor check karein.",
        detailedExplanation:
          "Read-only pointer arguments ke liye `const int *` lagayein. Stack-local variable ka address return karna Undefined Behavior (dangling pointer) hota hai.",
        syntaxAndTerminology: [
          "`&x`: variable ka memory address; `*p`: address par rakhi value.",
          "Array decay: function parameter mein array pointer ban jaata hai.",
        ],
        stepByStepExamples: [
          {
            title: "Null-Guarded Pointer Traversal",
            code: `int sum_valid(const int *arr, int n) {\n    if (!arr || n <= 0) return 0;\n    int total = 0;\n    for (int i = 0; i < n; i++) total += arr[i];\n    return total;\n}`,
            walkthrough: "Length `n` explicitly milne se out-of-bounds read nahi hota.",
            expectedOutput: `Exact array sum`,
          },
        ],
        commonMistakes: [
          {
            mistake: "Function parameter `int arr[]` par `sizeof(arr)` se element count nikaalna.",
            fix: "Caller se explicit `n` parameter pass karein.",
          },
        ],
        industryApplications: ["Firmware aur systems software pipelines."],
        interviewRelevance: ["C interviews mein `sizeof(ptr)`, dangling pointers aur UB par sabse zyada sawal aate hain."],
        connectionToPrevious: "Abstract arrays ko real virtual addresses aur pointer arithmetic se jodta hai.",
      },
      exercises: [
        {
          id: "c-v2-ex-count-even",
          kind: "guided_coding",
          difficulty: "guided",
          promptEn:
            "Implement `int count_positive_even(const int *arr, int n)` in C: safely guard `arr == NULL || n <= 0` and return the count of strictly positive (`> 0`) even integers in `arr`.",
          promptHinglish:
            "C mein `int count_positive_even(const int *arr, int n)` likho: `arr == NULL || n <= 0` par `0` return karo aur strictly positive even integers count karo.",
          starterCode: `#include <stddef.h>\n\nint count_positive_even(const int *arr, int n) {\n    if (arr == NULL || n <= 0) return 0;\n    return 0;\n}\n`,
          entryFunction: "count_positive_even",
          language: "c",
          testCases: [
            { id: "c-t1", input: "[2, -4, 3, 6, 0], n=5", args: [[2, -4, 3, 6, 0]], expected: 2, isHidden: false },
            { id: "c-t2", input: "[1, 3, -2], n=3", args: [[1, 3, -2]], expected: 0, isHidden: false },
            { id: "c-t3", input: "[-8, 10, 12], n=3", args: [[-8, 10, 12]], expected: 2, isHidden: true },
          ],
          explanationEn: "Check `val > 0 && (val % 2 == 0)` for each element `0 <= i < n` after verifying non-null `arr`.",
          explanationHinglish: "Non-null check ke baad har element par `val > 0 && (val % 2 == 0)` check karein.",
        },
        {
          id: "c-v2-ex-mcq-1",
          kind: "assessment_mcq",
          difficulty: "beginner",
          promptEn: "On a 64-bit platform (`sizeof(int*) == 8`, `sizeof(int) == 4`), what does `void f(int a[]) { printf(\"%zu\", sizeof(a)); }` print when passed `int x[10]`?",
          promptHinglish: "64-bit system par `void f(int a[])` ke andar `sizeof(a)` kya print karega jab `int x[10]` pass kiya jaye?",
          options: ["40", "10", "8 (the size of an `int*` pointer due to array decay)", "4"],
          correctIndex: 2,
          explanationEn: "Array parameter `int a[]` decays to `int *a`, so `sizeof(a)` evaluates to the pointer size (`8` bytes on 64-bit hosts).",
          explanationHinglish: "Function parameter mein `int a[]` `int *a` ban jaata hai, isliye `sizeof(a)` pointer ka size (`8`) deta hai.",
        },
      ],
    },
    {
      id: "c-v2-lesson-2",
      skillSlug: "c-programming",
      moduleId: "c-mod-2",
      moduleTitle: "Dynamic Heap Memory & Struct Discipline",
      slug: "dynamic-heap-and-structs",
      title: "Heap Allocation (`malloc`/`calloc`/`free`), Leaks & Ownership Discipline",
      order: 2,
      practiceMode: "code_runner",
      prerequisites: ["pointers-and-array-decay"],
      estimatedMinutes: 35,
      sourceIds: ["src-c-cppref", "src-c-memory-stdlib"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "Dynamic memory in C allocates heap blocks explicitly at runtime via `malloc`, `calloc`, and `realloc`, placing 100% responsibility on the programmer to check for `NULL`, preserve bounds, and call `free` once.",
        whyItMatters:
          "Every unfreed allocation leaks RAM over server uptime; freeing twice (double-free) or reading after `free` (use-after-free) corrupts heap metadata and creates critical exploits.",
        whereUsed:
          "Dynamic buffers, arena allocators, linked structures, and file parsers with unknown input size.",
        howItWorksInternally:
          "The stack frees local variables automatically at function return, whereas heap blocks obtained from `<stdlib.h>` stay alive across calls until `free(ptr)` returns them to the allocator. `calloc(n, sz)` zero-initializes memory cleanly (and checks `n * sz` overflow in modern allocators), while `realloc` may return a brand-new address and return `NULL` on failure—so always assign `realloc` into a temporary pointer to avoid losing the old pointer.",
        detailedExplanation:
          "Establish clear ownership: every `malloc`/`calloc` must have one documented owner responsible for `free(ptr)` followed immediately by `ptr = NULL` to neutralize dangling references. Beware `struct` memory padding: ordering fields from largest alignment (`double`, `void*`) to smallest (`char`) reduces wasted padding bytes.",
        syntaxAndTerminology: [
          "`malloc(bytes)` (uninitialized) vs `calloc(count, size)` (zero-initialized).",
          "Dangling pointer: pointer still holding a freed or out-of-scope address.",
          "Double-free: calling `free()` twice on the same heap address before reallocation.",
        ],
        stepByStepExamples: [
          {
            title: "Safe `malloc` + Cleanup Ownership Pattern",
            code: `#include <stdlib.h>\nint sum_squares_heap(int n) {\n    if (n <= 0 || n > 10000) return 0;\n    int *buf = (int *)calloc((size_t)n, sizeof(int));\n    if (buf == NULL) return -1;\n    int sum = 0;\n    for (int i = 0; i < n; i++) {\n        buf[i] = (i + 1) * (i + 1);\n        sum += buf[i];\n    }\n    free(buf);\n    buf = NULL;\n    return sum;\n}`,
            walkthrough: "Checks `n` bounds, checks `buf == NULL`, uses zeroed heap buffer safely, calls `free(buf)` once, and nulls `buf`.",
            expectedOutput: `1*1 + 2*2 + ... + n*n`,
          },
        ],
        visualDiagramAscii: `buf = calloc(...) --(check NULL)--> use buf[0..n-1] --> free(buf); buf = NULL;`,
        commonMistakes: [
          {
            mistake: "Writing `p = realloc(p, new_sz);` directly without a temp pointer.",
            fix: "Assign to `tmp = realloc(p, new_sz)`; if `tmp == NULL`, keep using/freeing `p` instead of leaking it.",
          },
          {
            mistake: "Using heap memory after `free(p)`.",
            fix: "Set `p = NULL` immediately after `free(p)`.",
          },
        ],
        industryApplications: [
          "High-performance C networking buffers & Redis-style allocators.",
          "Predictable memory teardown in long-running daemons.",
        ],
        interviewRelevance: [
          "`malloc` vs `calloc`, realloc pointer leaks, dangling pointers, and `struct` padding calculation.",
        ],
        connectionToPrevious: "Applies pointer manipulation from Lesson 1 directly to explicit heap lifetimes.",
      },
      hinglish: {
        whatIsIt:
          "C mein dynamic memory `malloc`, `calloc`, aur `realloc` se runtime par heap memory leti hai, jahan `NULL` check aur exact ek baar `free()` karna programmer ki zimmedari hoti hai.",
        whyItMatters:
          "`free` bhoolne se memory leak hota hai, aur double-free ya use-after-free se heap corrupt ya crash ho jaati hai.",
        whereUsed:
          "Dynamic arrays, custom buffers aur systems utilities mein jahan input size pehle se fix na ho.",
        howItWorksInternally:
          "Stack memory function khatam hote hi free hoti hai par heap blocks `free(ptr)` call hone tak rehte hain. `calloc` memory ko 0 se initialize karta hai. `realloc` fail hone par `NULL` deta hai—isliye hamesha temp pointer mein assign karke check karein.",
        detailedExplanation:
          "Har allocation ka ek clear owner rakhein aur `free(ptr)` ke turant baad `ptr = NULL` set kar dein taaki dangling pointer bug na bache.",
        syntaxAndTerminology: [
          "`malloc` vs `calloc`: `malloc` raw uninitialized block deta hai; `calloc` zeroed memory.",
          "Dangling pointer: `free` ho chuke memory address ko point karta hua pointer.",
        ],
        stepByStepExamples: [
          {
            title: "Safe Heap Allocation & Null Reset",
            code: `#include <stdlib.h>\nint sum_squares_heap(int n) {\n    if (n <= 0 || n > 10000) return 0;\n    int *buf = (int *)calloc((size_t)n, sizeof(int));\n    if (!buf) return -1;\n    int sum = 0;\n    for (int i = 0; i < n; i++) sum += (i + 1) * (i + 1);\n    free(buf);\n    buf = NULL;\n    return sum;\n}`,
            walkthrough: "Bounds aur NULL dono check hote hain aur memory bina leak ke free hoti hai.",
            expectedOutput: `Exact sum of squares`,
          },
        ],
        commonMistakes: [
          {
            mistake: "`p = realloc(p, sz)` likh kar failure par purana pointer kho dena.",
            fix: "Temp variable mein store karke NULL check karein.",
          },
        ],
        industryApplications: ["Custom allocators aur daemon buffers."],
        interviewRelevance: ["`malloc`/`calloc`/`realloc` pitfalls aur memory leak tracing."],
        connectionToPrevious: "Lesson 1 ke pointer addressing ko heap allocation aur teardown par apply karta hai.",
      },
      exercises: [
        {
          id: "c-v2-ex-heap-prefix",
          kind: "practical_lab",
          difficulty: "intermediate",
          promptEn:
            "Implement `int prefix_max_sum(const int *arr, int n)` in C: handle `arr == NULL || n <= 0` safely by returning `0`, allocate or track a running prefix sum safely without overflowing small inputs, and return the maximum non-empty prefix sum starting from index 0.",
          promptHinglish:
            "C mein `int prefix_max_sum(const int *arr, int n)` likho jo index 0 se start hone wale non-empty prefix sums mein se maximum sum return kare (`arr == NULL || n <= 0` par `0`).",
          starterCode: `#include <stddef.h>\n\nint prefix_max_sum(const int *arr, int n) {\n    if (arr == NULL || n <= 0) return 0;\n    return arr[0];\n}\n`,
          entryFunction: "prefix_max_sum",
          language: "c",
          testCases: [
            { id: "c-p1", input: "[4, -1, 5, -10], n=4", args: [[4, -1, 5, -10]], expected: 8, isHidden: false },
            { id: "c-p2", input: "[-5, -2, -1], n=3", args: [[-5, -2, -1]], expected: -5, isHidden: true },
            { id: "c-p3", input: "[10], n=1", args: [[10]], expected: 10, isHidden: true },
          ],
          explanationEn: "Initialize `running = arr[0]` and `best = arr[0]`, then scan `i = 1..n-1` updating `best = (running > best) ? running : best`—handles all-negative prefixes accurately.",
          explanationHinglish: "`best = arr[0]` se initialize karein taaki all-negative case `[-5, -2, -1]` bhi sahi `-5` return kare.",
        },
        {
          id: "c-v2-ex-mcq-2",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "What is the critical danger of writing `ptr = realloc(ptr, new_size);` without a temporary variable?",
          promptHinglish: "Temp variable ke bina seedhe `ptr = realloc(ptr, new_size)` likhne mein kya risk hota hai?",
          options: [
            "`realloc` always zeroes out existing data",
            "If `realloc` returns `NULL` on failure, `ptr` is overwritten with `NULL`, leaking the original heap block",
            "`realloc` frees `ptr` automatically on failure",
            "It only fails for stack arrays",
          ],
          correctIndex: 1,
          explanationEn: "On allocation failure, `realloc` returns `NULL` WITHOUT freeing the original block; overwriting `ptr` loses your only handle to `free` it.",
          explanationHinglish: "Failure par `realloc` purane block ko free kiye bina `NULL` return karta hai, jisse original address kho kar memory leak ho jaata hai.",
        },
        {
          id: "c-v2-ex-mcq-3",
          kind: "assessment_mcq",
          difficulty: "advanced",
          promptEn: "Which practice eliminates dangling-pointer bugs immediately after calling `free(buf)`?",
          promptHinglish: "`free(buf)` call karne ke turant baad dangling pointer bug rokne ki best habit kaunsi hai?",
          options: [
            "Calling `free(buf)` a second time",
            "Zeroing the stack frame manually",
            "Setting `buf = NULL;` immediately so subsequent checks detect it cleanly",
            "Casting `buf` to `void *`",
          ],
          correctIndex: 2,
          explanationEn: "Setting `buf = NULL` immediately ensures defensive NULL guards catch accidental reuse and makes an accidental future `free(NULL)` a guaranteed safe no-op in C.",
          explanationHinglish: "`buf = NULL` set karne se `if (!buf)` checks turant pakad lete hain aur `free(NULL)` C standard mein safe no-op hai.",
        },
      ],
    },
  ],
  projects: [
    {
      id: "c-v2-proj-bounds",
      skillSlug: "c-programming",
      title: "Clamped Moving Window Average Calculator",
      difficulty: "intermediate",
      problemStatement:
        "Implement `int count_spikes(const int *readings, int n, int threshold)` in C: safely validate `readings != NULL && n > 0`, clamp out-of-range spikes or sum carefully without undefined behavior, and return how many elements strictly exceed `threshold`.",
      acceptanceCriteria: [
        "Null-pointer and `n <= 0` boundary guard returns `0` cleanly",
        "Zero unguarded pointer dereferences or out-of-bounds loop steps (`0 <= i < n`)",
        "Uses `const int *` for read-only traversal",
      ],
      starterTemplate: `#include <stddef.h>\n\nint count_spikes(const int *readings, int n, int threshold) {\n    if (readings == NULL || n <= 0) return 0;\n    int spikes = 0;\n    for (int i = 0; i < n; i++) {\n        if (readings[i] > threshold) spikes++;\n    }\n    return spikes;\n}\n`,
      rubric: [
        { id: "c-r1", criterion: "Pointer safety & `const` contract", maxPoints: 35, evidenceRequirement: "Guards `readings == NULL` and marks buffer `const int *`" },
        { id: "c-r2", criterion: "Strict loop bounds (`0 <= i < n`)", maxPoints: 35, evidenceRequirement: "Prevents off-by-one UB" },
        { id: "c-r3", criterion: "Compiled `clang`/`gcc -Wall -Wextra` execution", maxPoints: 30, evidenceRequirement: "Zero warnings & passes public + hidden tests" },
      ],
      verificationType: "code_tests",
      publicationStatus: "published",
    },
  ],
  finalAssessmentQuestionIds: ["c-v2-ex-mcq-1", "c-v2-ex-mcq-2", "c-v2-ex-mcq-3"],
};
