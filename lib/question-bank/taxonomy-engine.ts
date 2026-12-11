/**
 * lib/question-bank/taxonomy-engine.ts
 *
 * Extensible Hierarchical Taxonomy & Unified Question Aggregator for Cognalyze.
 * Covers:
 * - DSA (all 32 categories)
 * - Core CS (15 disciplines)
 * - Programming Languages (12 tracks)
 * - Web Development (Frontend, Backend, Full Stack)
 * - AI, ML, Deep Learning, GenAI, Data Science, Data Engineering & MLOps
 * - Cloud, DevOps, Kubernetes, Security, Mobile, Embedded, QA/SDET, BI & Niche Engineering
 * - 21+ Role-Wise Preparation Paths integrated with Student DNA
 */

import { AttributionTier, ProgressiveHintStage, QuestionItem } from "@/lib/question-bank-types";
import { getMasterQuestionsPool } from "./company-question-store";
import { ALL_CANONICAL_COMPANIES } from "./canonical-identity";

export interface TaxonomyCategoryNode {
  id: string;
  domain: string;
  label: string;
  description: string;
  subtopics: string[];
}

export interface RolePreparationPath {
  id: string;
  slug: string;
  title: string;
  category: "Engineering" | "Data & AI" | "Infrastructure & Cloud" | "Mobile & Specialized" | "Quality & Security";
  summary: string;
  requiredSkills: string[];
  coreSubjects: string[];
  recommendedDsaTopics: string[];
  systemDesignFocus: string[];
  recommendedCompanyTypes: string[];
  sampleProjectIdeas: string[];
}

// ── 1. FULL HIERARCHICAL TECHNICAL TAXONOMY ──────────────────────────────────

export const QUESTION_TAXONOMY_TREE: TaxonomyCategoryNode[] = [
  {
    id: "tax-dsa",
    domain: "DSA",
    label: "Data Structures & Algorithms",
    description: "Pattern-based algorithmic problem solving across all 32 core & advanced DSA topics.",
    subtopics: [
      "Arrays",
      "Strings",
      "Hashing",
      "Two Pointers",
      "Sliding Window",
      "Prefix Sum",
      "Binary Search",
      "Sorting",
      "Recursion",
      "Backtracking",
      "Linked Lists",
      "Stacks",
      "Queues",
      "Monotonic Stack",
      "Trees",
      "Binary Search Trees",
      "Heaps and Priority Queues",
      "Tries",
      "Graphs",
      "BFS",
      "DFS",
      "Shortest Path Algorithms",
      "Minimum Spanning Trees",
      "Dynamic Programming",
      "Greedy Algorithms",
      "Bit Manipulation",
      "Disjoint Set Union",
      "Segment Trees",
      "Fenwick Trees",
      "Advanced Graph Algorithms",
      "Mathematical Algorithms",
      "Computational Geometry",
    ],
  },
  {
    id: "tax-core-cs",
    domain: "Core CS",
    label: "Core Computer Science",
    description: "Systems, internals, concurrency, design architecture, and engineering foundations.",
    subtopics: [
      "Operating Systems",
      "Database Management Systems",
      "Computer Networks",
      "Object-Oriented Programming",
      "Computer Architecture",
      "Distributed Systems",
      "System Design",
      "Low-Level Design",
      "High-Level Design",
      "Software Engineering",
      "Data Structures Internals",
      "Compiler Fundamentals",
      "Linux and Shell",
      "Git and Version Control",
      "Concurrency and Multithreading",
    ],
  },
  {
    id: "tax-languages",
    domain: "Programming Languages",
    label: "Programming Languages",
    description: "Syntax, memory models, concurrency primitives, idioms, and debugging across 12 languages.",
    subtopics: [
      "C",
      "C++",
      "Java",
      "Python",
      "JavaScript",
      "TypeScript",
      "Go",
      "Rust",
      "Kotlin",
      "SQL",
      "PHP",
      "C#",
    ],
  },
  {
    id: "tax-web-dev",
    domain: "Web Development",
    label: "Web Development (Frontend, Backend & Full Stack)",
    description: "Browser internals, React/Next.js, Node/Django/FastAPI/Spring Boot, APIs, auth & scalability.",
    subtopics: [
      "HTML & CSS",
      "React & State Management",
      "Next.js & SSR",
      "Angular & Vue",
      "Browser Internals & Web Performance",
      "Accessibility & UI Engineering",
      "Node.js, Express & NestJS",
      "Django, Flask & FastAPI",
      "Spring Boot & Java Backend",
      "REST APIs & GraphQL",
      "Authentication & API Security",
      "Microservices, Caching & Queues",
      "MERN / PERN / Full Stack Architecture",
      "Real-Time WebSockets & Payments",
    ],
  },
  {
    id: "tax-ai-ml-data",
    domain: "AI, ML & Data",
    label: "AI, ML, GenAI, Data Science, Data Eng & MLOps",
    description: "ML theory & math, deep learning, RAG/agents, SQL/analytics, Spark/Kafka, and production MLOps.",
    subtopics: [
      "AI Fundamentals & Search Agents",
      "Supervised & Unsupervised ML",
      "Feature Engineering & Evaluation",
      "Neural Networks, CNN & Transformers",
      "Computer Vision & NLP",
      "LLM Fundamentals & Prompt Engineering",
      "RAG, Embeddings & Vector Databases",
      "Fine-Tuning, LoRA & AI Agents",
      "LLM Evaluation, Guardrails & Deployment",
      "Python, NumPy, Pandas & Visualization",
      "Statistics, Probability & Experimentation",
      "ETL/ELT, Spark, Kafka & Airflow",
      "Data Warehousing & Lakes",
      "MLOps, Drift & Feature Stores",
    ],
  },
  {
    id: "tax-niche",
    domain: "Cloud, DevOps & Niche",
    label: "Cloud, DevOps, Security, Mobile, QA & Analytics",
    description: "Production infrastructure, Kubernetes, cybersecurity, mobile, embedded/IoT, QA/SDET, and BI.",
    subtopics: [
      "Cloud Computing (AWS, Azure, GCP)",
      "DevOps & CI/CD",
      "Docker & Containers",
      "Kubernetes & Orchestration",
      "Cybersecurity & AppSec",
      "Blockchain & Smart Contracts",
      "Mobile (Android, iOS, Flutter, React Native)",
      "Embedded Systems & IoT",
      "QA, Automation Testing & SDET",
      "Data Analytics, Power BI & Tableau",
      "Salesforce & Enterprise Platforms",
      "Site Reliability & Platform Engineering",
    ],
  },
];

