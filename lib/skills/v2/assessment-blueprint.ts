/**
 * lib/skills/v2/assessment-blueprint.ts
 *
 * Domain-Customized Multi-Stage Assessment Blueprint Engine & Role Competency Framework:
 * - Covers ALL 17 skill families across all 348 Cognalyze catalog skills.
 * - Supports Role-Aware skill flavors (e.g. Python for Backend vs Data Analyst vs ML Engineer;
 *   React for Frontend vs Full-Stack; SQL for Data Analyst vs Backend vs Data Engineer).
 * - Never forces coding tests onto non-code domains or Python fallback syntax onto Go/Rust/SQL.
 * - Strictly strips answer keys, hidden test inputs/expected outputs, and grading keywords
 *   via `sanitizeBlueprintForClient`.
 */

import { getSkillBySlug, resolveSkillSlug } from "./catalog";
import { V2_CAREER_PATHWAYS } from "./pathways";
import { getUniversalWorkspacePackage } from "./packages/registry";
import { buildTopicQuestionBankForLesson } from "./topic-question-bank";
import {
  AssessmentGovernanceStatus,
  AssessmentStageSpec,
  ClientSafeAssessmentStage,
  ClientSafeAssessmentTask,
  CompetencyDimensionCode,
  CompetencyDimensionSpec,
  RoleCompetencyRequirement,
  SkillAssessmentBlueprint,
  SkillFamilyKey,
} from "./assessment-types";
import { SkillDefinition } from "./types";
import { AdaptiveSkillLevel } from "./visual-types";

export function classifySkillFamily(skill: SkillDefinition): SkillFamilyKey {
  const s = skill.slug;
  const d = skill.domainId;
  if (s.includes("spoken") || s.includes("english") || s.includes("communication")) return "spoken_english";
  if (s.includes("behavioral") || s.includes("hr") || s.includes("interview-prep")) return "behavioral_hr";
  if (s.includes("aptitude") || s.includes("reasoning")) return "aptitude";
  if (d === "dom-b-dsa" || s === "dsa" || s === "dsa-455-sheet") return "dsa";
  if (d === "dom-h-databases" || s === "sql" || s === "dbms" || s.includes("postgres") || s.includes("mysql")) {
    return "databases_sql";
  }
  if (d === "dom-g-system-design" || s === "system-design" || s === "object-oriented-design") {
    return "system_design";
  }
  if (d === "dom-c-cs-core" || s === "operating-systems" || s === "computer-networks") {
    return "cs_fundamentals";
  }
  if (d === "dom-k-genai" || s.includes("genai") || s.includes("llm") || s.includes("rag") || s.includes("agent")) {
    return "genai_engineering";
  }
  if (d === "dom-j-ai-ml" || s.includes("machine-learning") || s.includes("deep-learning") || s.includes("nlp") || s.includes("vision")) {
    return "ml_data_science";
  }
  if (d === "dom-i-data-analytics" || s.includes("analytics") || s.includes("bi") || s === "pandas" || s === "numpy") {
    return "data_analytics";
  }
  if (d === "dom-d-frontend" || s === "html" || s === "css" || s === "react" || s === "nextjs" || s === "gatsby") {
    return "web_frontend";
  }
  if (d === "dom-e-backend" || d === "dom-f-fullstack" || s.includes("node") || s.includes("api") || s.includes("django") || s.includes("spring")) {
    return "web_backend";
  }
  if (d === "dom-l-cloud" || d === "dom-m-devops" || s.includes("docker") || s.includes("kubernetes") || s.includes("mlops") || s === "git" || s === "linux") {
    return "cloud_devops";
  }
  if (d === "dom-n-security" || s.includes("security")) return "cybersecurity";
  if (d === "dom-o-testing" || s.includes("testing") || s.includes("qa")) return "testing_qa";
  if (d === "dom-p-design" || s.includes("ui-ux") || s.includes("figma") || s.includes("design-systems")) {
    return "ui_ux_design";
  }
  return "programming";
}

export interface RoleFlavorOption {
  flavor: string;
  label: string;
  emphasis: string;
}

