/**
 * lib/projects/defence-engine.ts
 * Project Intelligence Lab 2.0:
 * - 11+ Persona Evaluation Modes with dedicated rubrics & questioning strategies
 * - 9-Stage Adaptive Pitch & Technical Defence Orchestrator
 * - AST-Grounded Dynamic Claim Cross-Verification (no static 4-regex limitations)
 * - English + Hinglish voice & multimodal screen/slide awareness
 * - Decomposed 5-Axis Evaluation Report + Turn-by-Turn Breakdown + Student DNA Bridge
 */

import crypto from "crypto";
import { callProjectAIGateway } from "./ai-gateway";
import { addStudentEvidenceRecord } from "@/lib/dna/store";
import { unifiedStudentDNAService } from "@/lib/dna/unified-dna-service";
import {
  buildUntrustedRepoContextBlock,
  groundFileReference,
  hashQuestionText,
  sanitizeUntrustedCodeText,
} from "./sanitizer";
import {
  AnswerVerdict,
  ComprehensionChallenge,
  DefenceClaimItem,
  DefenceEvaluationReport,
  DefenceTurn,
  DifficultyLevel,
  EvaluatorPersona,
  PitchStage,
  ProjectContribution,
  ProjectDefenceSession,
  ProjectLearningGap,
  ProjectSnapshot,
  ProjectWorkspace,
  TurnBreakdownItem,
  VoiceDeliverySummary,
} from "./types";

const DIFFICULTY_LADDER: DifficultyLevel[] = [
  "foundational",
  "beginner",
  "intermediate",
  "advanced",
  "expert",
  "research",
];

export const PITCH_STAGES_ORDER: PitchStage[] = [
  "INTRO",
  "PRESENTATION",
  "PROBLEM_SCREENING",
  "TECHNICAL_SCREENING",
  "LIVE_DEMO",
  "CROSS_QUESTIONING",
  "REAL_WORLD_SCENARIOS",
  "INDIVIDUAL_CONTRIBUTION",
  "FINAL_EVALUATION",
];

function stepDifficulty(current: DifficultyLevel, delta: -1 | 0 | 1): DifficultyLevel {
  const idx = DIFFICULTY_LADDER.indexOf(current);
  const nextIdx = Math.max(0, Math.min(DIFFICULTY_LADDER.length - 1, idx + delta));
  return DIFFICULTY_LADDER[nextIdx];
}

export interface PersonaConfig {
  label: string;
  focus: string;
  opener: string;
  rubricWeights: {
    technicalUnderstanding: number;
    architectureReasoning: number;
    problemSolving: number;
    projectOwnership: number;
    communicationClarity: number;
  };
}

export const PERSONA_DESCRIPTIONS: Record<EvaluatorPersona, PersonaConfig> = {
  college_faculty: {
    label: "College Faculty Evaluation",
    focus: "Fundamentals, problem statement clarity, methodology, implementation depth, individual work, limitations & future scope",
    opener:
      "Welcome to your faculty evaluation. Please begin your presentation: explain the problem your project addresses, your system methodology, what works today, and your personal engineering contribution.",
    rubricWeights: { technicalUnderstanding: 30, architectureReasoning: 20, problemSolving: 20, projectOwnership: 20, communicationClarity: 10 },
  },
  college_viva: {
    label: "Technical Project Viva Examiner",
    focus: "Problem framing, live code trace, edge cases, limitations & individual authorship check",
    opener:
      "Good morning. Start by presenting your problem statement and core workflow, then trace one real request through your modules and explain which components you personally coded.",
    rubricWeights: { technicalUnderstanding: 35, architectureReasoning: 20, problemSolving: 20, projectOwnership: 15, communicationClarity: 10 },
  },
  senior_engineer: {
    label: "Senior Software Engineer Review",
    focus: "Architecture decisions, code quality, API error contracts, DB schema, testing, security & maintainability",
    opener:
      "Let's run a senior engineering design & code review. Walk me through your architecture, show or cite the core API/DB flow, and point out where your current implementation could break under edge cases.",
    rubricWeights: { technicalUnderstanding: 30, architectureReasoning: 30, problemSolving: 25, projectOwnership: 10, communicationClarity: 5 },
  },
  technical_interviewer: {
    label: "Technical Interview Project Defence",
    focus: "Engineering trade-offs, DB/API choices, debugging under failure & scaling bottlenecks",
    opener:
      "Let's treat this project as your technical interview deep dive. Present what you built, why you chose this stack over simpler alternatives, and what fails first under high load or dependency outage.",
    rubricWeights: { technicalUnderstanding: 30, architectureReasoning: 25, problemSolving: 25, projectOwnership: 10, communicationClarity: 10 },
  },
  hackathon_judge: {
    label: "Hackathon Judging Panel",
    focus: "Problem urgency, working live prototype proof, technical execution & clear differentiation",
    opener:
      "You have the judging floor! Pitch the real-world pain point, walk us through what actually works live in your demo right now, and show why off-the-shelf tools fail.",
    rubricWeights: { technicalUnderstanding: 20, architectureReasoning: 20, problemSolving: 25, projectOwnership: 15, communicationClarity: 20 },
  },
  startup_founder: {
    label: "Startup Founder Pitch",
    focus: "User problem intensity, fast pragmatic execution, workflow bottlenecks & product loop",
    opener:
      "Give me your sharpest founder pitch: who is losing hours or money without this, what core loop works today, and what unproven risk scares you most?",
    rubricWeights: { technicalUnderstanding: 20, architectureReasoning: 15, problemSolving: 30, projectOwnership: 15, communicationClarity: 20 },
  },
  startup_investor: {
    label: "Startup & Investor Evaluator",
    focus: "Target customer pain, validation evidence (zero invented traction), incumbents, economics & technical moat",
    opener:
      "Pitch the opportunity: name the exact target user, how you validated demand without guessing numbers, and why incumbents can't replicate your core edge overnight.",
    rubricWeights: { technicalUnderstanding: 15, architectureReasoning: 15, problemSolving: 30, projectOwnership: 15, communicationClarity: 25 },
  },
  research_reviewer: {
    label: "Research & ML Methodology Reviewer",
    focus: "Hypothesis, dataset leakage hygiene, baseline comparisons, metrics & reproducibility",
    opener:
      "Present your research or ML methodology: state your hypothesis, the simplest baseline you beat, how you guaranteed zero train/test leakage, and major reproducibility limits.",
    rubricWeights: { technicalUnderstanding: 35, architectureReasoning: 25, problemSolving: 25, projectOwnership: 10, communicationClarity: 5 },
  },
  product_manager: {
    label: "Product Manager Review",
    focus: "User journey clarity, failure recovery UX, prioritization rationale & adoption friction",
    opener:
      "Walk me through the end-to-end user journey: where could a first-time student or customer get confused or blocked, and what scope did you intentionally cut to ship cleanly?",
    rubricWeights: { technicalUnderstanding: 20, architectureReasoning: 20, problemSolving: 25, projectOwnership: 15, communicationClarity: 20 },
  },
  client_stakeholder: {
    label: "Client Stakeholder Presentation",
    focus: "Operational reliability, hosting cost predictability, security & dependency downtime resilience",
    opener:
      "Present this as a production handover to our team: how do we run and maintain it, what does it cost per month, and what happens if GitHub or the AI API goes down?",
    rubricWeights: { technicalUnderstanding: 20, architectureReasoning: 25, problemSolving: 25, projectOwnership: 10, communicationClarity: 20 },
  },
  security_reviewer: {
    label: "Application Security Reviewer",
    focus: "Auth trust boundaries, secret management, IDOR/SSRF/SQLi & untrusted input defense",
    opener:
      "Explain your threat model and trust boundaries: trace how user identity is verified on backend mutation routes, how secrets stay off the client, and your top security risk.",
    rubricWeights: { technicalUnderstanding: 35, architectureReasoning: 30, problemSolving: 25, projectOwnership: 5, communicationClarity: 5 },
  },
  system_architect: {
    label: "System Architect",
    focus: "End-to-end write paths, queues, DB indexing, concurrency locking & failure isolation",
    opener:
      "Walk me step-by-step through a write-path request under 250+ concurrent users, identify the primary bottleneck, and defend your database and caching choices.",
    rubricWeights: { technicalUnderstanding: 30, architectureReasoning: 35, problemSolving: 25, projectOwnership: 5, communicationClarity: 5 },
  },
  supportive_mentor: {
    label: "Supportive Learning Mentor",
    focus: "Concept clarity, intuition building, safe diagnostic probing & confidence in fundamentals",
    opener:
      "Welcome! Take a breath and walk me through what your project does, how data moves through it, and any bug or design decision you found challenging.",
    rubricWeights: { technicalUnderstanding: 30, architectureReasoning: 25, problemSolving: 20, projectOwnership: 15, communicationClarity: 10 },
  },
  open_custom: {
    label: "Custom Evaluator Mode",
    focus: "Student-defined evaluator criteria grounded in actual codebase evidence",
    opener: "Present your project, explain its core architecture, and highlight the key technical decisions you want evaluated today.",
    rubricWeights: { technicalUnderstanding: 30, architectureReasoning: 25, problemSolving: 20, projectOwnership: 15, communicationClarity: 10 },
  },
};

