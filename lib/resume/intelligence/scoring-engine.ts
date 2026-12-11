/**
 * lib/resume/intelligence/scoring-engine.ts
 * COGNALYZE — DETERMINISTIC 7-DIMENSIONAL EVIDENCE-WEIGHTED SCORING FRAMEWORK
 *
 * Non-negotiable design rules:
 * - Zero LLM-invented numeric scores. Every score is calculated from defined 0–5 rubric criteria.
 * - Evidence ratings: 0 (none) | 1 (claimed) | 2 (limited) | 3 (demonstrated) | 4 (strong) | 5 (multi-source strong)
 * - Explicitly distinguishes NOT_DEMONSTRATED vs NOT_ASSESSED vs NOT_APPLICABLE vs EVIDENCE_UNAVAILABLE.
 * - Reports exact assessment coverage alongside every dimension so incomplete evidence is never disguised as certainty.
 * - Applies separate weight tables for Student/Fresher vs Experienced Professional.
 */

import {
  AgentFinding,
  AudienceMode,
  ConfidenceLevel,
  DimensionKey,
  DimensionScoreCard,
  EvidenceObject,
  ProjectIntelligenceItem,
  RubricCriterion,
  SevenDimensionScoreReport,
  TechnicalSkillAuditItem,
} from "./types";

export interface ScoringInputs {
  audienceMode: AudienceMode;
  forensics: {
    hasContactInfo: boolean;
    educationCount: number;
    experienceCount: number;
    projectCount: number;
    contradictionsCount: number;
    parsingWarningsCount: number;
    missingInfoCount: number;
  };
  quality: {
    totalBullets: number;
    actionVerbBullets: number;
    specificConcreteBullets: number;
    unsubstantiatedMetricsCount: number;
    redundancyCount: number;
  };
  ats: {
    headingsRecognizedCount: number;
    expectedHeadingsCount: number;
    formattingConcernsCount: number;
    keywordCoveragePct: number;
  };
  skills: TechnicalSkillAuditItem[];
  projects: ProjectIntelligenceItem[];
  evidenceLedger: EvidenceObject[];
  roleAlignment: {
    requiredTotal: number;
    demonstratedCount: number;
    claimedOnlyCount: number;
    jdAvailable: boolean;
  };
  findings: AgentFinding[];
  downgradedCount: number;
}

const AUDIENCE_DIMENSION_WEIGHTS: Record<AudienceMode, Record<DimensionKey, number>> = {
  student_fresher: {
    resume_quality: 0.12,
    ats_compatibility: 0.10,
    technical_competency: 0.18,
    evidence_strength: 0.18,
    project_quality: 0.20,
    role_alignment: 0.12,
    career_readiness: 0.10,
  },
  experienced_pro: {
    resume_quality: 0.14,
    ats_compatibility: 0.10,
    technical_competency: 0.18,
    evidence_strength: 0.18,
    project_quality: 0.10,
    role_alignment: 0.15,
    career_readiness: 0.15,
  },
};

function computeDimensionCard(
  key: DimensionKey,
  label: string,
  weight: number,
  criteria: RubricCriterion[],
  formulaDesc: string,
  missingDataNote?: string
): DimensionScoreCard {
  const applicable = criteria.filter((c) => c.status !== "NOT_APPLICABLE");
  const assessed = applicable.filter(
    (c) => c.status === "ASSESSED" || c.status === "NOT_DEMONSTRATED"
  );
  const unavailableCount = applicable.filter(
    (c) => c.status === "EVIDENCE_UNAVAILABLE" || c.status === "NOT_ASSESSED"
  ).length;

  let weightedEarned = 0;
  let weightedPossible = 0;
  for (const c of assessed) {
    weightedEarned += (c.evidence_rating / 5) * c.weight * 100;
    weightedPossible += c.weight;
  }

  const score = weightedPossible > 0 ? Math.round(weightedEarned / weightedPossible) : 0;
  const coveragePct =
    applicable.length > 0 ? Math.round((assessed.length / applicable.length) * 100) : 0;

  let confidence: ConfidenceLevel = "HIGH";
  if (coveragePct < 55 || unavailableCount >= 2) confidence = "LOW";
  else if (coveragePct < 85 || unavailableCount === 1) confidence = "MEDIUM";

  return {
    key,
    label,
    score,
    weight,
    confidence,
    assessed_count: assessed.length,
    total_count: applicable.length,
    coverage_pct: coveragePct,
    unavailable_count: unavailableCount,
    criteria,
    calculation_formula: formulaDesc,
    explanation: `${label} scored ${score}/100 across ${assessed.length}/${applicable.length} assessable criteria (${coveragePct}% coverage).`,
    missing_data_note: missingDataNote,
  };
}

