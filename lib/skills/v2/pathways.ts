/**
 * lib/skills/v2/pathways.ts
 *
 * Complete Canonical Career Pathways Registry (54 Pathways across 6 clusters):
 * Software & Development (12), Data (8), AI (10), Infrastructure (7),
 * Security & Testing (7), and Specialized (10).
 * Every pathway strictly references canonical skill slugs from V2_SKILLS.
 */

import {
  CandidateSkillMasterySnapshot,
  CareerPathwayCategory,
  CareerPathwayDefinition,
} from "./types";

interface PathwayTuple {
  slug: string;
  title: string;
  targetRole: string;
  category: CareerPathwayCategory;
  description: string;
  estimatedWeeks: number;
  entryLevel: "Beginner Friendly" | "Intermediate / Experience Recommended" | "Adaptive Entry";
  orderedSkillSlugs: string[];
  optionalSkillSlugs?: string[];
  milestones: string[];
  aliases?: string[];
}

function buildPathway(t: PathwayTuple): CareerPathwayDefinition {
  return {
    id: `pathway-${t.slug}`,
    ...t,
  };
}

export const CAREER_PATHWAY_CLUSTERS: Array<{
  id: CareerPathwayCategory;
  title: string;
  subtitle: string;
}> = [
  { id: "software", title: "Software and Development", subtitle: "SDE, Frontend, Backend, Full-Stack & Language Tracks" },
  { id: "data", title: "Data", subtitle: "Analytics, BI, Data Science, Data Engineering & Databases" },
  { id: "ai", title: "AI", subtitle: "Machine Learning, Deep Learning, NLP, Vision, GenAI, RAG & Agents" },
  { id: "infrastructure", title: "Infrastructure", subtitle: "Cloud Platforms, DevOps, SRE, Platform & Kubernetes" },
  { id: "security_testing", title: "Security and Testing", subtitle: "AppSec, Cloud Security, SOC, QA & SDET" },
  { id: "specialized", title: "Specialized", subtitle: "Mobile, Embedded, IoT, Web3, Game Dev, Product & Solutions" },
];