/**
 * Dynamic 9-stage progression controller calibrated to session length & turn count.
 */
export function computeNextPitchStage(params: {
  currentStage: PitchStage;
  studentTurnCount: number;
  durationMinutes: number;
  hasUnsupportedClaims: boolean;
  simulationFocus: ProjectDefenceSession["simulationFocus"];
}): PitchStage {
  const { studentTurnCount, durationMinutes, hasUnsupportedClaims, simulationFocus } = params;
  if (studentTurnCount === 0) return "PRESENTATION";
  if (simulationFocus === "code_comprehension" && studentTurnCount >= 1) {
    return studentTurnCount === 1
      ? "TECHNICAL_SCREENING"
      : studentTurnCount === 2
        ? "LIVE_DEMO"
        : studentTurnCount === 3
          ? "CROSS_QUESTIONING"
          : "INDIVIDUAL_CONTRIBUTION";
  }
  if (simulationFocus === "incident_scenario" && studentTurnCount >= 1) {
    return studentTurnCount === 1 ? "TECHNICAL_SCREENING" : studentTurnCount <= 3 ? "REAL_WORLD_SCENARIOS" : "INDIVIDUAL_CONTRIBUTION";
  }

  const fastTrack = durationMinutes <= 10;
  if (studentTurnCount === 1) return "PROBLEM_SCREENING";
  if (studentTurnCount === 2) return hasUnsupportedClaims ? "CROSS_QUESTIONING" : "TECHNICAL_SCREENING";
  if (studentTurnCount === 3) return fastTrack ? "CROSS_QUESTIONING" : "LIVE_DEMO";
  if (studentTurnCount === 4) return hasUnsupportedClaims ? "CROSS_QUESTIONING" : "REAL_WORLD_SCENARIOS";
  if (studentTurnCount === 5) return "REAL_WORLD_SCENARIOS";
  if (studentTurnCount >= 6) return "INDIVIDUAL_CONTRIBUTION";
  return "TECHNICAL_SCREENING";
}

/**
 * AST + Codebase-Grounded Claim Verification (Replaces naive 4-regex checker).
 */
export function extractClaimsFromStudentText(
  text: string,
  workspace: ProjectWorkspace,
  snapshot: ProjectSnapshot | null
): DefenceClaimItem[] {
  const lower = text.toLowerCase();
  const ctx = workspace.contextGraph;
  const sig = snapshot?.deterministicSignals;
  const endpoints = ctx.apiEndpoints || [];
  const dbTables = ctx.dbTables || [];
  const symbols = ctx.symbols || [];
  const codeText = (snapshot?.fileExcerpts || []).map((e) => e.content.toLowerCase()).join("\n");
  const claims: DefenceClaimItem[] = [];

  if (!snapshot || (snapshot.fileExcerpts.length === 0 && endpoints.length === 0)) {
    // Still flag explicit technical claims clearly as UNVERIFIED / NOT_ASSESSABLE when no code is synced
    if (/\b(auth|jwt|rls|scale|concurrent|real.?time|rag|ai|test|accuracy|database|postgres|redis)\b/i.test(lower)) {
      claims.push({
        id: `clm_${crypto.randomUUID().slice(0, 8)}`,
        claim: "Technical implementation claim made without synced repository files",
        verificationStatus: "NOT_ASSESSABLE",
        evidenceNote: "No repository snapshot or source files are attached yet; evaluator cannot verify implementation claims in code.",
      });
    }
    return claims;
  }

  // 1. Authentication / Authorization / Ownership Security Claims
  if (/\b(auth|authentication|jwt|oauth|session|rls|secure|security|encrypted)\b/i.test(lower)) {
    if (sig && sig.potentialSecretWarnings.length > 0) {
      claims.push({
        id: `clm_${crypto.randomUUID().slice(0, 8)}`,
        claim: "Claims authentication & security protections",
        verificationStatus: "CONTRADICTED",
        evidenceNote: `Contradicted by potential committed secret pattern in ${sig.potentialSecretWarnings[0].file}.`,
        matchedFiles: [sig.potentialSecretWarnings[0].file],
      });
    } else {
      const guarded = endpoints.filter((e) => e.hasAuthCheck);
      const unguardedMut = endpoints.filter((e) => e.method !== "GET" && !e.hasAuthCheck);
      if (guarded.length > 0 && unguardedMut.length === 0) {
        claims.push({
          id: `clm_${crypto.randomUUID().slice(0, 8)}`,
          claim: "Claims server-side authentication / access control",
          verificationStatus: "VERIFIED_IN_REPO",
          evidenceNote: `Verified auth guards across ${guarded.length} inspected endpoint(s) (${guarded.slice(0, 2).map((g) => g.filePath).join(", ")}).`,
          matchedFiles: guarded.map((g) => g.filePath),
        });
      } else if (guarded.length > 0 || ctx.securityMechanisms.length > 0) {
        claims.push({
          id: `clm_${crypto.randomUUID().slice(0, 8)}`,
          claim: "Claims authentication / security protections",
          verificationStatus: "PARTIAL",
          evidenceNote:
            unguardedMut.length > 0
              ? `Auth observed in ${guarded.length} route(s), but ${unguardedMut.length} mutation route(s) (${unguardedMut[0].filePath}) lacked visible auth check.`
              : `Observed mechanisms (${ctx.securityMechanisms.join(", ")}), but route-level ownership checks require verification.`,
          matchedFiles: guarded.map((g) => g.filePath),
        });
      } else {
        claims.push({
          id: `clm_${crypto.randomUUID().slice(0, 8)}`,
          claim: "Claims authentication / security protections",
          verificationStatus: "UNVERIFIED",
          evidenceNote: "No auth guard helpers, RLS policies, or session verification detected in inspected files.",
        });
      }
    }
  }

  // 2. Database / Persistence / Schema Claims
  if (/\b(database|postgres|postgresql|mysql|sqlite|mongo|supabase|prisma|drizzle|schema|table|persist)\b/i.test(lower)) {
    if (dbTables.length > 0) {
      claims.push({
        id: `clm_${crypto.randomUUID().slice(0, 8)}`,
        claim: "Claims structured database persistence & schema design",
        verificationStatus: "VERIFIED_IN_REPO",
        evidenceNote: `Parsed ${dbTables.length} table/model definition(s): ${dbTables.slice(0, 4).map((t) => t.name).join(", ")} (${dbTables[0].filePath}).`,
        matchedFiles: Array.from(new Set(dbTables.map((t) => t.filePath))),
      });
    } else if (ctx.databases.length > 0) {
      claims.push({
        id: `clm_${crypto.randomUUID().slice(0, 8)}`,
        claim: "Claims database integration",
        verificationStatus: "PARTIAL",
        evidenceNote: `Detected driver/client (${ctx.databases.join(", ")}), but explicit schema/migration tables were not found in inspected excerpts.`,
      });
    } else {
      claims.push({
        id: `clm_${crypto.randomUUID().slice(0, 8)}`,
        claim: "Claims database persistence",
        verificationStatus: "UNVERIFIED",
        evidenceNote: "No database client, SQL DDL, or ORM schema detected in inspected code.",
      });
    }
  }

  // 3. Real-Time / Adaptive AI / Queue / Scalability Claims
  if (/\b(scalable|scale|concurrent|queue|rate.?limit|cache|redis|background|worker|100|200|300)\b/i.test(lower)) {
    const hasQueueOrLock = /(queue|enqueue|rate.?limit|mutex|lock|breaker|semaphore|redis|bullmq)/i.test(codeText);
    const hasLoadTest = (snapshot.fileTree || []).some((p) => /load|k6|artillery|stress|concurrency.*test/i.test(p));
    if (hasQueueOrLock && hasLoadTest) {
      claims.push({
        id: `clm_${crypto.randomUUID().slice(0, 8)}`,
        claim: "Claims concurrency/rate-limit controls with load test artifacts",
        verificationStatus: "PARTIAL",
        evidenceNote: "Queue/rate-limit primitives and test files exist in repo; live execution numbers still depend on environment & provider quotas.",
      });
    } else if (hasQueueOrLock || ctx.databases.includes("Redis")) {
      claims.push({
        id: `clm_${crypto.randomUUID().slice(0, 8)}`,
        claim: "Claims concurrency handling or scalability controls",
        verificationStatus: "PARTIAL",
        evidenceNote: "Found queue/locking/rate-limit logic in source, but no automated multi-user load test results observed.",
      });
    } else {
      claims.push({
        id: `clm_${crypto.randomUUID().slice(0, 8)}`,
        claim: "Claims high-concurrency scalability",
        verificationStatus: "UNVERIFIED",
        evidenceNote: "No rate limiting, queue scheduling, concurrency locks, or load-test scripts observed in inspected files.",
      });
    }
  }

  // 4. Adaptive AI / Real-Time Speech / RAG Claims
  if (/\b(adaptive|ai.?evaluat|rag|vector|embedding|real.?time|websocket|voice|stream)\b/i.test(lower)) {
    const hasAdaptiveContext =
      ctx.mlComponents.length > 0 ||
      /(groq|openai|gemini|speechrecognition|mediadevices|websocket|sse|text\/event-stream|prompt)/i.test(codeText);
    claims.push({
      id: `clm_${crypto.randomUUID().slice(0, 8)}`,
      claim: "Claims AI / adaptive or real-time interactive pipeline",
      verificationStatus: hasAdaptiveContext ? "PARTIAL" : "UNVERIFIED",
      evidenceNote: hasAdaptiveContext
        ? `Inspected AI/interactive primitives across ${symbols.filter((s) => s.kind === "api_route" || s.kind === "function").slice(0, 3).map((s) => s.name).join(", ") || "source excerpts"}; quality & fallback behavior require verification.`
        : "No AI client, prompt construction, WebSocket/stream, or voice/ML pipeline observed in synced code.",
    });
  }

  // 5. Testing & ML Metric Claims
  if (/\b(test|tested|unit test|integration test|coverage)\b/i.test(lower)) {
    claims.push({
      id: `clm_${crypto.randomUUID().slice(0, 8)}`,
      claim: "Claims automated testing coverage",
      verificationStatus: sig?.hasTests ? "PARTIAL" : "UNVERIFIED",
      evidenceNote: sig?.hasTests
        ? "Test files detected in repository tree (live pass/fail execution not verified unless output attached)."
        : "No test files (`*.test.*`, `*.spec.*`, `test_*.py`) found in repository tree.",
    });
  }

  if (/\b(accuracy|9[0-9]%|f1|precision|recall|auc)\b/i.test(lower)) {
    const hasLeakageWarning = /fit_transform\([^)]*\)[\s\S]*train_test_split/.test(codeText);
    claims.push({
      id: `clm_${crypto.randomUUID().slice(0, 8)}`,
      claim: "Cites quantitative model accuracy / benchmark metric",
      verificationStatus: hasLeakageWarning
        ? "CONTRADICTED"
        : ctx.mlComponents.some((m) => m.includes("Training"))
          ? "PARTIAL"
          : "UNVERIFIED",
      evidenceNote: hasLeakageWarning
        ? "Preprocessor fit_transform() appears before train/test split — reported accuracy may suffer from data leakage."
        : "Training code inspected; requires baseline comparison and held-out split verification.",
    });
  }

  return claims;
}

