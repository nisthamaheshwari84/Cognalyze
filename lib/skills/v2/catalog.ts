/**
 * lib/skills/v2/catalog.ts
 *
 * Unified Cognalyze Skill Practice v2 Taxonomy:
 * - 20 Canonical Domains (DOMAIN A - DOMAIN T)
 * - Complete Canonical Skill Registry (Domains A..T)
 * - Multi-Facet Search, Alias Normalization & Prerequisite DAG Validation
 */

import { SkillDefinition, SkillDomainDefinition } from "./types";
import { SKILLS_DOMAINS_A_TO_J } from "./catalog-domains-a-j";
import { SKILLS_DOMAINS_K_TO_T } from "./catalog-domains-k-t";

export const V2_DOMAINS: SkillDomainDefinition[] = [
  {
    id: "dom-a-programming",
    code: "DOMAIN A",
    slug: "programming-languages-foundations",
    title: "Programming Languages and Foundations",
    subtitle: "C, C++, Java, Python, JS/TS, Go, Rust, Kotlin, Swift, PHP, C#, Dart & OOP",
    description: "Build fluency in core programming languages, memory models, OOP, functional paradigms, and foundational data structures.",
    accentColor: "#356AE6",
    iconName: "Code2",
    sortOrder: 1,
    featuredRoute: "/student/skills/domain/programming-languages-foundations",
  },
  {
    id: "dom-b-dsa",
    code: "DOMAIN B",
    slug: "dsa",
    title: "DSA and Problem Solving",
    subtitle: "455-problem progression, Arrays, Trees, Graphs, Dynamic Programming & Patterns",
    description: "Preserved interactive algorithmic workspace covering all 455 curated DSA problems, patterns, and interview rounds.",
    accentColor: "#2563EB",
    iconName: "Binary",
    sortOrder: 2,
    featuredRoute: "/student/skills/dsa",
  },
  {
    id: "dom-c-cs-core",
    code: "DOMAIN C",
    slug: "computer-science-fundamentals",
    title: "Computer Science Fundamentals",
    subtitle: "Operating Systems, DBMS, Computer Networks, Architecture, Compilers & Linux",
    description: "Preserved core computer systems mastery across OS, DBMS, Networking, Concurrency, and Architecture.",
    accentColor: "#0F766E",
    iconName: "Cpu",
    sortOrder: 3,
    featuredRoute: "/student/skills/cs-interview",
  },
  {
    id: "dom-d-frontend",
    code: "DOMAIN D",
    slug: "frontend-engineering",
    title: "Frontend Engineering",
    subtitle: "HTML, CSS, JS/TS, React.js, Next.js, Gatsby, Angular, Vue, Accessibility & UI",
    description: "Interactive UI engineering across components, static/SSR rendering, browser APIs, accessibility, and Web Vitals.",
    accentColor: "#7C3AED",
    iconName: "Layout",
    sortOrder: 4,
    featuredRoute: "/student/skills/domain/frontend-engineering",
  },
  {
    id: "dom-e-backend",
    code: "DOMAIN E",
    slug: "backend-engineering",
    title: "Backend and API Engineering",
    subtitle: "Node.js, Express, Django, FastAPI, Spring Boot, .NET, Go, REST, GraphQL & Auth",
    description: "Architect reliable APIs, authentication/authorization boundaries, microservices, messaging, and backend tests.",
    accentColor: "#1D4ED8",
    iconName: "Server",
    sortOrder: 5,
    featuredRoute: "/student/skills/domain/backend-engineering",
  },
  {
    id: "dom-f-fullstack",
    code: "DOMAIN F",
    slug: "full-stack-development",
    title: "Full-Stack Development",
    subtitle: "MERN, PERN, Java Full Stack, Python Full Stack, Next.js Full Stack & Deployments",
    description: "Connect type-safe UIs, backend services, auth systems, E2E testing, and production deployments.",
    accentColor: "#4F46E5",
    iconName: "Layers",
    sortOrder: 6,
    featuredRoute: "/student/skills/domain/full-stack-development",
  },
  {
    id: "dom-g-system-design",
    code: "DOMAIN G",
    slug: "system-design",
    title: "System Design and Software Architecture",
    subtitle: "LLD, HLD, Design Patterns, Caching, Sharding, Replication & Reliability",
    description: "Preserved interactive System Design canvas, scaling calculations, fault tolerance, and architecture case studies.",
    accentColor: "#0369A1",
    iconName: "Network",
    sortOrder: 7,
    featuredRoute: "/student/skills/system-design",
  },
  {
    id: "dom-h-databases",
    code: "DOMAIN H",
    slug: "databases-sql",
    title: "Databases and SQL",
    subtitle: "SQL, Advanced SQL, PostgreSQL, MySQL, SQLite, MongoDB, Redis & Optimization",
    description: "Hands-on SQLite/PostgreSQL querying, schema normalization, indexing plans, transactions, and NoSQL access modeling.",
    accentColor: "#0E7490",
    iconName: "Database",
    sortOrder: 8,
    featuredRoute: "/student/skills/domain/databases-sql",
  },
  {
    id: "dom-i-data-analytics",
    code: "DOMAIN I",
    slug: "data-and-analytics",
    title: "Data and Analytics",
    subtitle: "NumPy, Pandas, Statistics, BI (Power BI/Tableau), Data Science, Spark & A/B Tests",
    description: "Independent Data & Analytics domain spanning tabular manipulation, experimentation, BI dashboards, and pipelines.",
    accentColor: "#0D9488",
    iconName: "BarChart3",
    sortOrder: 9,
    featuredRoute: "/student/skills/ai-data?domain=data_analytics",
  },
  {
    id: "dom-j-ai-ml",
    code: "DOMAIN J",
    slug: "ai-and-machine-learning",
    title: "AI and Machine Learning",
    subtitle: "Math for AI, Supervised/Unsupervised ML, Deep Learning, PyTorch, TensorFlow & MLOps",
    description: "Independent AI & ML domain covering classical models, neural networks, NLP, computer vision, and MLOps.",
    accentColor: "#6D28D9",
    iconName: "BrainCircuit",
    sortOrder: 10,
    featuredRoute: "/student/skills/ai-data?domain=ai_ml",
  },
  {
    id: "dom-k-genai",
    code: "DOMAIN K",
    slug: "genai-and-ai-engineering",
    title: "Generative AI and AI Engineering",
    subtitle: "LLMs, Transformers, Prompting, Embeddings, RAG, Hybrid Retrieval, Agents & LLMOps",
    description: "Independent Generative AI engineering domain for grounded LLM workflows, vector search, tool agents, and evals.",
    accentColor: "#9333EA",
    iconName: "Sparkles",
    sortOrder: 11,
    featuredRoute: "/student/skills/ai-data?domain=genai_ai_engineering",
  },
  {
    id: "dom-l-cloud-devops",
    code: "DOMAIN L",
    slug: "cloud-devops-platform",
    title: "Cloud, DevOps and Platform Engineering",
    subtitle: "Linux, Shell, Git/GitHub, AWS, Azure, GCP, Docker, Kubernetes, CI/CD & Terraform",
    description: "Operate cloud infrastructure, containers, orchestration, Infrastructure as Code, SRE SLOs, and telemetry.",
    accentColor: "#0284C7",
    iconName: "Cloud",
    sortOrder: 12,
    featuredRoute: "/student/skills/domain/cloud-devops-platform",
  },
  {
    id: "dom-m-security",
    code: "DOMAIN M",
    slug: "cybersecurity-appsec",
    title: "Cybersecurity and Application Security",
    subtitle: "Network/Web/AppSec, Cryptography, OWASP Top 10, DevSecOps & Threat Modelling",
    description: "Authorized defensive security, auth/RBAC isolation, vulnerability triage, and threat-modeled architecture.",
    accentColor: "#DC2626",
    iconName: "ShieldCheck",
    sortOrder: 13,
    featuredRoute: "/student/skills/domain/cybersecurity-appsec",
  },
  {
    id: "dom-n-testing",
    code: "DOMAIN N",
    slug: "software-testing-qa",
    title: "Software Testing and Quality Engineering",
    subtitle: "Unit, Integration, API Testing, Selenium, Playwright, Cypress, Load Testing & SDET",
    description: "Verify application contracts deterministically across unit suites, E2E browsers, performance baselines, and CI gates.",
    accentColor: "#059669",
    iconName: "FlaskConical",
    sortOrder: 14,
    featuredRoute: "/student/skills/domain/software-testing-qa",
  },
  {
    id: "dom-o-mobile",
    code: "DOMAIN O",
    slug: "mobile-development",
    title: "Mobile Development",
    subtitle: "Android (Kotlin), iOS (Swift), Flutter (Dart), React Native & Mobile Architecture",
    description: "Build resilient mobile interfaces, offline-sync data flows, and smooth 60fps cross-platform/native experiences.",
    accentColor: "#D97706",
    iconName: "Smartphone",
    sortOrder: 15,
    featuredRoute: "/student/skills/domain/mobile-development",
  },
  {
    id: "dom-p-specialized",
    code: "DOMAIN P",
    slug: "specialized-engineering",
    title: "Specialized Engineering",
    subtitle: "Embedded Systems, Firmware, IoT, Robotics, Blockchain, Game Dev, AR/VR, CUDA & HPC",
    description: "Hardware-adjacent, spatial, decentralized, and compute-intensive specialized engineering tracks.",
    accentColor: "#B45309",
    iconName: "Cpu",
    sortOrder: 16,
    featuredRoute: "/student/skills/domain/specialized-engineering",
  },
  {
    id: "dom-q-comprehension",
    code: "DOMAIN Q",
    slug: "code-comprehension",
    title: "Code Comprehension and Debugging",
    subtitle: "Code Reading, Tracing, Output Prediction, Multi-File Debugging, PR Review & Refactoring",
    description: "Preserved 5-stage engineering literacy workspace: read unfamiliar repos, trace execution, and fix failing tests.",
    accentColor: "#4338CA",
    iconName: "Bug",
    sortOrder: 17,
    featuredRoute: "/student/skills/code-comprehension",
  },
  {
    id: "dom-r-career",
    code: "DOMAIN R",
    slug: "career-and-interview-readiness",
    title: "Career and Interview Readiness",
    subtitle: "Aptitude & Reasoning, Spoken English, Behavioral/HR, GD, Project Defense & GSoC",
    description: "Preserved placement, communication, quantitative speed, STAR behavioral, and open-source launch tracks.",
    accentColor: "#162A43",
    iconName: "Briefcase",
    sortOrder: 18,
    featuredRoute: "/student/skills/domain/career-and-interview-readiness",
  },
  {
    id: "dom-s-se-practice",
    code: "DOMAIN S",
    slug: "software-engineering-practice",
    title: "Software Engineering Practice",
    subtitle: "Git Workflows, GitHub Collaboration, ADRs, Open Source, Production Readiness",
    description: "Team workflows, code review habits, technical documentation, and shipping maintainable software.",
    accentColor: "#334155",
    iconName: "GitBranch",
    sortOrder: 19,
    featuredRoute: "/student/skills/domain/software-engineering-practice",
  },
  {
    id: "dom-t-product",
    code: "DOMAIN T",
    slug: "product-and-technical-business",
    title: "Product and Technical Business",
    subtitle: "Technical PM, Product Analytics, Business Analysis, Solutions Engineering & DevRel",
    description: "Bridge engineering tradeoffs with measurable product metrics, solutions consulting, and developer advocacy.",
    accentColor: "#7E22CE",
    iconName: "Compass",
    sortOrder: 20,
    featuredRoute: "/student/skills/domain/product-and-technical-business",
  },
];