const RAW_PATHWAYS: PathwayTuple[] = [
  // ── SOFTWARE AND DEVELOPMENT (12) ───────────────────────────────────────────
  {
    slug: "software-development-engineer",
    title: "Software Development Engineer",
    targetRole: "Software Development Engineer (SDE)",
    category: "software",
    description: "Complete product-engineering preparation across coding, DSA mastery, CS core internals, system design, and code debugging.",
    estimatedWeeks: 16,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["python", "java", "dsa", "oop", "operating-systems", "dbms", "computer-networks", "code-comprehension", "system-design"],
    optionalSkillSlugs: ["dsa-455-sheet", "behavioral-hr", "git"],
    milestones: ["DSA Pattern Mastery", "Core Systems Interview Defense", "Scalable Architecture & Code Comprehension"],
    aliases: ["sde"],
  },
  {
    slug: "software-engineer",
    title: "Software Engineer",
    targetRole: "Software Engineer",
    category: "software",
    description: "Well-rounded engineering foundation combining programming depth, SQL, automated tests, Git collaboration, and code review.",
    estimatedWeeks: 14,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["programming-fundamentals", "python", "dsa", "sql", "unit-testing", "rest-apis", "git", "code-comprehension", "system-design"],
    optionalSkillSlugs: ["docker", "production-readiness"],
    milestones: ["Clean Tested Modules", "Database & API Contract Design", "Production-Ready Delivery"],
    aliases: ["swe"],
  },
  {
    slug: "frontend-engineer",
    title: "Frontend Engineer",
    targetRole: "Frontend / UI Engineer",
    category: "software",
    description: "Build accessible, fast web experiences with semantic HTML, modern CSS, JavaScript, TypeScript, React.js, and Next.js.",
    estimatedWeeks: 10,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["html", "css", "responsive-web-design", "javascript", "typescript", "react", "nextjs", "accessibility", "frontend-performance", "frontend-testing"],
    optionalSkillSlugs: ["gatsby", "design-systems", "browser-apis"],
    milestones: ["Accessible Responsive Layouts", "Interactive React Components", "SSR & Web Vitals Optimization"],
    aliases: ["frontend"],
  },
  {
    slug: "backend-engineer",
    title: "Backend Engineer",
    targetRole: "Backend / API Engineer",
    category: "software",
    description: "Design reliable HTTP/GraphQL services, relational database schemas, authentication walls, Redis caching, and fault-tolerant systems.",
    estimatedWeeks: 12,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["python", "java", "sql", "postgresql", "rest-apis", "nodejs", "fastapi", "api-authentication", "authorization", "redis", "docker", "system-design"],
    optionalSkillSlugs: ["graphql", "messaging-systems"],
    milestones: ["Validated REST APIs", "Auth & Postgres Indexing", "Distributed Scaling & Caching"],
    aliases: ["backend"],
  },
  {
    slug: "full-stack-engineer",
    title: "Full-Stack Engineer",
    targetRole: "Full-Stack Software Engineer",
    category: "software",
    description: "Ship end-to-end products across React/Next.js frontends, typed Node/Python/Java APIs, PostgreSQL databases, and CI/CD.",
    estimatedWeeks: 14,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["html", "css", "javascript", "typescript", "react", "nextjs", "nodejs", "sql", "postgresql", "rest-apis", "authentication-systems", "fullstack-testing", "docker"],
    optionalSkillSlugs: ["mern-stack", "pern-stack", "nextjs-full-stack"],
    milestones: ["Typed UI & API Integration", "Secure Auth & DB Transactions", "Tested Deployed Product"],
    aliases: ["fullstack"],
  },
  {
    slug: "react-developer",
    title: "React Developer",
    targetRole: "React.js Frontend Developer",
    category: "software",
    description: "Specialize in React component architecture, hooks internals, reconciliation optimization, state management, and UI testing.",
    estimatedWeeks: 8,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["javascript", "typescript", "react", "state-management", "ui-engineering", "accessibility", "frontend-testing"],
    optionalSkillSlugs: ["nextjs", "gatsby", "react-native"],
    milestones: ["State Snapshots & Hooks Fluency", "Accessible Controlled Forms", "Optimized Tested UI Suite"],
    aliases: ["reactjs-developer"],
  },
  {
    slug: "nextjs-developer",
    title: "Next.js Developer",
    targetRole: "Next.js Application Developer",
    category: "software",
    description: "Master Server vs Client Components, App Router caching, SSR/ISR, API route handlers, and full-stack Next.js delivery.",
    estimatedWeeks: 9,
    entryLevel: "Intermediate / Experience Recommended",
    orderedSkillSlugs: ["javascript", "typescript", "react", "nextjs", "nextjs-full-stack", "rest-apis", "postgresql", "frontend-performance"],
    optionalSkillSlugs: ["authentication-systems"],
    milestones: ["App Router Architecture", "SSR Data & Auth Boundaries", "Production Web Vitals Tuning"],
    aliases: ["next-developer"],
  },
  {
    slug: "gatsby-developer",
    title: "Gatsby Developer",
    targetRole: "Gatsby & Jamstack Engineer",
    category: "software",
    description: "Build fast statically generated React sites powered by Gatsby's GraphQL data layer, responsive images, and edge CDN hosting.",
    estimatedWeeks: 7,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["html", "css", "javascript", "react", "graphql", "gatsby", "frontend-performance", "accessibility"],
    optionalSkillSlugs: ["browser-apis"],
    milestones: ["React & GraphQL Foundations", "Gatsby Build & Image Pipeline", "Static Performance Audit"],
  },
  {
    slug: "java-developer",
    title: "Java Developer",
    targetRole: "Java / Spring Boot Engineer",
    category: "software",
    description: "Progress from JVM internals, OOP, and Collections/Concurrency to relational SQL and enterprise Spring Boot APIs.",
    estimatedWeeks: 11,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["java", "oop", "dsa", "concurrency", "sql", "postgresql", "spring-boot", "java-backend", "system-design"],
    optionalSkillSlugs: ["java-full-stack", "microservices"],
    milestones: ["Collections & Concurrency Fluency", "Spring Boot Service Layer", "Tested Microservice Contract"],
  },
  {
    slug: "python-developer",
    title: "Python Developer",
    targetRole: "Python Software Engineer",
    category: "software",
    description: "Master Python semantics, clean OOP, DSA problem-solving, SQL, typed FastAPI/Django APIs, and automated testing.",
    estimatedWeeks: 9,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["python", "dsa", "sql", "python-backend", "fastapi", "django", "unit-testing", "docker"],
    optionalSkillSlugs: ["python-full-stack", "python-for-data"],
    milestones: ["Pythonic Semantics & Algorithms", "FastAPI Validation Service", "Containerized Tested Backend"],
  },
  {
    slug: "cpp-developer",
    title: "C++ Developer",
    targetRole: "C++ Systems & Algorithm Engineer",
    category: "software",
    description: "Develop high-efficiency C++ software using RAII, STL, memory management, OS primitives, concurrency, and algorithmic mastery.",
    estimatedWeeks: 12,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["c-programming", "cpp", "dsa", "memory-management", "operating-systems", "concurrency", "performance-engineering"],
    optionalSkillSlugs: ["high-performance-computing", "computer-graphics"],
    milestones: ["RAII & STL Mastery", "OS Memory & Lock-Free Reasoning", "Latency-Sensitive Systems Build"],
  },
  {
    slug: "mobile-developer",
    title: "Mobile Developer",
    targetRole: "Cross-Platform & Native Mobile Developer",
    category: "software",
    description: "Design responsive offline-capable mobile experiences across Android, iOS, Flutter, and React Native.",
    estimatedWeeks: 12,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["mobile-development-fundamentals", "react-native", "flutter", "android-development", "ios-development", "mobile-ui-development", "mobile-api-integration", "mobile-testing", "mobile-architecture"],
    milestones: ["Cross-Platform UI Foundations", "Offline Sync & API Auth", "Tested App Release Architecture"],
  },

  // ── DATA (8) ─────────────────────────────────────────────────────────────────
  {
    slug: "data-analyst",
    title: "Data Analyst",
    targetRole: "Data & Product Analyst",
    category: "data",
    description: "Analyze product funnels and business KPIs using SQL window queries, Python, Pandas, statistics, Excel, and BI tools.",
    estimatedWeeks: 8,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["data-fundamentals", "sql", "excel-for-analytics", "python-for-data", "pandas", "statistics", "eda", "data-visualization", "ab-testing"],
    optionalSkillSlugs: ["power-bi", "tableau"],
    milestones: ["Analytical SQL & Window Functions", "Pandas Clean EDA Reports", "A/B Experiment Readout"],
  },
  {
    slug: "business-analyst",
    title: "Business Analyst",
    targetRole: "Business Intelligence & Strategy Analyst",
    category: "data",
    description: "Combine requirements engineering, SQL metrics, Excel models, visualization, and decision science for business teams.",
    estimatedWeeks: 7,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["business-analysis", "requirements-engineering", "excel-for-analytics", "sql", "data-visualization", "statistics", "decision-science", "power-bi"],
    milestones: ["Stakeholder KPI Definitions", "SQL Funnel & Cohort Queries", "Executive Decision Readout"],
  },
  {
    slug: "bi-developer",
    title: "BI Developer",
    targetRole: "Business Intelligence Engineer",
    category: "data",
    description: "Build governed dimensional models, advanced SQL views, and interactive Power BI / Tableau reporting layers.",
    estimatedWeeks: 9,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["sql", "advanced-sql", "data-modelling", "data-warehousing", "business-intelligence", "power-bi", "tableau", "data-visualization"],
    milestones: ["Star Schema & Warehouse Views", "DAX / LOD Semantic Metrics", "Governed Self-Service Dashboards"],
  },
  {
    slug: "data-scientist",
    title: "Data Scientist",
    targetRole: "Data Scientist",
    category: "data",
    description: "Combine NumPy, Pandas, statistics, experimentation, feature engineering, classical ML, and model interpretability.",
    estimatedWeeks: 14,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["python", "sql", "numpy", "pandas", "statistics", "ab-testing", "linear-algebra", "machine-learning", "feature-engineering", "model-evaluation", "model-interpretability"],
    optionalSkillSlugs: ["deep-learning"],
    milestones: ["Hypothesis & Experiment Analysis", "Leakage-Free Tabular Modeling", "Explainable Error Audit"],
  },
  {
    slug: "data-engineer",
    title: "Data Engineer",
    targetRole: "Data Platform Engineer",
    category: "data",
    description: "Architect reliable ETL/ELT pipelines, star/snowflake warehouses, Apache Spark jobs, and idempotent streaming tables.",
    estimatedWeeks: 13,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["python", "sql", "advanced-sql", "data-modelling", "etl-and-elt", "data-warehousing", "data-engineering", "apache-spark", "big-data-fundamentals", "data-pipeline-engineering"],
    optionalSkillSlugs: ["messaging-systems", "docker"],
    milestones: ["Dimensional Modeling & SQL DAGs", "Idempotent Incremental Ingestion", "Distributed Spark Pipeline Optimization"],
  },
  {
    slug: "analytics-engineer",
    title: "Analytics Engineer",
    targetRole: "Analytics Engineer",
    category: "data",
    description: "Own clean warehouse transformations bridging raw ETL streams and trusted BI metrics through tested SQL.",
    estimatedWeeks: 10,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["sql", "advanced-sql", "data-modelling", "data-warehousing", "etl-and-elt", "analytics-engineering", "git", "pandas"],
    milestones: ["Tested SQL Transformation DAGs", "Slowly Changing Dimension Models", "Zero-Drift Executive Metric Layer"],
  },
  {
    slug: "big-data-engineer",
    title: "Big Data Engineer",
    targetRole: "Distributed Big Data Engineer",
    category: "data",
    description: "Process high-volume batch and streaming telemetry across Spark clusters, partitioned lakes, and event brokers.",
    estimatedWeeks: 13,
    entryLevel: "Intermediate / Experience Recommended",
    orderedSkillSlugs: ["python", "java", "sql", "big-data-fundamentals", "apache-spark", "messaging-systems", "data-engineering", "data-warehousing", "distributed-systems"],
    milestones: ["Partitioning & Skew Mitigation", "Kafka Streaming Consumers", "Lakehouse Compaction & Recovery"],
  },
  {
    slug: "database-engineer",
    title: "Database Engineer",
    targetRole: "Database Architecture & Performance Engineer",
    category: "data",
    description: "Specialize in relational schemas, indexing internals, query tuning, sharding, replication, and high-availability admin.",
    estimatedWeeks: 11,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["database-fundamentals", "sql", "advanced-sql", "dbms", "database-design", "database-normalization", "postgresql", "mysql", "indexing-and-query-optimization", "transactions", "database-sharding", "replication", "database-administration"],
    milestones: ["Normalized Schema & Index Plans", "Lock-Free Migration & Isolation", "Sharded HA Replication Topology"],
  },

  // ── AI (10) ──────────────────────────────────────────────────────────────────
  {
    slug: "ai-engineer",
    title: "AI Engineer",
    targetRole: "Applied AI Engineer",
    category: "ai",
    description: "Combine Python engineering, ML fundamentals, LLM APIs, hybrid RAG, tool-calling agents, and production evals.",
    estimatedWeeks: 14,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["python", "ai-fundamentals", "machine-learning", "llm-fundamentals", "prompt-engineering", "structured-outputs", "embeddings", "vector-databases", "rag-architecture", "ai-agents", "llm-evaluation", "ai-guardrails"],
    milestones: ["Schema-Validated Model Integration", "Cited Hybrid RAG Pipeline", "Guarded Agent with Eval Suite"],
  },
  {
    slug: "machine-learning-engineer",
    title: "Machine Learning Engineer",
    targetRole: "Machine Learning Engineer",
    category: "ai",
    description: "Build reproducible end-to-end ML models from linear algebra & feature pipelines through PyTorch training and MLOps.",
    estimatedWeeks: 16,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["python", "numpy", "pandas", "mathematics-for-ai", "linear-algebra", "probability-for-ai", "machine-learning", "feature-engineering", "model-evaluation", "model-optimization", "deep-learning", "pytorch", "mlops"],
    milestones: ["Leakage-Free Scikit-Learn Baseline", "Custom PyTorch Training Loop", "Drift-Monitored Serving API"],
    aliases: ["ml-engineer"],
  },
  {
    slug: "deep-learning-engineer",
    title: "Deep Learning Engineer",
    targetRole: "Deep Learning Research & Systems Engineer",
    category: "ai",
    description: "Master neural optimization, CNN/sequence architectures, Transformers, PyTorch/TensorFlow, and GPU acceleration.",
    estimatedWeeks: 15,
    entryLevel: "Intermediate / Experience Recommended",
    orderedSkillSlugs: ["python", "numpy", "linear-algebra", "calculus-for-ai", "deep-learning", "neural-networks", "cnns", "rnns-and-sequence-models", "transformer-architecture", "pytorch", "tensorflow"],
    optionalSkillSlugs: ["gpu-programming"],
    milestones: ["Autograd & Regularized Architectures", "Transformer Block Implementation", "Mixed-Precision GPU Training"],
  },
  {
    slug: "nlp-engineer",
    title: "NLP Engineer",
    targetRole: "Natural Language Processing Engineer",
    category: "ai",
    description: "Build text processing, tokenization, embeddings, Transformer sequence models, semantic retrieval, and LLM pipelines.",
    estimatedWeeks: 13,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["python", "machine-learning", "deep-learning", "natural-language-processing", "tokenization", "embeddings", "transformer-architecture", "attention-mechanisms", "rag-architecture", "fine-tuning"],
    milestones: ["Tokenization & Representation Tuning", "Transformer Classification/NER", "Semantic Search & Eval"],
  },
  {
    slug: "computer-vision-engineer",
    title: "Computer Vision Engineer",
    targetRole: "Computer Vision Engineer",
    category: "ai",
    description: "Engineer spatial vision pipelines spanning CNNs, detection/segmentation metrics, PyTorch augmentations, and deployment.",
    estimatedWeeks: 13,
    entryLevel: "Intermediate / Experience Recommended",
    orderedSkillSlugs: ["python", "numpy", "linear-algebra", "deep-learning", "cnns", "computer-vision", "pytorch", "model-evaluation", "mlops"],
    milestones: ["Spatial Augmentation & CNN Baseline", "IoU/mAP Quantitative Error Audit", "Optimized Inference Serving"],
  },
  {
    slug: "generative-ai-engineer",
    title: "Generative AI Engineer",
    targetRole: "Generative AI Engineer",
    category: "ai",
    description: "Architect reliable GenAI applications spanning prompt contracts, structured outputs, RAG, fine-tuning, safety & LLMOps.",
    estimatedWeeks: 12,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["python", "genai-fundamentals", "llm-fundamentals", "prompt-engineering", "structured-outputs", "rag-architecture", "peft-lora", "ai-agents", "llm-evaluation", "ai-guardrails", "llmops"],
    milestones: ["Deterministic Schema Outputs", "LoRA Adapter Experiment", "Safety & Faithfulness Guardrails"],
    aliases: ["genai-engineer"],
  },
  {
    slug: "llm-engineer",
    title: "LLM Engineer",
    targetRole: "Large Language Model Systems Engineer",
    category: "ai",
    description: "Deep specialization in Transformer internals, tokenization, PEFT/LoRA fine-tuning, vLLM serving, and eval harnesses.",
    estimatedWeeks: 13,
    entryLevel: "Intermediate / Experience Recommended",
    orderedSkillSlugs: ["python", "llm-fundamentals", "transformer-architecture", "attention-mechanisms", "tokenization", "fine-tuning", "peft-lora", "llm-evaluation", "ai-deployment-and-monitoring", "llmops"],
    milestones: ["KV Cache & Attention Scaling", "QLoRA Fine-Tuning Evaluation", "Low-Latency vLLM Serving SLA"],
  },
  {
    slug: "rag-engineer",
    title: "RAG Engineer",
    targetRole: "Retrieval & Knowledge Engineering Specialist",
    category: "ai",
    description: "Maximize retrieval Recall@K and citation faithfulness using chunking, dense/sparse hybrid search, vector DBs, and reranking.",
    estimatedWeeks: 10,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["python", "sql", "embeddings", "vector-databases", "semantic-search", "rag-architecture", "hybrid-retrieval", "reranking", "advanced-rag", "llm-evaluation"],
    milestones: ["Chunking & Vector Index Tuning", "BM25 + Cosine Hybrid Fusion", "Citation Grounding Benchmark"],
  },
  {
    slug: "ai-agent-engineer",
    title: "AI Agent Engineer",
    targetRole: "Agentic Workflows & Tool Automation Engineer",
    category: "ai",
    description: "Build bounded, fault-tolerant multi-step agents with typed tool schemas, state graphs, loop caps, and guardrails.",
    estimatedWeeks: 11,
    entryLevel: "Intermediate / Experience Recommended",
    orderedSkillSlugs: ["python", "structured-outputs", "model-apis", "tool-calling", "ai-agents", "agentic-workflows", "multi-agent-systems", "ai-guardrails", "llm-evaluation"],
    milestones: ["Typed Idempotent Tool Contracts", "Stateful Multi-Step Graph", "Bounded Budget & Injection Defense"],
  },
  {
    slug: "mlops-engineer",
    title: "MLOps Engineer",
    targetRole: "MLOps & LLMOps Platform Engineer",
    category: "ai",
    description: "Operate reliable training/inference lifecycles with Docker, Kubernetes, CI/CD, drift monitors, and automated rollbacks.",
    estimatedWeeks: 13,
    entryLevel: "Intermediate / Experience Recommended",
    orderedSkillSlugs: ["python", "linux", "docker", "kubernetes", "cicd", "mlops", "llmops", "observability", "ai-deployment-and-monitoring"],
    milestones: ["Reproducible Containerized Pipelines", "Drift PSI Gate & Registry", "Canary Inference Rollouts"],
  },

  // ── INFRASTRUCTURE (7) ───────────────────────────────────────────────────────
  {
    slug: "cloud-engineer",
    title: "Cloud Engineer",
    targetRole: "Cloud Infrastructure Engineer",
    category: "infrastructure",
    description: "Provision multi-AZ cloud networks, IAM boundaries, compute, and managed databases across AWS, Azure, and GCP.",
    estimatedWeeks: 11,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["linux", "computer-networks", "cloud-fundamentals", "aws", "azure", "gcp", "cloud-architecture", "cloud-security-platform", "terraform"],
    milestones: ["Zero-Wildcard IAM & VPC", "IaC Environment Parity", "Resilient Cloud Cost Architecture"],
  },
  {
    slug: "aws-engineer",
    title: "AWS Engineer",
    targetRole: "AWS Cloud Specialist",
    category: "infrastructure",
    description: "Architect secure, cost-effective production workloads using AWS IAM, VPCs, ECS/EKS, RDS, S3, Lambda, and Terraform.",
    estimatedWeeks: 10,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["linux", "cloud-fundamentals", "aws", "docker", "terraform", "cicd", "observability", "cloud-security"],
    milestones: ["Private Subnet & Least-Privilege IAM", "Automated Terraform Modules", "Multi-AZ Failover Blueprint"],
  },
  {
    slug: "azure-engineer",
    title: "Azure Engineer",
    targetRole: "Microsoft Azure Engineer",
    category: "infrastructure",
    description: "Operate enterprise cloud environments using Entra ID, VNets, AKS, Azure Functions, and Infrastructure as Code.",
    estimatedWeeks: 10,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["linux", "cloud-fundamentals", "azure", "docker", "kubernetes", "terraform", "cicd", "cloud-security"],
    milestones: ["Identity & VNet Segmentation", "Managed AKS Deployment", "Automated Release Governance"],
  },
  {
    slug: "devops-engineer",
    title: "DevOps Engineer",
    targetRole: "DevOps & Automation Engineer",
    category: "infrastructure",
    description: "Automate build/test/deploy loops using Linux, Git, Docker, Kubernetes, CI/CD, Terraform, and observability.",
    estimatedWeeks: 12,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["linux", "shell-scripting", "git", "github", "docker", "cicd", "iac", "terraform", "kubernetes", "observability", "release-engineering"],
    milestones: ["Non-Root Container CI Pipeline", "IaC Staging/Prod Parity", "Zero-Downtime Rollback Flow"],
    aliases: ["devops"],
  },
  {
    slug: "sre",
    title: "SRE",
    targetRole: "Site Reliability Engineer",
    category: "infrastructure",
    description: "Keep high-scale production reliable through SLO error budgets, telemetry tracing, incident response, and fault tolerance.",
    estimatedWeeks: 13,
    entryLevel: "Intermediate / Experience Recommended",
    orderedSkillSlugs: ["linux", "computer-networks", "docker", "kubernetes", "observability", "sre", "reliability-engineering", "fault-tolerance", "performance-engineering", "incident-response"],
    milestones: ["SLI/SLO Alerting Calibration", "Tail-Latency Profiling", "Chaos Failure Recovery Playbook"],
  },
  {
    slug: "platform-engineer",
    title: "Platform Engineer",
    targetRole: "Internal Platform Engineer",
    category: "infrastructure",
    description: "Build self-service golden paths, reusable Terraform/Kubernetes templates, and guarded CI platforms for product teams.",
    estimatedWeeks: 13,
    entryLevel: "Intermediate / Experience Recommended",
    orderedSkillSlugs: ["go", "linux", "docker", "kubernetes", "container-orchestration", "terraform", "cicd", "platform-engineering", "observability"],
    milestones: ["Self-Service Golden Templates", "Policy-As-Code Guardrails", "Cluster Telemetry Isolation"],
  },
  {
    slug: "kubernetes-engineer",
    title: "Kubernetes Engineer",
    targetRole: "Kubernetes & Container Orchestration Specialist",
    category: "infrastructure",
    description: "Master container scheduling, ingress, network policies, HPA autoscaling, RBAC hardening, and zero-downtime rollouts.",
    estimatedWeeks: 10,
    entryLevel: "Intermediate / Experience Recommended",
    orderedSkillSlugs: ["linux", "docker", "kubernetes", "container-orchestration", "observability", "release-engineering", "cloud-security-platform"],
    milestones: ["Probe & Resource Limit Hygiene", "NetworkPolicy & RBAC Isolation", "Canary Cluster Rollouts"],
  },

  // ── SECURITY AND TESTING (7) ─────────────────────────────────────────────────
  {
    slug: "cybersecurity-engineer",
    title: "Cybersecurity Engineer",
    targetRole: "Cybersecurity Defense Engineer",
    category: "security_testing",
    description: "Protect networks, endpoints, and applications through cryptography, vulnerability triage, threat modeling, and SOC telemetry.",
    estimatedWeeks: 12,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["computer-networks", "linux", "cybersecurity-fundamentals", "network-security", "cryptography-fundamentals", "ethical-hacking-fundamentals", "vulnerability-assessment", "security-operations", "incident-response"],
    milestones: ["Network Boundary Hardening", "Authorized Vulnerability Triage", "Incident Containment Runbook"],
  },
  {
    slug: "application-security-engineer",
    title: "Application Security Engineer",
    targetRole: "Application Security (AppSec) Engineer",
    category: "security_testing",
    description: "Eliminate OWASP Top 10 flaws, IDORs, injection vectors, and sandbox escapes across frontend, API, and DB codebases.",
    estimatedWeeks: 11,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["rest-apis", "web-security", "application-security", "secure-coding", "authentication-security", "authorization", "owasp-top-10", "security-testing", "threat-modelling"],
    milestones: ["AuthZ & Multi-Tenant IDOR Audit", "Parameterized & Sandboxed Execution", "Automated Security Regression Gate"],
    aliases: ["appsec-engineer"],
  },
  {
    slug: "cloud-security-engineer",
    title: "Cloud Security Engineer",
    targetRole: "Cloud & Infrastructure Security Engineer",
    category: "security_testing",
    description: "Enforce least-privilege IAM, encrypted storage, PostgreSQL RLS, DevSecOps secret hygiene, and zero-trust topologies.",
    estimatedWeeks: 12,
    entryLevel: "Intermediate / Experience Recommended",
    orderedSkillSlugs: ["cloud-fundamentals", "aws", "cloud-security", "cloud-security-platform", "devsecops", "security-architecture", "network-security", "threat-modelling"],
    milestones: ["Zero-Secret Pipeline & IAM Audit", "Private Cluster Network Isolation", "Threat-Modeled Cloud Blueprint"],
  },
  {
    slug: "soc-analyst",
    title: "SOC Analyst",
    targetRole: "Security Operations Analyst",
    category: "security_testing",
    description: "Investigate anomalous authentication trails, SIEM alerts, network forensics, and execute rapid containment protocols.",
    estimatedWeeks: 9,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["computer-networks", "linux", "cybersecurity-fundamentals", "network-security", "vulnerability-assessment", "security-operations", "incident-response"],
    milestones: ["Alert Triage & False-Positive Filtering", "Log Correlation Investigation", "Severity Escalation Report"],
  },
  {
    slug: "qa-engineer",
    title: "QA Engineer",
    targetRole: "Quality Assurance Engineer",
    category: "security_testing",
    description: "Design deterministic test matrices, boundary/negative tests, regression suites, and crisp reproduction diagnostics.",
    estimatedWeeks: 8,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["software-testing-fundamentals", "manual-testing", "test-case-design", "regression-testing", "api-testing", "qa-debugging", "qa-engineering", "sql"],
    milestones: ["Complete Boundary Test Matrix", "Negative API Contract Audit", "Release Regression Sign-Off"],
  },
  {
    slug: "automation-test-engineer",
    title: "Automation Test Engineer",
    targetRole: "Test Automation Engineer",
    category: "security_testing",
    description: "Automate resilient browser, API, and regression test suites using Playwright, Selenium, Cypress, and CI pipelines.",
    estimatedWeeks: 10,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["javascript", "java", "software-testing-fundamentals", "unit-testing", "api-testing", "playwright", "selenium", "cypress", "automation-testing", "cicd"],
    milestones: ["Zero-Flake Browser Locators", "Authenticated API Integration Suite", "Parallel CI Test Execution"],
  },
  {
    slug: "sdet",
    title: "SDET",
    targetRole: "Software Development Engineer in Test (SDET)",
    category: "security_testing",
    description: "Bridge coding/DSA rigor with test automation architecture, integration/load testing, and CI quality gates.",
    estimatedWeeks: 12,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["python", "java", "dsa", "unit-testing", "integration-testing", "api-testing", "playwright", "performance-testing", "load-testing", "test-automation-architecture", "sdet-preparation"],
    milestones: ["DSA & Code Fluency", "Contract & Concurrency Test Harness", "Sharded Load & E2E Framework"],
  },

  // ── SPECIALIZED (10) ─────────────────────────────────────────────────────────
  {
    slug: "android-developer",
    title: "Android Developer",
    targetRole: "Native Android Engineer",
    category: "specialized",
    description: "Build Kotlin-first Android apps with coroutines, clean MVVM state layers, local persistence, and UI tests.",
    estimatedWeeks: 11,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["kotlin", "oop", "mobile-development-fundamentals", "kotlin-android", "android-development", "mobile-ui-development", "mobile-api-integration", "mobile-testing", "mobile-architecture"],
    milestones: ["Coroutines & Reactive State", "Offline-First Room + API Sync", "Instrumented UI Suite"],
  },
  {
    slug: "ios-developer",
    title: "iOS Developer",
    targetRole: "Native iOS Engineer",
    category: "specialized",
    description: "Develop Swift & SwiftUI iOS apps with safe concurrency, ARC lifecycle hygiene, API sync, and architecture discipline.",
    estimatedWeeks: 11,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["swift", "oop", "mobile-development-fundamentals", "swift-ios", "ios-development", "mobile-ui-development", "mobile-api-integration", "mobile-testing", "mobile-architecture"],
    milestones: ["Swift Actors & Zero Retain Cycles", "SwiftUI Adaptive Views", "Resilient Offline Persistence"],
  },
  {
    slug: "flutter-developer",
    title: "Flutter Developer",
    targetRole: "Cross-Platform Flutter Engineer",
    category: "specialized",
    description: "Ship smooth cross-platform mobile apps powered by Dart, Flutter widget composition, state management, and API sync.",
    estimatedWeeks: 9,
    entryLevel: "Beginner Friendly",
    orderedSkillSlugs: ["dart", "dart-flutter", "flutter", "mobile-ui-development", "mobile-api-integration", "mobile-testing", "mobile-architecture"],
    milestones: ["Typed Dart Async Streams", "60fps Custom Widget Trees", "Automated Widget/Integration Suite"],
  },
  {
    slug: "react-native-developer",
    title: "React Native Developer",
    targetRole: "React Native Mobile Engineer",
    category: "specialized",
    description: "Extend React & TypeScript expertise to native iOS/Android apps with smooth list performance and offline persistence.",
    estimatedWeeks: 9,
    entryLevel: "Intermediate / Experience Recommended",
    orderedSkillSlugs: ["javascript", "typescript", "react", "react-native", "mobile-ui-development", "mobile-api-integration", "mobile-testing"],
    milestones: ["React Native Bridge & Navigation", "Virtualized Lists & Animations", "Cross-Platform Release Build"],
  },
  {
    slug: "embedded-engineer",
    title: "Embedded Engineer",
    targetRole: "Embedded Systems & Firmware Engineer",
    category: "specialized",
    description: "Engineer deterministic bare-metal/RTOS firmware in C and C++ with strict memory/timing guarantees.",
    estimatedWeeks: 13,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["c-programming", "cpp", "computer-architecture", "memory-management", "real-time-systems", "embedded-systems", "firmware-development", "operating-systems"],
    milestones: ["Interrupt & Register Hygiene", "Bounded RTOS Task Scheduling", "Fault-Safe Firmware Verification"],
  },
  {
    slug: "iot-developer",
    title: "IoT Developer",
    targetRole: "Internet of Things Systems Developer",
    category: "specialized",
    description: "Connect constrained edge devices to scalable cloud MQTT brokers, telemetry pipelines, and OTA fleet controls.",
    estimatedWeeks: 11,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["c-programming", "python", "computer-networks", "embedded-systems", "iot", "messaging-systems", "network-security"],
    milestones: ["Edge Telemetry Compression", "Authenticated MQTT Ingestion", "Offline Device Recovery"],
  },
  {
    slug: "blockchain-developer",
    title: "Blockchain Developer",
    targetRole: "Web3 & Smart Contract Engineer",
    category: "specialized",
    description: "Build audited smart contracts and cryptographic state transitions with strict reentrancy and invariant tests.",
    estimatedWeeks: 11,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["javascript", "typescript", "cryptography-fundamentals", "distributed-systems-fundamentals", "blockchain-development", "smart-contract-development", "security-testing"],
    milestones: ["Cryptographic Proofs & State", "Audited Contract Invariants", "Adversarial Exploit Test Suite"],
  },
  {
    slug: "game-developer",
    title: "Game Developer",
    targetRole: "Real-Time Game & Graphics Engineer",
    category: "specialized",
    description: "Create deterministic 60fps simulation loops, vector math, 3D shaders, and memory-predictable C++/C# game code.",
    estimatedWeeks: 13,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["cpp", "csharp", "linear-algebra", "game-development", "computer-graphics", "ar-vr-development", "performance-engineering"],
    milestones: ["Frame-Budget Simulation Loop", "Transform & Shader Pipeline", "Allocation-Free Runtime Hotpath"],
  },
  {
    slug: "technical-product-manager",
    title: "Technical Product Manager",
    targetRole: "Technical Product Manager (TPM)",
    category: "specialized",
    description: "Combine system architecture literacy, product analytics SQL, experimentation, and engineering specs.",
    estimatedWeeks: 9,
    entryLevel: "Adaptive Entry",
    orderedSkillSlugs: ["technical-product-management", "product-thinking", "requirements-engineering", "product-analytics", "sql", "ab-testing", "api-design", "system-design"],
    milestones: ["Acceptance Criteria & API Scoping", "North-Star Funnel Analysis", "System Trade-Off Review"],
    aliases: ["tpm"],
  },
  {
    slug: "solutions-architect",
    title: "Solutions Architect",
    targetRole: "Enterprise Solutions Architect",
    category: "specialized",
    description: "Design end-to-end cloud, security, database, and API integration blueprints aligned to customer SLAs.",
    estimatedWeeks: 12,
    entryLevel: "Intermediate / Experience Recommended",
    orderedSkillSlugs: ["solutions-architecture", "solutions-engineering", "technical-consulting", "system-design", "high-level-design", "api-architecture", "cloud-architecture", "security-architecture", "technical-presentation"],
    milestones: ["Customer Discovery & SLA Framing", "Secure Multi-Region Blueprint", "Executive Architecture Defense"],
  },
];