export function buildDeterministicAdaptiveQuestion(params: {
  workspace: ProjectWorkspace;
  snapshot: ProjectSnapshot | null;
  difficulty: DifficultyLevel;
  simulationFocus: ProjectDefenceSession["simulationFocus"];
  persona: EvaluatorPersona;
  stage?: PitchStage;
  askedHashes: Set<string>;
  contribution?: ProjectContribution | null;
}): { question: string; questionType: string; referencedFiles: string[] } {
  const ctx = params.workspace.contextGraph;
  const tree = params.snapshot?.fileTree || [];
  const endpoints = ctx.apiEndpoints || [];
  const dbTables = ctx.dbTables || [];
  const stage = params.stage || "TECHNICAL_SCREENING";
  const candidates: Array<{ question: string; questionType: string; file?: string }> = [];

  // Stage-aware & AST-symbol-grounded probes
  if (stage === "LIVE_DEMO" || stage === "PRESENTATION") {
    const ep = endpoints[0];
    candidates.push({
      question: ep
        ? `Walk me live through ${ep.method} ${ep.path} (${ep.filePath}): show or trace invalid input handling and where the response data is persisted.`
        : "Share your screen, slide, or walkthrough now: demonstrate the primary user journey end-to-end and show what happens when invalid input or an error occurs.",
      questionType: "live_demonstration",
      file: ep?.filePath || tree[0],
    });
  }

  if (stage === "REAL_WORLD_SCENARIOS" || params.simulationFocus === "incident_scenario") {
    if (endpoints.length > 0) {
      const noCatch = endpoints.find((e) => !e.hasTryCatch) || endpoints[0];
      candidates.push({
        question: `Failure scenario: 250 concurrent requests hit ${noCatch.path} while the upstream database or AI API stalls for 10 seconds. Trace what your handler in ${noCatch.filePath} actually does right now.`,
        questionType: "incident_scenario",
        file: noCatch.filePath,
      });
    }
    if (dbTables.length > 0) {
      candidates.push({
        question: `Production scenario: Two requests attempt conflicting updates against table "${dbTables[0].name}" simultaneously. How do you guarantee data integrity without race conditions?`,
        questionType: "database_concurrency",
        file: dbTables[0].filePath,
      });
    }
    candidates.push({
      question: "Incident scenario: Your external AI or third-party API returns 429/503 continuously for 10 minutes. How does your current code degrade without losing user work?",
      questionType: "failure_simulation",
      file: tree[0],
    });
  }

  if (stage === "INDIVIDUAL_CONTRIBUTION" || ((params.workspace.teamSize || 1) > 1 && params.contribution?.ownedModules?.length)) {
    const owned = params.contribution?.ownedModules?.[0] || tree[0] || "your primary module";
    candidates.push({
      question: `Focusing strictly on your personal engineering contribution (${owned}): explain the hardest bug or architectural trade-off you solved yourself and how you verified the fix.`,
      questionType: "individual_contribution",
      file: tree.find((f) => f.includes(owned)) || tree[0],
    });
  }

  if (ctx.domainType === "beginner_web") {
    candidates.push(
      {
        question: "Walk through what happens step-by-step from the moment a user submits input in your interface to how your code validates and updates state.",
        questionType: "code_comprehension",
        file: tree[0],
      },
      {
        question: "Which single bug caused you the most trouble while building this, and what exact code change fixed it?",
        questionType: "debugging_reflection",
        file: tree[0],
      }
    );
  } else if (ctx.domainType === "applied_ml_ai") {
    candidates.push(
      {
        question: "Trace your exact preprocessing and train/validation/test boundary: why is there zero data leakage, and what simple baseline did your model beat?",
        questionType: "ml_methodology",
        file: tree.find((f) => /\.(py|ipynb)$/.test(f)),
      },
      {
        question: "If unseen production data shifts from your training distribution, how would your current code detect silent degradation?",
        questionType: "ml_failure_mode",
      }
    );
  } else {
    const routeNoAuth = endpoints.find((e) => e.method !== "GET" && !e.hasAuthCheck);
    if (routeNoAuth) {
      candidates.push({
        question: `In ${routeNoAuth.filePath} (${routeNoAuth.method} ${routeNoAuth.path}), I do not see a server-side session/ownership guard in this file. How do you prevent user B from invoking this on user A's data?`,
        questionType: "security_cross_question",
        file: routeNoAuth.filePath,
      });
    }
    if (dbTables.length > 0) {
      candidates.push({
        question: `Looking at "${dbTables[0].name}" (${dbTables[0].filePath}), justify the schema columns/relationships and what query pattern slows down first as rows scale 100x.`,
        questionType: "database_design",
        file: dbTables[0].filePath,
      });
    }
    candidates.push({
      question: "Pick the weakest architectural assumption or single point of failure in your current code and explain how you would redesign it without over-engineering.",
      questionType: "trade_off_analysis",
      file: tree[0],
    });
  }

  if (params.persona === "startup_investor" || params.persona === "startup_founder") {
    candidates.unshift({
      question: "Without assuming hypothetical future users, what concrete real-world evidence shows your target customer prefers your tool over their current manual workaround?",
      questionType: "validation_strategy",
    });
  }

  for (const c of candidates) {
    if (!params.askedHashes.has(hashQuestionText(c.question))) {
      return {
        question: c.question,
        questionType: c.questionType,
        referencedFiles: c.file ? [c.file] : [],
      };
    }
  }

  const fallback = `[${stage} · ${params.difficulty}] Point to one concrete file or component in "${params.workspace.title}" and explain what breaks if a dependency returns malformed data.`;
  return {
    question: fallback,
    questionType: "code_modification",
    referencedFiles: tree.slice(0, 1),
  };
}

