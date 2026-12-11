/**
 * lib/resume/intelligence/types.ts
 * COGNALYZE — COMPETITIVE MULTI-AGENT RESUME & CAREER INTELLIGENCE CONTRACTS
 *
 * Strictly enforces:
 * - Evidence-before-conclusions provenance (Section 14)
 * - 12 specialized agent IDs & 6-stage consensus protocol (Sections 4 & 5)
 * - 7-dimensional deterministic rubric with explicit assessment coverage (Section 6)
 * - Separate Student/Fresher vs Experienced Professional rubrics (Section 9)
 * - Freshness & temporal validation metadata (Section 15)
 */

export type AudienceMode = "student_fresher" | "experienced_pro";

export type AgentId =
  | "agent_01_resume_forensics"
  | "agent_02_resume_quality"
  | "agent_03_ats_intelligence"
  | "agent_04_technical_competency"
  | "agent_05_project_intelligence"
  | "agent_06_evidence_verification"
  | "agent_07_role_intelligence"
  | "agent_08_career_competitiveness"
  | "agent_09_skill_gap_improvement"
  | "agent_10_resume_optimization"
  | "agent_11_adversarial_review"
  | "agent_12_final_adjudicator";

export type VerificationStatus =
  | "VERIFIED"
  | "PARTIALLY_VERIFIED"
  | "SELF_REPORTED"
  | "UNVERIFIED"
  | "CONTRADICTED"
  | "INACCESSIBLE";

export type ConfidenceLevel = "HIGH" | "MEDIUM" | "LOW";

export type CriterionStatus =
  | "ASSESSED"
  | "NOT_DEMONSTRATED"
  | "NOT_ASSESSED"
  | "NOT_APPLICABLE"
  | "EVIDENCE_UNAVAILABLE";

export interface EvidenceObject {
  evidence_id: string;
  source_type:
    | "resume_text"
    | "student_dna"
    | "github_repo"
    | "live_deployment"
    | "linkedin"
    | "coding_profile"
    | "certification"
    | "assessment"
    | "hackathon"
    | "job_description";
  source_reference: string;
  captured_at: string;
  observed_at: string;
  content_hash?: string;
  excerpt: string;
  accessibility_status: "ACCESSIBLE" | "PARTIAL" | "INACCESSIBLE" | "UNVERIFIED";
  verification_method: string;
  freshness_status: "FRESH" | "RECENT" | "STALE" | "UNVERIFIED" | "HISTORICAL_VALID";
}

export interface AgentFinding {
  finding_id: string;
  candidate_id: string;
  analysis_id: string;
  agent_id: AgentId;
  category:
    | "forensics"
    | "quality"
    | "ats"
    | "technical_skill"
    | "project"
    | "evidence"
    | "role_alignment"
    | "competitiveness"
    | "skill_gap"
    | "optimization";
  claim: string;
  conclusion: string;
  evidence_ids: string[];
  source_type: EvidenceObject["source_type"];
  source_reference: string;
  verification_status: VerificationStatus;
  confidence: ConfidenceLevel;
  limitations: string[];
  reasoning_summary: string;
  timestamp: string;
  revised?: boolean;
  initial_conclusion?: string;
}

export interface AgentDisagreement {
  disagreement_id: string;
  analysis_id: string;
  finding_id: string;
  challenger_agent: AgentId;
  target_agent: AgentId;
  challenge_type:
    | "overstated_skill"
    | "missing_evidence"
    | "seniority_mismatch"
    | "contradiction"
    | "unsupported_metric"
    | "weak_project"
    | "role_mismatch"
    | "inflated_score";
  challenge_reason: string;
  challenger_question: string;
  target_response?: string;
  resolution_outcome:
    | "UPHELD_CHALLENGE"
    | "DOWNGRADED"
    | "REJECTED_CLAIM"
    | "VERIFIED_AFTER_REVIEW"
    | "UNRESOLVED";
  adjudicator_explanation: string;
  evidence_ids_cited: string[];
  timestamp: string;
}