export const V2_CAREER_PATHWAYS: CareerPathwayDefinition[] = RAW_PATHWAYS.map(buildPathway);

export function getPathwayBySlug(slugOrAlias: string): CareerPathwayDefinition | undefined {
  const clean = (slugOrAlias || "").trim().toLowerCase();
  if (!clean) return undefined;
  return V2_CAREER_PATHWAYS.find(
    (p) =>
      p.slug === clean ||
      p.id === clean ||
      p.title.toLowerCase() === clean ||
      p.aliases?.some((a) => a.toLowerCase() === clean)
  );
}

export function searchPathways(query: string): CareerPathwayDefinition[] {
  const q = (query || "").trim().toLowerCase();
  if (!q) return V2_CAREER_PATHWAYS;
  return V2_CAREER_PATHWAYS.filter(
    (p) =>
      p.title.toLowerCase().includes(q) ||
      p.targetRole.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.aliases?.some((a) => a.toLowerCase().includes(q)) ||
      p.orderedSkillSlugs.some((s) => s.includes(q))
  );
}

export function computePathwayProgress(
  pathway: CareerPathwayDefinition,
  snapshotsBySlug: Record<string, CandidateSkillMasterySnapshot>
): {
  completedCount: number;
  inProgressCount: number;
  totalCount: number;
  readinessPercent: number;
  nextRecommendedSkillSlug: string;
} {
  const totalCount = pathway.orderedSkillSlugs.length;
  let completedCount = 0;
  let inProgressCount = 0;
  let nextRecommendedSkillSlug = "";
  let weightedSum = 0;

  for (const slug of pathway.orderedSkillSlugs) {
    const snap = snapshotsBySlug[slug];
    if (snap && snap.highestTier >= 4) {
      completedCount += 1;
    } else {
      if (snap && snap.highestTier >= 1) inProgressCount += 1;
      if (!nextRecommendedSkillSlug) nextRecommendedSkillSlug = slug;
    }
    weightedSum += snap ? snap.masteryPercent : 0;
  }

  return {
    completedCount,
    inProgressCount,
    totalCount,
    readinessPercent: totalCount > 0 ? Math.round(weightedSum / totalCount) : 0,
    nextRecommendedSkillSlug: nextRecommendedSkillSlug || pathway.orderedSkillSlugs[0] || "",
  };
}