export const V2_SKILLS: SkillDefinition[] = [
  ...SKILLS_DOMAINS_A_TO_J,
  ...SKILLS_DOMAINS_K_TO_T,
];

// Domain slug backward-compatibility aliases + Skill aliases
const EXTRA_DOMAIN_ALIASES: Record<string, string> = {
  "programming-foundations": "programming-languages-foundations",
  "cs-core": "computer-science-fundamentals",
  "fullstack-engineering": "full-stack-development",
  "data-analytics": "data-and-analytics",
  "ai-ml": "ai-and-machine-learning",
  "genai-ai-engineering": "genai-and-ai-engineering",
  "cloud-devops": "cloud-devops-platform",
  "cybersecurity": "cybersecurity-appsec",
  "specialized-tracks": "specialized-engineering",
  "career-readiness": "career-and-interview-readiness",
};

const EXTRA_SKILL_ALIASES: Record<string, string> = {
  "programming": "programming-fundamentals",
  "scikit-learn": "machine-learning",
  "neural-nets": "neural-networks",
  "probability": "statistics",
  "distributed": "distributed-systems",
  "linux-shell": "linux",
  "concurrency-fundamentals": "concurrency",
  "auth-authorization": "authorization",
  "secrets-management": "secure-coding",
  "testing": "unit-testing",
  "qa-testing": "automation-testing",
  "spoken-english": "spoken-english",
  "communication": "spoken-english",
  "behavioral": "behavioral-hr",
  "aptitude": "aptitude-reasoning",
  "cicd": "cicd",
  "github-actions": "cicd",
  "web-vitals": "frontend-performance",
  "rag": "rag-architecture",
  "vector-db": "vector-databases",
  "sdet": "sdet-preparation",
};

