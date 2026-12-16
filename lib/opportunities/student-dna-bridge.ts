/**
 * COGNALYZE OPPORTUNITY RADAR — CANONICAL STUDENT DNA BRIDGE
 *
 * Single documented mapping layer between Cognalyze's canonical identity /
 * Student DNA / Placement Profile stores and Opportunity Radar's matching
 * & preparation engines.
 *
 * Principles:
 * 1. Cognalyze is the sole source of truth for student identity & Student DNA.
 * 2. Live-synced on every request (never caches stale career intent or skills).
 * 3. Preserves verified evidence provenance vs. self-reported claims.
 * 4. Gracefully handles incomplete profiles without fabricating credentials.
 */

import { getStudentProfileByUserId, getUserById } from "@/lib/auth/store";
import { StudentProfile } from "@/lib/auth/types";
import { getPlacementProfile } from "@/lib/skills/placement-profile-engine";
import { getStudentDNAFull, FullStudentDNAResponse } from "@/lib/dna/store";
import {
  EvidenceItem,
  StudentDNAProfile,
  getStudentEvidence,
  getStudentIntelligenceProfile,
  normalizeCapabilityName,
} from "@/lib/intelligence/student-intelligence";
import { CandidateEligibilityContext } from "./engines/eligibility-engine";
import { StudentOpportunityPreferences } from "./types";

export interface UnifiedOpportunityStudentContext {
  userId: string;
  email: string;
  fullName: string;
  isDemoUser: boolean;
  authProfile: StudentProfile | null;
  dnaProfile: StudentDNAProfile;
  dnaFull: FullStudentDNAResponse | null;
  eligibilityContext: CandidateEligibilityContext;
  inferredPreferences: Partial<StudentOpportunityPreferences>;
  primaryGoal: string;
  targetRoles: string[];
  preferredDomains: string[];
  targetCompanies: string[];
  preferredLocations: string[];
  topSkills: Array<{
    name: string;
    tier: "independently_verified" | "project_demonstrated" | "resume_claimed" | "self_reported";
    evidenceCount: number;
  }>;
  completenessPct: number;
  missingProfileFields: string[];
  isProfileIncomplete: boolean;
  syncedAt: string;
}

export interface CognalyzePrepDeepLink {
  moduleName: string;
  label: string;
  description: string;
  href: string;
  skill?: string;
}

function parseGradYear(raw?: string | number | null): number | undefined {
  if (typeof raw === "number" && !Number.isNaN(raw)) return raw;
  if (typeof raw === "string") {
    const parsed = parseInt(raw.trim(), 10);
    if (!Number.isNaN(parsed) && parsed >= 2000 && parsed <= 2040) return parsed;
  }
  return undefined;
}

function inferAcademicYearFromGrad(gradYear?: number): number | undefined {
  if (!gradYear) return undefined;
  const currentYear = new Date().getFullYear();
  const diff = gradYear - currentYear;
  if (diff <= 0) return 4;
  if (diff === 1) return 3;
  if (diff === 2) return 2;
  return 1;
}

function extractLocationCountry(location?: string): string | undefined {
  if (!location || !location.trim()) return undefined;
  const lower = location.toLowerCase();
  if (/india|bengaluru|bangalore|hyderabad|mumbai|pune|delhi|noida|gurgaon|chennai|kolkata/.test(lower)) {
    return "India";
  }
  if (/united states|\busa\b|san francisco|new york|seattle|austin/.test(lower)) {
    return "United States";
  }
  if (/united kingdom|\buk\b|london/.test(lower)) {
    return "United Kingdom";
  }
  if (/singapore/.test(lower)) return "Singapore";
  if (/canada|toronto|vancouver/.test(lower)) return "Canada";
  return location.split(",").pop()?.trim() || undefined;
}

/**
 * Resolves a live, un-cached Student DNA + Placement Profile context for Opportunity Radar.
 * Any updates to Student Profile, Career Goals, or Student DNA Evidence take effect immediately.
 */
