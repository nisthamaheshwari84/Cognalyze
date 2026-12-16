/**
 * lib/dna/taxonomy.ts
 * CANONICAL SKILL TAXONOMY
 * 
 * Rules:
 * 1. Every skill maps to a single canonical skillId.
 * 2. Aliases map variations (e.g. "React.js", "ReactJS" -> "react").
 * 3. Supports categories, parent-child, related skills, prerequisites.
 * 4. Levels: 0=Unknown, 1=Familiar, 2=Beginner, 3=Intermediate, 4=Advanced, 5=Strongly Demonstrated.
 * 5. Unknown is explicitly distinct from zero.
 */

import { getSkillBySlug, resolveSkillSlug } from "@/lib/skills/v2/catalog";

export type SkillCategory =
  | "Languages"
  | "Frontend"
  | "Backend & APIs"
  | "Data & Databases"
  | "Core CS & DSA"
  | "DevOps & Cloud"
  | "AI & ML"
  | "Communication & Behavioral";

export interface CanonicalSkill {
  skillId: string;
  name: string;
  aliases: string[];
  category: SkillCategory;
  parentSkillId?: string;
  childSkillIds?: string[];
  relatedSkillIds?: string[];
  prerequisites?: string[];
  proficiencyLevels: Record<1 | 2 | 3 | 4 | 5, { label: string; description: string }>;
}