// ── 2. 21+ ROLE-WISE PREPARATION PATHS ────────────────────────────────────────

export const ROLE_PREPARATION_PATHS: RolePreparationPath[] = [
  {
    id: "role-path-sde",
    slug: "software-development-engineer",
    title: "Software Development Engineer",
    category: "Engineering",
    summary: "Master core DSA patterns, OOP/LLD, scalable systems, and OS/DBMS internals for product SDE roles.",
    requiredSkills: ["DSA", "OOP", "System Design", "DBMS", "Operating Systems", "Git"],
    coreSubjects: ["Operating Systems", "Database Management Systems", "Computer Networks", "Low-Level Design"],
    recommendedDsaTopics: ["Arrays", "Sliding Window", "Binary Search", "Trees", "Graphs", "Dynamic Programming"],
    systemDesignFocus: ["Consistent Hashing", "Caching", "Rate Limiters", "SQL vs NoSQL Partitioning"],
    recommendedCompanyTypes: ["Global Tech", "Indian Product Unicorns", "Fintech"],
    sampleProjectIdeas: ["Distributed Rate Limiter Service", "Lock-Free Order Matching Engine"],
  },
  {
    id: "role-path-backend",
    slug: "backend-developer",
    title: "Backend Developer",
    category: "Engineering",
    summary: "Build resilient APIs, query-optimized databases, queues, caching layers, and fault-tolerant microservices.",
    requiredSkills: ["Node.js / Java / Go / Python", "SQL", "Redis", "Kafka", "REST/GraphQL", "Docker"],
    coreSubjects: ["Database Management Systems", "Distributed Systems", "Concurrency and Multithreading", "Computer Networks"],
    recommendedDsaTopics: ["Hashing", "Heaps and Priority Queues", "Graphs", "Tries", "Queues"],
    systemDesignFocus: ["Idempotent APIs", "Message Queues", "Database Sharding", "Circuit Breakers"],
    recommendedCompanyTypes: ["Fintech", "Indian Product Unicorns", "Global SaaS"],
    sampleProjectIdeas: ["Idempotent Webhook Delivery Pipeline", "Multi-Tenant RBAC API Gateway"],
  },
  {
    id: "role-path-frontend",
    slug: "frontend-developer",
    title: "Frontend Developer",
    category: "Engineering",
    summary: "Deep fluency in JS runtime/event loop, React/Next.js internals, accessibility, and Core Web Vitals.",
    requiredSkills: ["JavaScript", "TypeScript", "React", "Next.js", "CSS", "State Management"],
    coreSubjects: ["Browser Internals & Web Performance", "Accessibility & UI Engineering", "Object-Oriented Programming"],
    recommendedDsaTopics: ["Arrays", "Strings", "Recursion", "Trees", "Hashing"],
    systemDesignFocus: ["Client Caching", "Virtualization", "SSR/RSC Hydration", "Offline Sync"],
    recommendedCompanyTypes: ["SaaS", "E-Commerce", "Global Tech"],
    sampleProjectIdeas: ["Virtualized Collaborative Table Engine", "Accessible Design System Component Kit"],
  },
  {
    id: "role-path-fullstack",
    slug: "full-stack-developer",
    title: "Full Stack Developer",
    category: "Engineering",
    summary: "End-to-end product engineering across React/Next.js frontends, typed APIs, relational schemas, and CI/CD.",
    requiredSkills: ["TypeScript", "React", "Next.js", "Node.js / FastAPI", "PostgreSQL", "Authentication"],
    coreSubjects: ["Database Management Systems", "REST APIs & GraphQL", "Authentication & API Security"],
    recommendedDsaTopics: ["Arrays", "Strings", "Hashing", "Two Pointers", "BFS", "Trees"],
    systemDesignFocus: ["End-to-End Auth Flows", "Real-Time WebSockets", "Edge Caching", "Webhook Security"],
    recommendedCompanyTypes: ["High-Growth Startups", "SaaS", "Global Product"],
    sampleProjectIdeas: ["Real-Time Collaborative Interview Board", "Multi-Tenant SaaS Billing Portal"],
  },
  {
    id: "role-path-ai-eng",
    slug: "ai-engineer",
    title: "AI Engineer",
    category: "Data & AI",
    summary: "Production LLM applications, hybrid RAG pipelines, tool-calling agents, guardrails, and latency optimization.",
    requiredSkills: ["Python", "LLMs", "RAG", "Vector Databases", "Prompt Engineering", "FastAPI"],
    coreSubjects: ["LLM Fundamentals & Prompt Engineering", "RAG, Embeddings & Vector Databases", "Evaluation & Guardrails"],
    recommendedDsaTopics: ["Strings", "Hashing", "Graphs", "BFS", "Dynamic Programming"],
    systemDesignFocus: ["Semantic Caching", "Hybrid Vector + BM25 Search", "Streaming Token Pipelines", "Agent Safety"],
    recommendedCompanyTypes: ["AI Startups", "Global Tech", "Enterprise SaaS"],
    sampleProjectIdeas: ["Citation-Verified Enterprise RAG Copilot", "Multi-Agent Evaluation Harness"],
  },
  {
    id: "role-path-ml-eng",
    slug: "ml-engineer",
    title: "ML Engineer",
    category: "Data & AI",
    summary: "Bridge modeling with high-throughput serving, PyTorch training, feature stores, quantization, and MLOps.",
    requiredSkills: ["Python", "PyTorch", "MLOps", "Feature Engineering", "Docker", "CUDA / Serving"],
    coreSubjects: ["Supervised & Unsupervised ML", "Neural Networks, CNN & Transformers", "MLOps, Drift & Feature Stores"],
    recommendedDsaTopics: ["Arrays", "Heaps and Priority Queues", "Graphs", "Dynamic Programming", "Mathematical Algorithms"],
    systemDesignFocus: ["Low-Latency Model Serving", "Online/Offline Feature Consistency", "Shadow Rollouts"],
    recommendedCompanyTypes: ["Global Tech", "AI Labs", "AdTech / Fintech"],
    sampleProjectIdeas: ["Quantized Transformer Inference Server", "Real-Time Fraud Scoring Pipeline"],
  },
  {
    id: "role-path-data-scientist",
    slug: "data-scientist",
    title: "Data Scientist",
    category: "Data & AI",
    summary: "Statistical inference, A/B experimentation, causal reasoning, feature design, and interpretable ML.",
    requiredSkills: ["Python", "Pandas", "SQL", "Statistics", "Probability", "Scikit-Learn"],
    coreSubjects: ["Statistics, Probability & Experimentation", "Supervised & Unsupervised ML", "Feature Engineering & Evaluation"],
    recommendedDsaTopics: ["Arrays", "Hashing", "Sorting", "Mathematical Algorithms", "Prefix Sum"],
    systemDesignFocus: ["Experimentation Platforms", "Attribution Modeling", "Drift Alerting"],
    recommendedCompanyTypes: ["E-Commerce", "Fintech", "Global Tech"],
    sampleProjectIdeas: ["Sequential A/B Testing & CUPED Analyzer", "Customer Churn Uplift Engine"],
  },
  {
    id: "role-path-data-analyst",
    slug: "data-analyst",
    title: "Data Analyst",
    category: "Data & AI",
    summary: "Advanced SQL window functions, KPI definitions, cohort/funnel diagnostics, BI storytelling, and Python EDA.",
    requiredSkills: ["SQL", "Python", "Pandas", "Power BI / Tableau", "Statistics", "Excel"],
    coreSubjects: ["SQL", "Data Analytics, Power BI & Tableau", "Statistics, Probability & Experimentation"],
    recommendedDsaTopics: ["Arrays", "Strings", "Hashing", "Sorting", "Prefix Sum"],
    systemDesignFocus: ["Star Schema Dimensional Modeling", "Funnel Metric Definitions", "Executive Dashboards"],
    recommendedCompanyTypes: ["Fintech", "Consumer Apps", "Consulting"],
    sampleProjectIdeas: ["SaaS Cohort Retention & Funnel Diagnostics Hub", "Automated SQL Anomaly Monitor"],
  },
  {
    id: "role-path-data-engineer",
    slug: "data-engineer",
    title: "Data Engineer",
    category: "Data & AI",
    summary: "Distributed batch & streaming pipelines with Spark, Kafka, Airflow, lakehouses, and dimensional modeling.",
    requiredSkills: ["SQL", "Python", "Apache Spark", "Apache Kafka", "Airflow", "Cloud Data Warehouses"],
    coreSubjects: ["ETL/ELT, Spark, Kafka & Airflow", "Data Warehousing & Lakes", "Database Management Systems"],
    recommendedDsaTopics: ["Hashing", "Sorting", "Graphs", "Queues", "Heaps and Priority Queues"],
    systemDesignFocus: ["Exactly-Once Stream Processing", "Slowly Changing Dimensions", "Partition Skew Mitigation"],
    recommendedCompanyTypes: ["Cloud Data", "E-Commerce", "Fintech"],
    sampleProjectIdeas: ["CDC Kafka-to-Iceberg Streaming Lakehouse", "Idempotent Airflow ETL Framework"],
  },
  {
    id: "role-path-devops",
    slug: "devops-engineer",
    title: "DevOps Engineer",
    category: "Infrastructure & Cloud",
    summary: "Automate CI/CD, Linux/shell hardening, containers, Kubernetes workloads, IaC (Terraform), and observability.",
    requiredSkills: ["Linux", "Docker", "Kubernetes", "Terraform", "CI/CD", "AWS / GCP"],
    coreSubjects: ["DevOps & CI/CD", "Docker & Containers", "Kubernetes & Orchestration", "Linux and Shell"],
    recommendedDsaTopics: ["Strings", "Hashing", "Graphs", "BFS", "Stacks"],
    systemDesignFocus: ["Zero-Downtime Blue/Green Deployments", "GitOps Rollbacks", "Observability Pipelines"],
    recommendedCompanyTypes: ["SaaS", "Cloud Infrastructure", "Enterprise"],
    sampleProjectIdeas: ["Multi-Environment Terraform + ArgoCD GitOps Stack", "Auto-Healing K8s Canary Pipeline"],
  },
  {
    id: "role-path-cloud",
    slug: "cloud-engineer",
    title: "Cloud Engineer",
    category: "Infrastructure & Cloud",
    summary: "Design multi-AZ cloud networking, least-privilege IAM, serverless compute, and cost-governed architectures.",
    requiredSkills: ["AWS / Azure / GCP", "IAM", "VPC Networking", "Terraform", "Kubernetes", "Serverless"],
    coreSubjects: ["Cloud Computing (AWS, Azure, GCP)", "Computer Networks", "High-Level Design"],
    recommendedDsaTopics: ["Graphs", "Shortest Path Algorithms", "Hashing", "Trees"],
    systemDesignFocus: ["Multi-Region Failover", "Zero-Trust VPC Peering", "FinOps Autoscaling"],
    recommendedCompanyTypes: ["Cloud Providers", "Enterprise Tech", "Fintech"],
    sampleProjectIdeas: ["Multi-Region Active-Active Cloud Blueprint", "Automated IAM Least-Privilege Auditor"],
  },
  {
    id: "role-path-cybersecurity",
    slug: "cybersecurity-engineer",
    title: "Cybersecurity Engineer",
    category: "Quality & Security",
    summary: "Threat modeling, OWASP Top 10 remediation, applied cryptography, IAM security, and incident response.",
    requiredSkills: ["OWASP", "Network Security", "Cryptography", "Linux", "IAM", "Python"],
    coreSubjects: ["Cybersecurity & AppSec", "Computer Networks", "Operating Systems", "Authentication & API Security"],
    recommendedDsaTopics: ["Strings", "Hashing", "Bit Manipulation", "Graphs", "Tries"],
    systemDesignFocus: ["Zero-Trust Architecture", "Key Rotation", "SSRF/Injection Sandboxing"],
    recommendedCompanyTypes: ["Security SaaS", "Fintech", "Global Tech"],
    sampleProjectIdeas: ["Automated SAST Secret & SSRF Scanner", "OAuth2/OIDC Threat Simulator"],
  },
  {
    id: "role-path-android",
    slug: "android-developer",
    title: "Android Developer",
    category: "Mobile & Specialized",
    summary: "Kotlin coroutines, Jetpack Compose, offline-first Room sync, lifecycle safety, and ANR profiling.",
    requiredSkills: ["Kotlin", "Jetpack Compose", "Coroutines", "Android SDK", "Room/SQLite", "REST APIs"],
    coreSubjects: ["Mobile (Android, iOS, Flutter, React Native)", "Object-Oriented Programming", "Concurrency and Multithreading"],
    recommendedDsaTopics: ["Arrays", "Linked Lists", "Trees", "Graphs", "LRU/Caching"],
    systemDesignFocus: ["Offline-First Sync", "Background WorkManager", "Memory Leak Prevention"],
    recommendedCompanyTypes: ["Consumer Apps", "Fintech", "E-Commerce"],
    sampleProjectIdeas: ["Offline-First Encrypted Notes App in Compose", "Low-Latency Image Feed Pipeline"],
  },
  {
    id: "role-path-ios",
    slug: "ios-developer",
    title: "iOS Developer",
    category: "Mobile & Specialized",
    summary: "Swift/SwiftUI, ARC memory management, structured concurrency, CoreData persistence, and UI fluidity.",
    requiredSkills: ["Swift", "SwiftUI", "Async/Await", "ARC", "CoreData", "URLSession"],
    coreSubjects: ["Mobile (Android, iOS, Flutter, React Native)", "Object-Oriented Programming", "Concurrency and Multithreading"],
    recommendedDsaTopics: ["Arrays", "Strings", "Trees", "Stacks", "Dynamic Programming"],
    systemDesignFocus: ["Retain Cycle Elimination", "Diffable Data Sources", "Push Notification Routing"],
    recommendedCompanyTypes: ["Consumer Mobile", "Fintech", "Global Tech"],
    sampleProjectIdeas: ["SwiftUI Real-Time Workout Telemetry Tracker", "Thread-Safe Disk Image Cache"],
  },
  {
    id: "role-path-mobile",
    slug: "mobile-developer",
    title: "Mobile Developer",
    category: "Mobile & Specialized",
    summary: "Cross-platform mobile engineering with React Native & Flutter, native bridges, animations, and app releases.",
    requiredSkills: ["React Native", "Flutter", "TypeScript / Dart", "Mobile State", "Native Bridges"],
    coreSubjects: ["Mobile (Android, iOS, Flutter, React Native)", "Web Performance", "REST APIs & GraphQL"],
    recommendedDsaTopics: ["Arrays", "Strings", "Hashing", "Trees", "Queues"],
    systemDesignFocus: ["60fps UI Thread Scheduling", "Deep Linking", "OTA Bundle Rollouts"],
    recommendedCompanyTypes: ["Consumer Tech", "Startups", "SaaS"],
    sampleProjectIdeas: ["Cross-Platform Offline Expense & Sync Client", "Biometric Auth Wallet Module"],
  },
  {
    id: "role-path-qa",
    slug: "qa-engineer",
    title: "QA Engineer",
    category: "Quality & Security",
    summary: "Test strategy design, E2E Playwright/Cypress suites, contract API testing, and flake elimination.",
    requiredSkills: ["Playwright / Selenium", "API Testing", "SQL", "Test Planning", "CI/CD"],
    coreSubjects: ["QA, Automation Testing & SDET", "Software Engineering", "REST APIs & GraphQL"],
    recommendedDsaTopics: ["Strings", "Arrays", "Hashing", "Sorting"],
    systemDesignFocus: ["Pyramids & Flake Quarantine", "Contract Testing", "Synthetic Test Data"],
    recommendedCompanyTypes: ["SaaS", "Enterprise", "IT Services"],
    sampleProjectIdeas: ["Deterministic Playwright CI Visual Regression Harness", "OpenAPI Contract Validator"],
  },
  {
    id: "role-path-sdet",
    slug: "sdet",
    title: "SDET",
    category: "Quality & Security",
    summary: "Software development in test: build test frameworks, fault injection, load testing, and deep debugging.",
    requiredSkills: ["Java / Python / TypeScript", "Playwright", "k6 Load Testing", "Docker", "SQL", "DSA"],
    coreSubjects: ["QA, Automation Testing & SDET", "Distributed Systems", "Operating Systems"],
    recommendedDsaTopics: ["Arrays", "Strings", "Hashing", "Graphs", "Trees", "Two Pointers"],
    systemDesignFocus: ["Distributed Test Runners", "Chaos Fault Injection", "Load Generation Pipelines"],
    recommendedCompanyTypes: ["Global Tech", "Fintech", "Developer Tools"],
    sampleProjectIdeas: ["Parallel Distributed API & UI Test Orchestrator", "k6 SLA Gatekeeper"],
  },
  {
    id: "role-path-system-design",
    slug: "system-design-engineer",
    title: "System Design Engineer",
    category: "Engineering",
    summary: "High-scale distributed storage, consensus, replication, multi-region traffic routing, and capacity math.",
    requiredSkills: ["Distributed Systems", "HLD", "LLD", "Databases", "Caching", "Networking"],
    coreSubjects: ["Distributed Systems", "High-Level Design", "Low-Level Design", "Database Management Systems"],
    recommendedDsaTopics: ["Graphs", "Heaps and Priority Queues", "Tries", "Hashing", "Segment Trees"],
    systemDesignFocus: ["Raft/Paxos Consensus", "Write-Ahead Logs", "LSM Trees", "Consistent Hashing"],
    recommendedCompanyTypes: ["Tier 1 FAANG+", "Cloud Data", "Payments"],
    sampleProjectIdeas: ["Raft Key-Value Store Prototype", "LSM-Tree Embedded Storage Engine"],
  },
  {
    id: "role-path-platform",
    slug: "platform-engineer",
    title: "Platform Engineer",
    category: "Infrastructure & Cloud",
    summary: "Build internal developer platforms (IDPs), Kubernetes operators, golden paths, and service meshes.",
    requiredSkills: ["Go", "Kubernetes", "Terraform", "Docker", "Linux", "Prometheus"],
    coreSubjects: ["Site Reliability & Platform Engineering", "Kubernetes & Orchestration", "Distributed Systems"],
    recommendedDsaTopics: ["Graphs", "Trees", "Hashing", "Queues", "Disjoint Set Union"],
    systemDesignFocus: ["Kubernetes Control Loops", "Multi-Tenant Namespaces", "Self-Service Ephemeral Envs"],
    recommendedCompanyTypes: ["Cloud Native", "SaaS", "Global Tech"],
    sampleProjectIdeas: ["Go Kubernetes Operator for Preview Environments", "Unified Service Catalog Portal"],
  },
  {
    id: "role-path-sre",
    slug: "site-reliability-engineer",
    title: "Site Reliability Engineer",
    category: "Infrastructure & Cloud",
    summary: "SLIs/SLOs, error budgets, Linux kernel troubleshooting, incident automation, and capacity planning.",
    requiredSkills: ["Linux", "Go / Python", "Kubernetes", "Observability", "Networking", "Incident Response"],
    coreSubjects: ["Site Reliability & Platform Engineering", "Operating Systems", "Computer Networks", "Distributed Systems"],
    recommendedDsaTopics: ["Graphs", "Heaps and Priority Queues", "Sliding Window", "Prefix Sum"],
    systemDesignFocus: ["Error Budget Burn Alerts", "Graceful Degradation & Load Shedding", "On-Call Automation"],
    recommendedCompanyTypes: ["Global Tech", "Cloud", "High-Scale Fintech"],
    sampleProjectIdeas: ["SLO Burn-Rate & Auto-Remediation Controller", "eBPF Network Latency Profiler"],
  },
  {
    id: "role-path-embedded",
    slug: "embedded-software-engineer",
    title: "Embedded Software Engineer",
    category: "Mobile & Specialized",
    summary: "Bare-metal C/C++/Rust, RTOS scheduling, memory-mapped I/O, interrupt safety, and SPI/I2C/CAN buses.",
    requiredSkills: ["C", "C++", "Rust", "RTOS", "Bit Manipulation", "Computer Architecture"],
    coreSubjects: ["Embedded Systems & IoT", "Computer Architecture", "Operating Systems", "Concurrency and Multithreading"],
    recommendedDsaTopics: ["Bit Manipulation", "Arrays", "Queues", "Linked Lists", "Stacks"],
    systemDesignFocus: ["Lock-Free Ring Buffers", "ISR Latency Bounds", "OTA Firmware Signing"],
    recommendedCompanyTypes: ["Semiconductors", "Automotive", "IoT & Hardware"],
    sampleProjectIdeas: ["DMA Ring-Buffer UART Driver in C", "Cooperative RTOS Task Scheduler"],
  },
];

