/**
 * lib/resume/intelligence/role-frameworks.ts
 * COGNALYZE — DOMAIN-SPECIFIC ROLE COMPETENCY FRAMEWORKS
 *
 * Covers Engineering, Data/AI, DevOps/Cloud, Security, Product, Business, Finance,
 * Marketing, and Consulting without forcing a single universal rubric on unrelated careers.
 */

import { AudienceMode } from "./types";

export interface RoleFrameworkDefinition {
  id: string;
  label: string;
  aliases: string[];
  domain: "engineering" | "data_ai" | "infra_sec" | "product_business" | "finance_consulting";
  essential_competencies: string[];
  important_competencies: string[];
  optional_competencies: string[];
  expected_evidence: {
    student_fresher: string[];
    experienced_pro: string[];
  };
  interview_focus_topics: string[];
}

export const ROLE_FRAMEWORKS: RoleFrameworkDefinition[] = [
  {
    id: "software_development",
    label: "Software Development / Engineering",
    aliases: ["software engineer", "sde", "software developer", "swe", "application developer", "backend", "fullstack"],
    domain: "engineering",
    essential_competencies: ["Data Structures & Algorithms", "Programming Language Mastery", "Git", "APIs & Backend Logic", "Databases & SQL"],
    important_competencies: ["Automated Testing", "Debugging & Observability", "System Design", "Linux", "Docker"],
    optional_competencies: ["Kubernetes", "CI/CD", "Redis", "TypeScript", "GraphQL"],
    expected_evidence: {
      student_fresher: ["Working end-to-end project repo with clean architecture", "DSA/problem-solving or hackathon builds", "Database or API integration proof"],
      experienced_pro: ["Production system ownership & scalability trade-offs", "Cross-service reliability, testing & latency/incident engineering", "Code review & technical mentorship impact"],
    },
    interview_focus_topics: ["Concurrency & state consistency", "Database indexing & query optimization", "API fault tolerance & error handling"],
  },
  {
    id: "frontend_engineering",
    label: "Frontend Engineering",
    aliases: ["frontend", "front-end", "ui engineer", "react developer", "next.js developer", "web developer"],
    domain: "engineering",
    essential_competencies: ["JavaScript", "TypeScript", "React", "HTML/CSS", "State Management", "API Integration"],
    important_competencies: ["Next.js", "Accessibility (a11y)", "Performance Optimization", "Testing (Vitest/Jest/Playwright)", "Responsive Design"],
    optional_competencies: ["Design Systems", "WebSockets", "GraphQL", "TailwindCSS"],
    expected_evidence: {
      student_fresher: ["Interactive deployed web app with accessible components", "Clean component state management & async error states"],
      experienced_pro: ["Bundle size & Core Web Vitals optimization", "Reusable design-system ownership & end-to-end test automation"],
    },
    interview_focus_topics: ["Rendering lifecycle & memoization", "Async race conditions & caching", "Accessibility & responsive layout fidelity"],
  },
  {
    id: "backend_engineering",
    label: "Backend Engineering",
    aliases: ["backend", "back-end", "api engineer", "server engineer", "distributed systems"],
    domain: "engineering",
    essential_competencies: ["REST/RPC APIs", "PostgreSQL / SQL", "Authentication & Security", "Server Runtime (Python/Node/Go/Java)", "Data Modeling"],
    important_competencies: ["Caching (Redis)", "Message Queues", "Docker", "Automated Testing", "Concurrency Control"],
    optional_competencies: ["Kubernetes", "Kafka", "gRPC", "Microservices", "Telemetry"],
    expected_evidence: {
      student_fresher: ["Authenticated multi-endpoint API service with database persistence & tests", "Handling edge cases & validation"],
      experienced_pro: ["High-throughput transaction design, idempotency & queue backpressure", "Zero-downtime migrations & SLO monitoring"],
    },
    interview_focus_topics: ["Database transactions & locking", "Rate limiting & idempotency", "Distributed failure recovery"],
  },
  {
    id: "fullstack_development",
    label: "Full Stack Development",
    aliases: ["full stack", "fullstack", "full-stack", "product engineer"],
    domain: "engineering",
    essential_competencies: ["React / Frontend", "Backend APIs", "TypeScript / JavaScript", "SQL / PostgreSQL", "Auth & Deployment"],
    important_competencies: ["Next.js", "Node.js", "Docker", "Automated Testing", "Git"],
    optional_competencies: ["Redis", "AWS", "CI/CD", "TailwindCSS"],
    expected_evidence: {
      student_fresher: ["Deployed full-stack app linking UI workflows, backend auth, and database persistence"],
      experienced_pro: ["End-to-end feature ownership from schema design through production telemetry & CI/CD"],
    },
    interview_focus_topics: ["End-to-end auth boundaries", "SSR/CSR hydration & caching", "API schema contracts & validation"],
  },
  {
    id: "data_analytics",
    label: "Data Analytics / Business Intelligence",
    aliases: ["data analyst", "business analyst", "bi analyst", "product analyst", "analytics"],
    domain: "data_ai",
    essential_competencies: ["SQL", "Excel / Spreadsheets", "Data Cleaning & Wrangling", "Data Visualization (Power BI / Tableau)", "Descriptive Statistics"],
    important_competencies: ["Python (Pandas)", "A/B Testing", "Dashboard Storytelling", "KPI Definition", "ETL"],
    optional_competencies: ["dbt", "BigQuery", "Looker", "Forecasting"],
    expected_evidence: {
      student_fresher: ["Reproducible analysis notebook or dashboard on real messy dataset with decision recommendations"],
      experienced_pro: ["Self-serve BI governance, experimentation frameworks, and stakeholder decision influence"],
    },
    interview_focus_topics: ["Window functions & funnel SQL", "Metric pitfalls & Simpson's paradox", "Experimentation sanity checks"],
  },
  {
    id: "data_science",
    label: "Data Science",
    aliases: ["data scientist", "applied scientist", "decision scientist"],
    domain: "data_ai",
    essential_competencies: ["Python", "Statistics & Probability", "SQL", "Machine Learning", "Exploratory Data Analysis", "Pandas / NumPy"],
    important_competencies: ["Scikit-learn", "Feature Engineering", "Hypothesis Testing", "Model Evaluation Metrics", "Data Visualization"],
    optional_competencies: ["PyTorch", "Causal Inference", "Spark", "MLflow"],
    expected_evidence: {
      student_fresher: ["End-to-end modeling project with leak-free validation splits, baseline comparisons, and error analysis"],
      experienced_pro: ["Production experimentation/causal models driving measurable business KPIs with drift monitoring"],
    },
    interview_focus_topics: ["Bias-variance & leakage prevention", "Precision/recall/calibration trade-offs", "Statistical significance & power"],
  },
  {
    id: "ai_ml_genai",
    label: "AI / Machine Learning / Generative AI Engineering",
    aliases: ["ai engineer", "machine learning", "ml engineer", "generative ai", "genai", "llm", "nlp", "computer vision", "mlops"],
    domain: "data_ai",
    essential_competencies: ["Python", "Machine Learning", "Deep Learning / PyTorch", "Model Evaluation", "API Serving"],
    important_competencies: ["LLMs / RAG", "Embeddings & Vector Search", "Prompt Safety & Guardrails", "Docker", "SQL", "FastAPI"],
    optional_competencies: ["Fine-tuning (LoRA)", "Evaluation Harnesses", "Kubernetes", "CUDA", "vLLM"],
    expected_evidence: {
      student_fresher: ["Working ML/LLM application with reproducible evaluation metrics, failure-case analysis, and clean codebase"],
      experienced_pro: ["Production inference latency/cost optimization, automated eval pipelines, and retrieval/training rigor"],
    },
    interview_focus_topics: ["RAG chunking, grounding & hallucination evaluation", "Loss functions & optimization stability", "Serving latency vs throughput trade-offs"],
  },
  {
    id: "devops_cloud",
    label: "DevOps / Cloud / SRE Engineering",
    aliases: ["devops", "cloud engineer", "sre", "site reliability", "platform engineer", "infrastructure"],
    domain: "infra_sec",
    essential_competencies: ["Linux", "Docker", "CI/CD Pipelines", "Cloud Platform (AWS/GCP/Azure)", "Networking & DNS"],
    important_competencies: ["Kubernetes", "Terraform / IaC", "Monitoring & Logging", "Security Hardening", "Scripting (Bash/Python)"],
    optional_competencies: ["Prometheus/Grafana", "Helm", "ArgoCD", "Service Mesh"],
    expected_evidence: {
      student_fresher: ["Containerized multi-service deployment with reproducible IaC or automated CI workflow"],
      experienced_pro: ["Multi-region resilience, incident postmortems, SLO error budgets, and automated cost/security controls"],
    },
    interview_focus_topics: ["Container isolation & pod scheduling", "Zero-downtime blue/green & canary rollouts", "Incident triage & observability signals"],
  },
  {
    id: "cybersecurity",
    label: "Cybersecurity Engineering",
    aliases: ["security engineer", "cybersecurity", "appsec", "soc analyst", "infosec", "penetration"],
    domain: "infra_sec",
    essential_competencies: ["Authentication & Authorization", "OWASP Top 10", "Networking & TLS", "Linux Security", "Vulnerability Assessment"],
    important_competencies: ["Secure Coding & Threat Modeling", "IAM & RBAC", "SIEM / Log Analysis", "Cryptography", "Cloud Security"],
    optional_competencies: ["Burp Suite", "CI Security Scanning", "Incident Response", "Compliance"],
    expected_evidence: {
      student_fresher: ["Documented security audit, CTF/lab writeups, or secure-by-design implementation with remediation tests"],
      experienced_pro: ["Threat modeling across distributed architectures, automated SAST/DAST gates, and incident containment"],
    },
    interview_focus_topics: ["IDOR, SSRF & injection mitigation", "JWT/OAuth token lifecycle threats", "Least-privilege cloud IAM design"],
  },
  {
    id: "product_management",
    label: "Product Management",
    aliases: ["product manager", "apm", "associate product manager", "product owner"],
    domain: "product_business",
    essential_competencies: ["User Research & Problem Discovery", "Prioritization Frameworks", "Metrics & Funnel Analytics", "PRDs & Roadmapping", "Cross-functional Execution"],
    important_competencies: ["SQL / Experimentation", "UX Wireframing", "Go-To-Market", "Competitive Analysis", "Technical Literacy"],
    optional_competencies: ["AI Product Strategy", "Pricing Strategy", "B2B Enterprise Discovery"],
    expected_evidence: {
      student_fresher: ["Shipped campus/hackathon product with user interviews, retention/adoption analysis, and teardown PRDs"],
      experienced_pro: ["Roadmap ownership tied to verified north-star metric shifts and complex cross-team launches"],
    },
    interview_focus_topics: ["Root-cause metric drops", "Prioritizing conflicting stakeholder requests", "Experiment design & guardrail metrics"],
  },
  {
    id: "finance_consulting_marketing",
    label: "Finance, Marketing & Consulting",
    aliases: ["finance", "financial analyst", "investment", "marketing", "growth", "consulting", "strategy", "management"],
    domain: "finance_consulting",
    essential_competencies: ["Structured Problem Solving", "Quantitative Modeling", "Stakeholder Communication", "Domain Fundamentals", "Market / Financial Analysis"],
    important_competencies: ["Excel / Modeling", "SQL or Analytics Tools", "Campaign / Case Execution", "Executive Presentations"],
    optional_competencies: ["Python Automation", "CRM / Attribution Tools", "Valuation"],
    expected_evidence: {
      student_fresher: ["Case competition writeups, financial/market models, or audited campus growth initiatives"],
      experienced_pro: ["Verified P&L/pipeline attribution, client engagement leadership, and strategic transformation delivery"],
    },
    interview_focus_topics: ["Structured case decomposition", "Unit economics & sensitivity assumptions", "Attribution vs incrementality"],
  },
];