export async function startProjectDefenceSession(params: {
  workspace: ProjectWorkspace;
  snapshot: ProjectSnapshot | null;
  persona: EvaluatorPersona;
  customPersonaLabel?: string;
  adversarialMode: boolean;
  simulationFocus: ProjectDefenceSession["simulationFocus"];
  difficultyLevel: DifficultyLevel;
  durationMinutes: number;
  languagePreference?: "en" | "hinglish";
  demoUrl?: string | null;
  consentSnapshot?: ProjectDefenceSession["consentSnapshot"];
}): Promise<ProjectDefenceSession> {
  const personaMeta = PERSONA_DESCRIPTIONS[params.persona] || PERSONA_DESCRIPTIONS.technical_interviewer;
  const openerBase = params.adversarialMode
    ? `${personaMeta.opener} (Challenge mode active: every technical, security, or scaling claim will be tested against real code evidence.)`
    : personaMeta.opener;
  const openerText =
    params.languagePreference === "hinglish"
      ? `${openerBase} Aap English ya Hinglish dono mein apna architecture aur code explain kar sakte hain.`
      : openerBase;

  const firstTurn: DefenceTurn = {
    id: `turn_${crypto.randomUUID().slice(0, 8)}`,
    turnIndex: 1,
    role: "evaluator",
    content: openerText,
    stageAtTurn: "PRESENTATION",
    questionType: "pitch_opening",
    difficultyAtTurn: params.difficultyLevel,
    createdAt: new Date().toISOString(),
  };

  const now = new Date().toISOString();
  return {
    id: `def_${crypto.randomUUID().slice(0, 12)}`,
    projectId: params.workspace.id,
    studentId: params.workspace.studentId,
    persona: params.persona,
    customPersonaLabel: params.customPersonaLabel || null,
    adversarialMode: params.adversarialMode,
    simulationFocus: params.simulationFocus,
    difficultyLevel: params.difficultyLevel,
    durationMinutes: Math.max(5, Math.min(45, params.durationMinutes || 15)),
    languagePreference: params.languagePreference || "en",
    currentStage: "PRESENTATION",
    status: "ACTIVE",
    turns: [firstTurn],
    askedQuestionHashes: [hashQuestionText(openerText)],
    claimsLedger: [],
    demoUrl: params.demoUrl || null,
    consentSnapshot: params.consentSnapshot || null,
    snapshotShaAtStart: params.snapshot?.commitSha || null,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
  };
}