export const CANONICAL_SKILL_TAXONOMY: Record<string, CanonicalSkill> = {
  // ── Languages ──
  python: {
    skillId: "python",
    name: "Python",
    aliases: ["python", "py", "python3", "python 3", "cpython"],
    category: "Languages",
    relatedSkillIds: ["fastapi", "django", "machine_learning"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Basic syntax, loops, and standard library data types." },
      2: { label: "Beginner", description: "Able to write scripts, functions, and work with files." },
      3: { label: "Intermediate", description: "OOP, generators, decorators, asynchronous programming, pip packages." },
      4: { label: "Advanced", description: "Performance optimization, memory profiling, metaprogramming, concurrency." },
      5: { label: "Strongly Demonstrated", description: "Multi-source verified in production frameworks, assessments, and high-quality repositories." }
    }
  },
  javascript: {
    skillId: "javascript",
    name: "JavaScript",
    aliases: ["javascript", "js", "es6", "es2020", "vanilla js", "ecmascript"],
    category: "Languages",
    childSkillIds: ["react", "node", "typescript"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Variables, DOM manipulation, simple events." },
      2: { label: "Beginner", description: "ES6 syntax, arrow functions, promises, fetch API." },
      3: { label: "Intermediate", description: "Async/await, closures, prototypes, event loop, error handling." },
      4: { label: "Advanced", description: "V8 internals, memory leak isolation, custom bundling, web workers." },
      5: { label: "Strongly Demonstrated", description: "Architected modern frontend/backend apps with verified benchmarks." }
    }
  },
  typescript: {
    skillId: "typescript",
    name: "TypeScript",
    aliases: ["typescript", "ts"],
    category: "Languages",
    parentSkillId: "javascript",
    relatedSkillIds: ["react", "node"],
    prerequisites: ["javascript"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Basic types, interfaces, and function signatures." },
      2: { label: "Beginner", description: "Generics, union/intersection types, tsconfig setup." },
      3: { label: "Intermediate", description: "Conditional types, mapped types, utility types, strict mode." },
      4: { label: "Advanced", description: "Type-level programming, AST transforms, complex template literal types." },
      5: { label: "Strongly Demonstrated", description: "Enterprise-grade type safety verified across multi-package repos." }
    }
  },
  java: {
    skillId: "java",
    name: "Java",
    aliases: ["java", "java8", "java 17", "java 21", "core java", "openjdk"],
    category: "Languages",
    relatedSkillIds: ["spring_boot", "dsa"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Basic syntax, primitive types, control flow." },
      2: { label: "Beginner", description: "OOP concepts, encapsulation, inheritance, basic collections." },
      3: { label: "Intermediate", description: "Multithreading, streams, generics, JVM memory basics." },
      4: { label: "Advanced", description: "JVM tuning, GC profiling, reactive streams, concurrency utilities." },
      5: { label: "Strongly Demonstrated", description: "High-throughput enterprise services verified via assessments and code." }
    }
  },
  cpp: {
    skillId: "cpp",
    name: "C++",
    aliases: ["cpp", "c++", "c/c++", "c plus plus", "modern c++"],
    category: "Languages",
    relatedSkillIds: ["dsa"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Pointers, arrays, basic functions." },
      2: { label: "Beginner", description: "OOP, basic STL vectors and strings." },
      3: { label: "Intermediate", description: "STL algorithms, templates, dynamic memory management, references." },
      4: { label: "Advanced", description: "Move semantics, RAII, custom allocators, smart pointers, lock-free queues." },
      5: { label: "Strongly Demonstrated", description: "Competitive programming achievements or low-latency systems code." }
    }
  },
  golang: {
    skillId: "golang",
    name: "Go",
    aliases: ["go", "golang"],
    category: "Languages",
    relatedSkillIds: ["docker", "rest_api", "system_design"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Go syntax, structs, slices, maps." },
      2: { label: "Beginner", description: "Interfaces, error handling, basic HTTP servers." },
      3: { label: "Intermediate", description: "Goroutines, channels, context, sync package." },
      4: { label: "Advanced", description: "Memory layout, garbage collection tuning, high-concurrency microservices." },
      5: { label: "Strongly Demonstrated", description: "Production-grade concurrent backend verified in repositories." }
    }
  },
  rust: {
    skillId: "rust",
    name: "Rust",
    aliases: ["rust", "rustlang"],
    category: "Languages",
    relatedSkillIds: ["system_design"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Syntax, ownership basics, cargo, primitive types." },
      2: { label: "Beginner", description: "Borrow checker, structs, enums, pattern matching." },
      3: { label: "Intermediate", description: "Traits, lifetimes, smart pointers, error handling with Result/Option." },
      4: { label: "Advanced", description: "Unsafe rust, concurrency, async tokio, macro programming." },
      5: { label: "Strongly Demonstrated", description: "Production systems, high performance CLI tools or engines." }
    }
  },

  // ── Frontend ──
  react: {
    skillId: "react",
    name: "React",
    aliases: ["react", "react.js", "reactjs", "react js"],
    category: "Frontend",
    parentSkillId: "javascript",
    relatedSkillIds: ["nextjs", "typescript"],
    prerequisites: ["javascript"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "JSX, props, basic functional components." },
      2: { label: "Beginner", description: "useState, useEffect, event handling, simple forms." },
      3: { label: "Intermediate", description: "Custom hooks, useContext, performance profiling (useMemo/useCallback), router." },
      4: { label: "Advanced", description: "Server components, reconciliation engine, state architectures, micro-frontends." },
      5: { label: "Strongly Demonstrated", description: "Shipped complex production web apps with verified tests and audit." }
    }
  },
  nextjs: {
    skillId: "nextjs",
    name: "Next.js",
    aliases: ["next.js", "nextjs", "next js", "next"],
    category: "Frontend",
    parentSkillId: "react",
    relatedSkillIds: ["react", "typescript"],
    prerequisites: ["react"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "File-system routing, pages router basics." },
      2: { label: "Beginner", description: "App router, SSR vs SSG, Link component." },
      3: { label: "Intermediate", description: "Server actions, middleware, API routes, streaming, ISR." },
      4: { label: "Advanced", description: "Edge runtime, partial prerendering, cache strategies, cold start tuning." },
      5: { label: "Strongly Demonstrated", description: "Full-stack Next.js applications deployed with production telemetry." }
    }
  },
  html_css: {
    skillId: "html_css",
    name: "HTML5 & Modern CSS",
    aliases: ["html", "html5", "css", "css3", "tailwind", "responsive design"],
    category: "Frontend",
    proficiencyLevels: {
      1: { label: "Familiar", description: "Semantic tags, basic selectors, margins/padding." },
      2: { label: "Beginner", description: "Flexbox, basic media queries, forms, accessibility attributes." },
      3: { label: "Intermediate", description: "CSS Grid, Tailwind CSS, animations, responsive layouts." },
      4: { label: "Advanced", description: "CSS architecture, subgrid, container queries, rendering engine paint cycles." },
      5: { label: "Strongly Demonstrated", description: "Pixel-perfect accessible design systems verified on live sites." }
    }
  },

  // ── Backend & APIs ──
  node: {
    skillId: "node",
    name: "Node.js",
    aliases: ["node", "node.js", "nodejs", "node js", "express", "express.js"],
    category: "Backend & APIs",
    parentSkillId: "javascript",
    relatedSkillIds: ["rest_api", "sql"],
    prerequisites: ["javascript"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "npm basics, running scripts, standard modules." },
      2: { label: "Beginner", description: "Express routing, middleware, JSON responses." },
      3: { label: "Intermediate", description: "Streams, event emitter, JWT auth, database connections." },
      4: { label: "Advanced", description: "Cluster module, libuv event loop tuning, async hooks, memory profiling." },
      5: { label: "Strongly Demonstrated", description: "Scalable backend services tested with high load and security audits." }
    }
  },
  fastapi: {
    skillId: "fastapi",
    name: "FastAPI",
    aliases: ["fastapi", "fast api"],
    category: "Backend & APIs",
    parentSkillId: "python",
    relatedSkillIds: ["python", "rest_api"],
    prerequisites: ["python"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Basic route decorators, uvicorn startup." },
      2: { label: "Beginner", description: "Pydantic models, request validation, path/query params." },
      3: { label: "Intermediate", description: "Dependency injection, async endpoints, OAuth2/JWT security." },
      4: { label: "Advanced", description: "Background tasks, custom middleware, database connection pooling, WebSockets." },
      5: { label: "Strongly Demonstrated", description: "High-performance async APIs integrated with real datastores and AI models." }
    }
  },
  rest_api: {
    skillId: "rest_api",
    name: "REST APIs",
    aliases: ["rest", "rest api", "rest apis", "restful api", "restful apis", "api design"],
    category: "Backend & APIs",
    relatedSkillIds: ["node", "fastapi"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "HTTP methods (GET, POST, PUT, DELETE), status codes." },
      2: { label: "Beginner", description: "CRUD endpoint design, request body parsing, query filters." },
      3: { label: "Intermediate", description: "Pagination, rate limiting, error schemas, authentication headers." },
      4: { label: "Advanced", description: "Idempotency keys, API versioning, OpenAPI specs, caching (ETags)." },
      5: { label: "Strongly Demonstrated", description: "Enterprise REST contracts with automated testing and OpenAPI validation." }
    }
  },
  system_design: {
    skillId: "system_design",
    name: "System Design",
    aliases: ["system design", "distributed systems", "software architecture", "scalability"],
    category: "Backend & APIs",
    relatedSkillIds: ["sql", "docker"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Client-server architecture, DNS, load balancing basics." },
      2: { label: "Beginner", description: "Horizontal vs vertical scaling, stateless servers, caching." },
      3: { label: "Intermediate", description: "Database sharding, replication, message queues, CAP theorem." },
      4: { label: "Advanced", description: "Distributed transactions, consensus (Raft/Paxos), event sourcing, high availability." },
      5: { label: "Strongly Demonstrated", description: "Proven architecture and deployment of multi-tier distributed systems." }
    }
  },

  // ── Data & Databases ──
  sql: {
    skillId: "sql",
    name: "SQL & Relational Databases",
    aliases: ["sql", "sqlite", "relational database", "rdbms"],
    category: "Data & Databases",
    proficiencyLevels: {
      1: { label: "Familiar", description: "Basic SELECT, WHERE, INSERT, UPDATE, DELETE queries." },
      2: { label: "Beginner", description: "JOINs (INNER, LEFT), GROUP BY, aggregate functions, primary keys." },
      3: { label: "Intermediate", description: "Subqueries, transactions, indexes, normalization (1NF-3NF)." },
      4: { label: "Advanced", description: "Window functions, query execution plan analysis, index optimization, locking." },
      5: { label: "Strongly Demonstrated", description: "Tuned complex relational databases under high concurrency with verified proofs." }
    }
  },
  postgresql: {
    skillId: "postgresql",
    name: "PostgreSQL",
    aliases: ["postgresql", "postgres", "psql"],
    category: "Data & Databases",
    parentSkillId: "sql",
    proficiencyLevels: {
      1: { label: "Familiar", description: "Basic PostgreSQL schemas, psql CLI, data types." },
      2: { label: "Beginner", description: "Foreign keys, constraints, JSONB column querying, basic indexes." },
      3: { label: "Intermediate", description: "EXPLAIN ANALYZE, vacuuming, CTEs, window functions, migration scripts." },
      4: { label: "Advanced", description: "Partial indexes, partitioning, connection pooling (PgBouncer), MVCC concurrency." },
      5: { label: "Strongly Demonstrated", description: "Production PostgreSQL architecture with replication, WAL management, and benchmarks." }
    }
  },
  mysql: {
    skillId: "mysql",
    name: "MySQL",
    aliases: ["mysql", "mariadb"],
    category: "Data & Databases",
    parentSkillId: "sql",
    proficiencyLevels: {
      1: { label: "Familiar", description: "Basic MySQL installation and standard SQL syntax." },
      2: { label: "Beginner", description: "InnoDB tables, indexes, constraints, character encodings." },
      3: { label: "Intermediate", description: "Replication basics, slow query log analysis, optimizer hints." },
      4: { label: "Advanced", description: "InnoDB buffer pool tuning, transactions, deadlock debugging." },
      5: { label: "Strongly Demonstrated", description: "High-scale MySQL clustering and query optimization verified in production." }
    }
  },
  nosql: {
    skillId: "nosql",
    name: "NoSQL & Key-Value Stores",
    aliases: ["nosql", "mongodb", "mongo", "redis", "dynamodb", "cassandra"],
    category: "Data & Databases",
    relatedSkillIds: ["sql"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Document/key-value concepts, JSON storage." },
      2: { label: "Beginner", description: "Basic CRUD in MongoDB or Redis SET/GET." },
      3: { label: "Intermediate", description: "Redis TTL, pub/sub, MongoDB aggregation pipelines, indexing." },
      4: { label: "Advanced", description: "Distributed Redis caching, cluster replication, eviction strategies." },
      5: { label: "Strongly Demonstrated", description: "Engineered sub-millisecond cache layers or large-scale document pipelines." }
    }
  },

  // ── Core CS & DSA ──
  dsa: {
    skillId: "dsa",
    name: "Data Structures & Algorithms",
    aliases: ["dsa", "data structures", "algorithms", "problem solving", "competitive programming", "leetcode"],
    category: "Core CS & DSA",
    proficiencyLevels: {
      1: { label: "Familiar", description: "Arrays, strings, time complexity basics (Big-O)." },
      2: { label: "Beginner", description: "Linked lists, stacks, queues, hash maps, binary search." },
      3: { label: "Intermediate", description: "Trees, graphs, BFS/DFS, recursion, sorting algorithms." },
      4: { label: "Advanced", description: "Dynamic programming, sliding window, backtracking, segment trees, trie." },
      5: { label: "Strongly Demonstrated", description: "High rating in competitive programming or verified 150+ medium/hard algorithmic solves." }
    }
  },
  code_comprehension: {
    skillId: "code_comprehension",
    name: "Code Comprehension & Debugging",
    aliases: ["code_comprehension", "code comprehension", "codebase exploration", "code reading", "root cause analysis"],
    category: "Core CS & DSA",
    relatedSkillIds: ["cs_fundamentals", "system_design", "typescript"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Able to read and navigate basic scripts." },
      2: { label: "Beginner", description: "Understands module structures, function signatures, and data models." },
      3: { label: "Intermediate", description: "Traces multi-file execution paths, identifies root causes, and applies targeted patches." },
      4: { label: "Advanced", description: "Audits concurrency, idempotency, security invariants, and complex data flows." },
      5: { label: "Strongly Demonstrated", description: "Mastery of unfamiliar codebases verified through multi-step assessment evidence." }
    }
  },
  cs_fundamentals: {
    skillId: "cs_fundamentals",
    name: "Computer Science Fundamentals",
    aliases: ["cs fundamentals", "operating systems", "os", "computer networks", "dbms", "oop"],
    category: "Core CS & DSA",
    proficiencyLevels: {
      1: { label: "Familiar", description: "Basic memory concepts, processes, TCP/IP overview." },
      2: { label: "Beginner", description: "Process vs thread, OOP pillars, relational schema basics." },
      3: { label: "Intermediate", description: "Deadlocks, virtual memory, paging, TCP 3-way handshake, ACID properties." },
      4: { label: "Advanced", description: "Kernel scheduling, network socket programming, transaction isolation levels." },
      5: { label: "Strongly Demonstrated", description: "Excellence demonstrated across technical interviews and system assessments." }
    }
  },

  // ── DevOps & Cloud ──
  git: {
    skillId: "git",
    name: "Git & Version Control",
    aliases: ["git", "github", "gitlab", "version control"],
    category: "DevOps & Cloud",
    proficiencyLevels: {
      1: { label: "Familiar", description: "git clone, git add, git commit, git push." },
      2: { label: "Beginner", description: "git branch, git checkout, merging, resolving basic conflicts." },
      3: { label: "Intermediate", description: "git rebase, pull request workflows, stash, cherry-pick." },
      4: { label: "Advanced", description: "Interactive rebasing, bisecting, reflog, Git hooks." },
      5: { label: "Strongly Demonstrated", description: "Maintained active open source repositories with clean branching hygiene." }
    }
  },
  docker: {
    skillId: "docker",
    name: "Docker & Containerization",
    aliases: ["docker", "containers", "dockerfile", "docker-compose"],
    category: "DevOps & Cloud",
    proficiencyLevels: {
      1: { label: "Familiar", description: "Running containers, docker ps, docker pull." },
      2: { label: "Beginner", description: "Writing basic Dockerfile, port mapping, environment variables." },
      3: { label: "Intermediate", description: "Multi-stage builds, docker-compose for multi-service apps, volumes." },
      4: { label: "Advanced", description: "Image optimization, security scanning, container networking, non-root users." },
      5: { label: "Strongly Demonstrated", description: "Deployed containerized production services with automated CI/CD pipelines." }
    }
  },
  aws: {
    skillId: "aws",
    name: "Amazon Web Services (AWS)",
    aliases: ["aws", "amazon web services", "ec2", "s3", "lambda"],
    category: "DevOps & Cloud",
    proficiencyLevels: {
      1: { label: "Familiar", description: "AWS console navigation, basic S3 or EC2 instance creation." },
      2: { label: "Beginner", description: "Deploying basic web services, security groups, IAM roles." },
      3: { label: "Intermediate", description: "Lambda, API Gateway, RDS, CloudWatch monitoring, VPC basics." },
      4: { label: "Advanced", description: "Infrastructure as Code (Terraform/CloudFormation), ECS/EKS, auto-scaling." },
      5: { label: "Strongly Demonstrated", description: "Architected high-availability cloud solutions with verified certifications or deployments." }
    }
  },

  // ── AI & ML ──
  machine_learning: {
    skillId: "machine_learning",
    name: "Machine Learning & AI",
    aliases: ["machine learning", "ml", "ai", "artificial intelligence"],
    category: "AI & ML",
    parentSkillId: "python",
    proficiencyLevels: {
      1: { label: "Familiar", description: "Supervised vs unsupervised learning, basic metrics." },
      2: { label: "Beginner", description: "Linear regression, decision trees, data preprocessing with pandas/numpy." },
      3: { label: "Intermediate", description: "Random forests, neural networks, cross-validation, model evaluation." },
      4: { label: "Advanced", description: "Transformers, fine-tuning, embeddings, RAG pipelines, quantization." },
      5: { label: "Strongly Demonstrated", description: "Shipped deployed ML/AI applications with verified benchmarks and datasets." }
    }
  },
  python_data_stack: {
    skillId: "python_data_stack",
    name: "Python Data Stack (NumPy & Pandas)",
    aliases: ["numpy", "pandas", "python data stack", "vectorization", "dataframe manipulation"],
    category: "AI & ML",
    parentSkillId: "python",
    prerequisites: ["python"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "NumPy ndarrays, basic indexing, Pandas Series and DataFrame creation." },
      2: { label: "Beginner", description: "Vectorized arithmetic, boolean indexing, column selection and filtering." },
      3: { label: "Intermediate", description: "GroupBy operations, aggregations, merges/joins, pivot tables, handling missing values." },
      4: { label: "Advanced", description: "Broadcasting mechanics, memory optimization, vectorized string and datetime operations." },
      5: { label: "Strongly Demonstrated", description: "Verified production ETL/analysis scripts optimized for large tabular datasets." }
    }
  },
  classical_ml_modeling: {
    skillId: "classical_ml_modeling",
    name: "Classical Machine Learning",
    aliases: ["classical ml", "scikit-learn", "sklearn", "supervised learning", "ensemble methods", "xgboost", "random forest"],
    category: "AI & ML",
    parentSkillId: "machine_learning",
    prerequisites: ["python_data_stack"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Core differences between supervised and unsupervised learning, train/test split." },
      2: { label: "Beginner", description: "Fitting Linear/Logistic Regression and Decision Trees using Scikit-Learn." },
      3: { label: "Intermediate", description: "Random Forests, Gradient Boosting (XGBoost/LightGBM), K-Fold Cross-Validation, Hyperparameter tuning." },
      4: { label: "Advanced", description: "Feature engineering pipelines, handling class imbalance (SMOTE/weights), regularized models (Lasso/Ridge)." },
      5: { label: "Strongly Demonstrated", description: "Trained and benchmarked production ML models with verified cross-validation dossiers." }
    }
  },
  ml_model_evaluation: {
    skillId: "ml_model_evaluation",
    name: "ML Model Evaluation & Diagnostics",
    aliases: ["model evaluation", "evaluation metrics", "confusion matrix", "roc-auc", "error analysis", "data leakage"],
    category: "AI & ML",
    parentSkillId: "classical_ml_modeling",
    proficiencyLevels: {
      1: { label: "Familiar", description: "Accuracy, Precision, Recall, Mean Squared Error." },
      2: { label: "Beginner", description: "Confusion matrix interpretation, F1-score, train vs test loss curves." },
      3: { label: "Intermediate", description: "ROC-AUC vs PR-AUC for imbalanced data, threshold tuning, identifying overfitting and underfitting." },
      4: { label: "Advanced", description: "Detecting data leakage, probability calibration (Platt/Isotonic), SHAP feature importance." },
      5: { label: "Strongly Demonstrated", description: "Defended metric selection and diagnosed failure modes in technical interview scenarios." }
    }
  },
  deep_learning_foundations: {
    skillId: "deep_learning_foundations",
    name: "Deep Learning Foundations (PyTorch)",
    aliases: ["deep learning", "pytorch", "neural networks", "backpropagation", "tensors"],
    category: "AI & ML",
    parentSkillId: "machine_learning",
    prerequisites: ["classical_ml_modeling"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Perceptron, forward pass, activation functions (ReLU, Sigmoid, Softmax)." },
      2: { label: "Beginner", description: "PyTorch tensor operations, basic autograd, defining a Multi-Layer Perceptron (nn.Module)." },
      3: { label: "Intermediate", description: "Complete training loops, loss functions, optimizers (Adam, SGD), batching with DataLoader." },
      4: { label: "Advanced", description: "Embeddings, Transfer Learning, gradient clipping, learning rate schedulers." },
      5: { label: "Strongly Demonstrated", description: "Built, trained, and verified neural models with observable convergence." }
    }
  },
  prompt_engineering_structured_outputs: {
    skillId: "prompt_engineering_structured_outputs",
    name: "Prompt Engineering & Structured Outputs",
    aliases: ["prompt engineering", "structured outputs", "json mode", "pydantic parsing", "system prompts"],
    category: "AI & ML",
    parentSkillId: "machine_learning",
    proficiencyLevels: {
      1: { label: "Familiar", description: "Role-based message structures (system, user, assistant), temperature, tokens." },
      2: { label: "Beginner", description: "Few-shot prompting, enforcing JSON schema outputs via Pydantic or schema constraints." },
      3: { label: "Intermediate", description: "Chain-of-thought elicitation, structured validation with retry mechanics, token estimation." },
      4: { label: "Advanced", description: "Prompt injection mitigation, prompt caching optimizations, multi-model prompt normalization." },
      5: { label: "Strongly Demonstrated", description: "Architected bulletproof LLM extraction pipelines with zero JSON schema validation failures." }
    }
  },
  rag_architecture_and_retrieval: {
    skillId: "rag_architecture_and_retrieval",
    name: "RAG Architecture & Retrieval",
    aliases: ["rag", "retrieval augmented generation", "vector search", "embeddings", "hybrid search", "reranking"],
    category: "AI & ML",
    parentSkillId: "machine_learning",
    prerequisites: ["prompt_engineering_structured_outputs"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Vector embeddings, cosine similarity, semantic search intuition." },
      2: { label: "Beginner", description: "Chunking text documents, storing vectors, retrieving top-k matches." },
      3: { label: "Intermediate", description: "Hybrid search (BM25 sparse + dense embeddings), cross-encoder reranking, context assembly." },
      4: { label: "Advanced", description: "Parent-child chunking, citation grounding, metadata filtering, handling multi-turn RAG memory." },
      5: { label: "Strongly Demonstrated", description: "Shipped production RAG pipeline verified against retrieval quality benchmarks." }
    }
  },
  ai_agents_and_tool_calling: {
    skillId: "ai_agents_and_tool_calling",
    name: "AI Agents & Function Calling",
    aliases: ["ai agents", "tool calling", "function calling", "langgraph", "agent orchestration"],
    category: "AI & ML",
    parentSkillId: "machine_learning",
    prerequisites: ["prompt_engineering_structured_outputs"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "LLM tool call schemas (name, description, parameters JSON schema)." },
      2: { label: "Beginner", description: "Intercepting tool calls, executing functions safely, returning tool outputs to LLM." },
      3: { label: "Intermediate", description: "Multi-step agent loops, loop-termination guards, state persistence, error recovery." },
      4: { label: "Advanced", description: "State machine routing (LangGraph patterns), human-in-the-loop approval gates, tool argument validation." },
      5: { label: "Strongly Demonstrated", description: "Built and verified autonomous tool-using agents with full execution traces." }
    }
  },
  llm_evaluations_and_safety: {
    skillId: "llm_evaluations_and_safety",
    name: "LLM Evaluations & Safety",
    aliases: ["llm evals", "ragas", "rag triad", "prompt injection", "guardrails", "faithfulness"],
    category: "AI & ML",
    parentSkillId: "rag_architecture_and_retrieval",
    proficiencyLevels: {
      1: { label: "Familiar", description: "Limitations of LLMs, hallucinations, basic prompt safety." },
      2: { label: "Beginner", description: "Curating golden evaluation datasets, testing prompt variations against baseline inputs." },
      3: { label: "Intermediate", description: "The RAG Triad: Context Relevance, Groundedness/Faithfulness, and Answer Relevance." },
      4: { label: "Advanced", description: "LLM-as-a-judge pipelines, defensive guardrails against indirect prompt injection, latency/cost benchmarking." },
      5: { label: "Strongly Demonstrated", description: "Implemented continuous CI/CD evaluation suites for production LLM products." }
    }
  },
  mlops_serving_and_monitoring: {
    skillId: "mlops_serving_and_monitoring",
    name: "MLOps, Serving & Monitoring",
    aliases: ["mlops", "model serving", "model monitoring", "model drift", "data drift", "fastapi serving", "model registry"],
    category: "AI & ML",
    parentSkillId: "classical_ml_modeling",
    prerequisites: ["classical_ml_modeling"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Model persistence (joblib/pickle), batch vs online inference concepts." },
      2: { label: "Beginner", description: "Serving ML models via FastAPI REST endpoints with request validation." },
      3: { label: "Intermediate", description: "Experiment tracking (MLflow/Weights&Biases), model registries, inference latency profiling (p95/p99)." },
      4: { label: "Advanced", description: "Data drift vs concept drift detection, Population Stability Index, automated rollback strategies." },
      5: { label: "Strongly Demonstrated", description: "Operationalized models in containerized microservices with telemetry and alerts." }
    }
  },

  // ── Data Science, Analytics & Data Engineering (under Data & Databases) ──
  advanced_sql_analytics: {
    skillId: "advanced_sql_analytics",
    name: "Advanced SQL & Analytical Querying",
    aliases: ["advanced sql", "window functions", "sql analytics", "cte", "analytical queries"],
    category: "Data & Databases",
    parentSkillId: "sql",
    prerequisites: ["sql"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Subqueries, multi-table INNER/LEFT JOINs, GROUP BY aggregations." },
      2: { label: "Beginner", description: "Common Table Expressions (CTEs), CASE WHEN conditional aggregation, date truncation." },
      3: { label: "Intermediate", description: "Window functions: ROW_NUMBER, RANK, DENSE_RANK, LEAD, LAG, running totals." },
      4: { label: "Advanced", description: "Rolling window frames (ROWS BETWEEN), recursive CTEs, query optimization, handling complex NULL joins." },
      5: { label: "Strongly Demonstrated", description: "Written and verified complex financial and retention queries under timed assessment conditions." }
    }
  },
  exploratory_data_analysis: {
    skillId: "exploratory_data_analysis",
    name: "Exploratory Data Analysis (EDA) & Data Cleaning",
    aliases: ["eda", "exploratory data analysis", "data cleaning", "outlier detection", "missing value analysis"],
    category: "Data & Databases",
    parentSkillId: "python_data_stack",
    prerequisites: ["python_data_stack"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Summary statistics (mean, median, std, quartiles), identifying null counts." },
      2: { label: "Beginner", description: "Univariate distribution plots, box plots for outliers, correlation heatmaps." },
      3: { label: "Intermediate", description: "Bivariate/multivariate analysis, identifying missingness mechanisms (MCAR, MAR, MNAR), imputation." },
      4: { label: "Advanced", description: "Detecting data artifacts, survivorship bias, Simpson's paradox, automated data profiling." },
      5: { label: "Strongly Demonstrated", description: "Delivered comprehensive diagnostic analyses on messy real-world datasets." }
    }
  },
  ab_testing_statistics: {
    skillId: "ab_testing_statistics",
    name: "A/B Testing & Inferential Statistics",
    aliases: ["a/b testing", "ab testing", "hypothesis testing", "p-value", "statistical significance", "experiment design"],
    category: "Data & Databases",
    parentSkillId: "exploratory_data_analysis",
    proficiencyLevels: {
      1: { label: "Familiar", description: "Null vs alternative hypothesis, p-values, Type I and Type II errors." },
      2: { label: "Beginner", description: "Two-sample t-test, Chi-square test, calculating confidence intervals." },
      3: { label: "Intermediate", description: "Sample size calculation, statistical power, Minimum Detectable Effect (MDE), randomization." },
      4: { label: "Advanced", description: "Network interference, novelty/primacy effects, sample ratio mismatch (SRM), variance reduction (CUPED)." },
      5: { label: "Strongly Demonstrated", description: "Designed, analyzed, and defended rigorous experiment designs for product decisions." }
    }
  },
  business_product_analytics: {
    skillId: "business_product_analytics",
    name: "Business & Product Analytics",
    aliases: ["product analytics", "cohort analysis", "retention", "funnel analysis", "metric trees"],
    category: "Data & Databases",
    parentSkillId: "advanced_sql_analytics",
    prerequisites: ["advanced_sql_analytics"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "Key metrics: DAU/MAU, Churn rate, Conversion rate, Average Order Value." },
      2: { label: "Beginner", description: "Building funnel conversion drop-off queries, week-over-week growth calculations." },
      3: { label: "Intermediate", description: "Cohort retention analysis (triangular retention grids), metric tree decomposition." },
      4: { label: "Advanced", description: "Investigating metric anomalies, revenue cannibalization analysis, translating ambiguous business queries." },
      5: { label: "Strongly Demonstrated", description: "Root-cause diagnostics delivered in case study interview simulations." }
    }
  },
  data_engineering_pipelines: {
    skillId: "data_engineering_pipelines",
    name: "Data Engineering & Pipelines",
    aliases: ["data engineering", "etl", "elt", "data pipeline", "star schema", "pyspark", "scd"],
    category: "Data & Databases",
    parentSkillId: "advanced_sql_analytics",
    prerequisites: ["advanced_sql_analytics"],
    proficiencyLevels: {
      1: { label: "Familiar", description: "OLTP vs OLAP differences, CSV/JSON/Parquet file formats." },
      2: { label: "Beginner", description: "Dimensional modeling: Fact and Dimension tables, Star schema vs Snowflake schema." },
      3: { label: "Intermediate", description: "Building idempotent ETL/ELT pipelines, watermarking for incremental loads, Slowly Changing Dimensions (SCD Type 1 & 2)." },
      4: { label: "Advanced", description: "Distributed processing with PySpark (partitioning, broadcast joins, shuffle tuning), data contracts, Delta Lake." },
      5: { label: "Strongly Demonstrated", description: "Engineered scalable, fault-tolerant data pipelines with automated schema validation." }
    }
  },

  // ── Communication & Behavioral ──
  communication: {
    skillId: "communication",
    name: "Technical Communication",
    aliases: ["communication", "spoken english", "articulation", "presentation", "clarity"],
    category: "Communication & Behavioral",
    proficiencyLevels: {
      1: { label: "Familiar", description: "Able to communicate basic project ideas." },
      2: { label: "Beginner", description: "Structures sentences without excessive stalling." },
      3: { label: "Intermediate", description: "Clearly explains technical architecture and personal roles without jargon." },
      4: { label: "Advanced", description: "Adapts technical explanations to non-technical stakeholders effortlessly." },
      5: { label: "Strongly Demonstrated", description: "Demonstrated excellence in technical and behavioral interviews." }
    }
  },
  leadership_ownership: {
    skillId: "leadership_ownership",
    name: "Extreme Ownership & Accountability",
    aliases: ["ownership", "accountability", "initiative", "leadership"],
    category: "Communication & Behavioral",
    proficiencyLevels: {
      1: { label: "Familiar", description: "Takes responsibility for assigned tasks." },
      2: { label: "Beginner", description: "Admits mistakes promptly rather than deflecting." },
      3: { label: "Intermediate", description: "Unblocks teammates, proactively resolves issues outside direct tickets." },
      4: { label: "Advanced", description: "Institutes mechanisms to permanently prevent recurring production bugs." },
      5: { label: "Strongly Demonstrated", description: "Consistently proven high agency across project deliveries and interviews." }
    }
  }
};