export function resolveSkillSlug(inputSlug: string): string {
  const clean = (inputSlug || "").trim().toLowerCase();
  if (!clean) return "";
  const direct = V2_SKILLS.find((s) => s.slug === clean || s.id === clean);
  if (direct) return direct.slug;

  const byAlias = V2_SKILLS.find((s) => s.aliases.some((a) => a.toLowerCase() === clean));
  if (byAlias) return byAlias.slug;

  return EXTRA_SKILL_ALIASES[clean] || clean;
}

export function getSkillBySlug(slugOrAlias: string): SkillDefinition | undefined {
  const resolved = resolveSkillSlug(slugOrAlias);
  return V2_SKILLS.find((s) => s.slug === resolved);
}

export function getDomainBySlug(domainSlug: string): SkillDomainDefinition | undefined {
  const clean = (domainSlug || "").trim().toLowerCase();
  const mapped = EXTRA_DOMAIN_ALIASES[clean] || clean;
  return V2_DOMAINS.find((d) => d.slug === mapped || d.id === mapped);
}

export function getSkillsByDomainSlug(domainSlug: string): SkillDefinition[] {
  const dom = getDomainBySlug(domainSlug);
  if (!dom) return [];
  return V2_SKILLS.filter((s) => s.domainId === dom.id);
}