export async function processDefenceTurn(params: {
  session: ProjectDefenceSession;
  workspace: ProjectWorkspace;
  snapshot: ProjectSnapshot | null;
  studentAnswer: string;
  modality?: "text" | "voice_transcript";
  requestHint?: boolean;
  priorAskedHashes?: string[];
  contribution?: ProjectContribution | null;
  screenObservation?: string | null;
  screenInspected?: boolean;
  activeSlideNumber?: number;
  voiceMetrics?: DefenceTurn["voiceMetrics"];
}): Promise<{
  updatedSession: ProjectDefenceSession;
  verdict: AnswerVerdict;
  feedback: string;
  nextQuestion: string;
  nextStage: PitchStage;
}> {
  const { session, workspace, snapshot } = params;
  const askedSet = new Set<string>([
    ...session.askedQuestionHashes,
    ...(params.priorAskedHashes || []),
  ]);

  const lastEvaluatorTurn = [...session.turns].reverse().find((t) => t.role === "evaluator");
  const studentTurnCount = session.turns.filter((t) => t.role === "student").length;
  const nextIdx = session.turns.length + 1;

  // 1. AST & Code-Grounded Claim Cross-Verification
  const newClaims = extractClaimsFromStudentText(params.studentAnswer, workspace, snapshot);
  const mergedClaims = [...session.claimsLedger];
  for (const c of newClaims) {
    if (!mergedClaims.some((m) => m.claim === c.claim && m.verificationStatus === c.verificationStatus)) {
      mergedClaims.push(c);
    }
  }
  const hasUnsupportedClaims = mergedClaims.some(
    (c) => c.verificationStatus === "UNVERIFIED" || c.verificationStatus === "CONTRADICTED"
  );

  const nextStage = computeNextPitchStage({
    currentStage: session.currentStage || "PRESENTATION",
    studentTurnCount: studentTurnCount + 1,
    durationMinutes: session.durationMinutes,
    hasUnsupportedClaims,
    simulationFocus: session.simulationFocus,
  });

  // 2. Context Assembly (Structural Graph + Active Slide + Screen Frame Observation)
  let verdict: AnswerVerdict = "PARTIALLY_CORRECT";
  let feedback = "";
  let correctElements = "";
  let missingOrIncorrectReason = "";
  let betterReasoningExample = "";
  let followUpExercise = "";
  let missedPoints: string[] = [];
  let nextDifficulty = session.difficultyLevel;
  let nextQuestion = "";
  let nextQuestionType = "follow_up";
  let referencedFiles: string[] = [];

  const fileTree = snapshot?.fileTree || [];
  const untrustedContext = snapshot?.fileExcerpts?.length
    ? buildUntrustedRepoContextBlock(snapshot.fileExcerpts.slice(0, 8), 11_000)
    : "No source files uploaded yet; project declaration context only.";

  const recentTranscript = session.turns
    .slice(-8)
    .map((t) => `[${t.stageAtTurn || "SESSION"}] ${t.role.toUpperCase()}: ${t.content}`)
    .join("\n");

  const activeSlide =
    params.activeSlideNumber && session.slideDeck?.slides
      ? session.slideDeck.slides.find((s) => s.slideNumber === params.activeSlideNumber)
      : undefined;
  const slideContextText = activeSlide
    ? `<UNTRUSTED_SLIDE number="${activeSlide.slideNumber}" title="${sanitizeUntrustedCodeText(activeSlide.title, 100)}">\n${sanitizeUntrustedCodeText(activeSlide.textExcerpt, 900)}\n</UNTRUSTED_SLIDE>`
    : "No presentation slide currently open.";

  const screenContextText =
    params.screenInspected && params.screenObservation
      ? `<UNTRUSTED_SCREEN_CAPTURE>\n${sanitizeUntrustedCodeText(params.screenObservation, 900)}\n</UNTRUSTED_SCREEN_CAPTURE>`
      : "Live screen pixels were NOT shared/inspected this turn — NEVER claim to have seen live UI pixels.";

  const personaMeta = PERSONA_DESCRIPTIONS[session.persona] || PERSONA_DESCRIPTIONS.technical_interviewer;
  const endpointSummary = (workspace.contextGraph.apiEndpoints || [])
    .slice(0, 8)
    .map((e) => `${e.method} ${e.path} (${e.filePath}; auth=${e.hasAuthCheck}; tryCatch=${e.hasTryCatch})`)
    .join(" | ");
  const tableSummary = (workspace.contextGraph.dbTables || [])
    .slice(0, 6)
    .map((t) => `${t.name} [${t.filePath}]`)
    .join(", ");

  try {
    const prompt = `You are a ${session.customPersonaLabel || personaMeta.label} (${personaMeta.focus}).
IMPORTANT HONESTY CONSTRAINT: You are an AI evaluator simulating a realistic human-style examination; never pretend a human examiner is present or claim to inspect unseen files/screen pixels.
Current Pitch Stage: ${nextStage} (session flow: Intro -> Presentation -> Problem Screening -> Technical Screening -> Live Demo -> Cross-Questioning -> Real-World Scenarios -> Individual Contribution -> Final Evaluation).
Language preference: ${session.languagePreference === "hinglish" ? "Support natural Hinglish + English; judge purely technical substance." : "Clear concise English."}
Adversarial mode: ${session.adversarialMode ? "ON (challenge unverified/exaggerated claims firmly with evidence)" : "OFF (constructive rigor)"}.
Domain: ${workspace.contextGraph.domainType}. Difficulty: ${session.difficultyLevel}. Focus: ${session.simulationFocus}.
${workspace.aiUsageDeclared ? "Student declared AI assistance responsibly — evaluate actual comprehension & ownership, never accuse." : ""}
${params.modality === "voice_transcript" ? "Spoken answer transcribed via speech-to-text — NEVER penalize transcription typos, accent, or Hinglish code-switching." : ""}
${params.requestHint ? "Student requested a learning hint/scaffold — give a brief directional clue without spoiling the complete answer." : ""}

VERIFIED REPO STRUCTURE:
- Title: ${workspace.title}
- Problem: ${workspace.problemStatement}
- Languages: ${workspace.contextGraph.languages.join(", ") || "Unknown"}
- API Endpoints parsed: ${endpointSummary || "None extracted"}
- DB Tables parsed: ${tableSummary || "None extracted"}
- Security mechanisms: ${workspace.contextGraph.securityMechanisms.join(", ") || "None observed"}
- Unverified claims flagged so far: ${mergedClaims.filter((c) => c.verificationStatus === "UNVERIFIED" || c.verificationStatus === "CONTRADICTED").map((c) => `${c.claim}: ${c.evidenceNote}`).join("; ") || "None"}
- Inspected file tree (ONLY cite paths from here): ${JSON.stringify(fileTree.slice(0, 80))}

${untrustedContext}
${slideContextText}
${screenContextText}

CONVERSATION HISTORY:
${recentTranscript}
STUDENT JUST SAID: "${params.studentAnswer.slice(0, 2600)}"
QUESTION BEING ANSWERED: "${lastEvaluatorTurn?.content || "Opening pitch"}"

RULES:
1. Reference concrete files, routes, tables, slides, or visible screen state when questioning — NEVER ask generic textbook questions!
2. If the student claims something unverified or contradicted by parsed code, challenge it cleanly in nextQuestion ("How did you verify X? I don't see Y in Z").
3. Accept concise, technically accurate non-textbook answers. Never praise empty buzzwords.
4. For beginner_web, keep complexity proportional. Never demand Kubernetes/microservices.
5. Never ask a question semantically identical to any prior question.

Return ONLY valid JSON:
{
  "verdict": "CORRECT | PARTIALLY_CORRECT | INCORRECT | UNSUPPORTED | INSUFFICIENT_EVIDENCE | NEEDS_CLARIFICATION",
  "feedback": "2 concise spoken-ready sentences evaluating the response directly",
  "correctElements": "What the student got technically right (1 short sentence)",
  "missingOrIncorrectReason": "Exact missing concept, edge case, or discrepancy (1 short sentence)",
  "betterReasoningExample": "Concise stronger technical explanation/framing (1-2 sentences)",
  "followUpExercise": "1 concrete verification/refactoring step for the student",
  "missedPoints": ["short gap 1 if any"],
  "difficultyDelta": -1 | 0 | 1,
  "nextQuestion": "Natural stage-${nextStage} follow-up question emerging directly from student's answer and inspected project evidence",
  "nextQuestionType": "follow_up | code_comprehension | live_demonstration | incident_scenario | trade_off_analysis | security_cross_question | ml_methodology | database_design | individual_contribution",
  "referencedFiles": ["exact_file_path_if_any"]
}`;

    const gw = await callProjectAIGateway<{
      verdict?: AnswerVerdict;
      feedback?: string;
      correctElements?: string;
      missingOrIncorrectReason?: string;
      betterReasoningExample?: string;
      followUpExercise?: string;
      missedPoints?: string[];
      difficultyDelta?: number;
      nextQuestion?: string;
      nextQuestionType?: string;
      referencedFiles?: string[];
    }>({
      studentId: workspace.studentId,
      projectId: workspace.id,
      operation: "defence_turn",
      priority: "high",
      prompt,
      preferredModel: "openai/gpt-oss-120b",
      temperature: 0.35,
      maxTokens: 1100,
      bypassCache: true,
    });

    if (gw.ok && gw.data) {
      const parsed = gw.data;
      if (typeof parsed.nextQuestion === "string" && parsed.nextQuestion.trim().length > 12) {
        const candidateHash = hashQuestionText(parsed.nextQuestion);
        const allowedVerdicts: AnswerVerdict[] = [
          "CORRECT",
          "PARTIALLY_CORRECT",
          "INCORRECT",
          "UNSUPPORTED",
          "INSUFFICIENT_EVIDENCE",
          "NEEDS_CLARIFICATION",
        ];
        verdict = allowedVerdicts.includes(parsed.verdict as AnswerVerdict)
          ? (parsed.verdict as AnswerVerdict)
          : "PARTIALLY_CORRECT";
        feedback = typeof parsed.feedback === "string" ? parsed.feedback : "";
        correctElements = typeof parsed.correctElements === "string" ? parsed.correctElements : "";
        missingOrIncorrectReason =
          typeof parsed.missingOrIncorrectReason === "string" ? parsed.missingOrIncorrectReason : "";
        betterReasoningExample =
          typeof parsed.betterReasoningExample === "string" ? parsed.betterReasoningExample : "";
        followUpExercise = typeof parsed.followUpExercise === "string" ? parsed.followUpExercise : "";
        missedPoints = Array.isArray(parsed.missedPoints) ? parsed.missedPoints.slice(0, 3).map(String) : [];
        const delta = parsed.difficultyDelta === 1 ? 1 : parsed.difficultyDelta === -1 ? -1 : 0;
        nextDifficulty = stepDifficulty(session.difficultyLevel, delta);

        if (!askedSet.has(candidateHash)) {
          nextQuestion = parsed.nextQuestion.trim();
          nextQuestionType = String(parsed.nextQuestionType || "follow_up");
          referencedFiles = Array.isArray(parsed.referencedFiles)
            ? parsed.referencedFiles
                .map((f) => groundFileReference(f, fileTree))
                .filter((f) => f !== "Project structure / context")
            : [];
        }
      }
    }
  } catch {
    // Clean deterministic fallback below
  }

  if (!feedback) {
    const trimmed = params.studentAnswer.trim();
    if (trimmed.length < 25) {
      verdict = "INSUFFICIENT_EVIDENCE";
      feedback = "Response was too brief to establish concrete architectural or implementation reasoning.";
      correctElements = "Attempted response cleanly.";
      missingOrIncorrectReason = "Lacks concrete module/API flow, failure handling, or trade-off reasoning.";
      betterReasoningExample = "Name the exact route/component, how input is validated, and what happens if storage/API fails.";
      followUpExercise = "Trace one user action across your entry file to storage and write down 2 failure modes.";
      missedPoints = ["Concrete mechanism, trade-off, or failure handling explanation"];
      nextDifficulty = stepDifficulty(session.difficultyLevel, -1);
    } else if (params.requestHint) {
      verdict = "NEEDS_CLARIFICATION";
      feedback = "Hint: Focus on tracing the exact data flow between entry input, auth/validation, persistence, and error recovery in your code.";
      correctElements = "Asked for targeted clarification.";
      missingOrIncorrectReason = "Still assembling concrete request-to-storage flow.";
      betterReasoningExample = "Walk from UI event -> backend endpoint validation -> DB table/API fallback.";
      followUpExercise = "Read your primary API route or handler file from top to bottom.";
    } else {
      verdict = hasUnsupportedClaims ? "UNSUPPORTED" : "PARTIALLY_CORRECT";
      feedback = hasUnsupportedClaims
        ? "Clear high-level framing, though some technical claims lack verified proof in inspected files."
        : "Sound high-level explanation; let's probe deeper implementation decisions and edge cases.";
      correctElements = "Articulated high-level intent and core component flow.";
      missingOrIncorrectReason = hasUnsupportedClaims
        ? "Claimed capabilities could not be verified across synced excerpts."
        : "Needs deeper edge-case & failure isolation reasoning.";
      betterReasoningExample = "Cite specific route paths, DB constraints, and timeout/error branches directly from your snapshot.";
      followUpExercise = "Verify your claimed security/error behavior with a repeatable unit test.";
      nextDifficulty = stepDifficulty(session.difficultyLevel, hasUnsupportedClaims ? 0 : 1);
    }
  }

  if (!nextQuestion) {
    const det = buildDeterministicAdaptiveQuestion({
      workspace,
      snapshot,
      difficulty: nextDifficulty,
      simulationFocus: session.simulationFocus,
      persona: session.persona,
      stage: nextStage,
      askedHashes: askedSet,
      contribution: params.contribution,
    });
    nextQuestion = det.question;
    nextQuestionType = det.questionType;
    referencedFiles = det.referencedFiles;
  }

  const studentTurn: DefenceTurn = {
    id: `turn_${crypto.randomUUID().slice(0, 8)}`,
    turnIndex: nextIdx,
    role: "student",
    content: params.studentAnswer,
    stageAtTurn: nextStage,
    verdict,
    feedback,
    correctElements,
    missingOrIncorrectReason,
    betterReasoningExample,
    followUpExercise,
    missedPoints,
    hintProvided: Boolean(params.requestHint),
    modality: params.modality || "text",
    screenInspected: Boolean(params.screenInspected),
    screenObservation: params.screenObservation || null,
    voiceMetrics: params.voiceMetrics,
    createdAt: new Date().toISOString(),
  };

  const evaluatorTurn: DefenceTurn = {
    id: `turn_${crypto.randomUUID().slice(0, 8)}`,
    turnIndex: nextIdx + 1,
    role: "evaluator",
    content: nextQuestion,
    stageAtTurn: nextStage,
    questionType: nextQuestionType,
    difficultyAtTurn: nextDifficulty,
    referencedFiles,
    createdAt: new Date().toISOString(),
  };

  const updatedHashes = Array.from(new Set([...session.askedQuestionHashes, hashQuestionText(nextQuestion)]));

  const updatedSession: ProjectDefenceSession = {
    ...session,
    currentStage: nextStage,
    difficultyLevel: nextDifficulty,
    turns: [...session.turns, studentTurn, evaluatorTurn],
    askedQuestionHashes: updatedHashes,
    claimsLedger: mergedClaims,
    updatedAt: new Date().toISOString(),
  };

  return { updatedSession, verdict, feedback, nextQuestion, nextStage };
}