export function calculateSevenDimensionScores(input: ScoringInputs): SevenDimensionScoreReport {
  const weights = AUDIENCE_DIMENSION_WEIGHTS[input.audienceMode];
  const resumeEvIds = input.evidenceLedger
    .filter((e) => e.source_type === "resume_text")
    .map((e) => e.evidence_id)
    .slice(0, 6);

  // 1. Resume Quality Score
  const actionRatio =
    input.quality.totalBullets > 0
      ? input.quality.actionVerbBullets / input.quality.totalBullets
      : 0;
  const specificityRatio =
    input.quality.totalBullets > 0
      ? input.quality.specificConcreteBullets / input.quality.totalBullets
      : 0;
  const resumeQualityCriteria: RubricCriterion[] = [
    {
      criterion_id: "rq_structure",
      name: "Section Completeness & Contact Clarity",
      weight: 2,
      status: "ASSESSED",
      evidence_rating:
        input.forensics.hasContactInfo && input.forensics.educationCount + input.forensics.projectCount + input.forensics.experienceCount >= 2
          ? 4
          : input.forensics.hasContactInfo
          ? 3
          : 1,
      evidence_ids: resumeEvIds,
      explanation: input.forensics.hasContactInfo
        ? "Contact details and core resume sections parsed."
        : "Missing key contact identifiers or core sections.",
    },
    {
      criterion_id: "rq_action",
      name: "Action Verbs & Technical Specificity",
      weight: 3,
      status: input.quality.totalBullets > 0 ? "ASSESSED" : "NOT_DEMONSTRATED",
      evidence_rating:
        input.quality.totalBullets === 0
          ? 0
          : actionRatio >= 0.7 && specificityRatio >= 0.5
          ? 4
          : actionRatio >= 0.4
          ? 3
          : 2,
      evidence_ids: resumeEvIds,
      explanation: `${input.quality.actionVerbBullets}/${input.quality.totalBullets} bullets open with engineering action verbs; ${input.quality.specificConcreteBullets} show concrete mechanisms.`,
    },
    {
      criterion_id: "rq_consistency",
      name: "Date Consistency & Non-Redundancy",
      weight: 2,
      status: "ASSESSED",
      evidence_rating:
        input.forensics.contradictionsCount === 0 && input.quality.redundancyCount === 0
          ? 5
          : input.forensics.contradictionsCount > 0
          ? 1
          : 3,
      evidence_ids: resumeEvIds,
      explanation:
        input.forensics.contradictionsCount > 0
          ? `${input.forensics.contradictionsCount} date/claim discrepancy flag(s) detected.`
          : "No date contradictions or severe redundancy detected.",
    },
  ];
  const resumeQuality = computeDimensionCard(
    "resume_quality",
    "Resume Quality",
    weights.resume_quality,
    resumeQualityCriteria,
    "Weighted average of (0–5 evidence rating / 5) across structure (w=2), specificity (w=3), and consistency (w=2)."
  );

  // 2. ATS Compatibility Score
  const headingRatio =
    input.ats.expectedHeadingsCount > 0
      ? Math.min(1, input.ats.headingsRecognizedCount / input.ats.expectedHeadingsCount)
      : 0;
  const atsCriteria: RubricCriterion[] = [
    {
      criterion_id: "ats_parsing",
      name: "Document Parsing & Standard Heading Recognition",
      weight: 3,
      status: "ASSESSED",
      evidence_rating:
        input.forensics.parsingWarningsCount === 0 && headingRatio >= 0.75
          ? 4
          : headingRatio >= 0.5
          ? 3
          : 2,
      evidence_ids: resumeEvIds,
      explanation: `${input.ats.headingsRecognizedCount}/${input.ats.expectedHeadingsCount} standard headings recognized; ${input.forensics.parsingWarningsCount} parsing warnings.`,
    },
    {
      criterion_id: "ats_layout",
      name: "Structural Layout Parsability",
      weight: 2,
      status: "ASSESSED",
      evidence_rating:
        input.ats.formattingConcernsCount === 0 ? 4 : input.ats.formattingConcernsCount === 1 ? 3 : 2,
      evidence_ids: resumeEvIds,
      explanation:
        input.ats.formattingConcernsCount === 0
          ? "Linear reading flow without dense table/glyph obstacles."
          : `${input.ats.formattingConcernsCount} layout/formatting risk(s) may impede legacy parsers.`,
    },
    {
      criterion_id: "ats_keywords",
      name: "Role & JD Terminology Coverage",
      weight: 3,
      status: input.roleAlignment.requiredTotal > 0 ? "ASSESSED" : "NOT_ASSESSED",
      evidence_rating:
        input.ats.keywordCoveragePct >= 75
          ? 4
          : input.ats.keywordCoveragePct >= 50
          ? 3
          : input.ats.keywordCoveragePct >= 25
          ? 2
          : 1,
      evidence_ids: resumeEvIds,
      explanation: `Terminology alignment observed at ${input.ats.keywordCoveragePct}% against role terms (not a proprietary employer ATS pass prediction).`,
    },
  ];
  const atsCompatibility = computeDimensionCard(
    "ats_compatibility",
    "ATS Compatibility",
    weights.ats_compatibility,
    atsCriteria,
    "Weighted deterministic score over parsing readiness (w=3), layout clarity (w=2), and role terminology overlap (w=3)."
  );

  // 3. Technical Competency Score
  const verifiedSkills = input.skills.filter((s) => s.category === "INDEPENDENTLY_VERIFIED").length;
  const demonstratedSkills = input.skills.filter((s) => s.category === "DEMONSTRATED").length;
  const claimedSkills = input.skills.filter((s) => s.category === "CLAIMED" || s.category === "INSUFFICIENT_EVIDENCE").length;
  const totalSkills = input.skills.length;
  const provenRatio = totalSkills > 0 ? (verifiedSkills * 1.2 + demonstratedSkills) / totalSkills : 0;
  const techCriteria: RubricCriterion[] = [
    {
      criterion_id: "tc_demonstrated",
      name: "Applied vs Claimed Skill Ratio",
      weight: 4,
      status: totalSkills > 0 ? "ASSESSED" : "NOT_DEMONSTRATED",
      evidence_rating:
        totalSkills === 0
          ? 0
          : verifiedSkills >= 2 && provenRatio >= 0.7
          ? 5
          : provenRatio >= 0.65
          ? 4
          : provenRatio >= 0.4
          ? 3
          : demonstratedSkills >= 1
          ? 2
          : 1,
      evidence_ids: input.skills.flatMap((s) => s.evidence_ids).slice(0, 8),
      explanation: `${verifiedSkills} independently verified, ${demonstratedSkills} project/work-demonstrated, ${claimedSkills} claimed-only out of ${totalSkills} skills.`,
    },
    {
      criterion_id: "tc_external",
      name: "Independent External Technical Verification",
      weight: 3,
      status: input.evidenceLedger.some((e) => e.source_type === "github_repo" || e.source_type === "assessment")
        ? input.evidenceLedger.some((e) => e.accessibility_status === "ACCESSIBLE")
          ? "ASSESSED"
          : "EVIDENCE_UNAVAILABLE"
        : "NOT_ASSESSED",
      evidence_rating: verifiedSkills >= 3 ? 5 : verifiedSkills >= 1 ? 4 : 0,
      evidence_ids: input.evidenceLedger
        .filter((e) => e.source_type === "github_repo" || e.source_type === "assessment")
        .map((e) => e.evidence_id),
      explanation:
        verifiedSkills > 0
          ? `${verifiedSkills} skill(s) independently corroborated by accessible repository or assessment artifacts.`
          : "No accessible external code or assessment evidence was available to independently verify claimed proficiency.",
    },
  ];
  const technicalCompetency = computeDimensionCard(
    "technical_competency",
    "Technical Competency",
    weights.technical_competency,
    techCriteria,
    "Scores demonstrated/verified technical skills strictly above bare keyword mentions (claimed=1, demonstrated=3-4, multi-source verified=5).",
    verifiedSkills === 0 ? "External verification criteria marked NOT_ASSESSED / EVIDENCE_UNAVAILABLE until GitHub/assessments are verified." : undefined
  );

  // 4. Evidence Strength Score
  const accessibleExternal = input.evidenceLedger.filter(
    (e) => e.source_type !== "resume_text" && e.accessibility_status === "ACCESSIBLE"
  );
  const inaccessibleExternal = input.evidenceLedger.filter(
    (e) => e.source_type !== "resume_text" && e.accessibility_status === "INACCESSIBLE"
  );
  const evidenceCriteria: RubricCriterion[] = [
    {
      criterion_id: "es_multisource",
      name: "Multi-Source Corroboration (Resume + GitHub/DNA/Deployments)",
      weight: 4,
      status: accessibleExternal.length > 0 ? "ASSESSED" : inaccessibleExternal.length > 0 ? "EVIDENCE_UNAVAILABLE" : "NOT_DEMONSTRATED",
      evidence_rating:
        accessibleExternal.length >= 3
          ? 5
          : accessibleExternal.length === 2
          ? 4
          : accessibleExternal.length === 1
          ? 3
          : 1,
      evidence_ids: accessibleExternal.map((e) => e.evidence_id).slice(0, 6),
      explanation: `${accessibleExternal.length} accessible external source(s) verified; ${inaccessibleExternal.length} inaccessible link(s).`,
    },
    {
      criterion_id: "es_claims",
      name: "Claim-to-Evidence Discipline (Zero Unsupported Metrics)",
      weight: 3,
      status: "ASSESSED",
      evidence_rating:
        input.quality.unsubstantiatedMetricsCount === 0 && input.downgradedCount === 0
          ? 4
          : input.downgradedCount <= 1
          ? 3
          : 2,
      evidence_ids: resumeEvIds,
      explanation: `${input.quality.unsubstantiatedMetricsCount} unanchored metric(s) flagged; ${input.downgradedCount} claim(s) downgraded during adversarial review.`,
    },
  ];
  const evidenceStrength = computeDimensionCard(
    "evidence_strength",
    "Evidence Strength",
    weights.evidence_strength,
    evidenceCriteria,
    "Combines accessible multi-source corroboration (w=4) and adversarial claim discipline (w=3)."
  );

  // 5. Project Quality Score
  const inspectedProjects = input.projects.filter((p) => p.code_inspection_status === "INSPECTED").length;
  const highComplexity = input.projects.filter((p) => p.complexity_rating === "HIGH").length;
  const deployedProjects = input.projects.filter((p) => p.deployment_status === "ACCESSIBLE").length;
  const projectCriteria: RubricCriterion[] = [
    {
      criterion_id: "pq_depth",
      name: "Architecture & Problem-Solving Depth",
      weight: 4,
      status: input.projects.length > 0 ? "ASSESSED" : "NOT_DEMONSTRATED",
      evidence_rating:
        input.projects.length === 0
          ? 0
          : highComplexity >= 2
          ? 4
          : input.projects.length >= 2
          ? 3
          : 2,
      evidence_ids: input.projects.flatMap((p) => p.evidence_ids).slice(0, 6),
      explanation: `${input.projects.length} project(s) analyzed (${highComplexity} high technical complexity).`,
    },
    {
      criterion_id: "pq_code",
      name: "Code Inspection, Tests & Live Accessibility",
      weight: 3,
      status:
        inspectedProjects > 0 || deployedProjects > 0
          ? "ASSESSED"
          : input.projects.some((p) => p.code_inspection_status === "INACCESSIBLE")
          ? "EVIDENCE_UNAVAILABLE"
          : "NOT_ASSESSED",
      evidence_rating: inspectedProjects >= 1 && deployedProjects >= 1 ? 5 : inspectedProjects >= 1 ? 4 : deployedProjects >= 1 ? 3 : 0,
      evidence_ids: accessibleExternal.map((e) => e.evidence_id).slice(0, 4),
      explanation:
        inspectedProjects > 0
          ? `${inspectedProjects} project repository(s) code-inspected; ${deployedProjects} live deployment verified.`
          : "Project source repositories were not accessible for automated code inspection.",
    },
  ];
  const projectQuality = computeDimensionCard(
    "project_quality",
    "Project Quality",
    weights.project_quality,
    projectCriteria,
    "Evaluates architectural depth (w=4) and inspectable code/deployment proof (w=3)."
  );

  // 6. Role Alignment Score
  const roleRatio =
    input.roleAlignment.requiredTotal > 0
      ? (input.roleAlignment.demonstratedCount + input.roleAlignment.claimedOnlyCount * 0.3) /
        input.roleAlignment.requiredTotal
      : 0;
  const roleCriteria: RubricCriterion[] = [
    {
      criterion_id: "ra_core",
      name: "Mandatory Role Competency Coverage",
      weight: 4,
      status: input.roleAlignment.requiredTotal > 0 ? "ASSESSED" : "NOT_ASSESSED",
      evidence_rating:
        roleRatio >= 0.8
          ? 5
          : roleRatio >= 0.6
          ? 4
          : roleRatio >= 0.4
          ? 3
          : roleRatio > 0.15
          ? 2
          : 1,
      evidence_ids: resumeEvIds,
      explanation: `${input.roleAlignment.demonstratedCount} demonstrated + ${input.roleAlignment.claimedOnlyCount} claimed out of ${input.roleAlignment.requiredTotal} target competencies.`,
    },
    {
      criterion_id: "ra_jd_specificity",
      name: "Employer JD Evidence Specificity",
      weight: 2,
      status: input.roleAlignment.jdAvailable ? "ASSESSED" : "NOT_ASSESSED",
      evidence_rating: input.roleAlignment.jdAvailable ? (roleRatio >= 0.6 ? 4 : 3) : 0,
      evidence_ids: resumeEvIds,
      explanation: input.roleAlignment.jdAvailable
        ? "Evaluated directly against supplied/selected Job Description requirements."
        : "No employer JD supplied; scored against general role framework only.",
    },
  ];
  const roleAlignmentCard = computeDimensionCard(
    "role_alignment",
    "Role Alignment",
    weights.role_alignment,
    roleCriteria,
    "Deterministic ratio of demonstrated mandatory skills vs role/JD requirements."
  );

  // 7. Career Readiness Score (Stage-aware: Student/Fresher vs Experienced Pro)
  const careerCriteria: RubricCriterion[] =
    input.audienceMode === "student_fresher"
      ? [
          {
            criterion_id: "cr_student_build",
            name: "Internship/Entry-Level Project & Education Readiness",
            weight: 3,
            status: "ASSESSED",
            evidence_rating:
              input.projects.length >= 2 && input.forensics.educationCount >= 1
                ? 4
                : input.projects.length >= 1
                ? 3
                : 2,
            evidence_ids: resumeEvIds,
            explanation: "Evaluated under Student/Fresher rubric (prioritizes education, applied projects, and practical evidence over years of employment).",
          },
          {
            criterion_id: "cr_student_proof",
            name: "Verifiable Artifacts & Internship Proof",
            weight: 2,
            status: "ASSESSED",
            evidence_rating:
              accessibleExternal.length >= 1 && input.forensics.experienceCount >= 1
                ? 4
                : accessibleExternal.length >= 1 || input.forensics.experienceCount >= 1
                ? 3
                : 2,
            evidence_ids: accessibleExternal.map((e) => e.evidence_id).slice(0, 3),
            explanation: `${input.forensics.experienceCount} internship/experience entry(s) and ${accessibleExternal.length} verified external artifact(s).`,
          },
        ]
      : [
          {
            criterion_id: "cr_pro_progression",
            name: "Professional Tenure, Ownership & Career Progression",
            weight: 4,
            status: "ASSESSED",
            evidence_rating:
              input.forensics.experienceCount >= 2 && input.quality.specificConcreteBullets >= 3
                ? 4
                : input.forensics.experienceCount >= 1
                ? 3
                : 1,
            evidence_ids: resumeEvIds,
            explanation: `Evaluated under Experienced Professional rubric (${input.forensics.experienceCount} work role(s) and ${input.quality.specificConcreteBullets} concrete impact bullets).`,
          },
          {
            criterion_id: "cr_pro_verification",
            name: "Cross-Artifact Technical Credibility",
            weight: 2,
            status: accessibleExternal.length > 0 ? "ASSESSED" : "NOT_ASSESSED",
            evidence_rating: accessibleExternal.length >= 1 ? 4 : 0,
            evidence_ids: accessibleExternal.map((e) => e.evidence_id).slice(0, 3),
            explanation:
              accessibleExternal.length > 0
                ? "Public technical artifacts corroborate claimed expertise."
                : "No public artifacts attached (common for proprietary enterprise roles; marked NOT_ASSESSED rather than penalized to zero).",
          },
        ];
  const careerReadiness = computeDimensionCard(
    "career_readiness",
    "Career Readiness",
    weights.career_readiness,
    careerCriteria,
    `Stage-calibrated (${input.audienceMode}) weighted readiness formula.`
  );

  const dimensions: Record<DimensionKey, DimensionScoreCard> = {
    resume_quality: resumeQuality,
    ats_compatibility: atsCompatibility,
    technical_competency: technicalCompetency,
    evidence_strength: evidenceStrength,
    project_quality: projectQuality,
    role_alignment: roleAlignmentCard,
    career_readiness: careerReadiness,
  };

  let totalWeightedScore = 0;
  let totalWeight = 0;
  let totalAssessed = 0;
  let totalPossibleCriteria = 0;

  for (const dim of Object.values(dimensions)) {
    totalWeightedScore += dim.score * dim.weight;
    totalWeight += dim.weight;
    totalAssessed += dim.assessed_count;
    totalPossibleCriteria += dim.total_count;
  }

  return {
    overall_score: totalWeight > 0 ? Math.round(totalWeightedScore / totalWeight) : 0,
    overall_coverage_pct:
      totalPossibleCriteria > 0 ? Math.round((totalAssessed / totalPossibleCriteria) * 100) : 0,
    methodology_version: "cognalyze-7d-rubric-v3.0",
    audience_mode: input.audienceMode,
    statistical_calibration_note:
      "Scores reflect evidence-weighted rubric ratings across assessable criteria — NOT hiring probability or statistical cohort percentiles.",
    dimensions,
  };
}