export interface AgentRunRecord {
  run_id: string;
  agent_id: AgentId;
  agent_name: string;
  stage: "stage_1_independent" | "stage_3_adversarial" | "stage_4_reeval" | "stage_5_adjudicate";
  provider: "groq" | "gemini" | "openai" | "deterministic";
  model: string;
  status: "COMPLETED" | "DEGRADED_FALLBACK" | "FAILED";
  latency_ms: number;
  prompt_tokens: number;
  completion_tokens: number;
  estimated_cost_usd: number;
  error_message?: string;
  timestamp: string;
}

export interface RubricCriterion {
  criterion_id: string;
  name: string;
  weight: number;
  status: CriterionStatus;
  evidence_rating: 0 | 1 | 2 | 3 | 4 | 5; // 0: None .. 5: Multi-source strong verified
  evidence_ids: string[];
  explanation: string;
}

export type DimensionKey =
  | "resume_quality"
  | "ats_compatibility"
  | "technical_competency"
  | "evidence_strength"
  | "project_quality"
  | "role_alignment"
  | "career_readiness";

export interface DimensionScoreCard {
  key: DimensionKey;
  label: string;
  score: number; // 0 - 100 deterministic calculation over assessed criteria
  weight: number;
  confidence: ConfidenceLevel;
  assessed_count: number;
  total_count: number;
  coverage_pct: number;
  unavailable_count: number;
  criteria: RubricCriterion[];
  calculation_formula: string;
  explanation: string;
  missing_data_note?: string;
}

export interface SevenDimensionScoreReport {
  overall_score: number;
  overall_coverage_pct: number;
  methodology_version: string;
  audience_mode: AudienceMode;
  statistical_calibration_note: string;
  dimensions: Record<DimensionKey, DimensionScoreCard>;
}

export interface TechnicalSkillAuditItem {
  skill: string;
  category: "CLAIMED" | "DEMONSTRATED" | "INDEPENDENTLY_VERIFIED" | "INSUFFICIENT_EVIDENCE";
  claimed_proficiency: string;
  evidence_backed_proficiency: "Verified Applied" | "Demonstrated in Project/Work" | "Self-Reported Only" | "Insufficient Evidence";
  appearances_count: number;
  evidence_ids: string[];
  evidence_sources: string[];
  confidence: ConfidenceLevel;
  missing_proof: string;
  recommended_assessment: string;
}

export interface ProjectIntelligenceItem {
  project_name: string;
  problem_solved: string;
  technical_architecture: string;
  technologies: string[];
  candidate_contribution: string;
  complexity_rating: "LOW" | "MODERATE" | "HIGH";
  code_inspection_status: "INSPECTED" | "INACCESSIBLE" | "NOT_LINKED";
  deployment_status: "ACCESSIBLE" | "UNAVAILABLE" | "NOT_LINKED";
  documentation_quality: "STRONG" | "MODERATE" | "MINIMAL";
  testing_signals: string;
  scalability_notes: string;
  relevance_to_role: string;
  weaknesses: string[];
  improvements: string[];
  evidence_ids: string[];
}

export interface ParsedJobDescription {
  jd_hash: string;
  source_type: "text" | "pdf" | "url" | "opportunity_radar" | "general_framework";
  source_reference?: string;
  opportunity_id?: string;
  role_title: string;
  company_name?: string;
  mandatory_skills: string[];
  preferred_skills: string[];
  experience_expectation: string;
  responsibilities: string[];
  qualifications: string[];
  raw_excerpt: string;
  retrieved_at: string;
  freshness_status: "FRESH" | "FRAMEWORK_FALLBACK";
}

export interface ClarificationPrompt {
  id: string;
  section: string;
  original_bullet: string;
  missing_detail: string;
  question: string;
}

export interface OptimizerProposal {
  proposal_id: string;
  section: string;
  original: string;
  proposed: string;
  why_better: string;
  supporting_source: string;
  evidence_ids: string[];
  introduces_unverified_claim: boolean;
  clarification_needed?: string;
}

export interface ImprovementTask {
  id: string;
  horizon: "immediate" | "seven_day" | "thirty_day" | "long_term";
  problem: string;
  supporting_evidence: string;
  why_it_matters: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  effort: string;
  recommended_action: string;
  how_to_demonstrate: string;
  cognalyze_module_link: {
    label: string;
    href: string;
    module: "skill_practice" | "opportunity_radar" | "interview_arena" | "project_lab" | "student_dna";
  };
  resource_links: Array<{ title: string; url: string; source: string }>;
  status: "pending" | "in_progress" | "completed";
}