export function getAvailableRoleFlavorsForSkill(skillSlug: string): RoleFlavorOption[] {
  const s = resolveSkillSlug(skillSlug);
  if (s === "python") {
    return [
      { flavor: "general", label: "Core Python Engineer", emphasis: "References, collections, generators, OOP, and error invariants" },
      { flavor: "backend-engineer", label: "Python Backend Engineer", emphasis: "API input sanitization, concurrency safety, latency, and serialization" },
      { flavor: "data-analyst", label: "Python Data Analyst", emphasis: "Clean tabular aggregation, missing-value boundaries, and reproducibility" },
      { flavor: "ml-engineer", label: "Python ML / AI Engineer", emphasis: "Vectorized data pipelines, train/test split leakage guards, and numeric precision" },
    ];
  }
  if (s === "react" || s === "nextjs" || s === "javascript" || s === "typescript") {
    return [
      { flavor: "general", label: "Core Web / UI Developer", emphasis: "State immutability, async lifecycle, accessibility, and DOM integrity" },
      { flavor: "frontend-engineer", label: "Frontend Engineer", emphasis: "Rendering performance, keyboard/ARIA accessibility, and state synchronization" },
      { flavor: "fullstack-engineer", label: "Full-Stack Engineer", emphasis: "Server/client boundaries, API error handling, and end-to-end validation" },
    ];
  }
  if (s === "sql" || s === "postgresql") {
    return [
      { flavor: "general", label: "Core SQL Practitioner", emphasis: "Joins, aggregations, window functions, and NULL semantics" },
      { flavor: "data-analyst", label: "Data Analyst (BI & Metrics)", emphasis: "Cohort retention, NULL-safe revenue joins, and accurate business interpretation" },
      { flavor: "backend-engineer", label: "Backend / Database Engineer", emphasis: "Indexing trade-offs, transaction isolation, lock contention, and N+1 elimination" },
      { flavor: "data-engineer", label: "Data Engineer", emphasis: "Idempotent ETL queries, deduplication windows, and partition pruning" },
    ];
  }
  return [
    { flavor: "general", label: "Independent Practitioner Benchmark", emphasis: "Core mechanics, practical execution, troubleshooting, and engineering trade-offs" },
  ];
}

function buildDimensionsForFamily(family: SkillFamilyKey): CompetencyDimensionSpec[] {
  if (family === "aptitude") {
    return [
      { code: "A", name: "Conceptual & Quantitative Foundations", weightPercent: 30, criteria: ["Accurate formulas & probability axioms"], applicableStageIds: ["stage-concepts"] },
      { code: "C", name: "Analytical Problem Solving", weightPercent: 45, criteria: ["Multi-step deduction under unfamiliar constraints"], applicableStageIds: ["stage-applied", "stage-scenario"] },
      { code: "E", name: "Independent Reasoning Accuracy", weightPercent: 25, criteria: ["Exact numerical/logical verification without guessing"], applicableStageIds: ["stage-applied"] },
    ];
  }
  if (family === "behavioral_hr" || family === "spoken_english") {
    return [
      { code: "A", name: "Clarity & Structured Organization", weightPercent: 25, criteria: ["Coherent STAR framing & crisp communication"], applicableStageIds: ["stage-concepts"] },
      { code: "B", name: "Practical Situational Application", weightPercent: 30, criteria: ["Concrete personal ownership and measurable outcomes"], applicableStageIds: ["stage-applied"] },
      { code: "F", name: "Ethical & Stakeholder Judgment", weightPercent: 25, criteria: ["Constructive conflict handling & accountability"], applicableStageIds: ["stage-scenario"] },
      { code: "G", name: "Reflection & Decision Defense", weightPercent: 20, criteria: ["Honest post-mortem learning & clarity under follow-up"], applicableStageIds: ["stage-defense"] },
    ];
  }
  if (family === "system_design") {
    return [
      { code: "A", name: "Distributed Systems Principles", weightPercent: 15, criteria: ["Consistency, caching, partitioning & backpressure mechanics"], applicableStageIds: ["stage-concepts"] },
      { code: "C", name: "Requirements & Capacity Decomposition", weightPercent: 25, criteria: ["Functional/NFR scoping and bottleneck arithmetic"], applicableStageIds: ["stage-applied"] },
      { code: "D", name: "Failure & Bottleneck Diagnosis", weightPercent: 20, criteria: ["Spotting single points of failure, thundering herds, and stale caches"], applicableStageIds: ["stage-debug"] },
      { code: "F", name: "Reliability, Security & Cost Judgment", weightPercent: 25, criteria: ["Graceful degradation, SLAs, security boundaries & cost awareness"], applicableStageIds: ["stage-scenario"] },
      { code: "G", name: "Architecture Defense & Adaptation", weightPercent: 15, criteria: ["Defending trade-offs when scale or requirements shift 10x"], applicableStageIds: ["stage-defense"] },
    ];
  }
  if (family === "ui_ux_design" || family === "web_frontend") {
    return [
      { code: "A", name: "Browser / Design Fundamentals", weightPercent: 15, criteria: ["Semantic DOM, layout mechanics & WCAG accessibility rules"], applicableStageIds: ["stage-concepts"] },
      { code: "B", name: "Practical Implementation & Accessibility", weightPercent: 30, criteria: ["Working markup/components/interactions meeting accessibility checks"], applicableStageIds: ["stage-practical"] },
      { code: "D", name: "Rendering & Layout Debugging", weightPercent: 20, criteria: ["Diagnosing layout overflow, stale closures, or focus traps"], applicableStageIds: ["stage-debug"] },
      { code: "F", name: "Usability & Engineering Judgment", weightPercent: 20, criteria: ["Keyboard usability, responsive hierarchy & maintainable state"], applicableStageIds: ["stage-scenario"] },
      { code: "G", name: "Design Rationale & Trade-offs", weightPercent: 15, criteria: ["Justifying interaction & performance decisions clearly"], applicableStageIds: ["stage-defense"] },
    ];
  }
  // Programming, DSA, Databases, CS Core, Data/ML/GenAI, Cloud, Security, Testing
  return [
    { code: "A", name: "Conceptual Understanding", weightPercent: 15, criteria: ["Internal mechanics, invariants, and terminology accuracy"], applicableStageIds: ["stage-concepts"] },
    { code: "B", name: "Practical Application & Implementation", weightPercent: 25, criteria: ["Working solution verified against real test suites/queries"], applicableStageIds: ["stage-practical"] },
    { code: "C", name: "Problem Solving & Constraints", weightPercent: 15, criteria: ["Approach selection, edge-case handling & complexity"], applicableStageIds: ["stage-applied"] },
    { code: "D", name: "Debugging & Root-Cause Troubleshooting", weightPercent: 20, criteria: ["Diagnosing failing logic/syntax/data leakage cleanly"], applicableStageIds: ["stage-debug"] },
    { code: "E", name: "Independent Execution", weightPercent: 10, criteria: ["Solving unfamiliar scenarios without hints or AI assistance"], applicableStageIds: ["stage-practical", "stage-scenario"] },
    { code: "F", name: "Engineering Judgment & Security", weightPercent: 10, criteria: ["Safety, maintainability, non-mutation & failure bounds"], applicableStageIds: ["stage-scenario"] },
    { code: "G", name: "Technical Explanation & Defense", weightPercent: 5, criteria: ["Justifying trade-offs and adapting when requirements shift"], applicableStageIds: ["stage-defense"] },
  ];
}