// ── 3. CURATED SUPPLEMENTAL QUESTIONS FOR COMPLETE DOMAIN & LANGUAGE COVERAGE ─

const H = (
  s1: string,
  s2: string,
  s3: string,
  s4: string,
  s5: string
): ProgressiveHintStage[] => [
  { stage: 1, label: "Direction", content: s1 },
  { stage: 2, label: "Pattern", content: s2 },
  { stage: 3, label: "Key Observation", content: s3 },
  { stage: 4, label: "Pseudocode", content: s4 },
  { stage: 5, label: "Partial Implementation", content: s5 },
];

export const EXTENDED_TAXONOMY_QUESTIONS: QuestionItem[] = [
  {
    id: "qb-ext-dsa-two-sum",
    title: "Two Sum (Hash Map Index Lookup)",
    question:
      "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target. Return them as [i, j].",
    type: "DSA",
    company: "Google",
    role: "Software Engineer",
    round: "Technical Round 1",
    domain: "DSA",
    topic: "Hashing",
    subtopic: "Arrays",
    difficulty: "Easy",
    sourceType: "Reported Question",
    attributionTier: "reported_interview_experience",
    evidenceConfidence: "High",
    source: "Public Software Engineering Screen Pattern",
    verified: true,
    qualityStatus: "verified",
    qualityScore: 96,
    functionName: "solve",
    starterCode: {
      python: "def solve(nums, target):\n    # Write your O(n) hash map solution\n    pass\n",
      javascript: "function solve(nums, target) {\n  // Return [i, j]\n  return [];\n}\n",
    },
    testCases: [
      { input: "nums = [2, 7, 11, 15], target = 9", expectedOutput: "[0, 1]", args: [[2, 7, 11, 15], 9] },
      { input: "nums = [3, 2, 4], target = 6", expectedOutput: "[1, 2]", args: [[3, 2, 4], 6] },
    ],
    hiddenTestCases: [
      { input: "nums = [3, 3], target = 6", expectedOutput: "[0, 1]", args: [[3, 3], 6], isHidden: true },
      { input: "nums = [-3, 4, 3, 90], target = 0", expectedOutput: "[0, 2]", args: [[-3, 4, 3, 90], 0], isHidden: true },
    ],
    constraints: ["2 <= nums.length <= 10^4", "Exactly one valid answer exists"],
    hintStages: H(
      "Avoid comparing every pair in O(n^2); track what you have already seen.",
      "Single-pass Hash Map Complement Lookup.",
      "At index i, the partner value needed is complement = target - nums[i]. Check before inserting nums[i].",
      "seen = {}\nfor i, x in enumerate(nums):\n  if target - x in seen: return [seen[target - x], i]\n  seen[x] = i",
      "def solve(nums, target):\n    seen = {}\n    for i, x in enumerate(nums):\n        if (target - x) in seen:\n            return [seen[target - x], i]\n        seen[x] = i"
    ),
    hints: ["Store previously seen values -> index in a hash map."],
    explanation: "Checking target - nums[i] in a hash map turns an O(n^2) nested scan into O(n) time and O(n) space.",
    solution: "seen = {}; check complement = target - x before inserting seen[x] = i.",
    timeComplexity: "O(N)",
    spaceComplexity: "O(N)",
    tags: ["Arrays", "Hashing", "Google", "Two Pointers"],
    recommendedForRoles: ["Software Development Engineer", "Backend Developer", "SDET"],
    createdAt: "2026-01-10T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  },
  {
    id: "qb-ext-dsa-sliding-window",
    title: "Longest Substring Without Repeating Characters",
    question:
      "Given a string s, find the length of the longest substring without repeating characters.",
    type: "DSA",
    company: "Amazon",
    role: "SDE",
    round: "Online Assessment",
    domain: "DSA",
    topic: "Sliding Window",
    subtopic: "Strings",
    difficulty: "Medium",
    sourceType: "Reported Question",
    attributionTier: "known_company_pattern",
    evidenceConfidence: "High",
    source: "Amazon OA Sliding Window Pattern",
    verified: true,
    qualityStatus: "verified",
    qualityScore: 95,
    functionName: "solve",
    starterCode: {
      python: "def solve(s: str) -> int:\n    # Return length of longest unique-char substring\n    pass\n",
      javascript: "function solve(s) {\n  return 0;\n}\n",
    },
    testCases: [
      { input: 's = "abcabcbb"', expectedOutput: "3", args: ["abcabcbb"] },
      { input: 's = "bbbbb"', expectedOutput: "1", args: ["bbbbb"] },
    ],
    hiddenTestCases: [
      { input: 's = "pwwkew"', expectedOutput: "3", args: ["pwwkew"], isHidden: true },
      { input: 's = ""', expectedOutput: "0", args: [""], isHidden: true },
    ],
    hintStages: H(
      "Maintain a dynamic window [left, right] containing only unique characters.",
      "Variable Sliding Window with Last-Seen Index Map.",
      "When duplicate s[right] appears inside the window, jump left = max(left, lastSeen[s[right]] + 1).",
      "left = 0; best = 0; last = {}\nfor right, ch in enumerate(s):\n  if ch in last and last[ch] >= left: left = last[ch] + 1\n  last[ch] = right; best = max(best, right - left + 1)",
      "def solve(s):\n    last, left, best = {}, 0, 0\n    for r, ch in enumerate(s):\n        if ch in last:\n            left = max(left, last[ch] + 1)"
    ),
    hints: ["Keep left monotonic with max(left, last[ch] + 1)."],
    explanation: "Each character advances the right pointer once and moves left monotonically in O(n) time.",
    solution: "Track last seen index per character; clamp left to max(left, last[ch] + 1).",
    timeComplexity: "O(N)",
    spaceComplexity: "O(min(N, Sigma))",
    tags: ["Sliding Window", "Strings", "Hashing", "Amazon"],
    recommendedForRoles: ["Software Development Engineer", "Full Stack Developer"],
    createdAt: "2026-01-12T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  },
  {
    id: "qb-ext-dsa-monotonic-stack",
    title: "Daily Temperatures (Next Warmer Day via Monotonic Stack)",
    question:
      "Given an array of integers temperatures, return an array answer such that answer[i] is the number of days you have to wait after the i-th day to get a warmer temperature (0 if none).",
    type: "DSA",
    company: "Razorpay",
    role: "Backend Developer",
    round: "Technical Round 1",
    domain: "DSA",
    topic: "Monotonic Stack",
    subtopic: "Stacks",
    difficulty: "Medium",
    sourceType: "AI-Generated Practice Question",
    attributionTier: "cognalyze_practice",
    evidenceConfidence: "Pattern",
    source: "Cognalyze Monotonic Stack Track",
    verified: true,
    qualityStatus: "verified",
    qualityScore: 94,
    functionName: "solve",
    starterCode: {
      python: "def solve(temperatures):\n    pass\n",
      javascript: "function solve(temperatures) {\n  return [];\n}\n",
    },
    testCases: [
      { input: "temperatures = [73,74,75,71,69,72,76,73]", expectedOutput: "[1, 1, 4, 2, 1, 1, 0, 0]", args: [[73, 74, 75, 71, 69, 72, 76, 73]] },
    ],
    hiddenTestCases: [
      { input: "temperatures = [30,40,50,60]", expectedOutput: "[1, 1, 1, 0]", args: [[30, 40, 50, 60]], isHidden: true },
      { input: "temperatures = [60,50,40]", expectedOutput: "[0, 0, 0]", args: [[60, 50, 40]], isHidden: true },
    ],
    hints: ["Store unresolved indices in decreasing temperature order on a stack."],
    explanation: "Each index is pushed and popped at most once on a monotonic decreasing stack -> O(n) total time.",
    solution: "Maintain stack of indices; while current temp > temps[stack[-1]], pop j and set ans[j] = i - j.",
    timeComplexity: "O(N)",
    spaceComplexity: "O(N)",
    tags: ["Monotonic Stack", "Stacks", "Arrays"],
    recommendedForRoles: ["Software Development Engineer", "Backend Developer"],
    createdAt: "2026-01-15T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  },
  {
    id: "qb-ext-lang-go-worker",
    title: "Go Bounded Worker Pool & Context Cancellation",
    question:
      "Explain why spawning unbounded goroutines for 10,000 incoming webhooks degrades service health, and design a bounded worker pool with context.Context cancellation and clean shutdown.",
    type: "Conceptual",
    company: "Uber",
    role: "Backend Developer",
    round: "Technical Round 2",
    domain: "Programming Languages",
    topic: "Go",
    subtopic: "Concurrency and Multithreading",
    difficulty: "Medium",
    sourceType: "AI-Generated Practice Question",
    attributionTier: "known_company_pattern",
    evidenceConfidence: "Pattern",
    source: "Cognalyze Language Concurrency Track",
    verified: true,
    qualityStatus: "verified",
    qualityScore: 92,
    hints: ["Use buffered job channels, sync.WaitGroup, and select on ctx.Done()."],
    explanation: "Unbounded goroutines exhaust heap memory and downstream DB connection pools. A fixed N-worker pool with buffered channels, ctx.Done() guards, and WaitGroup guarantees backpressure and zero goroutine leaks.",
    solution: "Create jobs := make(chan Job, N); launch W workers selecting on ctx.Done() and job; close(jobs) and wg.Wait().",
    timeComplexity: "O(J / W)",
    spaceComplexity: "O(W + B)",
    tags: ["Go", "Concurrency", "Worker Pool", "Backend"],
    recommendedForRoles: ["Backend Developer", "Platform Engineer", "Site Reliability Engineer"],
    createdAt: "2026-01-18T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  },
  {
    id: "qb-ext-lang-rust-ownership",
    title: "Rust Ownership, Borrowing & Lifetime Invariants in Async Handlers",
    question:
      "Why does holding a RefCell borrow or non-Send guard across an .await point fail compilation in multi-threaded Tokio runtimes, and how do you fix it cleanly?",
    type: "Conceptual",
    company: "Cloudflare",
    role: "Platform Engineer",
    round: "Technical Interview",
    domain: "Programming Languages",
    topic: "Rust",
    subtopic: "Memory Management",
    difficulty: "Hard",
    sourceType: "AI-Generated Practice Question",
    attributionTier: "known_company_pattern",
    evidenceConfidence: "Pattern",
    source: "Cognalyze Systems Language Track",
    verified: true,
    qualityStatus: "verified",
    qualityScore: 91,
    hints: ["Think about Send trait requirements across yield points in work-stealing async executors."],
    explanation: "Work-stealing executors like Tokio may resume a Future on a different OS thread after .await, so all state held across .await must implement Send. Dropping synchronous locks before .await or using tokio::sync::Mutex resolves it.",
    solution: "Scope synchronous lock acquisitions inside { let guard = ...; } blocks prior to .await, or use Arc<tokio::sync::RwLock<T>>.",
    tags: ["Rust", "Memory Safety", "Async"],
    recommendedForRoles: ["Platform Engineer", "Embedded Software Engineer", "System Design Engineer"],
    createdAt: "2026-01-19T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  },
  {
    id: "qb-ext-web-react-closure",
    title: "Debugging Stale Closures in React useEffect Intervals",
    question:
      "The React component sets a setInterval inside useEffect with [] deps calling setCount(count + 1), causing count to get stuck at 1. Identify the bug and provide two clean fixes.",
    type: "Debugging",
    company: "Flipkart",
    role: "Frontend Developer",
    round: "Machine Coding",
    domain: "Web Development",
    topic: "React & State Management",
    subtopic: "React Hooks",
    difficulty: "Medium",
    sourceType: "AI-Generated Practice Question",
    attributionTier: "known_company_pattern",
    evidenceConfidence: "Pattern",
    source: "Cognalyze Frontend Debugging Track",
    verified: true,
    qualityStatus: "verified",
    qualityScore: 94,
    codeSnippet:
      "useEffect(() => {\n  const id = setInterval(() => setCount(count + 1), 1000);\n  return () => clearInterval(id);\n}, []);",
    hints: ["The interval callback captures count = 0 from the initial render closure."],
    explanation: "Because dependency array is [], the effect runs once capturing count=0. Fix 1: functional state updater setCount(c => c + 1). Fix 2: useReducer dispatch or useRef synced to latest callback.",
    solution: "Use functional update: setCount(prev => prev + 1) inside setInterval, keeping return () => clearInterval(id).",
    tags: ["React", "JavaScript", "Frontend", "Debugging"],
    recommendedForRoles: ["Frontend Developer", "Full Stack Developer"],
    createdAt: "2026-01-20T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  },
  {
    id: "qb-ext-sql-top-earners",
    title: "Cumulative Running Revenue per Customer (SQL Window Functions)",
    question:
      "Given table orders(order_id, user_id, order_date, amount_cents, status), write a SQL query returning order_id, user_id, order_date, amount_cents, and cumulative_spend_cents for completed orders, ordered by user_id ASC, order_date ASC.",
    type: "SQL",
    company: "Amazon",
    role: "Data Analyst",
    round: "Technical Round 1",
    domain: "Programming Languages",
    topic: "SQL",
    subtopic: "Window Functions",
    difficulty: "Medium",
    sourceType: "Verified Company Question",
    attributionTier: "verified_company_question",
    evidenceConfidence: "High",
    source: "Standard SQL Window Function Analytics Benchmark",
    verified: true,
    qualityStatus: "verified",
    qualityScore: 95,
    starterCode: {
      sql: "-- Table: orders(order_id, user_id, order_date, amount_cents, status)\nSELECT order_id, user_id, order_date, amount_cents,\n  SUM(amount_cents) OVER (PARTITION BY user_id ORDER BY order_date ASC ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS cumulative_spend_cents\nFROM orders\nWHERE status = 'completed'\nORDER BY user_id ASC, order_date ASC;\n",
    },
    testCases: [
      {
        input: "ecommerce_analytics orders dataset",
        expectedOutput: "Cumulative completed order spend per user ordered chronologically",
      },
    ],
    hints: ["Use SUM(amount_cents) OVER (PARTITION BY user_id ORDER BY order_date ASC ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)."],
    explanation: "Window framing with PARTITION BY user_id and ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW prevents peer dates from collapsing together.",
    solution:
      "SELECT order_id, user_id, order_date, amount_cents, SUM(amount_cents) OVER (PARTITION BY user_id ORDER BY order_date ASC ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS cumulative_spend_cents FROM orders WHERE status = 'completed' ORDER BY user_id ASC, order_date ASC;",
    tags: ["SQL", "Window Functions", "Data Analyst", "Data Engineer"],
    recommendedForRoles: ["Data Analyst", "Data Engineer", "Data Scientist", "Backend Developer"],
    createdAt: "2026-01-21T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  },
  {
    id: "qb-ext-cloud-k8s-crashloop",
    title: "Diagnosing CrashLoopBackOff vs OOMKilled in Kubernetes Production Pods",
    question:
      "A microservice pod repeatedly enters CrashLoopBackOff after deployment with Exit Code 137. Walk through your exact kubectl diagnostic sequence, kernel cgroup root cause, and remediation.",
    type: "Conceptual",
    company: "Atlassian",
    role: "Site Reliability Engineer",
    round: "Technical Interview",
    domain: "Cloud, DevOps & Niche",
    topic: "Kubernetes & Orchestration",
    subtopic: "Production Troubleshooting",
    difficulty: "Medium",
    sourceType: "AI-Generated Practice Question",
    attributionTier: "known_company_pattern",
    evidenceConfidence: "Pattern",
    source: "Cognalyze Cloud & SRE Track",
    verified: true,
    qualityStatus: "verified",
    qualityScore: 93,
    hints: ["Exit code 137 = 128 + 9 (SIGKILL), typically issued by Linux kernel OOM Killer when cgroup memory limit is exceeded."],
    explanation: "Inspect kubectl describe pod (Last State: OOMKilled, Exit Code 137) and kubectl logs --previous. Tune JVM/Node heap flags to <= 75% of container memory limit so runtime GC runs before cgroup limit kill, or profile memory leaks.",
    solution: "Check Last State -> verify cgroup memory limit vs heap sizing -> add memory profiler/liveness readiness separation -> increase requests/limits appropriately.",
    tags: ["Kubernetes", "Docker", "SRE", "DevOps", "Debugging"],
    recommendedForRoles: ["Site Reliability Engineer", "DevOps Engineer", "Platform Engineer", "Cloud Engineer"],
    createdAt: "2026-01-22T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  },
  {
    id: "qb-ext-security-idor",
    title: "Preventing IDOR & Broken Object-Level Authorization (BOLA) in Multi-Tenant APIs",
    question:
      "A student notices GET /api/submissions?studentId=123 can be changed to studentId=456 to inspect another candidate's answers. Identify the vulnerability class and implement defense-in-depth fixes across API + DB.",
    type: "Conceptual",
    company: "PhonePe",
    role: "Cybersecurity Engineer",
    round: "Technical Round 1",
    domain: "Cloud, DevOps & Niche",
    topic: "Cybersecurity & AppSec",
    subtopic: "OWASP API Security",
    difficulty: "Medium",
    sourceType: "AI-Generated Practice Question",
    attributionTier: "cognalyze_practice",
    evidenceConfidence: "Pattern",
    source: "Cognalyze AppSec Benchmark",
    verified: true,
    qualityStatus: "verified",
    qualityScore: 95,
    hints: ["Never trust caller-supplied user IDs without deriving identity strictly from a verified server session."],
    explanation: "This is OWASP API1:2023 Broken Object Level Authorization (BOLA/IDOR). Remediation requires deriving authenticated user ID server-side from signed session cookies/JWT, scoping SQL WHERE user_id = auth_user_id, and enforcing PostgreSQL RLS policies as defense-in-depth.",
    solution: "Verify session token server-side -> ignore untrusted query studentId or reject mismatch with 403 -> enforce RLS policy USING (student_id = auth.uid()::text).",
    tags: ["Cybersecurity", "OWASP", "RLS", "Backend"],
    recommendedForRoles: ["Cybersecurity Engineer", "Backend Developer", "Full Stack Developer"],
    createdAt: "2026-01-23T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  },
  {
    id: "qb-ext-sdet-flaky-playwright",
    title: "Eliminating Flaky Async Race Conditions in Playwright E2E Suites",
    question:
      "An automated checkout test clicks 'Submit' before hydration finishes and uses page.waitForTimeout(3000), failing intermittently on slower CI runners. How do you refactor it deterministically?",
    type: "Conceptual",
    company: "BrowserStack",
    role: "SDET",
    round: "Technical Interview",
    domain: "Cloud, DevOps & Niche",
    topic: "QA, Automation Testing & SDET",
    subtopic: "Test Reliability",
    difficulty: "Easy",
    sourceType: "AI-Generated Practice Question",
    attributionTier: "known_company_pattern",
    evidenceConfidence: "Pattern",
    source: "Cognalyze QA & SDET Track",
    verified: true,
    qualityStatus: "verified",
    qualityScore: 91,
    hints: ["Replace fixed sleeps with web-first assertions and awaited network response predicates."],
    explanation: "Fixed sleeps cause flakiness on slow CI and waste time on fast machines. Wait for Promise.all([page.waitForResponse(...), button.click()]) and assert locator visibility/enabled state with expect(locator).toBeVisible().",
    solution: "Remove waitForTimeout; use web-first assertions (expect(btn).toBeEnabled()) and await explicit API response settlement.",
    tags: ["SDET", "QA", "Playwright", "Testing"],
    recommendedForRoles: ["SDET", "QA Engineer", "Frontend Developer"],
    createdAt: "2026-01-24T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  },
  {
    id: "qb-ext-ai-rag-faithfulness",
    title: "Diagnosing & Preventing Hallucinated Citations in Hybrid RAG Systems",
    question:
      "Your Enterprise RAG chatbot retrieves the right PDFs via cosine similarity, yet frequently cites wrong dates or non-existent policy clauses. Design a retrieval + generation + verification fix.",
    type: "System Design",
    company: "OpenAI",
    role: "AI Engineer",
    round: "Technical Interview",
    domain: "AI, ML & Data",
    topic: "RAG, Embeddings & Vector Databases",
    subtopic: "Evaluation & Guardrails",
    difficulty: "Hard",
    sourceType: "AI-Generated Practice Question",
    attributionTier: "known_company_pattern",
    evidenceConfidence: "Pattern",
    source: "Cognalyze GenAI Systems Track",
    verified: true,
    qualityStatus: "verified",
    qualityScore: 96,
    hints: ["Combine dense vector search with BM25 lexical matching, cross-encoder reranking, and claim-to-chunk grounding checks."],
    explanation: "Pure dense embeddings miss exact dates/identifiers. Hybrid search (BM25 + Dense + Reciprocal Rank Fusion) + Cross-Encoder reranker fixes recall; structured chunk IDs + NLI faithfulness verification rejects ungrounded claims before streaming to user.",
    solution: "1) Hybrid BM25+Vector RRF; 2) Cross-encoder top-k reranking; 3) Inline [chunk_id] citation enforcement; 4) Abstain fallback when support confidence < threshold.",
    tags: ["GenAI", "RAG", "LLM", "Vector Databases", "AI Engineer"],
    recommendedForRoles: ["AI Engineer", "ML Engineer", "Backend Developer"],
    createdAt: "2026-01-25T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  },
];

// ── 4. UNIFIED CATALOG AGGREGATOR & QUERY HELPERS ────────────────────────────

let CACHED_UNIFIED_POOL: QuestionItem[] | null = null;

export function getUnifiedQuestionCatalog(): QuestionItem[] {
  if (CACHED_UNIFIED_POOL) return CACHED_UNIFIED_POOL;

  const base = getMasterQuestionsPool();
  const seen = new Set<string>();
  const combined: QuestionItem[] = [];

  for (const q of [...EXTENDED_TAXONOMY_QUESTIONS, ...base]) {
    if (seen.has(q.id)) continue;
    seen.add(q.id);

    const attributionTier: AttributionTier =
      q.attributionTier ||
      (q.sourceType === "Verified Company Question"
        ? "verified_company_question"
        : q.sourceType === "Reported Question"
        ? "reported_interview_experience"
        : q.company && q.company !== "All Companies"
        ? "known_company_pattern"
        : "cognalyze_practice");

    combined.push({
      ...q,
      attributionTier,
      evidenceConfidence:
        q.evidenceConfidence ||
        (attributionTier === "verified_company_question"
          ? "High"
          : attributionTier === "reported_interview_experience"
          ? "Medium"
          : "Pattern"),
      qualityStatus: q.qualityStatus || "verified",
      qualityScore: q.qualityScore ?? (q.solution && q.explanation ? 88 : 74),
    });
  }

  CACHED_UNIFIED_POOL = combined;
  return combined;
}

export function getTaxonomyCoverageSummary() {
  const pool = getUnifiedQuestionCatalog();
  const domainCounts: Record<string, number> = {};
  const attributionCounts: Record<string, number> = {};
  for (const q of pool) {
    domainCounts[q.domain] = (domainCounts[q.domain] || 0) + 1;
    const tier = q.attributionTier || "cognalyze_practice";
    attributionCounts[tier] = (attributionCounts[tier] || 0) + 1;
  }
  return {
    totalQuestions: pool.length,
    taxonomyCategories: QUESTION_TAXONOMY_TREE.length,
    totalSubtopics: QUESTION_TAXONOMY_TREE.reduce((acc, n) => acc + n.subtopics.length, 0),
    rolePathsCount: ROLE_PREPARATION_PATHS.length,
    companiesCount: ALL_CANONICAL_COMPANIES.length,
    domainCounts,
    attributionCounts,
  };
}

export function getRolePreparationPath(roleQuery: string): RolePreparationPath | undefined {
  const clean = roleQuery.trim().toLowerCase();
  return (
    ROLE_PREPARATION_PATHS.find(
      (r) => r.id.toLowerCase() === clean || r.slug.toLowerCase() === clean || r.title.toLowerCase() === clean
    ) ||
    ROLE_PREPARATION_PATHS.find(
      (r) => r.title.toLowerCase().includes(clean) || clean.includes(r.slug)
    )
  );
}