export interface FreshnessMetadata {
  resume_last_updated: string;
  github_last_inspected?: string;
  deployment_last_checked?: string;
  jd_retrieved_at: string;
  analysis_timestamp: string;
  notes: string[];
}

export interface QualityGateResult {
  passed: boolean;
  status: "PUBLISHED" | "LIMITED_REPORT" | "BLOCKED";
  checks: Array<{ name: string; passed: boolean; detail: string }>;
  warnings: string[];
}

export interface CompetitiveResumeIntelligenceReport {
  analysis_id: string;
  candidate_id: string;
  resume_version_id: string;
  audience_mode: AudienceMode;
  target_role: string;
  report_status: "complete" | "partial" | "limited";
  stage_timeline: Array<{
    stage: string;
    label: string;
    status: "completed" | "degraded" | "failed" | "skipped";
    detail: string;
  }>;
  executive_summary: {
    candidate_overview: string;
    target_role: string;
    key_strengths: string[];
    major_weaknesses: string[];
    overall_assessment: string;
    next_actions: string[];
    seniority_framework_applied: string;
    dna_discrepancy_flags: string[];
  };
  scores: SevenDimensionScoreReport;
  forensics: {
    candidate_name: string;
    email?: string;
    phone?: string;
    links: string[];
    education_count: number;
    experience_count: number;
    project_count: number;
    missing_information: string[];
    repeated_information: string[];
    contradictory_dates: string[];
    ambiguous_statements: string[];
    unsupported_claims: string[];
    parsing_warnings: string[];
  };
  resume_quality: {
    section_evaluations: Array<{ section: string; status: string; observation: string }>;
    weak_bullets: Array<{ bullet: string; why_weak: string; improvement_hint: string }>;
    redundancy_notes: string[];
    language_and_verbs: string;
  };
  ats_intelligence: {
    parsing_compatibility_note: string;
    proprietary_ats_disclaimer: string;
    heading_recognition: string[];
    formatting_concerns: string[];
    keyword_coverage_pct: number;
    matched_keywords: string[];
    missing_role_keywords: string[];
  };
  technical_skills: TechnicalSkillAuditItem[];
  project_intelligence: ProjectIntelligenceItem[];
  evidence_table: Array<{
    claim: string;
    evidence: string;
    source_type: string;
    verification_status: VerificationStatus;
    confidence: ConfidenceLevel;
    limitations: string;
    evidence_ids: string[];
  }>;
  role_alignment: {
    required_skills: string[];
    demonstrated_skills: string[];
    missing_skills: string[];
    relevant_projects: string[];
    experience_alignment: string;
    critical_gaps: string[];
    assessment_coverage: string;
    job_description?: ParsedJobDescription;
  };
  career_competitiveness: {
    stage_label: string;
    strengths_for_stage: string[];
    weaknesses_for_stage: string[];
    progression_notes: string[];
    benchmark_disclaimer: string;
  };
  optimizer: {
    proposals: OptimizerProposal[];
    clarification_prompts: ClarificationPrompt[];
    summary_proposal?: { original: string; proposed: string; rationale: string };
    zero_fabrication_guaranteed: boolean;
  };
  improvement_roadmap: ImprovementTask[];
  evidence_ledger: EvidenceObject[];
  agent_runs: AgentRunRecord[];
  disagreements: AgentDisagreement[];
  agreed_findings: AgentFinding[];
  rejected_or_downgraded_claims: AgentFinding[];
  unverified_claims: AgentFinding[];
  freshness: FreshnessMetadata;
  quality_gate: QualityGateResult;
  created_at: string;
}

export interface PersistedResumeVersion {
  id: string;
  candidate_id: string;
  version_number: number;
  label: string;
  target_role?: string;
  is_original: boolean;
  source_origin: "upload" | "editor" | "student_dna" | "optimizer";
  parsed_text: string;
  structured_json?: Record<string, unknown>;
  content_hash: string;
  created_at: string;
}