export function resolveRoleFramework(targetRole: string, jdText = ""): {
  framework: RoleFrameworkDefinition;
  matchedBy: "role_alias" | "jd_inference" | "default_engineering";
} {
  const roleLower = (targetRole || "").toLowerCase().trim();
  for (const fw of ROLE_FRAMEWORKS) {
    if (fw.id === roleLower || fw.aliases.some((a) => roleLower.includes(a))) {
      return { framework: fw, matchedBy: "role_alias" };
    }
  }
  const combined = `${roleLower} ${jdText.toLowerCase()}`;
  for (const fw of ROLE_FRAMEWORKS) {
    if (fw.aliases.some((a) => combined.includes(a))) {
      return { framework: fw, matchedBy: "jd_inference" };
    }
  }
  return { framework: ROLE_FRAMEWORKS[0], matchedBy: "default_engineering" };
}

export function detectAudienceMode(resumeText: string, explicitMode?: string): AudienceMode {
  if (explicitMode === "student_fresher" || explicitMode === "experienced_pro") {
    return explicitMode;
  }
  const lower = (resumeText || "").toLowerCase();
  const hasSeniorKeywords = /\b(\d\+\s*years|senior|staff|principal|lead engineer|engineering manager|tech lead|director|architect|5 years|6 years|7 years|4 years)\b/i.test(lower);
  const yearMatches = Array.from(lower.matchAll(/\b(201[0-9]|202[0-6])\b/g)).map((m) => Number(m[1]));
  const earliestYear = yearMatches.length > 0 ? Math.min(...yearMatches) : 2026;
  const studentSignals = /\b(b\.tech|b\.e\.|bachelor|undergraduate|2nd year|3rd year|final year|semester|cgpa|gpa|university|college|pursuing|expected\s*202[6-9])\b/i.test(lower);

  if (studentSignals && !hasSeniorKeywords && earliestYear >= 2022) {
    return "student_fresher";
  }
  if (hasSeniorKeywords || (!studentSignals && earliestYear <= 2021)) {
    return "experienced_pro";
  }
  return "student_fresher";
}