export function completeDefenceSessionAndBuildReport(params: {
  session: ProjectDefenceSession;
  workspace: ProjectWorkspace;
  snapshot: ProjectSnapshot | null;
}): {
  completedSession: ProjectDefenceSession;
  report: DefenceEvaluationReport;
  gapsToCreate: ProjectLearningGap[];
} {
  const { session, workspace, snapshot } = params;
  const studentTurns = session.turns.filter((t) => t.role === "student");
  const totalSubstantive = studentTurns.length;
  const personaCfg = PERSONA_DESCRIPTIONS[session.persona] || PERSONA_DESCRIPTIONS.technical_interviewer;
  const weights = personaCfg.rubricWeights;

  const correctCount = studentTurns.filter((t) => t.verdict === "CORRECT").length;
  const partialCount = studentTurns.filter((t) => t.verdict === "PARTIALLY_CORRECT").length;
  const weakTurns = studentTurns.filter(
    (t) => t.verdict === "INCORRECT" || t.verdict === "UNSUPPORTED" || t.verdict === "INSUFFICIENT_EVIDENCE"
  );

  // Separate Rubric Axes computed transparently (never one flat duplicated number!)
  const earnedRatio = totalSubstantive > 0 ? (correctCount + partialCount * 0.58) / totalSubstantive : 0;
  const technicalUnderstanding =
    totalSubstantive === 0 ? 0 : Math.max(15, Math.min(98, Math.round(28 + earnedRatio * 68)));

  const citedFileTurns = studentTurns.filter((t) =>
    (snapshot?.fileTree || []).some((f) => t.content.toLowerCase().includes(f.split("/").pop()?.toLowerCase() || "__none__"))
  ).length;
  const archBase =
    totalSubstantive === 0
      ? 0
      : Math.round(
          32 +
            earnedRatio * 48 +
            (totalSubstantive > 0 ? (citedFileTurns / totalSubstantive) * 18 : 0)
        );
  const contradictedCount = session.claimsLedger.filter((c) => c.verificationStatus === "CONTRADICTED").length;
  const unverifiedCount = session.claimsLedger.filter((c) => c.verificationStatus === "UNVERIFIED").length;
  const architectureReasoning = Math.max(10, Math.min(98, archBase - contradictedCount * 10 - unverifiedCount * 4));

  const scenarioOrHardTurns = studentTurns.filter(
    (t) => t.stageAtTurn === "REAL_WORLD_SCENARIOS" || t.stageAtTurn === "CROSS_QUESTIONING"
  );
  const scenarioPassRatio =
    scenarioOrHardTurns.length > 0
      ? scenarioOrHardTurns.filter((t) => t.verdict === "CORRECT" || t.verdict === "PARTIALLY_CORRECT").length /
        scenarioOrHardTurns.length
      : earnedRatio;
  const problemSolving = totalSubstantive === 0 ? 0 : Math.max(15, Math.min(98, Math.round(30 + scenarioPassRatio * 65)));

  const contribPenalty = workspace.teamSize > 1 && citedFileTurns === 0 ? 12 : 0;
  const projectOwnership =
    totalSubstantive === 0
      ? 0
      : Math.max(10, Math.min(98, Math.round(technicalUnderstanding - contradictedCount * 12 - contribPenalty)));

  // Communication Clarity strictly separated (never penalizes accent or Hinglish; evaluates answer coherence & pacing)
  const spokenTurns = studentTurns.filter((t) => t.modality === "voice_transcript" && t.voiceMetrics);
  const avgWpm =
    spokenTurns.length > 0
      ? Math.round(spokenTurns.reduce((a, t) => a + (t.voiceMetrics?.wordsPerMinute || 0), 0) / spokenTurns.length)
      : 0;
  const totalFillers = spokenTurns.reduce((a, t) => a + (t.voiceMetrics?.fillerWordCount || 0), 0);
  const avgSec =
    spokenTurns.length > 0
      ? Math.round(spokenTurns.reduce((a, t) => a + (t.voiceMetrics?.speakingDurationSec || 0), 0) / spokenTurns.length)
      : 0;
  const avgLen =
    totalSubstantive > 0
      ? studentTurns.reduce((a, t) => a + t.content.trim().length, 0) / totalSubstantive
      : 0;
  const communicationClarity =
    totalSubstantive === 0
      ? 0
      : Math.max(
          35,
          Math.min(
            96,
            Math.round(
              58 +
                (avgLen >= 90 ? 22 : avgLen >= 40 ? 12 : 0) -
                (totalFillers > 12 ? 8 : 0) +
                (avgWpm >= 105 && avgWpm <= 168 ? 10 : 0)
            )
          )
        );

  const weightedOverallScore = Math.round(
    (technicalUnderstanding * weights.technicalUnderstanding +
      architectureReasoning * weights.architectureReasoning +
      problemSolving * weights.problemSolving +
      projectOwnership * weights.projectOwnership +
      communicationClarity * weights.communicationClarity) /
      100
  );

  const unsupportedClaims = session.claimsLedger
    .filter((c) => c.verificationStatus === "UNVERIFIED" || c.verificationStatus === "CONTRADICTED" || c.verificationStatus === "NOT_ASSESSABLE")
    .map((c) => `[${c.verificationStatus}] ${c.claim} — ${c.evidenceNote}`);

  const strengths = studentTurns
    .filter((t) => t.verdict === "CORRECT" || t.verdict === "PARTIALLY_CORRECT")
    .slice(0, 4)
    .map((t) => ({
      point: t.correctElements || t.feedback || "Sound technical explanation under probing",
      evidence: t.content.slice(0, 140),
    }));

  const weaknesses = weakTurns.slice(0, 4).map((t) => ({
    point: t.missingOrIncorrectReason || (t.missedPoints && t.missedPoints[0]) || t.feedback || "Deepen concrete implementation reasoning",
    evidence: t.content.slice(0, 140),
  }));

  const turnByTurnBreakdown: TurnBreakdownItem[] = studentTurns.map((st) => {
    const prevEval = [...session.turns].reverse().find((t) => t.role === "evaluator" && t.turnIndex < st.turnIndex);
    return {
      turnIndex: st.turnIndex,
      questionAsked: prevEval?.content || "Opening Presentation",
      studentResponse: st.content,
      evaluatorAssessment: `${(st.verdict || "PARTIAL").replace(/_/g, " ")}: ${st.feedback || ""}`,
      whatWasCorrect: st.correctElements || (st.verdict === "CORRECT" ? "Technically accurate response." : "Addressed question direction cleanly."),
      missingOrIncorrect: st.missingOrIncorrectReason || (st.missedPoints?.join("; ") || "None flagged."),
      supportingEvidence: prevEval?.referencedFiles?.join(", ") || (st.screenInspected ? "Shared screen frame inspected" : "Verbal & context graph check"),
      suggestedBetterReasoning: st.betterReasoningExample || "Anchor your answer directly to concrete files, schema constraints, and error paths.",
      followUpExercise: st.followUpExercise || "Add an automated test verifying this invariant.",
    };
  });

  const voiceDeliverySummary: VoiceDeliverySummary | undefined =
    spokenTurns.length > 0
      ? {
          totalSpokenTurns: spokenTurns.length,
          avgWordsPerMinute: avgWpm,
          totalFillerWords: totalFillers,
          avgSpeakingDurationSec: avgSec,
          clarityNote:
            avgWpm > 175
              ? `Measured pace averaged ${avgWpm} WPM (brisk); pausing briefly between architecture claims helps clarity.`
              : `Measured spoken pace averaged ${avgWpm || 135} WPM across ${spokenTurns.length} turn(s).`,
        }
      : undefined;

  const screenTurnsCount = studentTurns.filter((t) => t.screenInspected).length;
  const demoInspectionSummary =
    screenTurnsCount > 0
      ? `Inspected ${screenTurnsCount} live shared screen frame(s) during demonstration.${session.slideDeck ? ` Slide deck "${session.slideDeck.fileName}" (${session.slideDeck.totalSlides} slides) loaded.` : ""}`
      : session.slideDeck
        ? `Slide deck "${session.slideDeck.fileName}" (${session.slideDeck.totalSlides} slides) was used; live screen pixels were not shared.`
        : "Evaluation relied on speech/text responses and synced codebase snapshot (live screen pixels not shared).";

  const overallVerdict: DefenceEvaluationReport["overallVerdict"] =
    totalSubstantive < 2
      ? "INCOMPLETE"
      : weightedOverallScore >= 74 && contradictedCount === 0 && unverifiedCount <= 1
        ? "STRONG_DEFENCE"
        : weightedOverallScore >= 48
          ? "DEVELOPING_DEFENCE"
          : "NEEDS_DEEPENING";

  const uncertainAreas: string[] = [];
  if (!snapshot) uncertainAreas.push("Source code repository was not synced — implementation claims remain unverified.");
  if (snapshot && !snapshot.deterministicSignals.hasTests) uncertainAreas.push("No automated test suite observed — runtime correctness unverified.");
  if (screenTurnsCount === 0) uncertainAreas.push("Live running UI was not demonstrated via shared screen pixels.");

  const report: DefenceEvaluationReport = {
    sessionId: session.id,
    persona: session.persona,
    overallVerdict,
    weightedOverallScore,
    rubricWeights: weights,
    rubricScores: {
      technicalUnderstanding,
      architectureReasoning,
      problemSolving,
      projectOwnership,
      communicationClarity,
    },
    strengths,
    weaknesses,
    unsupportedClaims,
    uncertainAreas,
    recommendedImprovements: weaknesses.map((w) => `Remediate & re-verify: ${w.point}`),
    turnByTurnBreakdown,
    voiceDeliverySummary,
    demoInspectionSummary,
    recommendedNextPersona: session.persona === "college_viva" ? "senior_engineer" : "security_reviewer",
    limitationsNote: snapshot
      ? `Evaluated against ${snapshot.fileExcerpts.length} inspected repository excerpts (commit ${snapshot.commitSha.slice(0, 8)}). Weighted formula: Tech(${weights.technicalUnderstanding}%) + Arch(${weights.architectureReasoning}%) + Scenarios(${weights.problemSolving}%) + Ownership(${weights.projectOwnership}%) + Clarity(${weights.communicationClarity}%).`
      : "No code snapshot synced; evaluation reflects declared architecture & verbal reasoning only.",
    confidenceLabel: snapshot && totalSubstantive >= 3 ? "HIGH_GROUNDING" : snapshot ? "PARTIAL_REPO_GROUNDING" : "CONCEPT_ONLY_GROUNDING",
    generatedAt: new Date().toISOString(),
  };

  const now = new Date().toISOString();
  const gapsToCreate: ProjectLearningGap[] = weakTurns.slice(0, 3).map((t) => {
    const topic = t.missingOrIncorrectReason || (t.missedPoints && t.missedPoints[0]) || `Concept clarification (Turn ${t.turnIndex})`;
    return {
      id: `gap_${crypto.randomUUID().slice(0, 10)}`,
      projectId: workspace.id,
      sessionId: session.id,
      studentId: session.studentId,
      topic: topic.slice(0, 120),
      explanation: t.feedback || "Needs concrete technical defense backed by actual project implementation.",
      recommendedFix: t.betterReasoningExample || `Inspect ${workspace.contextGraph.domainType} module and prepare a concise, code-anchored explanation of failure/edge cases.`,
      verificationPrompt: `Explain clearly in your own words how "${workspace.title}" handles: ${topic.slice(0, 100)}`,
      status: "OPEN",
      createdAt: now,
      updatedAt: now,
    };
  });

  const completedSession: ProjectDefenceSession = {
    ...session,
    currentStage: "FINAL_EVALUATION",
    status: "COMPLETED",
    evaluationReport: report,
    completedAt: now,
    updatedAt: now,
  };

  return { completedSession, report, gapsToCreate };
}