const BLUEPRINT_OVERRIDES = new Map<string, SkillAssessmentBlueprint>();

export function saveBlueprintOverrideForAdmin(bp: SkillAssessmentBlueprint): void {
  BLUEPRINT_OVERRIDES.set(`${bp.skillSlug}::${bp.roleFlavor}`, bp);
}

export function buildAssessmentBlueprint(params: {
  skillSlug: string;
  roleFlavor?: string;
  includeDrafts?: boolean;
}): SkillAssessmentBlueprint | null {
  const canonicalSlug = resolveSkillSlug(params.skillSlug);
  const flavor = (params.roleFlavor || "general").toLowerCase();
  const override = BLUEPRINT_OVERRIDES.get(`${canonicalSlug}::${flavor}`);
  if (override && (params.includeDrafts || override.governanceStatus === "PUBLISHED")) {
    return override;
  }

  const skill = getSkillBySlug(canonicalSlug);
  const pkg = getUniversalWorkspacePackage(canonicalSlug);
  if (!skill || !pkg) return null;

  const family = classifySkillFamily(skill);
  const roleInfo =
    getAvailableRoleFlavorsForSkill(skill.slug).find((r) => r.flavor === flavor) ||
    getAvailableRoleFlavorsForSkill(skill.slug)[0];
  const dimensions = buildDimensionsForFamily(family);

  const primaryLesson = pkg.lessons.find((l) => (l.levelNumber || 0) > 0) || pkg.lessons[0];
  const secondaryLesson = pkg.lessons[1] || primaryLesson;
  const codingEx = pkg.lessons.flatMap((l) => l.exercises).find((e) => e.kind === "guided_coding" || e.kind === "practical_lab");
  const topicBank = primaryLesson ? buildTopicQuestionBankForLesson({ skill, lesson: primaryLesson }) : [];

  const isProgrammingOrSqlOrWeb =
    Boolean(codingEx && codingEx.language && codingEx.language !== "conceptual");
  const execLang = codingEx?.language || "conceptual";

  const conceptMcq = topicBank.find((q) => q.questionType === "mcq" && q.options) ||
    pkg.lessons.flatMap((l) => l.exercises).find((e) => e.kind === "assessment_mcq");
  const predictQ = topicBank.find((q) => q.questionType === "predict_output" && q.options);
  const debugQ = topicBank.find((q) => q.questionType === "debugging" && q.starterCode) || topicBank.find((q) => q.questionType === "error_identification" && q.options);
  const scenarioQ = topicBank.find((q) => q.questionType === "scenario" && q.options);

  const sourceRefs = [
    ...(pkg.lessons[0]?.sourceIds || []),
    `${skill.title} Verified Competency Specification`,
  ];

  const stages: AssessmentStageSpec[] = [
    {
      id: "stage-concepts",
      stageOrder: 1,
      title: "Stage 1 · Conceptual Principles & Output Reasoning",
      description: `Verify core mental models, internal execution rules, and non-memorized comprehension for ${skill.title}.`,
      dimensionCodes: ["A"],
      formatRationale: "Evaluates whether you understand internal behavior rather than guessing definitions.",
      requiresLiveExecution: false,
      isMandatoryToVerify: true,
      tasks: [
        {
          id: `${skill.slug}-st1-t1`,
          stageId: "stage-concepts",
          dimensionCode: "A",
          format: "mcq",
          difficulty: "intermediate",
          competencyTarget: primaryLesson?.subtopics?.[0] || skill.learningOutcomes[0] || skill.title,
          rationale: `Tests core ${skill.title} invariant required before independent practical work (${roleInfo.label}).`,
          prompt: conceptMcq?.promptEn || `Which principle reliably protects data integrity in ${skill.title}?`,
          options: conceptMcq?.options || [
            "Validate boundaries, preserve immutability where required, and avoid silent failure paths",
            "Assume callers always pass clean pre-sorted inputs",
            "Suppress exceptions without telemetry",
            "Bypass schema or type guarantees",
          ],
          correctIndex: typeof conceptMcq?.correctIndex === "number" ? conceptMcq.correctIndex : 0,
          rubricCriteria: ["Correctly identifies internal invariant without misconception"],
          explanation:
            (conceptMcq as any)?.fullExplanationEn ||
            (conceptMcq as any)?.explanationEn ||
            `Core rule in ${skill.title}: validate boundaries explicitly.`,
          sourceReference: sourceRefs[0],
        },
        ...(predictQ && predictQ.options
          ? [
              {
                id: `${skill.slug}-st1-t2`,
                stageId: "stage-concepts",
                dimensionCode: "A" as CompetencyDimensionCode,
                format: "predict_output" as const,
                difficulty: "intermediate" as const,
                competencyTarget: predictQ.subtopic,
                rationale: "Output prediction measures genuine execution tracing without trial-and-error running.",
                prompt: predictQ.promptEn,
                codeOrScenario: predictQ.codeSnippet,
                options: predictQ.options,
                correctIndex: predictQ.correctIndex ?? 0,
                rubricCriteria: ["Accurately traces execution flow step by step"],
                explanation: predictQ.fullExplanationEn,
                sourceReference: predictQ.sourceRef,
              },
            ]
          : []),
      ],
    },
    {
      id: "stage-practical",
      stageOrder: 2,
      title: isProgrammingOrSqlOrWeb
        ? `Stage 2 · Independent Practical Execution (${execLang.toUpperCase()})`
        : "Stage 2 · Applied Domain Execution & Problem Decomposition",
      description: isProgrammingOrSqlOrWeb
        ? `Write working ${execLang} code from scratch under role constraints (${roleInfo.label}) with hidden test verification and zero hints.`
        : `Solve a realistic applied ${skill.title} engineering/professional task tailored to ${roleInfo.label}.`,
      dimensionCodes: ["B", "C", "E"],
      formatRationale: isProgrammingOrSqlOrWeb
        ? "Direct sandbox execution against unseen boundary/hidden tests separates true practical execution from passive reading."
        : "Structured applied decomposition measures capability in non-code technical domains without forcing generic code editors.",
      requiresLiveExecution: isProgrammingOrSqlOrWeb,
      isMandatoryToVerify: true,
      tasks: isProgrammingOrSqlOrWeb && codingEx
        ? [
            {
              id: `${skill.slug}-st2-code`,
              stageId: "stage-practical",
              dimensionCode: "B",
              format: execLang === "sql" ? "database_query" : "practical_implementation",
              difficulty: "intermediate",
              competencyTarget: `${skill.title} (${roleInfo.label}): ${roleInfo.emphasis}`,
              rationale: `Measures independent ${execLang} implementation against deterministic public + hidden test assertions.`,
              prompt: `[Role Focus: ${roleInfo.label}] ${codingEx.promptEn}`,
              starterCode: codingEx.starterCode,
              language: execLang,
              entryFunction: codingEx.entryFunction,
              testCases: codingEx.testCases,
              expectedDomChecks: codingEx.expectedDomChecks,
              rubricCriteria: [
                "Compiles/parses cleanly with zero syntax violations",
                "Passes all normal, boundary, empty, and hidden test cases",
              ],
              explanation: codingEx.explanationEn,
              sourceReference: sourceRefs[0],
            },
          ]
        : [
            {
              id: `${skill.slug}-st2-applied`,
              stageId: "stage-practical",
              dimensionCode: "B",
              format: family === "system_design" ? "system_design_scenario" : family === "behavioral_hr" ? "situational_judgment" : "case_study",
              difficulty: "intermediate",
              competencyTarget: skill.learningOutcomes[0] || skill.title,
              rationale: `Evaluates authentic applied problem solving in ${skill.title} for ${roleInfo.label}.`,
              prompt: `Role Scenario (${roleInfo.label}): Outline your concrete architecture/execution plan addressing constraints, failure modes, and measurable verification criteria for ${primaryLesson?.title || skill.title}.`,
              acceptedKeywords: [
                skill.title.split(/\s+/)[0].toLowerCase(),
                "constraint",
                "failure",
                "metric",
                "valid",
                "fallback",
                "trade",
              ],
              minWordCount: 25,
              rubricCriteria: [
                "Explicitly addresses functional & non-functional constraints",
                "Identifies at least one realistic failure mode and mitigation",
              ],
              explanation: `${skill.title} mastery requires connecting concrete decisions to measurable reliability and failure safeguards.`,
              sourceReference: sourceRefs[0],
            },
          ],
    },
    {
      id: "stage-debug",
      stageOrder: 3,
      title: "Stage 3 · Debugging & Failure Root-Cause Analysis",
      description: `Diagnose subtle defects, edge-case failures, or anti-patterns inside existing ${skill.title} artifacts.`,
      dimensionCodes: ["D"],
      formatRationale: "Engineers spend more time debugging imperfect systems than writing greenfield snippets.",
      requiresLiveExecution: Boolean(debugQ?.testCases?.length && execLang !== "conceptual" && debugQ.questionType === "debugging"),
      isMandatoryToVerify: true,
      tasks: [
        debugQ && debugQ.options
          ? {
              id: `${skill.slug}-st3-dbg`,
              stageId: "stage-debug",
              dimensionCode: "D",
              format: "error_diagnosis",
              difficulty: "advanced",
              competencyTarget: debugQ.subtopic,
              rationale: "Identifies root causes of edge-case failures rather than patching symptoms.",
              prompt: debugQ.promptEn,
              codeOrScenario: debugQ.codeSnippet,
              options: debugQ.options,
              correctIndex: debugQ.correctIndex ?? 0,
              rubricCriteria: ["Pinpoints exact faulty invariant or edge-case oversight"],
              explanation: debugQ.fullExplanationEn,
              sourceReference: debugQ.sourceRef,
            }
          : {
              id: `${skill.slug}-st3-dbg-fallback`,
              stageId: "stage-debug",
              dimensionCode: "D",
              format: "debugging",
              difficulty: "advanced",
              competencyTarget: secondaryLesson?.subtopics?.[0] || "Boundary Fault Isolation",
              rationale: "Tests systematic fault diagnosis when edge inputs or concurrent states break assumptions.",
              prompt: `Fault Investigation (${skill.title}): A production module passed small manual inputs but intermittently returns corrupted results on empty, duplicate, or out-of-order inputs. Explain the root-cause inspection steps and safeguard required.`,
              codeOrScenario: debugQ?.codeSnippet || `Symptom: Unchecked boundary or shared-state mutation under ${skill.title} load.`,
              acceptedKeywords: ["boundary", "empty", "duplicate", "reproduce", "test", "guard", "state"],
              minWordCount: 20,
              rubricCriteria: ["Defines minimal reproduction + invariant guard"],
              explanation: "Reproduce minimally, isolate shared/boundary assumption, assert guard before return.",
              sourceReference: sourceRefs[0],
            },
      ],
    },
    {
      id: "stage-scenario",
      stageOrder: 4,
      title: "Stage 4 · Unfamiliar Constraint & Engineering Judgment",
      description: `Adapt ${skill.title} decisions when real-world reliability, security, scale, or team constraints shift unexpectedly.`,
      dimensionCodes: ["C", "F", "E"],
      formatRationale: "Tests transferability to unseen production situations where textbook recipes fall short.",
      requiresLiveExecution: false,
      isMandatoryToVerify: true,
      tasks: [
        scenarioQ && scenarioQ.options
          ? {
              id: `${skill.slug}-st4-scen`,
              stageId: "stage-scenario",
              dimensionCode: "F",
              format: "case_study",
              difficulty: "placement",
              competencyTarget: scenarioQ.subtopic,
              rationale: "Assesses production engineering judgment over short-term hacks.",
              prompt: scenarioQ.promptEn,
              options: scenarioQ.options,
              correctIndex: scenarioQ.correctIndex ?? 0,
              rubricCriteria: ["Selects resilient, verifiable engineering safeguard"],
              explanation: scenarioQ.fullExplanationEn,
              sourceReference: scenarioQ.sourceRef,
            }
          : {
              id: `${skill.slug}-st4-scen-open`,
              stageId: "stage-scenario",
              dimensionCode: "F",
              format: "case_study",
              difficulty: "placement",
              competencyTarget: "Operational Safety & Scale Adaptation",
              rationale: "Tests adaptability when load or security constraints tighten.",
              prompt: `If input volume in your ${skill.title} implementation increases 50x with untrusted external payloads, what specific bottleneck and security/validation risk appear first, and how do you mitigate them?`,
              acceptedKeywords: ["valid", "limit", "latency", "memory", "scale", "timeout", "guard"],
              minWordCount: 20,
              rubricCriteria: ["Names concrete bottleneck + boundary/timeout mitigation"],
              explanation: "Production systems enforce input validation, bounded complexity, and explicit failure timeouts.",
              sourceReference: sourceRefs[0],
            },
      ],
    },
    {
      id: "stage-defense",
      stageOrder: 5,
      title: "Stage 5 · Technical Explanation & Decision Defense",
      description: `Explain and defend your design choices, rejected alternatives, and trade-offs concisely as in a technical interview.`,
      dimensionCodes: ["G", "H"],
      formatRationale: "True independent mastery requires being able to justify WHY an approach works and when NOT to use it.",
      requiresLiveExecution: false,
      isMandatoryToVerify: true,
      tasks: [
        {
          id: `${skill.slug}-st5-def`,
          stageId: "stage-defense",
          dimensionCode: "G",
          format: "technical_defense",
          difficulty: "placement",
          competencyTarget: `${skill.title} Trade-Off Defense (${roleInfo.label})`,
          rationale: "Confirms candidate can articulate complexity, limitations, and adaptation paths clearly.",
          prompt: `Technical Defense (${roleInfo.label}): Explain (1) the core time/memory or operational trade-off of the ${skill.title} pattern you chose in Stage 2, (2) one alternative approach you deliberately rejected and why, and (3) what limitation remains.`,
          acceptedKeywords: [
            "trade",
            "alternative",
            "limit",
            "complex",
            "risk",
            "because",
            "edge",
          ],
          minWordCount: 22,
          rubricCriteria: [
            "States concrete trade-off with reasoning",
            "Names one rejected alternative & remaining limitation honestly",
          ],
          explanation: "High-bar technical defense avoids one-size-fits-all claims and states explicit trade-offs & limitations.",
          sourceReference: sourceRefs[0],
        },
      ],
    },
  ];

  return {
    id: `bp:${skill.slug}:${flavor}`,
    skillSlug: skill.slug,
    skillTitle: skill.title,
    roleFlavor: roleInfo.flavor,
    roleTitle: roleInfo.label,
    skillFamily: family,
    practiceMode: skill.practiceMode,
    version: 1,
    governanceStatus: "PUBLISHED" as AssessmentGovernanceStatus,
    estimatedMinutes: isProgrammingOrSqlOrWeb ? 35 : 25,
    passingScorePercent: 70,
    minimumVerifiedLevel: 2,
    permittedResources: [
      "Syntax & standard documentation recall only",
      "Built-in isolated execution console inside Practical stages (public tests visible; hidden tests withheld)",
    ],
    rules: [
      "AI Mentor, Goal Assistant, and Guided Hints are disabled throughout this independent assessment.",
      "Do not copy solutions from external assistants; multi-stage technical defense evaluates reasoning.",
      "Progress autosaves continuously; network interruptions preserve saved work cleanly.",
    ],
    retakePolicy:
      "If you receive NEEDS_IMPROVEMENT or INSUFFICIENT_EVIDENCE, review weak competencies in Skill Practice before launching a new assessment attempt.",
    integrityLimitationsDisclosure:
      "Transparency Notice: Focus/visibility changes are logged strictly as contextual review signals. Browser telemetry cannot detect secondary devices or off-screen assistance, so single focus events never automatically accuse a candidate of dishonesty.",
    dimensions,
    stages,
    sourceReferences: sourceRefs,
  };
}

