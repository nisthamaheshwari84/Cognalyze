/**
 * lib/skills/v2/catalog-domains-a-j.ts
 *
 * Canonical skill definitions for Domains A through J.
 * Every skill has a distinct canonical ID/slug and preserves existing
 * Cognalyze Batch 1/2 packages and 7 core practice routes cleanly.
 */

import {
  ContentReadinessState,
  SkillAvailabilityStatus,
  SkillDefinition,
  SkillPracticeMode,
  SkillTechnologyType,
} from "./types";

export interface CompactSkillTuple {
  slug: string;
  domainId: string;
  title: string;
  tagline: string;
  practiceMode: SkillPracticeMode;
  technologyType: SkillTechnologyType;
  difficulty?: "beginner" | "intermediate" | "advanced" | "progressive";
  prerequisites?: string[];
  recommendedNext?: string[];
  aliases?: string[];
  legacyRoute?: string;
  hasInteractiveWorkspace?: boolean;
  isFeatured?: boolean;
  careerRelevance?: string[];
}

const PUBLISHED_VERTICAL_SLICE_SLUGS = new Set<string>(["python", "html", "javascript", "sql"]);
const IN_PROGRESS_V2_SLUGS = new Set<string>([
  "java",
  "react",
  "numpy",
  "pandas",
  "programming-fundamentals",
  "typescript",
  "c-programming",
  "cpp",
]);
const EXECUTION_PENDING_SLUGS = new Set<string>([
  "go",
  "rust",
  "kotlin",
  "swift",
  "php",
  "csharp",
  "dart",
  "docker",
  "kubernetes",
  "terraform",
  "aws",
  "azure",
  "gcp",
  "android-development",
  "ios-development",
  "flutter",
  "react-native",
  "selenium",
  "playwright",
]);

export function buildSkillDefinition(cfg: CompactSkillTuple): SkillDefinition {
  const isVerticalPublished = PUBLISHED_VERTICAL_SLICE_SLUGS.has(cfg.slug);
  const isPartialV2 = IN_PROGRESS_V2_SLUGS.has(cfg.slug);
  const isExecPending = EXECUTION_PENDING_SLUGS.has(cfg.slug);
  const hasLegacyRoute = Boolean(cfg.legacyRoute);

  let readinessState: ContentReadinessState = "Not Authored";
  let availabilityStatus: SkillAvailabilityStatus = "Planned";
  let publicationStatus: SkillDefinition["publicationStatus"] = "draft";

  if (isVerticalPublished) {
    readinessState = "Published";
    availabilityStatus = "Available";
    publicationStatus = "published";
  } else if (isPartialV2) {
    readinessState = "Content In Progress";
    availabilityStatus = "In Progress";
    publicationStatus = "published";
  } else if (isExecPending) {
    readinessState = "Execution Support Pending";
    availabilityStatus = "Planned";
    publicationStatus = "draft";
  } else if (hasLegacyRoute) {
    readinessState = "Curriculum Draft";
    availabilityStatus = "In Progress";
    publicationStatus = "draft";
  }

  return {
    id: `skill-${cfg.slug}`,
    slug: cfg.slug,
    domainId: cfg.domainId,
    title: cfg.title,
    tagline: cfg.tagline,
    description: `${cfg.title}: ${cfg.tagline}.`,
    practiceMode: cfg.practiceMode,
    technologyType: cfg.technologyType,
    availabilityStatus,
    readinessState,
    difficulty: cfg.difficulty || "progressive",
    levelRange: cfg.difficulty === "advanced" ? "Intermediate -> Advanced" : cfg.difficulty === "beginner" ? "Beginner -> Core" : "Beginner -> Production",
    estimatedHours: isVerticalPublished ? 45 : isPartialV2 ? 18 : 12,
    careerRelevance: cfg.careerRelevance || ["Software Engineer"],
    learningOutcomes: [
      `Understand core internals, usage boundaries, and engineering trade-offs for ${cfg.title}`,
      `Apply ${cfg.title} cleanly across real implementation and verification scenarios`,
    ],
    prerequisites: cfg.prerequisites || [],
    recommendedNext: cfg.recommendedNext || [],
    aliases: cfg.aliases || [],
    legacyRoute: cfg.legacyRoute,
    publicationStatus,
    hasInteractiveWorkspace: Boolean(isVerticalPublished || isPartialV2 || cfg.hasInteractiveWorkspace),
    isFeatured: Boolean(cfg.isFeatured),
  };
}

const DOMAIN_A_SKILLS: CompactSkillTuple[] = [
  {
    slug: "c-programming",
    domainId: "dom-a-programming",
    title: "C Programming",
    tagline: "Pointers, manual memory management, structs & systems foundations",
    practiceMode: "code_runner",
    technologyType: "language",
    difficulty: "beginner",
    recommendedNext: ["cpp", "operating-systems"],
    aliases: ["c", "c-lang"],
    legacyRoute: "/student/skills/explore/c-programming",
    hasInteractiveWorkspace: true,
    careerRelevance: ["Embedded Engineer", "Systems Engineer", "C++ Developer"],
  },
  {
    slug: "cpp",
    domainId: "dom-a-programming",
    title: "C++ Programming",
    tagline: "RAII, STL containers, move semantics, templates & performance code",
    practiceMode: "code_runner",
    technologyType: "language",
    difficulty: "progressive",
    recommendedNext: ["dsa", "operating-systems"],
    aliases: ["c++", "cpp20", "stl", "c++-programming"],
    legacyRoute: "/student/skills/explore/cpp",
    hasInteractiveWorkspace: true,
    isFeatured: true,
    careerRelevance: ["C++ Developer", "SDE", "Game Developer"],
  },
  {
    slug: "java",
    domainId: "dom-a-programming",
    title: "Java Programming",
    tagline: "JVM execution, OOP polymorphism, Collections, Generics & Concurrency",
    practiceMode: "code_runner",
    technologyType: "language",
    difficulty: "progressive",
    recommendedNext: ["oop", "dsa", "spring-boot", "sql"],
    aliases: ["java-se", "core-java", "jvm", "jdk", "java-programming"],
    legacyRoute: "/student/skills/explore/java",
    hasInteractiveWorkspace: true,
    isFeatured: true,
    careerRelevance: ["Java Developer", "Backend Engineer", "SDE"],
  },
  {
    slug: "python",
    domainId: "dom-a-programming",
    title: "Python Programming",
    tagline: "Execution model, references, dicts/sets, generators, OOP & error handling",
    practiceMode: "code_runner",
    technologyType: "language",
    difficulty: "progressive",
    recommendedNext: ["dsa", "sql", "numpy", "fastapi"],
    aliases: ["py", "python3", "python-foundations", "python-arena", "python-programming"],
    legacyRoute: "/student/skills/explore/python",
    hasInteractiveWorkspace: true,
    isFeatured: true,
    careerRelevance: ["Python Developer", "Data Scientist", "ML Engineer", "AI Engineer"],
  },
  {
    slug: "javascript",
    domainId: "dom-a-programming",
    title: "JavaScript",
    tagline: "Closures, event loop, async/await promises & prototype mechanics",
    practiceMode: "code_runner",
    technologyType: "language",
    difficulty: "progressive",
    recommendedNext: ["typescript", "react", "nodejs"],
    aliases: ["js", "es6", "ecmascript"],
    legacyRoute: "/student/skills/explore/javascript",
    hasInteractiveWorkspace: true,
    isFeatured: true,
    careerRelevance: ["Frontend Engineer", "Full-Stack Engineer", "React Developer"],
  },
  {
    slug: "typescript",
    domainId: "dom-a-programming",
    title: "TypeScript",
    tagline: "Structural typing, generics, narrowing & type-safe API contracts",
    practiceMode: "code_runner",
    technologyType: "language",
    difficulty: "intermediate",
    prerequisites: ["javascript"],
    recommendedNext: ["react", "nextjs", "nodejs"],
    aliases: ["ts"],
    legacyRoute: "/student/skills/explore/typescript",
    hasInteractiveWorkspace: true,
    careerRelevance: ["Frontend Engineer", "Full-Stack Engineer", "Next.js Developer"],
  },
  {
    slug: "go",
    domainId: "dom-a-programming",
    title: "Go Programming",
    tagline: "Goroutines, channels, interfaces & low-overhead network services",
    practiceMode: "code_runner",
    technologyType: "language",
    difficulty: "intermediate",
    prerequisites: ["programming-fundamentals"],
    recommendedNext: ["go-backend", "docker", "kubernetes"],
    aliases: ["golang", "go-programming"],
    careerRelevance: ["Backend Engineer", "Platform Engineer", "Cloud Engineer"],
  },
  {
    slug: "rust",
    domainId: "dom-a-programming",
    title: "Rust Programming",
    tagline: "Ownership, borrow checker, lifetimes & fearless zero-cost concurrency",
    practiceMode: "code_runner",
    technologyType: "language",
    difficulty: "advanced",
    prerequisites: ["cpp"],
    recommendedNext: ["concurrency-fundamentals"],
    aliases: ["rust-lang", "rust-programming"],
    careerRelevance: ["Systems Engineer", "Blockchain Developer", "Platform Engineer"],
  },
  {
    slug: "kotlin",
    domainId: "dom-a-programming",
    title: "Kotlin",
    tagline: "Null safety, coroutines, data classes & modern JVM/Android programming",
    practiceMode: "code_runner",
    technologyType: "language",
    difficulty: "intermediate",
    recommendedNext: ["kotlin-android", "android-development"],
    aliases: ["kt"],
    careerRelevance: ["Android Developer", "Mobile Developer", "Java Developer"],
  },
  {
    slug: "swift",
    domainId: "dom-a-programming",
    title: "Swift",
    tagline: "Value semantics, optionals, protocols & Apple platform development",
    practiceMode: "code_runner",
    technologyType: "language",
    difficulty: "intermediate",
    recommendedNext: ["swift-ios", "ios-development"],
    aliases: ["swift-lang"],
    careerRelevance: ["iOS Developer", "Mobile Developer"],
  },
  {
    slug: "php",
    domainId: "dom-a-programming",
    title: "PHP",
    tagline: "Modern PHP 8 types, Composer ecosystems & server-side web apps",
    practiceMode: "code_runner",
    technologyType: "language",
    difficulty: "beginner",
    recommendedNext: ["rest-apis", "sql"],
    aliases: ["php8"],
    careerRelevance: ["Backend Engineer", "Full-Stack Engineer"],
  },
  {
    slug: "csharp",
    domainId: "dom-a-programming",
    title: "C#",
    tagline: "CLR runtime, LINQ, async/await tasks & typed enterprise services",
    practiceMode: "code_runner",
    technologyType: "language",
    difficulty: "intermediate",
    recommendedNext: ["dotnet-backend", "oop"],
    aliases: ["c#", "c-sharp"],
    careerRelevance: ["Backend Engineer", "Game Developer"],
  },
  {
    slug: "dart",
    domainId: "dom-a-programming",
    title: "Dart",
    tagline: "Sound null safety, isolates, streams & declarative Flutter UIs",
    practiceMode: "code_runner",
    technologyType: "language",
    difficulty: "beginner",
    recommendedNext: ["dart-flutter", "flutter"],
    aliases: ["dart-lang"],
    careerRelevance: ["Flutter Developer", "Mobile Developer"],
  },
  {
    slug: "programming-fundamentals",
    domainId: "dom-a-programming",
    title: "Programming Fundamentals",
    tagline: "Variables, control flow, modular decomposition & edge-case reasoning",
    practiceMode: "code_runner",
    technologyType: "concept",
    difficulty: "beginner",
    recommendedNext: ["python", "java", "javascript"],
    aliases: ["coding-basics"],
    legacyRoute: "/student/skills/explore/programming-fundamentals",
    hasInteractiveWorkspace: true,
    careerRelevance: ["Software Engineer", "Placement Candidate"],
  },
  {
    slug: "oop",
    domainId: "dom-a-programming",
    title: "Object-Oriented Programming",
    tagline: "Encapsulation, polymorphism, composition & SOLID boundaries",
    practiceMode: "structured_viva",
    technologyType: "concept",
    difficulty: "beginner",
    prerequisites: ["java"],
    recommendedNext: ["object-oriented-design", "system-design"],
    aliases: ["oops", "object-oriented-programming"],
    legacyRoute: "/student/skills/cs-interview",
    hasInteractiveWorkspace: true,
    careerRelevance: ["Java Developer", "Backend Engineer", "SDE"],
  },
  {
    slug: "functional-programming",
    domainId: "dom-a-programming",
    title: "Functional Programming",
    tagline: "Pure functions, immutability, higher-order composition & recursion",
    practiceMode: "code_runner",
    technologyType: "concept",
    difficulty: "intermediate",
    prerequisites: ["programming-fundamentals"],
    recommendedNext: ["javascript", "python"],
    aliases: ["fp"],
    careerRelevance: ["Frontend Engineer", "Data Engineer", "Software Engineer"],
  },
  {
    slug: "data-structures-fundamentals",
    domainId: "dom-a-programming",
    title: "Data Structures Fundamentals",
    tagline: "Memory layouts & trade-offs across arrays, linked structures, maps & trees",
    practiceMode: "code_runner",
    technologyType: "concept",
    difficulty: "beginner",
    prerequisites: ["programming-fundamentals"],
    recommendedNext: ["dsa", "arrays"],
    aliases: ["ds-basics"],
    legacyRoute: "/student/skills/dsa",
    hasInteractiveWorkspace: true,
    careerRelevance: ["Software Development Engineer"],
  },
  {
    slug: "algorithms-fundamentals",
    domainId: "dom-a-programming",
    title: "Algorithms Fundamentals",
    tagline: "Asymptotic complexity, correctness invariants, recursion & trade-offs",
    practiceMode: "code_runner",
    technologyType: "concept",
    difficulty: "beginner",
    prerequisites: ["data-structures-fundamentals"],
    recommendedNext: ["dsa", "problem-solving-patterns"],
    aliases: ["algo-basics"],
    legacyRoute: "/student/skills/dsa",
    hasInteractiveWorkspace: true,
    careerRelevance: ["Software Development Engineer"],
  },
];