export interface CatalogFilterOptions {
  query?: string;
  domainSlug?: string;
  level?: string;
  technologyType?: string;
  career?: string;
  availability?: string;
}

export function searchSkillsAndDomains(
  queryOrOptions: string | CatalogFilterOptions
): {
  domains: SkillDomainDefinition[];
  skills: SkillDefinition[];
} {
  const opts: CatalogFilterOptions =
    typeof queryOrOptions === "string" ? { query: queryOrOptions } : queryOrOptions || {};
  const q = (opts.query || "").trim().toLowerCase();

  const domains = V2_DOMAINS.filter(
    (d) =>
      !q ||
      d.title.toLowerCase().includes(q) ||
      d.subtitle.toLowerCase().includes(q) ||
      d.description.toLowerCase().includes(q) ||
      d.code.toLowerCase().includes(q)
  );

  let skills = V2_SKILLS;
  if (opts.domainSlug && opts.domainSlug !== "all") {
    const dom = getDomainBySlug(opts.domainSlug);
    if (dom) {
      skills = skills.filter((s) => s.domainId === dom.id);
    }
  }
  if (opts.level && opts.level !== "all") {
    skills = skills.filter((s) => s.difficulty === opts.level);
  }
  if (opts.technologyType && opts.technologyType !== "all") {
    skills = skills.filter((s) => s.technologyType === opts.technologyType);
  }
  if (opts.career && opts.career !== "all") {
    const cr = opts.career.toLowerCase();
    skills = skills.filter((s) => s.careerRelevance.some((r) => r.toLowerCase().includes(cr)));
  }
  if (opts.availability && opts.availability !== "all") {
    skills = skills.filter((s) => (s.availabilityStatus || "Planned") === opts.availability);
  }

  if (q) {
    skills = skills.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        s.tagline.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.aliases.some((a) => a.toLowerCase().includes(q)) ||
        s.careerRelevance.some((c) => c.toLowerCase().includes(q))
    );
  }

  return { domains, skills };
}

/**
 * Verifies the prerequisite graph has zero circular dependencies (strict DAG)
 * and every referenced prerequisite resolves to a known canonical skill.
 */
export function validateSkillDagNoCycles(): { valid: boolean; cycle?: string[]; missingPrereq?: string } {
  const state = new Map<string, 0 | 1 | 2>();
  const slugToSkill = new Map(V2_SKILLS.map((s) => [s.slug, s]));

  for (const s of V2_SKILLS) {
    for (const p of s.prerequisites) {
      const resolved = resolveSkillSlug(p);
      if (!slugToSkill.has(resolved)) {
        return { valid: false, missingPrereq: `${s.slug} -> ${p}` };
      }
    }
  }

  function dfs(slug: string, trail: string[]): string[] | null {
    const cur = state.get(slug) || 0;
    if (cur === 1) return [...trail, slug];
    if (cur === 2) return null;

    state.set(slug, 1);
    const skill = slugToSkill.get(slug);
    if (skill) {
      for (const prereq of skill.prerequisites) {
        const res = dfs(resolveSkillSlug(prereq), [...trail, slug]);
        if (res) return res;
      }
    }
    state.set(slug, 2);
    return null;
  }

  for (const s of V2_SKILLS) {
    const cycle = dfs(s.slug, []);
    if (cycle) {
      return { valid: false, cycle };
    }
  }
  return { valid: true };
}
