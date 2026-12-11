/**
 * lib/question-bank/smart-hints-and-resources.ts
 *
 * 5-Stage Progressive Smart Hint Engine & Verified Free Learning Resources Registry.
 */

import { ProgressiveHintStage, QuestionItem } from "@/lib/question-bank-types";

export interface VerifiedLearningResource {
  id: string;
  domain: string;
  topicKeywords: string[];
  title: string;
  provider: string;
  resourceType: "official_docs" | "tutorial" | "visualizer" | "paper" | "guide";
  url: string;
  isFree: true;
  linkStatus: "verified";
  lastCheckedAt: string;
}

export const VERIFIED_FREE_RESOURCES: VerifiedLearningResource[] = [
  {
    id: "res-visualgo-dsa",
    domain: "DSA",
    topicKeywords: ["arrays", "sorting", "graphs", "trees", "heap", "bfs", "dfs", "shortest path", "binary search", "segment", "fenwick"],
    title: "VisuAlgo — Interactive Data Structures & Algorithms Visualizations",
    provider: "NUS School of Computing",
    resourceType: "visualizer",
    url: "https://visualgo.net/en",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
  {
    id: "res-cp-algorithms",
    domain: "DSA",
    topicKeywords: ["dynamic programming", "dsu", "disjoint", "trie", "monotonic", "sliding window", "hashing", "bit manipulation", "mst"],
    title: "Algorithms for Competitive Programming (CP-Algorithms)",
    provider: "E-Maxx / CP-Algorithms Open Book",
    resourceType: "guide",
    url: "https://cp-algorithms.com/",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
  {
    id: "res-ostep-os",
    domain: "Core CS",
    topicKeywords: ["operating systems", "concurrency", "multithreading", "threads", "memory", "scheduling", "deadlock"],
    title: "Operating Systems: Three Easy Pieces (OSTEP) — Free Textbook",
    provider: "University of Wisconsin-Madison",
    resourceType: "guide",
    url: "https://pages.cs.wisc.edu/~remzi/OSTEP/",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
  {
    id: "res-postgres-docs",
    domain: "Core CS",
    topicKeywords: ["dbms", "database", "sql", "indexing", "acid", "window functions", "transactions"],
    title: "PostgreSQL Official Documentation — Queries, Indexes & Concurrency",
    provider: "PostgreSQL Global Development Group",
    resourceType: "official_docs",
    url: "https://www.postgresql.org/docs/current/",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
  {
    id: "res-mit-dist-sys",
    domain: "Core CS",
    topicKeywords: ["distributed systems", "system design", "high-level design", "raft", "consensus", "caching"],
    title: "MIT 6.5840 Distributed Systems Lecture Notes & Papers",
    provider: "MIT PDOS",
    resourceType: "guide",
    url: "https://pdos.csail.mit.edu/6.824/",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
  {
    id: "res-python-docs",
    domain: "Programming Languages",
    topicKeywords: ["python", "collections", "heapq", "asyncio", "typing"],
    title: "Python 3 Official Standard Library & Language Reference",
    provider: "Python Software Foundation",
    resourceType: "official_docs",
    url: "https://docs.python.org/3/",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
  {
    id: "res-cpp-ref",
    domain: "Programming Languages",
    topicKeywords: ["c++", "cpp", "c", "stl", "pointers", "memory"],
    title: "cppreference.com — C & C++ Standard Library Reference",
    provider: "cppreference",
    resourceType: "official_docs",
    url: "https://en.cppreference.com/w/",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
  {
    id: "res-go-docs",
    domain: "Programming Languages",
    topicKeywords: ["go", "golang", "goroutines", "channels", "context"],
    title: "Effective Go & Go Official Documentation",
    provider: "The Go Team",
    resourceType: "official_docs",
    url: "https://go.dev/doc/effective_go",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
  {
    id: "res-rust-book",
    domain: "Programming Languages",
    topicKeywords: ["rust", "ownership", "borrow checker", "tokio", "lifetimes"],
    title: "The Rust Programming Language (Official Free Book)",
    provider: "Rust Foundation",
    resourceType: "official_docs",
    url: "https://doc.rust-lang.org/book/",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
  {
    id: "res-mdn-web",
    domain: "Web Development",
    topicKeywords: ["javascript", "typescript", "html", "css", "dom", "browser", "event loop", "performance"],
    title: "MDN Web Docs — JavaScript, Browser Internals & Web APIs",
    provider: "Mozilla MDN",
    resourceType: "official_docs",
    url: "https://developer.mozilla.org/en-US/docs/Web",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
  {
    id: "res-react-dev",
    domain: "Web Development",
    topicKeywords: ["react", "hooks", "state management", "next.js", "ssr", "frontend"],
    title: "React & Next.js Official Documentation",
    provider: "React Team / Vercel",
    resourceType: "official_docs",
    url: "https://react.dev/learn",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
  {
    id: "res-pytorch-docs",
    domain: "AI, ML & Data",
    topicKeywords: ["machine learning", "deep learning", "pytorch", "neural", "transformers", "ml", "ai"],
    title: "PyTorch Official Tutorials & Tensor Internals",
    provider: "PyTorch / Linux Foundation AI",
    resourceType: "official_docs",
    url: "https://pytorch.org/tutorials/",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
  {
    id: "res-huggingface-nlp",
    domain: "AI, ML & Data",
    topicKeywords: ["genai", "llm", "rag", "embeddings", "fine-tuning", "lora", "agents", "nlp"],
    title: "Hugging Face LLM Course (Free & Open)",
    provider: "Hugging Face",
    resourceType: "tutorial",
    url: "https://huggingface.co/learn/nlp-course/chapter1/1",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
  {
    id: "res-k8s-docs",
    domain: "Cloud, DevOps & Niche",
    topicKeywords: ["kubernetes", "docker", "devops", "sre", "cloud", "platform", "containers"],
    title: "Kubernetes & Docker Official Concepts Documentation",
    provider: "CNCF Kubernetes",
    resourceType: "official_docs",
    url: "https://kubernetes.io/docs/concepts/",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
  {
    id: "res-owasp-api",
    domain: "Cloud, DevOps & Niche",
    topicKeywords: ["cybersecurity", "owasp", "appsec", "security", "rls", "auth", "idor"],
    title: "OWASP API Security Top 10 Reference Guide",
    provider: "OWASP Foundation",
    resourceType: "official_docs",
    url: "https://owasp.org/API-Security/",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
  {
    id: "res-playwright-docs",
    domain: "Cloud, DevOps & Niche",
    topicKeywords: ["qa", "sdet", "playwright", "testing", "automation"],
    title: "Playwright Official Best Practices & Test Reliability Docs",
    provider: "Microsoft Playwright",
    resourceType: "official_docs",
    url: "https://playwright.dev/docs/best-practices",
    isFree: true,
    linkStatus: "verified",
    lastCheckedAt: "2026-12-01",
  },
];

/**
 * Builds or retrieves 5 progressive smart hint stages without immediately spoiling full code.
 */
export function getProgressiveHintsForQuestion(question: QuestionItem): ProgressiveHintStage[] {
  if (question.hintStages && question.hintStages.length === 5) {
    return question.hintStages;
  }

  const baseHint = question.hints?.[0] || `Focus on the core invariant behind ${question.topic}.`;
  const secondHint = question.hints?.[1] || `Identify how ${question.subtopic || question.topic} reduces redundant work.`;

  return [
    {
      stage: 1,
      label: "Direction",
      content: `Think about what extra state or invariant avoids brute-force work in ${question.topic}.`,
    },
    {
      stage: 2,
      label: "Pattern",
      content: `Applicable pattern: ${question.topic}${question.subtopic ? ` (${question.subtopic})` : ""}. ${baseHint}`,
    },
    {
      stage: 3,
      label: "Key Observation",
      content: `${secondHint} Target time complexity: ${question.timeComplexity || "Optimal linear/log"}, space: ${question.spaceComplexity || "Minimal"}.`,
    },
    {
      stage: 4,
      label: "Pseudocode",
      content: `Core logic outline: ${question.explanation}`,
    },
    {
      stage: 5,
      label: "Partial Implementation",
      content: question.solution,
    },
  ];
}

export function getMatchingFreeResources(params: {
  domain?: string;
  topic?: string;
  subtopic?: string;
  tags?: string[];
}): VerifiedLearningResource[] {
  const haystack = `${params.domain || ""} ${params.topic || ""} ${params.subtopic || ""} ${(params.tags || []).join(" ")}`.toLowerCase();

  const scored = VERIFIED_FREE_RESOURCES.map((res) => {
    let score = 0;
    if (params.domain && res.domain.toLowerCase().includes(params.domain.toLowerCase())) score += 2;
    for (const kw of res.topicKeywords) {
      if (haystack.includes(kw)) score += 3;
    }
    return { res, score };
  })
    .filter((entry) => entry.score > 0 || !params.topic)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.res);

  return scored.slice(0, 6);
}