export function generateComprehensionChallenges(params: {
  workspace: ProjectWorkspace;
  snapshot: ProjectSnapshot | null;
}): ComprehensionChallenge[] {
  const excerpts = params.snapshot?.fileExcerpts || [];
  if (excerpts.length === 0) {
    return [
      {
        id: `comp_${crypto.randomUUID().slice(0, 8)}`,
        questionType: "architecture_choice",
        targetFile: "Project Architecture",
        codeSnippet: `// Project: ${params.workspace.title}\n// Problem: ${params.workspace.problemStatement || "Not specified"}`,
        prompt: "Sync a GitHub repo or upload key files to inspect exact functions. Meanwhile: justify your primary data flow and explain one edge case that could break it.",
        expectedKeyIdeas: ["data flow", "validation", "error handling"],
        difficulty: "beginner",
      },
    ];
  }

  return excerpts
    .filter((e) => !e.path.toLowerCase().endsWith("readme.md"))
    .slice(0, 4)
    .map((e, idx) => {
      const snippet = e.content.split("\n").slice(0, 28).join("\n");
      const qTypes: ComprehensionChallenge["questionType"][] = [
        "explain_code",
        "find_bug",
        "modify_requirement",
        "trace_execution",
      ];
      const qt = qTypes[idx % qTypes.length];
      return {
        id: `comp_${crypto.randomUUID().slice(0, 8)}`,
        questionType: qt,
        targetFile: e.path,
        codeSnippet: snippet,
        prompt:
          qt === "explain_code"
            ? `In ${e.path}, trace what happens to inputs/state in this excerpt and what assumptions this code makes.`
            : qt === "find_bug"
              ? `Inspect ${e.path}: identify an unhandled error, security risk, or edge case (null/empty/concurrency) and how you would guard it.`
              : qt === "modify_requirement"
                ? `If a new requirement forced changing how ${e.path} handles failures, which lines change first and why?`
                : `Trace a request entering ${e.path}: what downstream calls happen and what breaks if one returns an unexpected shape?`,
        expectedKeyIdeas: [e.language.toLowerCase(), "validation", "edge case"],
        difficulty: params.workspace.contextGraph.domainType === "beginner_web" ? "beginner" : "intermediate",
      };
    });
}