export function sanitizeBlueprintForClient(bp: SkillAssessmentBlueprint): Omit<SkillAssessmentBlueprint, "stages"> & {
  stages: ClientSafeAssessmentStage[];
} {
  return {
    ...bp,
    stages: bp.stages.map((st) => ({
      id: st.id,
      stageOrder: st.stageOrder,
      title: st.title,
      description: st.description,
      dimensionCodes: st.dimensionCodes,
      formatRationale: st.formatRationale,
      requiresLiveExecution: st.requiresLiveExecution,
      isMandatoryToVerify: st.isMandatoryToVerify,
      tasks: st.tasks.map((t): ClientSafeAssessmentTask => {
        const pubTests = (t.testCases || []).filter((tc) => !tc.isHidden);
        const hiddenCount = (t.testCases || []).filter((tc) => tc.isHidden).length;
        return {
          id: t.id,
          stageId: t.stageId,
          dimensionCode: t.dimensionCode,
          format: t.format,
          difficulty: t.difficulty,
          competencyTarget: t.competencyTarget,
          rationale: t.rationale,
          prompt: t.prompt,
          codeOrScenario: t.codeOrScenario,
          starterCode: t.starterCode,
          language: t.language,
          options: t.options,
          publicTestCases: pubTests.length > 0 ? pubTests : undefined,
          hiddenTestCount: hiddenCount,
          rubricCriteria: t.rubricCriteria,
          sourceReference: t.sourceReference,
        };
      }),
    })),
  };
}