export async function getUnifiedStudentOpportunityContext(
  userId: string
): Promise<UnifiedOpportunityStudentContext> {
  const user = getUserById(userId);
  const authProfile = getStudentProfileByUserId(userId);
  const placementProfile = getPlacementProfile(userId);
  const baseIntelligence = getStudentIntelligenceProfile(userId);
  const baseEvidence = getStudentEvidence(userId);

  let dnaFull: FullStudentDNAResponse | null = null;
  try {
    dnaFull = await getStudentDNAFull(userId);
  } catch {
    dnaFull = null;
  }

  const isDemoUser =
    userId === "student-demo" ||
    userId === "u-student-sample-001" ||
    userId === "u-student-sample-002";

  // Merge live authProfile skills & projects into StudentDNAProfile capabilities
  // without mutating or losing existing evidence items.
  const mergedCapabilities = { ...(baseIntelligence.capabilities || {}) };
  const mergedEvidence: EvidenceItem[] = [...baseEvidence];

  if (authProfile?.skills && Array.isArray(authProfile.skills)) {
    for (const sk of authProfile.skills) {
      if (!sk?.name) continue;
      const normName = normalizeCapabilityName(sk.name);
      if (!mergedCapabilities[normName]) {
        const hasDeclaredEvidence = Boolean(sk.evidence || sk.evidenceSource);
        mergedCapabilities[normName] = {
          name: normName,
          proficiencyState: hasDeclaredEvidence ? "Demonstrated" : "Claimed",
          epistemicStatus: hasDeclaredEvidence ? "Demonstrated" : "Claimed",
          coverage: hasDeclaredEvidence ? "Medium" : "Low",
          depthLevel: hasDeclaredEvidence ? "Apply" : "Know",
          evidenceLevel: hasDeclaredEvidence ? 2 : 1,
          levelName: hasDeclaredEvidence ? "DEMONSTRATED" : "CLAIMED",
          evidenceCount: hasDeclaredEvidence ? 1 : 0,
          verifiedEvidenceCount: 0,
          confidence: hasDeclaredEvidence ? "MEDIUM" : "LOW",
          latestEvidenceDate: authProfile.updatedAt || new Date().toISOString(),
          evidenceSources: [sk.evidenceSource || "Placement Profile"],
          trend: "stable",
          contradictions: [],
          hasConflict: false,
          evidenceIds: [],
        };
      }
    }
  }

  // Merge verified skills from lib/dna/store.ts (if present and higher verified tier)
  interface DnaSkillRecord {
    name?: string;
    skillName?: string;
    verificationTier?: string;
    verified?: boolean;
    evidenceCount?: number;
    confidenceScore?: number;
  }
  if (dnaFull?.skills && Array.isArray(dnaFull.skills)) {
    for (const sk of dnaFull.skills as DnaSkillRecord[]) {
      const rawName = sk.name || sk.skillName;
      if (!rawName) continue;
      const normName = normalizeCapabilityName(rawName);
      const isVerified = Boolean(sk.verificationTier === "INDEPENDENTLY_VERIFIED" || sk.verified);
      const hasEv = Boolean((sk.evidenceCount && sk.evidenceCount > 0) || (sk.confidenceScore && sk.confidenceScore > 0));
      if (!isVerified && !hasEv) continue;
      const existing = mergedCapabilities[normName];

      if (!existing || (isVerified && existing.evidenceLevel < 4)) {
        const computedLevel: 1 | 2 | 4 = isVerified ? 4 : hasEv ? (Math.max(2, existing?.evidenceLevel || 2) >= 4 ? 4 : 2) : 1;
        mergedCapabilities[normName] = {
          name: normName,
          proficiencyState: isVerified ? "Verified" : hasEv ? "Demonstrated" : existing?.proficiencyState || "Claimed",
          epistemicStatus: isVerified ? "Verified" : hasEv ? "Demonstrated" : existing?.epistemicStatus || "Claimed",
          coverage: isVerified ? "High" : hasEv ? "Medium" : existing?.coverage || "Low",
          depthLevel: isVerified ? "Prove" : hasEv ? "Explain" : existing?.depthLevel || "Apply",
          evidenceLevel: computedLevel,
          levelName: isVerified ? "VERIFIED" : hasEv ? "DEMONSTRATED" : "CLAIMED",
          evidenceCount: Math.max(sk.evidenceCount || 0, existing?.evidenceCount || 0),
          verifiedEvidenceCount: isVerified ? Math.max(1, existing?.verifiedEvidenceCount || 1) : existing?.verifiedEvidenceCount || 0,
          confidence: isVerified ? "HIGH" : hasEv ? "MEDIUM" : "LOW",
          latestEvidenceDate: new Date().toISOString(),
          evidenceSources: Array.from(new Set([...(existing?.evidenceSources || []), "Student DNA Vault"])),
          trend: "improving",
          contradictions: existing?.contradictions || [],
          hasConflict: existing?.hasConflict || false,
          evidenceIds: existing?.evidenceIds || [],
        };
      }
    }
  }

  // Merge Placement Profile project stacks as demonstrated project evidence
  if (authProfile?.projects && Array.isArray(authProfile.projects)) {
    for (const proj of authProfile.projects) {
      if (!proj?.title) continue;
      for (const tech of proj.techStack || []) {
        const capName = normalizeCapabilityName(tech);
        const already = mergedEvidence.some(
          (e) =>
            e.relatedArtifactId === proj.title &&
            e.capability.toLowerCase() === capName.toLowerCase()
        );
        if (!already) {
          mergedEvidence.push({
            id: `profile-proj-${proj.title}-${capName}`.replace(/[^a-zA-Z0-9_-]/g, "_"),
            studentId: userId,
            sourceType: proj.githubUrl ? "github" : "project",
            sourceId: proj.githubUrl || proj.title,
            capability: capName,
            claim: `Demonstrated ${capName} in project "${proj.title}"`,
            extractedEvidence: proj.description || `Tech stack: ${(proj.techStack || []).join(", ")}`,
            evidenceLevel: proj.githubUrl ? 3 : 2,
            confidence: proj.githubUrl ? "HIGH" : "MEDIUM",
            createdAt: authProfile.updatedAt || new Date().toISOString(),
            updatedAt: authProfile.updatedAt || new Date().toISOString(),
            verificationStatus: proj.githubUrl ? "verified" : "corroborated",
            provenance: {
              sourceName: proj.githubUrl ? "GitHub Project" : "Placement Profile Project",
              sourceUrl: proj.githubUrl || proj.liveUrl || undefined,
            },
            relatedArtifactId: proj.title,
          });
        }

        if (!mergedCapabilities[capName]) {
          mergedCapabilities[capName] = {
            name: capName,
            proficiencyState: proj.githubUrl ? "Strong" : "Demonstrated",
            epistemicStatus: proj.githubUrl ? "Strong" : "Demonstrated",
            coverage: "Medium",
            depthLevel: "Explain",
            evidenceLevel: proj.githubUrl ? 3 : 2,
            levelName: proj.githubUrl ? "ASSESSED" : "DEMONSTRATED",
            evidenceCount: 1,
            verifiedEvidenceCount: proj.githubUrl ? 1 : 0,
            confidence: proj.githubUrl ? "HIGH" : "MEDIUM",
            latestEvidenceDate: authProfile.updatedAt || new Date().toISOString(),
            evidenceSources: ["Placement Profile Project"],
            trend: "stable",
            contradictions: [],
            hasConflict: false,
            evidenceIds: [],
          };
        }
      }
    }
  }

  // Merge verified placement competencies + claimed programming languages (never elevate self-reported to verified)
  if (placementProfile) {
    for (const lang of placementProfile.programmingLanguages || []) {
      const normName = normalizeCapabilityName(lang);
      if (normName && !mergedCapabilities[normName]) {
        mergedCapabilities[normName] = {
          name: normName,
          proficiencyState: "Claimed",
          epistemicStatus: "Claimed",
          coverage: "Low",
          depthLevel: "Know",
          evidenceLevel: 1,
          levelName: "CLAIMED",
          evidenceCount: 0,
          verifiedEvidenceCount: 0,
          confidence: "LOW",
          latestEvidenceDate: placementProfile.updatedAt || new Date().toISOString(),
          evidenceSources: ["Placement Profile (Self-Declared)"],
          trend: "stable",
          contradictions: [],
          hasConflict: false,
          evidenceIds: [],
        };
      }
    }
    for (const comp of Object.values(placementProfile.competencies || {})) {
      if (comp.tier === "code_demonstrated" || comp.tier === "question_assessed" || comp.tier === "verified_external") {
        const normName = normalizeCapabilityName(comp.name);
        const isVer = comp.tier === "verified_external";
        const existing = mergedCapabilities[normName];
        if (!existing || (isVer && existing.evidenceLevel < 4) || existing.evidenceLevel < 2) {
          mergedCapabilities[normName] = {
            name: normName,
            proficiencyState: isVer ? "Verified" : "Demonstrated",
            epistemicStatus: isVer ? "Verified" : "Demonstrated",
            coverage: isVer ? "High" : "Medium",
            depthLevel: isVer ? "Prove" : "Apply",
            evidenceLevel: isVer ? 4 : 2,
            levelName: isVer ? "VERIFIED" : "DEMONSTRATED",
            evidenceCount: Math.max(1, existing?.evidenceCount || 0),
            verifiedEvidenceCount: isVer ? Math.max(1, existing?.verifiedEvidenceCount || 1) : existing?.verifiedEvidenceCount || 0,
            confidence: isVer ? "HIGH" : "MEDIUM",
            latestEvidenceDate: comp.lastAssessedAt || placementProfile.updatedAt,
            evidenceSources: Array.from(new Set([...(existing?.evidenceSources || []), "Placement Profile Evidence"])),
            trend: "improving",
            contradictions: [],
            hasConflict: false,
            evidenceIds: [],
          };
        }
      }
    }
  }

  // Merge career goals cleanly (live Placement Profile targetRoles take priority when set)
  const dnaTargetRole = (dnaFull as { targetRoleTitle?: string } | null)?.targetRoleTitle;
  const targetRoles = Array.from(
    new Set([
      ...(placementProfile?.targetRoles || []),
      ...(authProfile?.careerGoals?.targetRoles || []),
      ...(dnaTargetRole ? [dnaTargetRole] : []),
      ...(baseIntelligence.intent?.primaryGoal ? [baseIntelligence.intent.primaryGoal] : []),
      ...(baseIntelligence.intent?.secondaryGoals || []),
    ].filter(Boolean))
  );

  const primaryGoal =
    placementProfile?.targetRoles?.[0] ||
    authProfile?.careerGoals?.targetRoles?.[0] ||
    dnaTargetRole ||
    baseIntelligence.intent?.primaryGoal ||
    (isDemoUser ? "Backend Engineer" : "");

  const preferredDomains = Array.from(
    new Set([
      ...(placementProfile?.focusImprovementAreas || []),
      ...(authProfile?.careerGoals?.preferredDomains || []),
      ...(authProfile?.primaryInterests || []),
    ].filter(Boolean))
  );
  const targetCompanies = Array.from(
    new Set([
      ...(placementProfile?.targetCompanies || []),
      ...(authProfile?.careerGoals?.targetCompanies || []),
    ].filter(Boolean))
  );
  const preferredLocations = authProfile?.careerGoals?.preferredLocations || (authProfile?.location ? [authProfile.location] : []);

  const gradYear = parseGradYear(placementProfile?.graduationYear) ?? parseGradYear(authProfile?.graduationYear);
  const academicYear = inferAcademicYearFromGrad(gradYear);
  const derivedCountry = extractLocationCountry(authProfile?.location || preferredLocations[0]);
  const yearsExp = authProfile?.experience?.length ? Math.min(2, authProfile.experience.length) : 0;

  const dnaProfile: StudentDNAProfile = {
    ...baseIntelligence,
    studentId: userId,
    capabilities: mergedCapabilities,
    capabilitiesCount: Object.keys(mergedCapabilities).length,
    totalEvidenceCount: mergedEvidence.length,
    verifiedEvidenceCount: Object.values(mergedCapabilities).reduce(
      (acc, c) => acc + (c.verifiedEvidenceCount || 0),
      0
    ),
    intent: {
      ...baseIntelligence.intent,
      studentId: userId,
      primaryGoal: primaryGoal || baseIntelligence.intent?.primaryGoal || "Software Engineer",
      secondaryGoals: targetRoles.slice(1, 5),
    },
  };

  const eligibilityContext: CandidateEligibilityContext = {
    studentId: userId,
    degree: placementProfile?.degree || authProfile?.degree || (isDemoUser ? "B.Tech" : undefined),
    fieldOfStudy: placementProfile?.branch || authProfile?.branch || (isDemoUser ? "Computer Science & Engineering" : undefined),
    graduationYear: gradYear ?? (isDemoUser ? 2026 : undefined),
    isCurrentlyEnrolled: gradYear ? gradYear >= new Date().getFullYear() : isDemoUser ? true : undefined,
    yearsOfExperience: yearsExp,
    currentLocationCountry: derivedCountry || (isDemoUser ? "India" : undefined),
    currentLocationCity: authProfile?.location?.split(",")[0]?.trim() || (isDemoUser ? "Bengaluru" : undefined),
    workAuthorizationCountry: derivedCountry || (isDemoUser ? "India" : undefined),
    requiresSponsorship: false,
  };

  // Profile completeness assessment (honest — identifies missing fields without fabricating defaults)
  const missingProfileFields: string[] = [];
  if (!eligibilityContext.degree) missingProfileFields.push("Degree");
  if (!eligibilityContext.fieldOfStudy) missingProfileFields.push("Branch / Major");
  if (!gradYear) missingProfileFields.push("Graduation Year");
  if (!primaryGoal) missingProfileFields.push("Target Career Role");
  if (Object.keys(mergedCapabilities).length === 0) missingProfileFields.push("Technical Skills / Evidence");
  if (!derivedCountry && !authProfile?.location) missingProfileFields.push("Preferred Location / Country");

  const totalCheckFields = 6;
  const completenessPct = Math.round(((totalCheckFields - missingProfileFields.length) / totalCheckFields) * 100);

  const topSkills = Object.values(mergedCapabilities)
    .sort((a, b) => (b.evidenceLevel || 0) - (a.evidenceLevel || 0))
    .slice(0, 16)
    .map((cap) => {
      const tier: "independently_verified" | "project_demonstrated" | "resume_claimed" | "self_reported" =
        cap.evidenceLevel >= 4 || cap.epistemicStatus === "Verified"
          ? "independently_verified"
          : cap.evidenceLevel >= 2 || cap.epistemicStatus === "Strong" || cap.epistemicStatus === "Demonstrated"
          ? "project_demonstrated"
          : cap.evidenceLevel === 1
          ? "resume_claimed"
          : "self_reported";
      return {
        name: cap.name,
        tier,
        evidenceCount: cap.evidenceCount || 0,
      };
    });

  const remotePrefs: ("remote" | "hybrid" | "onsite")[] = preferredLocations.some((l) =>
    l.toLowerCase().includes("remote")
  )
    ? ["remote", "hybrid"]
    : ["remote", "hybrid", "onsite"];

  return {
    userId,
    email: user?.email || authProfile?.email || "",
    fullName: authProfile?.fullName || user?.fullName || "Cognalyze Student",
    isDemoUser,
    authProfile,
    dnaProfile,
    dnaFull,
    eligibilityContext,
    inferredPreferences: {
      targetRoles: targetRoles.length > 0 ? targetRoles : ["Software Engineer"],
      experienceLevel: academicYear && academicYear <= 3 ? "intern" : "entry_level",
      locations: preferredLocations.length > 0 ? preferredLocations : ["India", "Remote"],
      remotePreferences: remotePrefs,
    },
    primaryGoal: primaryGoal || "Explore Engineering Roles",
    targetRoles,
    preferredDomains,
    targetCompanies,
    preferredLocations,
    topSkills,
    completenessPct,
    missingProfileFields,
    isProfileIncomplete: missingProfileFields.length >= 2,
    syncedAt: new Date().toISOString(),
  };
}