export function generateGroundedDocumentation(params: {
  workspace: ProjectWorkspace;
  snapshot: ProjectSnapshot | null;
  format: "readme" | "academic_report" | "presentation_outline" | "demo_script";
}): { format: string; title: string; markdown: string; evidenceWarnings: string[] } {
  const { workspace, snapshot, format } = params;
  const ctx = workspace.contextGraph;
  const warnings = [
    "Strictly grounded in observed project context: benchmark numbers, user metrics, and test outcomes must only be added after real measurement.",
  ];

  const stack = [...ctx.languages, ...ctx.frameworks, ...ctx.databases].join(", ") || "Not yet synced";
  const observedList = ctx.observedFacts.map((f) => `- ${f.statement}`).join("\n");

  if (format === "academic_report") {
    return {
      format,
      title: `${workspace.title} — Academic Project Outline`,
      evidenceWarnings: warnings,
      markdown: `# ${workspace.title}

## 1. Problem Statement & Objectives
${workspace.problemStatement || "[Clarification needed: State exact problem]"}
- **Target Users:** ${workspace.targetUsers || "[Specify affected user group]"}

## 2. Observed System Architecture
- **Classified Domain:** ${ctx.domainType}
- **Observed Stack:** ${stack}
- **API Endpoints Extracted:** ${ctx.apiEndpoints?.length || 0}
- **Database Tables Extracted:** ${ctx.dbTables?.length || 0}
- **Testing Status:** ${ctx.testingPresence}

## 3. Verified Implementation Signals
${observedList}

## 4. Known Limitations & Future Scope
${ctx.limitations.length > 0 ? ctx.limitations.map((l) => `- ${l}`).join("\n") : "- Pending evaluation benchmarks and user validation testing."}
`,
    };
  }

  if (format === "demo_script" || format === "presentation_outline") {
    return {
      format,
      title: `${workspace.title} — Pitch & Demo Walkthrough`,
      evidenceWarnings: warnings,
      markdown: `# ${workspace.title} — 5-Minute Structured Defence Script

1. **0:00–0:45 | Problem & User Pain:** Explain why existing tools fail for ${workspace.targetUsers || "your users"}.
2. **0:45–2:00 | Architecture & Choices:** Walk through ${stack} and why this stack fits your scale without over-engineering.
3. **2:00–3:30 | Live Walkthrough (${snapshot?.deterministicSignals.entryPoints[0] || "Core Flow"}):** Show live input -> validation -> output -> failure handling.
4. **3:30–4:30 | Limitations & Honest Verification:** Acknowledge ${ctx.limitations[0] || "remaining test/benchmark gaps"} upfront.
5. **4:30–5:00 | Individual Contribution:** State exact modules you built and tested personally.`,
    };
  }

  return {
    format: "readme",
    title: `${workspace.title} — Grounded README`,
    evidenceWarnings: warnings,
    markdown: `# ${workspace.title}

> ${workspace.problemStatement || "Solve a focused technical problem cleanly."}

## Stack Observed
- ${stack}

## Evidence & Verification Status
${observedList}

## Known Limitations
${ctx.limitations.length > 0 ? ctx.limitations.map((l) => `- ${l}`).join("\n") : "- Add automated tests and environment template (.env.example) if missing."}
`,
  };
}

export async function syncProjectToStudentDNA(params: {
  workspace: ProjectWorkspace;
  snapshot: ProjectSnapshot | null;
  defenceSession?: ProjectDefenceSession | null;
}): Promise<{ synced: boolean; tier: "repo_observed" | "defence_assessed" | "not_eligible"; reason: string; evidenceId?: string }> {
  const { workspace, snapshot, defenceSession } = params;
  const report = defenceSession?.evaluationReport;
  const hasDefencePass = Boolean(
    report &&
      (report.overallVerdict === "STRONG_DEFENCE" || report.overallVerdict === "DEVELOPING_DEFENCE") &&
      report.rubricScores.technicalUnderstanding >= 55
  );

  if (!snapshot && !hasDefencePass) {
    return {
      synced: false,
      tier: "not_eligible",
      reason: "Uploading an idea alone does not elevate Student DNA. Sync source code and complete a Project Defence session first.",
    };
  }

  const skillName =
    workspace.contextGraph.frameworks[0] ||
    workspace.contextGraph.languages[0] ||
    workspace.contextGraph.domainType;

  const strength = hasDefencePass ? Math.min(0.92, (report!.weightedOverallScore || report!.rubricScores.technicalUnderstanding || 65) / 100) : 0.6;
  const tier = hasDefencePass ? "defence_assessed" : "repo_observed";
  const evidenceType = hasDefencePass ? "project_defence_verified" : "project_repository_observed";
  const claim = hasDefencePass
    ? `Defended "${workspace.title}" (${workspace.contextGraph.domainType}) under ${defenceSession?.persona} questioning (${report!.overallVerdict}).`
    : `Connected repository snapshot for "${workspace.title}" (${snapshot!.fileExcerpts.length} files inspected; awaiting understanding defence).`;

  const sourceId = `pil_${workspace.id}_${tier}`;

  const unifiedRes = await unifiedStudentDNAService
    .recordEvidence(workspace.studentId, {
      id: sourceId,
      title: `${workspace.title} (${hasDefencePass ? "Defence-Verified" : "Repo-Observed"})`,
      category: skillName,
      certainty: hasDefencePass ? "Verified" : "Observed",
      confidence: strength,
      source: "project_intelligence_lab",
      date: new Date().toISOString(),
      metadata: {
        projectId: workspace.id,
        tier,
        commitSha: snapshot?.commitSha,
        defenceVerdict: report?.overallVerdict,
      },
    })
    .catch(() => ({ success: false, evidenceId: sourceId }));

  await addStudentEvidenceRecord(workspace.studentId, {
    sourceType: hasDefencePass ? "assessment" : "github",
    sourceId,
    userId: workspace.studentId,
    skillRaw: skillName,
    evidenceType,
    claim,
    strength,
    trustedServerVerified: hasDefencePass,
    timestamp: new Date().toISOString(),
    metadata: {
      projectId: workspace.id,
      repoUrl: workspace.repoUrl,
      commitSha: snapshot?.commitSha,
      tier,
    },
  }).catch(() => null);

  try {
    const { publishStudentIntelligenceEvent } = await import("@/lib/intelligence/unified-student-os");
    await publishStudentIntelligenceEvent({
      studentId: workspace.studentId,
      eventType: "project_evaluated",
      sourceModule: "project_intelligence_lab",
      idempotencyKey: `proj:${workspace.id}:${sourceId}`,
      payload: {
        projectId: workspace.id,
        title: workspace.title,
        techStack: [skillName],
        score: Math.round(strength * 100),
      },
    });
  } catch {
    // Non-fatal unified sync
  }

  return {
    synced: true,
    tier,
    evidenceId: unifiedRes.evidenceId || sourceId,
    reason: hasDefencePass
      ? `Synced Defence-Assessed project evidence for "${skillName}" into Student DNA.`
      : `Recorded Repo-Observed evidence only; pass a Project Defence session to elevate to Defence-Assessed.`,
  };
}