/* -------------------------------------------------------------------------- */
/* ROLE-BASED COMPETENCY MAPS (Prompt Section 4 & Section 16)                 */
/* -------------------------------------------------------------------------- */

export interface RoleCompetencyMatrix {
  roleSlug: string;
  roleTitle: string;
  description: string;
  requirements: RoleCompetencyRequirement[];
}

export const CORE_ROLE_COMPETENCY_MATRICES: Record<string, RoleCompetencyMatrix> = {
  "frontend-developer": {
    roleSlug: "frontend-developer",
    roleTitle: "Frontend Developer",
    description: "Requires verified semantic HTML, responsive CSS, JS/TS async execution, React components, accessibility, and testing.",
    requirements: [
      { skillSlug: "html", skillTitle: "HTML", roleFlavor: "frontend-engineer", isMandatory: true, minimumVerifiedLevel: 2, weightPercent: 15, professionalExpectation: "Semantic landmarks & form accessibility" },
      { skillSlug: "css", skillTitle: "CSS", roleFlavor: "frontend-engineer", isMandatory: true, minimumVerifiedLevel: 2, weightPercent: 15, professionalExpectation: "Box model, Flexbox/Grid, responsive debugging" },
      { skillSlug: "javascript", skillTitle: "JavaScript", roleFlavor: "frontend-engineer", isMandatory: true, minimumVerifiedLevel: 2, weightPercent: 25, professionalExpectation: "Closures, event loop, async/promise failure handling" },
      { skillSlug: "typescript", skillTitle: "TypeScript", roleFlavor: "frontend-engineer", isMandatory: false, minimumVerifiedLevel: 2, weightPercent: 15, professionalExpectation: "Strict discriminated unions & type-safe props" },
      { skillSlug: "react", skillTitle: "React.js", roleFlavor: "frontend-engineer", isMandatory: true, minimumVerifiedLevel: 2, weightPercent: 20, professionalExpectation: "Immutable state updates, hooks & render optimization" },
      { skillSlug: "accessibility", skillTitle: "Accessibility (a11y)", roleFlavor: "general", isMandatory: false, minimumVerifiedLevel: 1, weightPercent: 10, professionalExpectation: "Keyboard focus & ARIA correctness" },
    ],
  },
  "backend-developer": {
    roleSlug: "backend-developer",
    roleTitle: "Backend Developer",
    description: "Requires verified server language execution, DSA efficiency, DBMS/SQL correctness, REST API safety, and system design.",
    requirements: [
      { skillSlug: "python", skillTitle: "Python", roleFlavor: "backend-engineer", isMandatory: true, minimumVerifiedLevel: 2, weightPercent: 25, professionalExpectation: "Defensive payload sanitization, collections & exceptions" },
      { skillSlug: "dsa", skillTitle: "Data Structures & Algorithms", roleFlavor: "general", isMandatory: true, minimumVerifiedLevel: 2, weightPercent: 20, professionalExpectation: "Complexity reasoning & boundary correctness" },
      { skillSlug: "sql", skillTitle: "SQL", roleFlavor: "backend-engineer", isMandatory: true, minimumVerifiedLevel: 2, weightPercent: 25, professionalExpectation: "Joins, transactions, indexing & N+1 mitigation" },
      { skillSlug: "dbms", skillTitle: "DBMS", roleFlavor: "general", isMandatory: false, minimumVerifiedLevel: 2, weightPercent: 10, professionalExpectation: "ACID isolation & locking trade-offs" },
      { skillSlug: "system-design", skillTitle: "System Design", roleFlavor: "general", isMandatory: true, minimumVerifiedLevel: 2, weightPercent: 20, professionalExpectation: "Caching, queues, reliability & failure handling" },
    ],
  },
  "data-analyst": {
    roleSlug: "data-analyst",
    roleTitle: "Data Analyst",
    description: "Requires verified SQL analytics, data cleaning, statistics/reasoning, Python data manipulation, and analytical interpretation.",
    requirements: [
      { skillSlug: "sql", skillTitle: "SQL", roleFlavor: "data-analyst", isMandatory: true, minimumVerifiedLevel: 2, weightPercent: 35, professionalExpectation: "LEFT JOIN NULL safety, CTEs & window metrics" },
      { skillSlug: "python", skillTitle: "Python", roleFlavor: "data-analyst", isMandatory: true, minimumVerifiedLevel: 2, weightPercent: 25, professionalExpectation: "Deterministic tabular processing & anomaly checks" },
      { skillSlug: "pandas", skillTitle: "Pandas", roleFlavor: "general", isMandatory: false, minimumVerifiedLevel: 2, weightPercent: 20, professionalExpectation: "Join/groupby correctness without silent duplicates" },
      { skillSlug: "statistics", skillTitle: "Statistics & Probability", roleFlavor: "general", isMandatory: true, minimumVerifiedLevel: 2, weightPercent: 20, professionalExpectation: "Sampling bias, confidence & hypothesis rigor" },
    ],
  },
  "ai-engineer": {
    roleSlug: "ai-engineer",
    roleTitle: "AI Engineer",
    description: "Requires verified Python, ML methodology, LLM/RAG evaluation, guardrails, and production latency/cost reasoning.",
    requirements: [
      { skillSlug: "python", skillTitle: "Python", roleFlavor: "ml-engineer", isMandatory: true, minimumVerifiedLevel: 2, weightPercent: 25, professionalExpectation: "Reproducible data pipelines & numeric safety" },
      { skillSlug: "machine-learning", skillTitle: "Machine Learning", roleFlavor: "general", isMandatory: true, minimumVerifiedLevel: 2, weightPercent: 25, professionalExpectation: "Leakage prevention, validation splits & metrics" },
      { skillSlug: "genai-llm-engineering", skillTitle: "Generative AI & LLMs", roleFlavor: "general", isMandatory: true, minimumVerifiedLevel: 2, weightPercent: 30, professionalExpectation: "RAG grounding, hallucination & prompt injection defense" },
      { skillSlug: "sql", skillTitle: "SQL", roleFlavor: "data-engineer", isMandatory: false, minimumVerifiedLevel: 1, weightPercent: 20, professionalExpectation: "Evaluation dataset querying & telemetry" },
    ],
  },
};