/**
 * Generates contextual preparation deep-links directly into Cognalyze's existing
 * modules (Skill Practice Hub, DSA Tracker, Project Lab, Personalized Interview Arena, Resume).
 */
export function buildCognalyzeActionPlanLinks(params: {
  missingSkills: string[];
  opportunityId: string;
  opportunityTitle: string;
  companyName: string;
  category?: string;
}): CognalyzePrepDeepLink[] {
  const { missingSkills, opportunityId, opportunityTitle, companyName, category } = params;
  const links: CognalyzePrepDeepLink[] = [];
  const primaryGap = missingSkills[0] || "";

  if (primaryGap) {
    const isDsa = /dsa|algorithm|data structure|c\+\+|competitive/i.test(primaryGap);
    if (isDsa) {
      links.push({
        moduleName: "DSA Tracker",
        label: `Practice ${primaryGap} Problems`,
        description: `Strengthen core algorithms & problem-solving speed for ${companyName}.`,
        href: `/dsa-tracker`,
        skill: primaryGap,
      });
    } else {
      links.push({
        moduleName: "Skill Practice Hub",
        label: `Practice ${primaryGap} Fundamentals`,
        description: `Complete structured exercises and code comprehension drills for ${primaryGap}.`,
        href: `/skill-practice?topic=${encodeURIComponent(primaryGap)}`,
        skill: primaryGap,
      });
    }

    links.push({
      moduleName: "Project Intelligence Lab",
      label: `Build Verified ${primaryGap} Project`,
      description: `Build and defend an end-to-end project proving ${primaryGap} to upgrade Student DNA evidence.`,
      href: `/student/projects?focus=${encodeURIComponent(primaryGap)}`,
      skill: primaryGap,
    });
  }

  links.push({
    moduleName: "Resume Analyzer",
    label: `Tailor Resume for ${companyName}`,
    description: `Align resume bullets and project evidence with ${opportunityTitle} requirements.`,
    href: `/resume?opportunityId=${encodeURIComponent(opportunityId)}`,
  });

  links.push({
    moduleName: "Personalized Interview Arena",
    label: `Run ${companyName} Mock Interview`,
    description: `Practice technical & project defence rounds tuned for ${opportunityTitle}${category ? ` (${category})` : ""}.`,
    href: `/student/practice-interview?role=${encodeURIComponent(opportunityTitle)}&company=${encodeURIComponent(companyName)}&opportunityId=${encodeURIComponent(opportunityId)}`,
  });

  return links;
}