const DOMAIN_CATEGORY_MAP: Record<string, SkillCategory> = {
  "dom-a-programming": "Languages",
  "dom-b-dsa": "Core CS & DSA",
  "dom-c-cs-core": "Core CS & DSA",
  "dom-d-frontend": "Frontend",
  "dom-e-backend": "Backend & APIs",
  "dom-f-fullstack": "Backend & APIs",
  "dom-g-system-design": "Core CS & DSA",
  "dom-h-databases": "Data & Databases",
  "dom-i-data-analytics": "Data & Databases",
  "dom-j-ai-ml": "AI & ML",
  "dom-k-genai": "AI & ML",
  "dom-l-cloud-devops": "DevOps & Cloud",
  "dom-m-security": "Backend & APIs",
  "dom-n-testing": "DevOps & Cloud",
  "dom-o-mobile": "Frontend",
  "dom-p-specialized": "Core CS & DSA",
  "dom-q-comprehension": "Core CS & DSA",
  "dom-r-career": "Communication & Behavioral",
  "dom-s-se-practice": "Communication & Behavioral",
  "dom-t-product": "Communication & Behavioral",
};

/**
 * Normalizes any freeform skill text or Skill Practice v2 slug to its canonical taxonomy representation.
 * Returns null if no match found.
 */