export function getRoleCompetencyMatrix(roleSlugOrPathway: string): RoleCompetencyMatrix | null {
  const clean = (roleSlugOrPathway || "").toLowerCase().trim();
  if (CORE_ROLE_COMPETENCY_MATRICES[clean]) return CORE_ROLE_COMPETENCY_MATRICES[clean];
  const aliasMap: Record<string, string> = {
    frontend: "frontend-developer",
    "frontend-engineer": "frontend-developer",
    backend: "backend-developer",
    "backend-engineer": "backend-developer",
    "data-analytics": "data-analyst",
    "applied-ai-engineer": "ai-engineer",
  };
  if (aliasMap[clean] && CORE_ROLE_COMPETENCY_MATRICES[aliasMap[clean]]) {
    return CORE_ROLE_COMPETENCY_MATRICES[aliasMap[clean]];
  }
  const pathway = V2_CAREER_PATHWAYS.find((p) => p.slug === clean || p.aliases?.includes(clean));
  if (!pathway) return null;

  const mandatorySlugs = pathway.orderedSkillSlugs.slice(0, 5);
  const perWeight = Math.floor(100 / Math.max(1, mandatorySlugs.length));
  return {
    roleSlug: pathway.slug,
    roleTitle: pathway.targetRole,
    description: pathway.description,
    requirements: mandatorySlugs.map((s, idx) => {
      const sk = getSkillBySlug(s);
      return {
        skillSlug: s,
        skillTitle: sk?.title || s,
        roleFlavor: "general",
        isMandatory: true,
        minimumVerifiedLevel: 2 as AdaptiveSkillLevel,
        weightPercent: idx === 0 ? 100 - perWeight * (mandatorySlugs.length - 1) : perWeight,
        professionalExpectation: sk?.learningOutcomes[0] || `Demonstrated ${s} competence`,
      };
    }),
  };
}