const DOMAIN_B_SKILLS: CompactSkillTuple[] = [
  { slug: "dsa", domainId: "dom-b-dsa", title: "DSA Coding", tagline: "Interactive multi-language DSA workspace synced with 455 problem curriculum", practiceMode: "code_runner", technologyType: "practice_track", legacyRoute: "/student/skills/dsa", hasInteractiveWorkspace: true, isFeatured: true, prerequisites: ["python"], recommendedNext: ["system-design"], aliases: ["dsa-coding", "data-structures", "algorithms"], careerRelevance: ["Software Development Engineer", "Software Engineer"] },
  { slug: "dsa-455-sheet", domainId: "dom-b-dsa", title: "455 DSA Problem Sheet", tagline: "17-step structured progression covering 455 curated DSA problems", practiceMode: "code_runner", technologyType: "practice_track", legacyRoute: "/student/skills/dsa?mode=tracker", hasInteractiveWorkspace: true, isFeatured: true, aliases: ["455-sheet", "a2z-sheet"], careerRelevance: ["Software Development Engineer"] },
  { slug: "arrays", domainId: "dom-b-dsa", title: "Arrays", tagline: "Prefix sums, Kadane's algorithm, subarrays & matrix rotation", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-3", hasInteractiveWorkspace: true, aliases: ["array-problems"], careerRelevance: ["SDE"] },
  { slug: "strings", domainId: "dom-b-dsa", title: "Strings", tagline: "Anagrams, palindromes, rolling hash & pattern matching", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-5", hasInteractiveWorkspace: true, aliases: ["string-algorithms"], careerRelevance: ["SDE"] },
  { slug: "hashing", domainId: "dom-b-dsa", title: "Hashing", tagline: "Frequency maps, collision trade-offs & O(1) complement lookups", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-1", hasInteractiveWorkspace: true, aliases: ["hashmaps"], careerRelevance: ["SDE"] },
  { slug: "two-pointers", domainId: "dom-b-dsa", title: "Two Pointers", tagline: "Converging & slow-fast pointer invariants on sorted sequences", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-3", hasInteractiveWorkspace: true, careerRelevance: ["SDE"] },
  { slug: "sliding-window", domainId: "dom-b-dsa", title: "Sliding Window", tagline: "Variable & fixed-size window expansion and shrink invariants", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-10", hasInteractiveWorkspace: true, careerRelevance: ["SDE"] },
  { slug: "searching", domainId: "dom-b-dsa", title: "Searching", tagline: "Linear scan bounds, lower/upper bounds & monotonic predicates", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-4", hasInteractiveWorkspace: true, careerRelevance: ["SDE"] },
  { slug: "binary-search", domainId: "dom-b-dsa", title: "Binary Search", tagline: "Rotated arrays, binary search on answer space & peak finding", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-4", hasInteractiveWorkspace: true, aliases: ["bs-on-answers"], careerRelevance: ["SDE"] },
  { slug: "sorting", domainId: "dom-b-dsa", title: "Sorting", tagline: "Merge sort invariants, quick sort partitioning & interval merging", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-2", hasInteractiveWorkspace: true, careerRelevance: ["SDE"] },
  { slug: "linked-lists", domainId: "dom-b-dsa", title: "Linked Lists", tagline: "In-place pointer reversal, Floyd cycle detection & LRU node wiring", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-6", hasInteractiveWorkspace: true, careerRelevance: ["SDE"] },
  { slug: "stacks", domainId: "dom-b-dsa", title: "Stacks", tagline: "Monotonic stacks, expression evaluation & next-greater invariants", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-9", hasInteractiveWorkspace: true, careerRelevance: ["SDE"] },
  { slug: "queues", domainId: "dom-b-dsa", title: "Queues", tagline: "Circular deques, sliding window maximums & BFS frontiers", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-9", hasInteractiveWorkspace: true, careerRelevance: ["SDE"] },
  { slug: "recursion", domainId: "dom-b-dsa", title: "Recursion", tagline: "Base cases, call-stack frames, recurrence relations & tree recursion", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-7", hasInteractiveWorkspace: true, careerRelevance: ["SDE"] },
  { slug: "backtracking", domainId: "dom-b-dsa", title: "Backtracking", tagline: "State pruning, N-Queens, Sudoku & subset/permutation trees", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-7", hasInteractiveWorkspace: true, careerRelevance: ["SDE"] },
  { slug: "trees", domainId: "dom-b-dsa", title: "Trees", tagline: "DFS traversals, LCA, diameter & level-order serialization", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-13", hasInteractiveWorkspace: true, aliases: ["binary-trees"], careerRelevance: ["SDE"] },
  { slug: "binary-search-trees", domainId: "dom-b-dsa", title: "Binary Search Trees", tagline: "BST invariant checks, floor/ceil, kth smallest & range recovery", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-14", hasInteractiveWorkspace: true, aliases: ["bst"], careerRelevance: ["SDE"] },
  { slug: "heaps", domainId: "dom-b-dsa", title: "Heaps", tagline: "Priority queues, Top-K streaming, two-heap medians & K-way merges", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-11", hasInteractiveWorkspace: true, aliases: ["priority-queues"], careerRelevance: ["SDE"] },
  { slug: "graphs", domainId: "dom-b-dsa", title: "Graphs", tagline: "BFS/DFS traversal, cycle detection, topological Kahn sort & DSU", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-15", hasInteractiveWorkspace: true, careerRelevance: ["SDE"] },
  { slug: "greedy-algorithms", domainId: "dom-b-dsa", title: "Greedy Algorithms", tagline: "Activity scheduling, jump games & exchange-argument proofs", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-12", hasInteractiveWorkspace: true, aliases: ["greedy"], careerRelevance: ["SDE"] },
  { slug: "dynamic-programming", domainId: "dom-b-dsa", title: "Dynamic Programming", tagline: "State transitions, knapsack, LIS, string edit distance & DAG DP", practiceMode: "code_runner", technologyType: "concept", difficulty: "advanced", legacyRoute: "/student/skills/dsa?stepId=step-16", hasInteractiveWorkspace: true, aliases: ["dp"], careerRelevance: ["SDE"] },
  { slug: "tries", domainId: "dom-b-dsa", title: "Tries", tagline: "Prefix trees, autocomplete counts & bitwise maximum XOR tries", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-17", hasInteractiveWorkspace: true, careerRelevance: ["SDE"] },
  { slug: "bit-manipulation", domainId: "dom-b-dsa", title: "Bit Manipulation", tagline: "XOR cancellation, bitmasks, parity & subset enumeration", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/dsa?stepId=step-8", hasInteractiveWorkspace: true, careerRelevance: ["SDE"] },
  { slug: "advanced-graph-algorithms", domainId: "dom-b-dsa", title: "Advanced Graph Algorithms", tagline: "Dijkstra, Bellman-Ford, Floyd-Warshall, Tarjan bridges & MST", practiceMode: "code_runner", technologyType: "concept", difficulty: "advanced", legacyRoute: "/student/skills/dsa?stepId=step-15", hasInteractiveWorkspace: true, careerRelevance: ["SDE"] },
  { slug: "competitive-programming", domainId: "dom-b-dsa", title: "Competitive Programming", tagline: "Time-bound constraints, modular combinatorics & segment trees", practiceMode: "code_runner", technologyType: "practice_track", difficulty: "advanced", legacyRoute: "/student/skills/dsa", hasInteractiveWorkspace: true, aliases: ["cp"], careerRelevance: ["Software Development Engineer"] },
  { slug: "problem-solving-patterns", domainId: "dom-b-dsa", title: "Problem-Solving Patterns", tagline: "Mapping unseen interview statements to canonical algorithmic patterns", practiceMode: "code_runner", technologyType: "concept", legacyRoute: "/student/skills/patterns", hasInteractiveWorkspace: true, careerRelevance: ["Software Development Engineer"] },
  { slug: "coding-interview-preparation", domainId: "dom-b-dsa", title: "Coding Interview Preparation", tagline: "Timed DSA interview rounds with follow-up edge-case probing", practiceMode: "code_runner", technologyType: "practice_track", legacyRoute: "/student/skills/dsa?mode=interview", hasInteractiveWorkspace: true, careerRelevance: ["Software Development Engineer"] },
];

const DOMAIN_C_SKILLS: CompactSkillTuple[] = [
  { slug: "cs-fundamentals", domainId: "dom-c-cs-core", title: "Computer Science Fundamentals", tagline: "Unified core systems workspace covering OS, DBMS, CN, OOP & Concurrency", practiceMode: "structured_viva", technologyType: "practice_track", legacyRoute: "/student/skills/cs-interview", hasInteractiveWorkspace: true, isFeatured: true, aliases: ["cs-core"], careerRelevance: ["SDE", "Backend Engineer"] },
  { slug: "operating-systems", domainId: "dom-c-cs-core", title: "Operating Systems", tagline: "Processes, threads, scheduling, virtual paging & deadlocks", practiceMode: "structured_viva", technologyType: "concept", legacyRoute: "/student/skills/cs-interview?subject=os", hasInteractiveWorkspace: true, isFeatured: true, aliases: ["os"], careerRelevance: ["SDE", "Backend Engineer", "SRE"] },
  { slug: "dbms", domainId: "dom-c-cs-core", title: "Database Management Systems", tagline: "B+ Trees, ACID transactions, MVCC, locking & isolation anomalies", practiceMode: "structured_viva", technologyType: "concept", legacyRoute: "/student/skills/cs-interview?subject=dbms", hasInteractiveWorkspace: true, isFeatured: true, aliases: ["database-management-systems"], careerRelevance: ["SDE", "Backend Engineer", "Database Engineer"] },
  { slug: "computer-networks", domainId: "dom-c-cs-core", title: "Computer Networks", tagline: "TCP/UDP, HTTP/2/3, TLS handshakes, DNS & congestion control", practiceMode: "structured_viva", technologyType: "concept", legacyRoute: "/student/skills/cs-interview?subject=cn", hasInteractiveWorkspace: true, isFeatured: true, aliases: ["cn", "networks"], careerRelevance: ["Backend Engineer", "Cloud Engineer", "Cybersecurity Engineer"] },
  { slug: "computer-architecture", domainId: "dom-c-cs-core", title: "Computer Architecture", tagline: "CPU caches (L1/L2/L3), instruction pipelining, SIMD & branch prediction", practiceMode: "structured_viva", technologyType: "concept", difficulty: "intermediate", careerRelevance: ["Systems Engineer", "Embedded Engineer"] },
  { slug: "compiler-design", domainId: "dom-c-cs-core", title: "Compiler Design", tagline: "Lexing, AST parsing, semantic analysis, IR & optimization passes", practiceMode: "structured_viva", technologyType: "concept", difficulty: "advanced", careerRelevance: ["Systems Engineer", "Software Engineer"] },
  { slug: "theory-of-computation", domainId: "dom-c-cs-core", title: "Theory of Computation", tagline: "Finite automata, context-free grammars, Turing machines & decidability", practiceMode: "structured_viva", technologyType: "concept", difficulty: "intermediate", aliases: ["toc"], careerRelevance: ["Software Engineer"] },
  { slug: "software-engineering-fundamentals", domainId: "dom-c-cs-core", title: "Software Engineering Fundamentals", tagline: "SDLC, modularity, versioned interfaces & maintainable verification", practiceMode: "structured_viva", technologyType: "concept", difficulty: "beginner", careerRelevance: ["Software Engineer"] },
  { slug: "distributed-systems-fundamentals", domainId: "dom-c-cs-core", title: "Distributed Systems Fundamentals", tagline: "Clocks, consensus, replication lags & CAP/PACELC boundaries", practiceMode: "structured_viva", technologyType: "concept", difficulty: "advanced", prerequisites: ["operating-systems", "computer-networks"], careerRelevance: ["Backend Engineer", "Platform Engineer"] },
  { slug: "linux-fundamentals", domainId: "dom-c-cs-core", title: "Linux Fundamentals", tagline: "Kernel syscalls, file descriptors, permissions & process inspection", practiceMode: "interactive_drill", technologyType: "platform", difficulty: "beginner", recommendedNext: ["linux"], careerRelevance: ["DevOps Engineer", "Cloud Engineer", "SRE"] },
  { slug: "concurrency", domainId: "dom-c-cs-core", title: "Concurrency Fundamentals", tagline: "Mutexes, semaphores, deadlocks, memory barriers & async execution", practiceMode: "structured_viva", technologyType: "concept", difficulty: "advanced", legacyRoute: "/student/skills/cs-interview?subject=concurrency", hasInteractiveWorkspace: true, aliases: ["concurrency-fundamentals", "multithreading"], careerRelevance: ["Java Developer", "Backend Engineer"] },
  { slug: "memory-management", domainId: "dom-c-cs-core", title: "Memory Management", tagline: "Stack vs heap allocation, GC generational pauses & memory leaks", practiceMode: "structured_viva", technologyType: "concept", difficulty: "intermediate", prerequisites: ["operating-systems"], careerRelevance: ["C++ Developer", "Java Developer", "Systems Engineer"] },
];

const DOMAIN_D_SKILLS: CompactSkillTuple[] = [
  { slug: "html", domainId: "dom-d-frontend", title: "HTML", tagline: "Semantic landmarks, accessible forms, DOM structure & SEO metadata", practiceMode: "frontend_live_preview", technologyType: "language", difficulty: "beginner", recommendedNext: ["css", "responsive-web-design"], aliases: ["html5"], legacyRoute: "/student/skills/explore/html", hasInteractiveWorkspace: true, isFeatured: true, careerRelevance: ["Frontend Engineer", "Full-Stack Engineer"] },
  { slug: "css", domainId: "dom-d-frontend", title: "CSS", tagline: "Flexbox, Grid, specificity cascades, tokens & fluid layouts", practiceMode: "frontend_live_preview", technologyType: "language", difficulty: "beginner", prerequisites: ["html"], recommendedNext: ["responsive-web-design", "react"], aliases: ["css3"], careerRelevance: ["Frontend Engineer", "Full-Stack Engineer"] },
  { slug: "responsive-web-design", domainId: "dom-d-frontend", title: "Responsive Web Design", tagline: "Fluid breakpoints, container queries, zero-CLS viewports & mobile ergonomics", practiceMode: "frontend_live_preview", technologyType: "concept", prerequisites: ["html", "css"], careerRelevance: ["Frontend Engineer"] },
  { slug: "javascript-for-frontend", domainId: "dom-d-frontend", title: "JavaScript for Frontend", tagline: "DOM event bubbling, hydration, Fetch API & async UI state transitions", practiceMode: "frontend_live_preview", technologyType: "language", prerequisites: ["javascript"], recommendedNext: ["react", "browser-apis"], careerRelevance: ["Frontend Engineer", "React Developer"] },
  { slug: "typescript-for-frontend", domainId: "dom-d-frontend", title: "TypeScript for Frontend", tagline: "Typed component props, event handlers & schema-safe API responses", practiceMode: "frontend_live_preview", technologyType: "language", prerequisites: ["typescript"], recommendedNext: ["react", "nextjs"], careerRelevance: ["Frontend Engineer", "Next.js Developer"] },
  { slug: "react", domainId: "dom-d-frontend", title: "React.js", tagline: "Components, hooks internals, state updates, effects & live browser sandbox", practiceMode: "frontend_live_preview", technologyType: "library", difficulty: "progressive", prerequisites: ["javascript"], recommendedNext: ["nextjs", "gatsby", "state-management"], aliases: ["reactjs", "react.js", "react-hooks"], legacyRoute: "/student/skills/explore/react", hasInteractiveWorkspace: true, isFeatured: true, careerRelevance: ["Frontend Engineer", "React Developer", "Full-Stack Engineer"] },
  { slug: "nextjs", domainId: "dom-d-frontend", title: "Next.js", tagline: "App Router, Server vs Client Components, SSR/ISR & edge middleware", practiceMode: "frontend_live_preview", technologyType: "framework", difficulty: "intermediate", prerequisites: ["react", "typescript"], recommendedNext: ["nextjs-full-stack", "frontend-performance"], aliases: ["next", "next.js"], isFeatured: true, careerRelevance: ["Next.js Developer", "Frontend Engineer", "Full-Stack Engineer"] },
  { slug: "gatsby", domainId: "dom-d-frontend", title: "Gatsby", tagline: "Static site generation, GraphQL data layer, image optimization & Jamstack builds", practiceMode: "frontend_live_preview", technologyType: "framework", difficulty: "intermediate", prerequisites: ["react", "graphql"], recommendedNext: ["frontend-performance"], aliases: ["gatsbyjs"], careerRelevance: ["Gatsby Developer", "Frontend Engineer"] },
  { slug: "angular", domainId: "dom-d-frontend", title: "Angular", tagline: "Signals, RxJS observables, dependency injection & standalone enterprise UIs", practiceMode: "frontend_live_preview", technologyType: "framework", difficulty: "intermediate", prerequisites: ["typescript"], careerRelevance: ["Frontend Engineer"] },
  { slug: "vue", domainId: "dom-d-frontend", title: "Vue.js", tagline: "Composition API, reactive proxies, Pinia state & single-file components", practiceMode: "frontend_live_preview", technologyType: "framework", difficulty: "intermediate", prerequisites: ["javascript"], aliases: ["vuejs", "vue.js"], careerRelevance: ["Frontend Engineer"] },
  { slug: "accessibility", domainId: "dom-d-frontend", title: "Web Accessibility", tagline: "WCAG 2.1 contrast, keyboard traps, semantic ARIA & focus management", practiceMode: "frontend_live_preview", technologyType: "concept", prerequisites: ["html"], recommendedNext: ["design-systems"], aliases: ["a11y", "wcag"], careerRelevance: ["Frontend Engineer", "UI Engineering"] },
  { slug: "frontend-testing", domainId: "dom-d-frontend", title: "Frontend Testing", tagline: "DOM behavior assertions, async mock boundaries & accessibility checks", practiceMode: "code_runner", technologyType: "practice_track", prerequisites: ["react"], careerRelevance: ["Frontend Engineer", "QA Engineer"] },
  { slug: "frontend-performance", domainId: "dom-d-frontend", title: "Frontend Performance", tagline: "Core Web Vitals (LCP/INP/CLS), code splitting & bundle reduction", practiceMode: "debugging_workspace", technologyType: "concept", difficulty: "advanced", prerequisites: ["react"], aliases: ["web-vitals"], careerRelevance: ["Frontend Engineer", "Next.js Developer"] },
  { slug: "web-components", domainId: "dom-d-frontend", title: "Web Components", tagline: "Custom Elements, Shadow DOM encapsulation & cross-framework primitives", practiceMode: "frontend_live_preview", technologyType: "concept", prerequisites: ["javascript-for-frontend"], careerRelevance: ["Frontend Engineer", "Design Systems"] },
  { slug: "state-management", domainId: "dom-d-frontend", title: "State Management", tagline: "Local vs server cache vs global stores, normalized reducers & selectors", practiceMode: "frontend_live_preview", technologyType: "concept", prerequisites: ["react"], careerRelevance: ["Frontend Engineer", "React Developer"] },
  { slug: "ui-engineering", domainId: "dom-d-frontend", title: "UI Engineering", tagline: "Interactive micro-states, virtualized lists, keyboard shortcuts & forms", practiceMode: "frontend_live_preview", technologyType: "practice_track", prerequisites: ["css", "react"], careerRelevance: ["Frontend Engineer", "Product Engineer"] },
  { slug: "design-systems", domainId: "dom-d-frontend", title: "Design Systems", tagline: "Token architecture, accessible headless primitives & component APIs", practiceMode: "frontend_live_preview", technologyType: "practice_track", prerequisites: ["css", "accessibility"], careerRelevance: ["Frontend Engineer"] },
  { slug: "browser-apis", domainId: "dom-d-frontend", title: "Browser APIs", tagline: "IntersectionObserver, Web Storage, AbortController, History & Canvas", practiceMode: "frontend_live_preview", technologyType: "platform", prerequisites: ["javascript-for-frontend"], careerRelevance: ["Frontend Engineer"] },
];

const DOMAIN_E_SKILLS: CompactSkillTuple[] = [
  { slug: "backend-fundamentals", domainId: "dom-e-backend", title: "Backend Development Fundamentals", tagline: "HTTP request lifecycle, middleware, stateless workers & database pooling", practiceMode: "api_sandbox", technologyType: "concept", difficulty: "beginner", careerRelevance: ["Backend Engineer", "Full-Stack Engineer"] },
  { slug: "nodejs", domainId: "dom-e-backend", title: "Node.js", tagline: "Non-blocking event loop, buffers, streams & production worker telemetry", practiceMode: "api_sandbox", technologyType: "platform", prerequisites: ["javascript"], recommendedNext: ["expressjs", "rest-apis"], aliases: ["node"], careerRelevance: ["Backend Engineer", "Full-Stack Engineer"] },
  { slug: "expressjs", domainId: "dom-e-backend", title: "Express.js", tagline: "Middleware chains, request validation, error handlers & rate limiters", practiceMode: "api_sandbox", technologyType: "framework", prerequisites: ["nodejs"], aliases: ["express"], careerRelevance: ["Backend Engineer", "MERN Stack"] },
  { slug: "python-backend", domainId: "dom-e-backend", title: "Python Backend Development", tagline: "ASGI/WSGI concurrency, Pydantic contracts & structured background tasks", practiceMode: "api_sandbox", technologyType: "practice_track", prerequisites: ["python"], recommendedNext: ["fastapi", "django"], careerRelevance: ["Python Developer", "Backend Engineer"] },
  { slug: "django", domainId: "dom-e-backend", title: "Django", tagline: "ORM query planning, migrations, permissions & avoiding N+1 queries", practiceMode: "api_sandbox", technologyType: "framework", prerequisites: ["python", "sql"], careerRelevance: ["Python Developer", "Backend Engineer"] },
  { slug: "fastapi", domainId: "dom-e-backend", title: "FastAPI", tagline: "Async Python endpoints, dependency injection, OpenAPI & Pydantic validation", practiceMode: "api_sandbox", technologyType: "framework", prerequisites: ["python"], careerRelevance: ["Python Developer", "GenAI Engineer", "Backend Engineer"] },
  { slug: "java-backend", domainId: "dom-e-backend", title: "Java Backend Development", tagline: "Servlets, JVM thread pools, JDBC transactions & resilient HTTP clients", practiceMode: "api_sandbox", technologyType: "practice_track", prerequisites: ["java"], recommendedNext: ["spring-boot"], careerRelevance: ["Java Developer", "Backend Engineer"] },
  { slug: "spring-boot", domainId: "dom-e-backend", title: "Spring Boot", tagline: "IoC containers, Spring MVC, JPA repositories & security filter chains", practiceMode: "api_sandbox", technologyType: "framework", prerequisites: ["java", "sql"], aliases: ["spring", "springboot"], careerRelevance: ["Java Developer", "Backend Engineer"] },
  { slug: "dotnet-backend", domainId: "dom-e-backend", title: ".NET Backend Development", tagline: "ASP.NET Core Web APIs, dependency injection & Entity Framework Core", practiceMode: "api_sandbox", technologyType: "framework", prerequisites: ["csharp"], aliases: ["dotnet", "aspnet"], careerRelevance: ["Backend Engineer"] },
  { slug: "go-backend", domainId: "dom-e-backend", title: "Go Backend Development", tagline: "Context timeouts, graceful HTTP shutdowns & concurrent Go services", practiceMode: "api_sandbox", technologyType: "practice_track", prerequisites: ["go"], careerRelevance: ["Backend Engineer", "Platform Engineer"] },
  { slug: "rest-apis", domainId: "dom-e-backend", title: "REST APIs", tagline: "Resources, idempotent HTTP verbs, pagination, ETags & versioning", practiceMode: "api_sandbox", technologyType: "concept", prerequisites: ["computer-networks"], aliases: ["rest"], careerRelevance: ["Backend Engineer", "Full-Stack Engineer"] },
  { slug: "graphql", domainId: "dom-e-backend", title: "GraphQL", tagline: "Typed schemas, resolvers, DataLoader batching & query depth guards", practiceMode: "api_sandbox", technologyType: "concept", prerequisites: ["rest-apis"], careerRelevance: ["Backend Engineer", "Gatsby Developer", "Full-Stack Engineer"] },
  { slug: "api-design", domainId: "dom-e-backend", title: "API Design", tagline: "Backward compatibility, error contracts, cursor pagination & webhooks", practiceMode: "api_sandbox", technologyType: "concept", prerequisites: ["rest-apis"], careerRelevance: ["Backend Engineer", "Solutions Architect"] },
  { slug: "api-authentication", domainId: "dom-e-backend", title: "API Authentication", tagline: "HttpOnly sessions, signed tokens, OAuth2/PKCE & rotation mechanics", practiceMode: "debugging_workspace", technologyType: "concept", prerequisites: ["rest-apis"], careerRelevance: ["Backend Engineer", "Application Security Engineer"] },
  { slug: "authorization", domainId: "dom-e-backend", title: "Authorization", tagline: "RBAC, ABAC, multi-tenant IDOR prevention & server-enforced ownership", practiceMode: "debugging_workspace", technologyType: "concept", prerequisites: ["api-authentication"], careerRelevance: ["Backend Engineer", "Application Security Engineer"] },
  { slug: "backend-security", domainId: "dom-e-backend", title: "Backend Security", tagline: "Rate limiting, SSRF defense, parameterized SQL & secret isolation", practiceMode: "debugging_workspace", technologyType: "concept", prerequisites: ["authorization"], careerRelevance: ["Backend Engineer", "Application Security Engineer"] },
  { slug: "microservices", domainId: "dom-e-backend", title: "Microservices", tagline: "Service boundaries, outbox patterns, retries & distributed tracing", practiceMode: "architecture_canvas", technologyType: "concept", difficulty: "advanced", prerequisites: ["rest-apis"], careerRelevance: ["Backend Engineer", "Platform Engineer"] },
  { slug: "event-driven-backend", domainId: "dom-e-backend", title: "Event-Driven Architecture (Backend)", tagline: "Async consumers, idempotency keys, backpressure & DLQ recovery", practiceMode: "architecture_canvas", technologyType: "concept", difficulty: "advanced", prerequisites: ["microservices"], careerRelevance: ["Backend Engineer", "Data Engineer"] },
  { slug: "messaging-systems", domainId: "dom-e-backend", title: "Messaging Systems", tagline: "Kafka partitions, RabbitMQ exchanges, SQS visibility timeouts & ack guarantees", practiceMode: "architecture_canvas", technologyType: "platform", difficulty: "advanced", prerequisites: ["backend-fundamentals"], careerRelevance: ["Backend Engineer", "Data Engineer"] },
  { slug: "backend-testing", domainId: "dom-e-backend", title: "Backend Testing", tagline: "API integration suites, DB rollbacks, auth boundary & fault tests", practiceMode: "code_runner", technologyType: "practice_track", prerequisites: ["rest-apis"], careerRelevance: ["Backend Engineer", "SDET"] },
];

const DOMAIN_F_SKILLS: CompactSkillTuple[] = [
  { slug: "fullstack-fundamentals", domainId: "dom-f-fullstack", title: "Full-Stack Development Fundamentals", tagline: "Connecting UI state, API validation, relational persistence & deployment", practiceMode: "code_runner", technologyType: "concept", prerequisites: ["html", "javascript", "sql"], careerRelevance: ["Full-Stack Engineer"] },
  { slug: "mern-stack", domainId: "dom-f-fullstack", title: "MERN Stack", tagline: "MongoDB + Express + React + Node end-to-end architecture & state flows", practiceMode: "code_runner", technologyType: "practice_track", prerequisites: ["react", "expressjs", "mongodb"], aliases: ["mern"], careerRelevance: ["Full-Stack Engineer", "React Developer"] },
  { slug: "pern-stack", domainId: "dom-f-fullstack", title: "PERN Stack", tagline: "PostgreSQL + Express + React + Node transactional full-stack apps", practiceMode: "code_runner", technologyType: "practice_track", prerequisites: ["react", "expressjs", "postgresql"], aliases: ["pern"], careerRelevance: ["Full-Stack Engineer"] },
  { slug: "java-full-stack", domainId: "dom-f-fullstack", title: "Java Full Stack", tagline: "Spring Boot REST APIs + PostgreSQL + typed React/Angular client layers", practiceMode: "code_runner", technologyType: "practice_track", prerequisites: ["spring-boot", "react", "postgresql"], careerRelevance: ["Java Developer", "Full-Stack Engineer"] },
  { slug: "python-full-stack", domainId: "dom-f-fullstack", title: "Python Full Stack", tagline: "FastAPI/Django backends paired with modern React/Next.js frontends", practiceMode: "code_runner", technologyType: "practice_track", prerequisites: ["fastapi", "react", "postgresql"], careerRelevance: ["Python Developer", "Full-Stack Engineer"] },
  { slug: "nextjs-full-stack", domainId: "dom-f-fullstack", title: "Next.js Full Stack", tagline: "App Router Server Actions, Route Handlers, SSR auth & Postgres RLS", practiceMode: "frontend_live_preview", technologyType: "practice_track", prerequisites: ["nextjs", "postgresql"], careerRelevance: ["Next.js Developer", "Full-Stack Engineer"] },
  { slug: "fullstack-architecture", domainId: "dom-f-fullstack", title: "Full-Stack Application Architecture", tagline: "Monorepo vs BFF boundaries, shared Zod/OpenAPI contracts & edge caching", practiceMode: "architecture_canvas", technologyType: "concept", difficulty: "advanced", prerequisites: ["rest-apis", "react"], careerRelevance: ["Full-Stack Engineer", "Solutions Architect"] },
  { slug: "frontend-backend-integration", domainId: "dom-f-fullstack", title: "Frontend-Backend Integration", tagline: "CORS, optimistic UI updates, retry backoff & streaming error states", practiceMode: "debugging_workspace", technologyType: "concept", prerequisites: ["react", "rest-apis"], careerRelevance: ["Full-Stack Engineer"] },
  { slug: "authentication-systems", domainId: "dom-f-fullstack", title: "Authentication Systems", tagline: "End-to-end login, email verification, CSRF/cookies & session invalidation", practiceMode: "debugging_workspace", technologyType: "concept", prerequisites: ["api-authentication"], careerRelevance: ["Full-Stack Engineer", "Application Security Engineer"] },
  { slug: "fullstack-testing", domainId: "dom-f-fullstack", title: "Full-Stack Testing", tagline: "E2E browser journeys, API contract assertions & seed state isolation", practiceMode: "code_runner", technologyType: "practice_track", prerequisites: ["frontend-testing", "backend-testing"], careerRelevance: ["Full-Stack Engineer", "SDET"] },
  { slug: "application-deployment", domainId: "dom-f-fullstack", title: "Application Deployment", tagline: "Env management, zero-downtime migrations, build caches & health checks", practiceMode: "interactive_drill", technologyType: "concept", prerequisites: ["git", "cicd"], careerRelevance: ["Full-Stack Engineer", "DevOps Engineer"] },
  { slug: "production-app-development", domainId: "dom-f-fullstack", title: "Production Application Development", tagline: "Observability, rate limits, graceful degradation & release verification", practiceMode: "debugging_workspace", technologyType: "practice_track", difficulty: "advanced", prerequisites: ["fullstack-architecture"], careerRelevance: ["Full-Stack Engineer", "Software Engineer"] },
];

const DOMAIN_G_SKILLS: CompactSkillTuple[] = [
  { slug: "system-design", domainId: "dom-g-system-design", title: "System Design Fundamentals", tagline: "Interactive architecture canvas, scale math, bottlenecks & trade-off defense", practiceMode: "architecture_canvas", technologyType: "practice_track", legacyRoute: "/student/skills/system-design", hasInteractiveWorkspace: true, isFeatured: true, prerequisites: ["dbms", "computer-networks"], aliases: ["architecture"], careerRelevance: ["SDE", "Backend Engineer", "Solutions Architect"] },
  { slug: "low-level-design", domainId: "dom-g-system-design", title: "Low-Level Design", tagline: "Domain modeling, clean interfaces, state machines & thread-safe classes", practiceMode: "architecture_canvas", technologyType: "concept", legacyRoute: "/student/skills/system-design", hasInteractiveWorkspace: true, aliases: ["lld"], careerRelevance: ["SDE", "Java Developer"] },
  { slug: "high-level-design", domainId: "dom-g-system-design", title: "High-Level Design", tagline: "End-to-end distributed data flows, capacity planning & regional routing", practiceMode: "architecture_canvas", technologyType: "concept", difficulty: "advanced", legacyRoute: "/student/skills/system-design", hasInteractiveWorkspace: true, aliases: ["hld"], careerRelevance: ["SDE", "Backend Engineer", "Solutions Architect"] },
  { slug: "object-oriented-design", domainId: "dom-g-system-design", title: "Object-Oriented Design", tagline: "UML modeling, responsibility assignment & extensible plugin hierarchies", practiceMode: "architecture_canvas", technologyType: "concept", prerequisites: ["oop"], aliases: ["ood"], careerRelevance: ["SDE", "Java Developer"] },
  { slug: "design-patterns", domainId: "dom-g-system-design", title: "Design Patterns", tagline: "Strategy, Factory, Observer, Adapter, Decorator & Saga trade-offs", practiceMode: "structured_viva", technologyType: "concept", prerequisites: ["oop"], careerRelevance: ["SDE", "Software Engineer"] },
  { slug: "api-architecture", domainId: "dom-g-system-design", title: "API Architecture", tagline: "API gateways, BFF layers, rate limiting & circuit breaking", practiceMode: "architecture_canvas", technologyType: "concept", prerequisites: ["api-design"], careerRelevance: ["Backend Engineer", "Solutions Architect"] },
  { slug: "database-architecture", domainId: "dom-g-system-design", title: "Database Architecture", tagline: "Read/write separation, polyglot storage & partitioning keys", practiceMode: "architecture_canvas", technologyType: "concept", prerequisites: ["dbms", "postgresql"], careerRelevance: ["Database Engineer", "Backend Engineer"] },
  { slug: "distributed-systems", domainId: "dom-g-system-design", title: "Distributed Systems Design", tagline: "Consensus, quorum reads/writes, leader election & clock skew", practiceMode: "architecture_canvas", technologyType: "concept", difficulty: "advanced", prerequisites: ["distributed-systems-fundamentals"], careerRelevance: ["Backend Engineer", "Platform Engineer"] },
  { slug: "caching", domainId: "dom-g-system-design", title: "Caching", tagline: "Cache-aside, write-through, eviction policies & stampede protection", practiceMode: "architecture_canvas", technologyType: "concept", prerequisites: ["system-design"], careerRelevance: ["Backend Engineer", "SDE"] },
  { slug: "load-balancing", domainId: "dom-g-system-design", title: "Load Balancing", tagline: "L4 vs L7 routing, consistent hashing, health probes & backpressure", practiceMode: "architecture_canvas", technologyType: "concept", prerequisites: ["computer-networks"], careerRelevance: ["Backend Engineer", "SRE", "Cloud Engineer"] },
  { slug: "message-queues", domainId: "dom-g-system-design", title: "Message Queues", tagline: "Decoupling burst writes, retry backoffs & ordered consumer partitions", practiceMode: "architecture_canvas", technologyType: "concept", prerequisites: ["messaging-systems"], careerRelevance: ["Backend Engineer", "Data Engineer"] },
  { slug: "event-driven-architecture", domainId: "dom-g-system-design", title: "Event-Driven Architecture", tagline: "Event sourcing, CQRS, eventual consistency & transactional outboxes", practiceMode: "architecture_canvas", technologyType: "concept", difficulty: "advanced", prerequisites: ["message-queues"], careerRelevance: ["Solutions Architect", "Backend Engineer"] },
  { slug: "microservices-architecture", domainId: "dom-g-system-design", title: "Microservices Architecture", tagline: "Domain boundaries, distributed sagas & avoiding distributed monoliths", practiceMode: "architecture_canvas", technologyType: "concept", difficulty: "advanced", prerequisites: ["microservices"], careerRelevance: ["Solutions Architect", "Backend Engineer"] },
  { slug: "scalability", domainId: "dom-g-system-design", title: "Scalability", tagline: "Horizontal scaling, stateless compute & Eliminating hot-key bottlenecks", practiceMode: "architecture_canvas", technologyType: "concept", legacyRoute: "/student/skills/system-design", hasInteractiveWorkspace: true, careerRelevance: ["SDE", "Backend Engineer"] },
  { slug: "reliability-engineering", domainId: "dom-g-system-design", title: "Reliability Engineering", tagline: "SLIs/SLOs, error budgets, graceful degradation & chaos drills", practiceMode: "architecture_canvas", technologyType: "concept", difficulty: "advanced", careerRelevance: ["SRE", "Platform Engineer"] },
  { slug: "fault-tolerance", domainId: "dom-g-system-design", title: "Fault Tolerance", tagline: "Bulkheads, timeouts, hedged requests & multi-AZ failover", practiceMode: "architecture_canvas", technologyType: "concept", difficulty: "advanced", legacyRoute: "/student/skills/system-design", hasInteractiveWorkspace: true, careerRelevance: ["SRE", "Backend Engineer"] },
  { slug: "database-sharding", domainId: "dom-g-system-design", title: "Database Sharding", tagline: "Range vs hash sharding, shard rebalancing & cross-shard tradeoffs", practiceMode: "architecture_canvas", technologyType: "concept", difficulty: "advanced", prerequisites: ["database-architecture"], careerRelevance: ["Database Engineer", "Backend Engineer"] },
  { slug: "replication", domainId: "dom-g-system-design", title: "Replication", tagline: "Single-leader, multi-leader, read-your-writes & replication lag handling", practiceMode: "architecture_canvas", technologyType: "concept", difficulty: "advanced", prerequisites: ["dbms"], careerRelevance: ["Database Engineer", "Backend Engineer"] },
  { slug: "performance-engineering", domainId: "dom-g-system-design", title: "Performance Engineering", tagline: "p95/p99 tail latency profiling, connection pools & zero-copy I/O", practiceMode: "debugging_workspace", technologyType: "concept", difficulty: "advanced", careerRelevance: ["Backend Engineer", "SRE"] },
  { slug: "architecture-case-studies", domainId: "dom-g-system-design", title: "Architecture Case Studies", tagline: "End-to-end reviews of URL shorteners, rate limiters & payment ledgers", practiceMode: "architecture_canvas", technologyType: "practice_track", legacyRoute: "/student/skills/system-design", hasInteractiveWorkspace: true, careerRelevance: ["SDE", "Solutions Architect"] },
];

const DOMAIN_H_SKILLS: CompactSkillTuple[] = [
  { slug: "database-fundamentals", domainId: "dom-h-databases", title: "Database Fundamentals", tagline: "Relational tuples, keys, constraints & storage vs analytical workloads", practiceMode: "sql_lab", technologyType: "concept", difficulty: "beginner", recommendedNext: ["sql", "database-design"], careerRelevance: ["Data Analyst", "Backend Engineer", "Database Engineer"] },
  { slug: "sql", domainId: "dom-h-databases", title: "SQL", tagline: "Joins, aggregations, window functions, CTEs & live SQLite sandbox", practiceMode: "sql_lab", technologyType: "language", difficulty: "progressive", legacyRoute: "/student/skills/explore/sql", hasInteractiveWorkspace: true, isFeatured: true, aliases: ["sqlite", "sql-analytics"], careerRelevance: ["Data Analyst", "Data Scientist", "Backend Engineer", "Database Engineer"] },
  { slug: "advanced-sql", domainId: "dom-h-databases", title: "Advanced SQL", tagline: "Recursive CTEs, lateral joins, window frames & cohort retention SQL", practiceMode: "sql_lab", technologyType: "language", difficulty: "advanced", prerequisites: ["sql"], careerRelevance: ["Data Engineer", "Analytics Engineer", "Data Analyst"] },
  { slug: "postgresql", domainId: "dom-h-databases", title: "PostgreSQL", tagline: "B-Tree/GIN indexes, JSONB, EXPLAIN ANALYZE & Row-Level Security", practiceMode: "sql_lab", technologyType: "database", prerequisites: ["sql", "dbms"], aliases: ["postgres", "pg"], careerRelevance: ["Backend Engineer", "Full-Stack Engineer", "Database Engineer"] },
  { slug: "mysql", domainId: "dom-h-databases", title: "MySQL", tagline: "InnoDB clustered indexes, gap locks & replication topologies", practiceMode: "sql_lab", technologyType: "database", prerequisites: ["sql"], careerRelevance: ["Backend Engineer", "Database Engineer"] },
  { slug: "sqlite", domainId: "dom-h-databases", title: "SQLite", tagline: "Embedded WAL mode concurrency, zero-config storage & edge replicas", practiceMode: "sql_lab", technologyType: "database", prerequisites: ["sql"], careerRelevance: ["Mobile Developer", "Backend Engineer"] },
  { slug: "mongodb", domainId: "dom-h-databases", title: "MongoDB", tagline: "Document embedding vs referencing, aggregation pipelines & compound indexes", practiceMode: "sql_lab", technologyType: "database", prerequisites: ["nosql-fundamentals"], aliases: ["mongo"], careerRelevance: ["MERN Stack", "Backend Engineer"] },
  { slug: "redis", domainId: "dom-h-databases", title: "Redis", tagline: "In-memory strings, sorted sets, TTL eviction & atomic Lua rate limits", practiceMode: "api_sandbox", technologyType: "database", prerequisites: ["caching"], careerRelevance: ["Backend Engineer", "System Design"] },
  { slug: "database-design", domainId: "dom-h-databases", title: "Database Design", tagline: "Entity-relationship schemas, foreign key cascades & audit logs", practiceMode: "sql_lab", technologyType: "concept", prerequisites: ["database-fundamentals"], careerRelevance: ["Database Engineer", "Backend Engineer"] },
  { slug: "database-normalization", domainId: "dom-h-databases", title: "Database Normalization", tagline: "1NF, 2NF, 3NF/BCNF decomposition & controlled denormalization", practiceMode: "sql_lab", technologyType: "concept", prerequisites: ["database-design"], careerRelevance: ["Database Engineer", "Backend Engineer"] },
  { slug: "indexing-and-query-optimization", domainId: "dom-h-databases", title: "Indexing and Query Optimization", tagline: "Composite leftmost prefixes, covering indexes & reading query plans", practiceMode: "sql_lab", technologyType: "concept", prerequisites: ["postgresql"], careerRelevance: ["Database Engineer", "Backend Engineer"] },
  { slug: "transactions", domainId: "dom-h-databases", title: "Transactions", tagline: "Atomicity, isolation anomalies (dirty/phantom reads) & idempotency", practiceMode: "sql_lab", technologyType: "concept", prerequisites: ["dbms"], careerRelevance: ["Backend Engineer", "Database Engineer"] },
  { slug: "database-administration", domainId: "dom-h-databases", title: "Database Administration", tagline: "Backups, WAL recovery, vacuum tuning & connection pooling", practiceMode: "interactive_drill", technologyType: "practice_track", difficulty: "advanced", prerequisites: ["postgresql"], aliases: ["dba"], careerRelevance: ["Database Engineer", "SRE"] },
  { slug: "nosql-fundamentals", domainId: "dom-h-databases", title: "NoSQL Fundamentals", tagline: "Document, key-value, wide-column & graph access-pattern modeling", practiceMode: "structured_viva", technologyType: "concept", careerRelevance: ["Backend Engineer", "Data Engineer"] },
  { slug: "data-modelling", domainId: "dom-h-databases", title: "Data Modelling", tagline: "OLTP normalized schemas vs OLAP star/snowflake dimensions", practiceMode: "sql_lab", technologyType: "concept", prerequisites: ["database-design"], aliases: ["data-modeling"], careerRelevance: ["Data Engineer", "Analytics Engineer"] },
];

const DOMAIN_I_SKILLS: CompactSkillTuple[] = [
  { slug: "data-fundamentals", domainId: "dom-i-data-analytics", title: "Data Fundamentals", tagline: "Structured schemas, data quality checks, units & bias awareness", practiceMode: "ml_notebook", technologyType: "concept", difficulty: "beginner", careerRelevance: ["Data Analyst", "Business Analyst"] },
  { slug: "python-for-data", domainId: "dom-i-data-analytics", title: "Python for Data", tagline: "Typed CSV/JSON ingestion, comprehensions & reproducible data cleaning", practiceMode: "code_runner", technologyType: "language", prerequisites: ["python"], legacyRoute: "/student/skills/ai-data?domain=data_analytics&subject=subj_python", hasInteractiveWorkspace: true, careerRelevance: ["Data Analyst", "Data Scientist", "Data Engineer"] },
  { slug: "numpy", domainId: "dom-i-data-analytics", title: "NumPy", tagline: "Contiguous ndarrays, broadcasting, vectorization & numerical stability", practiceMode: "code_runner", technologyType: "library", prerequisites: ["python"], legacyRoute: "/student/skills/explore/numpy", hasInteractiveWorkspace: true, isFeatured: true, aliases: ["numerical-computing"], careerRelevance: ["Data Scientist", "ML Engineer", "Data Analyst"] },
  { slug: "pandas", domainId: "dom-i-data-analytics", title: "Pandas", tagline: ".loc/.iloc indexing, GroupBy aggregations, joins & dirty-data hygiene", practiceMode: "code_runner", technologyType: "library", prerequisites: ["python", "numpy"], legacyRoute: "/student/skills/explore/pandas", hasInteractiveWorkspace: true, isFeatured: true, aliases: ["data-wrangling"], careerRelevance: ["Data Analyst", "Data Scientist", "Analytics Engineer"] },
  { slug: "excel-for-analytics", domainId: "dom-i-data-analytics", title: "Excel for Analytics", tagline: "PivotTables, XLOOKUP, conditional aggregations & cohort spreadsheets", practiceMode: "interactive_drill", technologyType: "tool", difficulty: "beginner", careerRelevance: ["Data Analyst", "Business Analyst"] },
  { slug: "statistics", domainId: "dom-i-data-analytics", title: "Statistics and Probability", tagline: "Distributions, CLT, hypothesis tests, p-values & confidence intervals", practiceMode: "ml_notebook", technologyType: "concept", legacyRoute: "/student/skills/ai-data?domain=data_analytics&subject=subj_stats_ab", hasInteractiveWorkspace: true, aliases: ["probability", "statistics-and-probability"], careerRelevance: ["Data Analyst", "Data Scientist", "Business Analyst"] },
  { slug: "data-analytics", domainId: "dom-i-data-analytics", title: "Data Analytics", tagline: "Translating funnel/revenue metrics into decision-ready insights", practiceMode: "ml_notebook", technologyType: "practice_track", legacyRoute: "/student/skills/ai-data?domain=data_analytics", hasInteractiveWorkspace: true, careerRelevance: ["Data Analyst", "Product Analyst"] },
  { slug: "eda", domainId: "dom-i-data-analytics", title: "Exploratory Data Analysis", tagline: "Missingness profiling, outlier diagnosis, leakage checks & cohort slicing", practiceMode: "ml_notebook", technologyType: "concept", prerequisites: ["pandas"], aliases: ["exploratory-data-analysis"], careerRelevance: ["Data Analyst", "Data Scientist"] },
  { slug: "data-visualization", domainId: "dom-i-data-analytics", title: "Data Visualization", tagline: "Perceptual encodings, dual-axis traps & honest KPI storytelling", practiceMode: "interactive_drill", technologyType: "concept", prerequisites: ["pandas"], careerRelevance: ["Data Analyst", "BI Developer"] },
  { slug: "business-intelligence", domainId: "dom-i-data-analytics", title: "Business Intelligence", tagline: "Semantic metric layers, conformed dimensions & executive dashboards", practiceMode: "interactive_drill", technologyType: "concept", aliases: ["bi"], careerRelevance: ["BI Developer", "Business Analyst"] },
  { slug: "power-bi", domainId: "dom-i-data-analytics", title: "Power BI", tagline: "DAX measures, star-schema relationships & Power Query transforms", practiceMode: "interactive_drill", technologyType: "tool", prerequisites: ["sql", "business-intelligence"], aliases: ["powerbi"], careerRelevance: ["BI Developer", "Data Analyst"] },
  { slug: "tableau", domainId: "dom-i-data-analytics", title: "Tableau", tagline: "LOD expressions, parameters, extract refreshes & visual dashboards", practiceMode: "interactive_drill", technologyType: "tool", prerequisites: ["data-visualization"], careerRelevance: ["BI Developer", "Data Analyst"] },
  { slug: "data-science", domainId: "dom-i-data-analytics", title: "Data Science", tagline: "End-to-end statistical inference, experimentation & predictive modeling", practiceMode: "ml_notebook", technologyType: "practice_track", prerequisites: ["pandas", "statistics", "sql"], legacyRoute: "/student/skills/ai-data?domain=data_analytics", hasInteractiveWorkspace: true, careerRelevance: ["Data Scientist"] },
  { slug: "data-engineering", domainId: "dom-i-data-analytics", title: "Data Engineering", tagline: "Idempotent batch/streaming ingestion, partitioning & quality gates", practiceMode: "architecture_canvas", technologyType: "practice_track", prerequisites: ["python", "sql"], legacyRoute: "/student/skills/ai-data?domain=data_analytics&subject=subj_data_engineering", hasInteractiveWorkspace: true, careerRelevance: ["Data Engineer", "Big Data Engineer"] },
  { slug: "etl-and-elt", domainId: "dom-i-data-analytics", title: "ETL and ELT", tagline: "Incremental watermarks, SCD Type 2, backfill idempotency & schema evolution", practiceMode: "sql_lab", technologyType: "concept", prerequisites: ["sql", "data-engineering"], aliases: ["etl", "elt"], careerRelevance: ["Data Engineer", "Analytics Engineer"] },
  { slug: "data-warehousing", domainId: "dom-i-data-analytics", title: "Data Warehousing", tagline: "Columnar storage, partitioning/clustering & Snowflake/BigQuery economics", practiceMode: "sql_lab", technologyType: "concept", prerequisites: ["data-modelling", "advanced-sql"], careerRelevance: ["Data Engineer", "Analytics Engineer"] },
  { slug: "apache-spark", domainId: "dom-i-data-analytics", title: "Apache Spark", tagline: "Distributed DAGs, shuffle partitions, skew mitigation & PySpark joins", practiceMode: "code_runner", technologyType: "platform", difficulty: "advanced", prerequisites: ["python", "data-engineering"], aliases: ["spark", "pyspark"], careerRelevance: ["Data Engineer", "Big Data Engineer"] },
  { slug: "big-data-fundamentals", domainId: "dom-i-data-analytics", title: "Big Data Fundamentals", tagline: "Distributed storage, Parquet columnar formats, Kafka & batch/stream tradeoffs", practiceMode: "architecture_canvas", technologyType: "concept", prerequisites: ["data-engineering"], careerRelevance: ["Big Data Engineer", "Data Engineer"] },
  { slug: "analytics-engineering", domainId: "dom-i-data-analytics", title: "Analytics Engineering", tagline: "dbt modular SQL DAGs, schema contract tests & versioned metrics", practiceMode: "sql_lab", technologyType: "practice_track", prerequisites: ["advanced-sql", "data-warehousing"], careerRelevance: ["Analytics Engineer", "Data Engineer"] },
  { slug: "data-pipeline-engineering", domainId: "dom-i-data-analytics", title: "Data Pipeline Engineering", tagline: "Orchestration retries, lineage monitoring & dead-letter isolation", practiceMode: "architecture_canvas", technologyType: "concept", prerequisites: ["etl-and-elt"], careerRelevance: ["Data Engineer"] },
  { slug: "ab-testing", domainId: "dom-i-data-analytics", title: "A/B Testing", tagline: "Power calculations, sample ratio mismatch (SRM) checks & peeking prevention", practiceMode: "ml_notebook", technologyType: "concept", prerequisites: ["statistics"], legacyRoute: "/student/skills/ai-data?domain=data_analytics&subject=subj_stats_ab", hasInteractiveWorkspace: true, careerRelevance: ["Data Scientist", "Data Analyst", "Product Analyst"] },
  { slug: "decision-science", domainId: "dom-i-data-analytics", title: "Decision Science", tagline: "Causal uplift framing, ROI metric trees & sensitivity analysis", practiceMode: "interactive_drill", technologyType: "concept", prerequisites: ["ab-testing"], careerRelevance: ["Data Scientist", "Business Analyst"] },
];

const DOMAIN_J_SKILLS: CompactSkillTuple[] = [
  { slug: "ai-fundamentals", domainId: "dom-j-ai-ml", title: "AI Fundamentals", tagline: "Agents, search, representation, ML vs DL vs GenAI boundaries", practiceMode: "ml_notebook", technologyType: "concept", legacyRoute: "/student/skills/ai-data?domain=ai_ml", hasInteractiveWorkspace: true, careerRelevance: ["AI Engineer"] },
  { slug: "mathematics-for-ai", domainId: "dom-j-ai-ml", title: "Mathematics for AI", tagline: "Vectors, partial derivatives, probability & optimization intuition", practiceMode: "interactive_drill", technologyType: "concept", prerequisites: ["numpy"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=ml-11-linear-algebra", hasInteractiveWorkspace: true, careerRelevance: ["Machine Learning Engineer", "AI Engineer"] },
  { slug: "linear-algebra", domainId: "dom-j-ai-ml", title: "Linear Algebra", tagline: "Dot products, eigenvalues/SVD, projections & matrix rank", practiceMode: "interactive_drill", technologyType: "concept", prerequisites: ["numpy"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=ml-11-linear-algebra", hasInteractiveWorkspace: true, careerRelevance: ["ML Engineer", "Data Scientist"] },
  { slug: "calculus-for-ai", domainId: "dom-j-ai-ml", title: "Calculus for AI", tagline: "Gradients, Jacobians, chain rule & convex/non-convex optimization", practiceMode: "interactive_drill", technologyType: "concept", legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=ml-22-calculus-fundamentals", hasInteractiveWorkspace: true, careerRelevance: ["ML Engineer", "Deep Learning Engineer"] },
  { slug: "probability-for-ai", domainId: "dom-j-ai-ml", title: "Probability for AI", tagline: "Bayes theorem, likelihood estimation, entropy & KL divergence", practiceMode: "interactive_drill", technologyType: "concept", legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=ml-16-probability-theory", hasInteractiveWorkspace: true, careerRelevance: ["ML Engineer", "Data Scientist"] },
  { slug: "statistics-for-ai", domainId: "dom-j-ai-ml", title: "Statistics for AI", tagline: "Variance, bias, estimators, cross-validation & statistical calibration", practiceMode: "interactive_drill", technologyType: "concept", legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=ml-20-descriptive-statistics", hasInteractiveWorkspace: true, careerRelevance: ["Data Scientist", "ML Engineer"] },
  { slug: "python-for-ai", domainId: "dom-j-ai-ml", title: "Python for AI", tagline: "Clean typed numerical & model-orchestration Python modules", practiceMode: "code_runner", technologyType: "language", prerequisites: ["python"], legacyRoute: "/student/skills/ai-data?domain=ai_ml", hasInteractiveWorkspace: true, careerRelevance: ["AI Engineer", "ML Engineer"] },
  { slug: "machine-learning", domainId: "dom-j-ai-ml", title: "Machine Learning", tagline: "Supervised/unsupervised algorithms, validation splits & scikit-learn pipelines", practiceMode: "ml_notebook", technologyType: "practice_track", prerequisites: ["python", "pandas", "statistics"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&subject=subj_ml", hasInteractiveWorkspace: true, isFeatured: true, aliases: ["ml", "scikit-learn", "classical-ml"], careerRelevance: ["Machine Learning Engineer", "Data Scientist", "AI Engineer"] },
  { slug: "supervised-learning", domainId: "dom-j-ai-ml", title: "Supervised Learning", tagline: "Labeled training pairs, empirical risk minimization & generalization", practiceMode: "ml_notebook", technologyType: "concept", prerequisites: ["machine-learning"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=ml-05-supervised-learning", hasInteractiveWorkspace: true, careerRelevance: ["ML Engineer"] },
  { slug: "unsupervised-learning", domainId: "dom-j-ai-ml", title: "Unsupervised Learning", tagline: "Latent discovery, clustering quality & density estimation", practiceMode: "ml_notebook", technologyType: "concept", prerequisites: ["machine-learning"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=ml-06-unsupervised-learning", hasInteractiveWorkspace: true, careerRelevance: ["ML Engineer", "Data Scientist"] },
  { slug: "regression", domainId: "dom-j-ai-ml", title: "Regression", tagline: "OLS, Ridge/Lasso L1/L2 penalties, residual diagnostics & RMSE/R²", practiceMode: "ml_notebook", technologyType: "concept", prerequisites: ["supervised-learning"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=ml-01-linear-regression-gradient-descent", hasInteractiveWorkspace: true, careerRelevance: ["Data Scientist", "ML Engineer"] },
  { slug: "classification", domainId: "dom-j-ai-ml", title: "Classification", tagline: "Logistic loss, decision boundaries, imbalanced precision/recall & ROC-AUC", practiceMode: "ml_notebook", technologyType: "concept", prerequisites: ["supervised-learning"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=ml-46-logistic-regression", hasInteractiveWorkspace: true, careerRelevance: ["Data Scientist", "ML Engineer"] },
  { slug: "clustering", domainId: "dom-j-ai-ml", title: "Clustering", tagline: "K-Means inertia, DBSCAN density & silhouette scoring", practiceMode: "ml_notebook", technologyType: "concept", prerequisites: ["unsupervised-learning"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=ml-55-kmeans-clustering", hasInteractiveWorkspace: true, careerRelevance: ["Data Scientist", "ML Engineer"] },
  { slug: "feature-engineering", domainId: "dom-j-ai-ml", title: "Feature Engineering", tagline: "Leakage-free scalers, target encoding & domain interaction features", practiceMode: "ml_notebook", technologyType: "concept", prerequisites: ["pandas"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=ml-32-feature-engineering", hasInteractiveWorkspace: true, careerRelevance: ["ML Engineer", "Data Scientist"] },
  { slug: "model-evaluation", domainId: "dom-j-ai-ml", title: "Model Evaluation", tagline: "Stratified CV, PR-AUC for skewed labels & baseline comparisons", practiceMode: "ml_notebook", technologyType: "concept", prerequisites: ["classification"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=ml-64-classification-metrics", hasInteractiveWorkspace: true, careerRelevance: ["ML Engineer", "Data Scientist"] },
  { slug: "model-optimization", domainId: "dom-j-ai-ml", title: "Model Optimization", tagline: "Bias-variance diagnosis, regularization, Bayesian HPO & early stopping", practiceMode: "ml_notebook", technologyType: "concept", prerequisites: ["model-evaluation"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=ml-71-hyperparameter-tuning", hasInteractiveWorkspace: true, careerRelevance: ["ML Engineer"] },
  { slug: "deep-learning", domainId: "dom-j-ai-ml", title: "Deep Learning", tagline: "Backpropagation, activation dynamics, BatchNorm/LayerNorm & AdamW", practiceMode: "ml_notebook", technologyType: "practice_track", difficulty: "advanced", prerequisites: ["machine-learning", "linear-algebra"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&subject=subj_deep_learning", hasInteractiveWorkspace: true, isFeatured: true, aliases: ["dl"], careerRelevance: ["Deep Learning Engineer", "ML Engineer", "AI Engineer"] },
  { slug: "neural-networks", domainId: "dom-j-ai-ml", title: "Neural Networks", tagline: "Perceptrons, MLPs, chain rule gradients & weight initialization", practiceMode: "ml_notebook", technologyType: "concept", prerequisites: ["deep-learning"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=dl-01-backpropagation-chain-rule", hasInteractiveWorkspace: true, careerRelevance: ["Deep Learning Engineer"] },
  { slug: "cnns", domainId: "dom-j-ai-ml", title: "CNNs", tagline: "Convolutional receptive fields, residual skips & spatial pooling", practiceMode: "ml_notebook", technologyType: "concept", difficulty: "advanced", prerequisites: ["neural-networks"], careerRelevance: ["Computer Vision Engineer", "Deep Learning Engineer"] },
  { slug: "rnns-and-sequence-models", domainId: "dom-j-ai-ml", title: "RNNs and Sequence Models", tagline: "Vanishing gradients, LSTM gating & why attention superseded recurrence", practiceMode: "ml_notebook", technologyType: "concept", difficulty: "advanced", prerequisites: ["neural-networks"], aliases: ["rnns", "lstm"], careerRelevance: ["NLP Engineer", "Deep Learning Engineer"] },
  { slug: "natural-language-processing", domainId: "dom-j-ai-ml", title: "Natural Language Processing", tagline: "Subword tokenization, embeddings, sequence classification & NLI", practiceMode: "ml_notebook", technologyType: "practice_track", difficulty: "advanced", prerequisites: ["deep-learning"], aliases: ["nlp"], careerRelevance: ["NLP Engineer", "Generative AI Engineer"] },
  { slug: "computer-vision", domainId: "dom-j-ai-ml", title: "Computer Vision", tagline: "Detection/segmentation metrics (mAP/IoU), augmentations & ViT backbones", practiceMode: "ml_notebook", technologyType: "practice_track", difficulty: "advanced", prerequisites: ["cnns"], aliases: ["cv"], careerRelevance: ["Computer Vision Engineer"] },
  { slug: "reinforcement-learning", domainId: "dom-j-ai-ml", title: "Reinforcement Learning", tagline: "MDPs, Bellman equations, policy gradients & RLHF alignment", practiceMode: "ml_notebook", technologyType: "concept", difficulty: "advanced", prerequisites: ["probability-for-ai"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=ml-09-reinforcement-learning", hasInteractiveWorkspace: true, aliases: ["rl"], careerRelevance: ["ML Engineer", "AI Engineer"] },
  { slug: "model-interpretability", domainId: "dom-j-ai-ml", title: "Model Interpretability", tagline: "SHAP Shapley attributions, permutation importance & error slice analysis", practiceMode: "ml_notebook", technologyType: "concept", prerequisites: ["model-evaluation"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&topic=ml-79-shap-feature-importance", hasInteractiveWorkspace: true, aliases: ["explainable-ai"], careerRelevance: ["Data Scientist", "ML Engineer"] },
  { slug: "responsible-ai", domainId: "dom-j-ai-ml", title: "Responsible AI", tagline: "Subgroup fairness auditing, privacy leakage & transparent uncertainty", practiceMode: "structured_viva", technologyType: "concept", prerequisites: ["model-evaluation"], careerRelevance: ["ML Engineer", "AI Engineer"] },
  { slug: "pytorch", domainId: "dom-j-ai-ml", title: "PyTorch", tagline: "Autograd tapes, custom Modules, DataLoaders & mixed-precision loops", practiceMode: "code_runner", technologyType: "framework", difficulty: "advanced", prerequisites: ["deep-learning"], careerRelevance: ["Deep Learning Engineer", "ML Engineer", "NLP Engineer"] },
  { slug: "tensorflow", domainId: "dom-j-ai-ml", title: "TensorFlow", tagline: "Keras Functional API, tf.data pipelines & SavedModel deployment", practiceMode: "code_runner", technologyType: "framework", difficulty: "advanced", prerequisites: ["deep-learning"], aliases: ["keras"], careerRelevance: ["ML Engineer", "Deep Learning Engineer"] },
  { slug: "mlops", domainId: "dom-j-ai-ml", title: "MLOps", tagline: "Model registries, drift PSI monitoring, canary deploys & serving APIs", practiceMode: "architecture_canvas", technologyType: "practice_track", difficulty: "advanced", prerequisites: ["machine-learning", "docker"], legacyRoute: "/student/skills/ai-data?domain=ai_ml&subject=subj_mlops", hasInteractiveWorkspace: true, careerRelevance: ["MLOps Engineer", "ML Engineer"] },
];

export const SKILLS_DOMAINS_A_TO_J: SkillDefinition[] = [
  ...DOMAIN_A_SKILLS,
  ...DOMAIN_B_SKILLS,
  ...DOMAIN_C_SKILLS,
  ...DOMAIN_D_SKILLS,
  ...DOMAIN_E_SKILLS,
  ...DOMAIN_F_SKILLS,
  ...DOMAIN_G_SKILLS,
  ...DOMAIN_H_SKILLS,
  ...DOMAIN_I_SKILLS,
  ...DOMAIN_J_SKILLS,
].map(buildSkillDefinition);