export function normalizeSkill(rawName: string): CanonicalSkill | null {
  if (!rawName || typeof rawName !== "string") return null;
  const clean = rawName.trim().toLowerCase();
  const underscored = clean.replace(/[\s-]+/g, "_");

  // 1. Direct match by skillId (raw or hyphen->underscore normalized)
  if (CANONICAL_SKILL_TAXONOMY[clean]) {
    return CANONICAL_SKILL_TAXONOMY[clean];
  }
  if (CANONICAL_SKILL_TAXONOMY[underscored]) {
    return CANONICAL_SKILL_TAXONOMY[underscored];
  }

  // 2. Exact match against aliases (both raw and hyphen/space normalized)
  for (const skill of Object.values(CANONICAL_SKILL_TAXONOMY)) {
    if (
      skill.aliases.some(
        (alias) => alias === clean || alias.replace(/[\s-]+/g, "_") === underscored
      )
    ) {
      return skill;
    }
  }

  // 3. Resolve against the canonical 348-skill Skill Practice v2 registry before fuzzy matching
  const v2Slug = resolveSkillSlug(clean);
  const v2Skill = getSkillBySlug(v2Slug) || getSkillBySlug(clean);
  if (v2Skill) {
    // Check if its title or canonical aliases map cleanly to an existing canonical DNA ID
    for (const candidateAlias of [v2Skill.slug, v2Skill.title, ...v2Skill.aliases]) {
      const normKey = candidateAlias.trim().toLowerCase().replace(/[\s-]+/g, "_");
      if (CANONICAL_SKILL_TAXONOMY[normKey]) {
        return CANONICAL_SKILL_TAXONOMY[normKey];
      }
      const exactAliasHit = Object.values(CANONICAL_SKILL_TAXONOMY).find((s) =>
        s.aliases.some(
          (a) => a === candidateAlias.toLowerCase() || a.replace(/[\s-]+/g, "_") === normKey
        )
      );
      if (exactAliasHit) return exactAliasHit;
    }

    return {
      skillId: v2Skill.slug,
      name: v2Skill.title,
      aliases: Array.from(new Set([v2Skill.slug, v2Skill.title.toLowerCase(), ...v2Skill.aliases])),
      category: DOMAIN_CATEGORY_MAP[v2Skill.domainId] || "Core CS & DSA",
      prerequisites: v2Skill.prerequisites,
      proficiencyLevels: {
        1: { label: "Familiar", description: `${v2Skill.title} core syntax and fundamentals.` },
        2: { label: "Beginner", description: `${v2Skill.title} guided exercises and checkpoints.` },
        3: { label: "Intermediate", description: `${v2Skill.title} independent problem-solving.` },
        4: { label: "Advanced", description: `${v2Skill.title} production patterns and trade-offs.` },
        5: {
          label: "Strongly Demonstrated",
          description: `Verified via Cognalyze labs, assessments, and applied projects in ${v2Skill.title}.`,
        },
      },
    };
  }

  // 4. Substring/fuzzy alias matching as fallback
  for (const skill of Object.values(CANONICAL_SKILL_TAXONOMY)) {
    if (skill.aliases.some((alias) => clean.includes(alias) || alias.includes(clean))) {
      return skill;
    }
  }

  return null;
}

export function getCanonicalSkill(skillId: string): CanonicalSkill | null {
  return CANONICAL_SKILL_TAXONOMY[skillId] || null;
}

export function getAllCanonicalSkills(): CanonicalSkill[] {
  return Object.values(CANONICAL_SKILL_TAXONOMY);
}

export function getSkillsByCategory(category: SkillCategory): CanonicalSkill[] {
  return Object.values(CANONICAL_SKILL_TAXONOMY).filter(s => s.category === category);
}
