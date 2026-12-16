/**
 * app/api/skills/v2/catalog/route.ts
 *
 * Unified Skill Practice v2 Discovery Catalog API.
 * - Search domains, skills, aliases & career pathways
 * - Inspect skill prerequisites, learning outcomes, sources & pathway progress
 * - Candidate progress snapshots are strictly student-scoped (never leaks across accounts)
 */

import { NextRequest, NextResponse } from "next/server";
import {
  V2_DOMAINS,
  V2_SKILLS,
  getDomainBySlug,
  getSkillBySlug,
  getSkillsByDomainSlug,
  searchSkillsAndDomains,
} from "@/lib/skills/v2/catalog";
import {
  CAREER_PATHWAY_CLUSTERS,
  V2_CAREER_PATHWAYS,
  computePathwayProgress,
  getPathwayBySlug,
  searchPathways,
} from "@/lib/skills/v2/pathways";
import {
  SkillAvailabilityStatus,
  SkillDifficulty,
  SkillTechnologyType,
} from "@/lib/skills/v2/types";
import { getVerifiedSourcesForSkill } from "@/lib/skills/v2/source-registry";
import { getCandidateAllSkillMasterySnapshots } from "@/lib/skills/v2/evidence-ledger";
import { getAuthenticatedContext, requireStudentOwnership } from "@/lib/auth/server";
import { enforceApiRateLimit } from "@/lib/security/http-hardening";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const limited = enforceApiRateLimit(req, "skills-v2-catalog", 90, 60);
    if (limited) return limited;

    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q") || "";
    const domainSlug = searchParams.get("domain");
    const skillSlug = searchParams.get("skill");
    const pathwaySlug = searchParams.get("pathway");
    const requestedCandidateId = searchParams.get("candidateId");

    let candidateId: string | null = null;
    if (requestedCandidateId) {
      const access = await requireStudentOwnership(req, requestedCandidateId, {
        allowTestBypassWithoutCookie: true,
      });
      if (!access.ok) return access.response;
      candidateId = access.studentId;
    } else {
      const auth = await getAuthenticatedContext(req);
      candidateId = auth?.user?.id || null;
    }

    const snapshots = candidateId
      ? await getCandidateAllSkillMasterySnapshots(candidateId)
      : {};

    if (skillSlug) {
      const skill = getSkillBySlug(skillSlug);
      if (!skill) {
        return NextResponse.json(
          { success: false, error: `Skill '${skillSlug}' not found.` },
          { status: 404 }
        );
      }
      const domain = V2_DOMAINS.find((d) => d.id === skill.domainId) || null;
      const prerequisites = skill.prerequisites
        .map((p) => getSkillBySlug(p))
        .filter(Boolean);
      const nextSkills = skill.recommendedNext
        .map((n) => getSkillBySlug(n))
        .filter(Boolean);
      const sources = getVerifiedSourcesForSkill(skill.slug);

      return NextResponse.json(
        {
          success: true,
          skill,
          domain,
          prerequisites,
          nextSkills,
          sources,
          mastery: snapshots[skill.slug] || null,
        },
        { headers: candidateId ? DNA_NO_STORE_HEADERS : undefined }
      );
    }

    if (domainSlug) {
      const domain = getDomainBySlug(domainSlug);
      if (!domain) {
        return NextResponse.json(
          { success: false, error: `Domain '${domainSlug}' not found.` },
          { status: 404 }
        );
      }
      const skills = getSkillsByDomainSlug(domain.slug);
      return NextResponse.json(
        {
          success: true,
          domain,
          skills,
          snapshots,
        },
        { headers: candidateId ? DNA_NO_STORE_HEADERS : undefined }
      );
    }

    if (pathwaySlug) {
      const pathway = getPathwayBySlug(pathwaySlug);
      if (!pathway) {
        return NextResponse.json(
          { success: false, error: `Pathway '${pathwaySlug}' not found.` },
          { status: 404 }
        );
      }
      const orderedSkills = pathway.orderedSkillSlugs
        .map((slug) => getSkillBySlug(slug))
        .filter(Boolean);
      const optionalSkills = (pathway.optionalSkillSlugs || [])
        .map((slug) => getSkillBySlug(slug))
        .filter(Boolean);
      const progress = computePathwayProgress(pathway, snapshots);

      return NextResponse.json(
        {
          success: true,
          pathway,
          orderedSkills,
          optionalSkills,
          progress,
          snapshots,
        },
        { headers: candidateId ? DNA_NO_STORE_HEADERS : undefined }
      );
    }

    const levelFilter = searchParams.get("level") as SkillDifficulty | null;
    const typeFilter = searchParams.get("type") as SkillTechnologyType | null;
    const careerFilter = searchParams.get("career") || "";
    const availabilityFilter = searchParams.get("availability") as SkillAvailabilityStatus | null;
    const domainFilter = searchParams.get("domainFilter") || "";

    const searchRes = searchSkillsAndDomains({
      query,
      domainSlug: domainFilter || undefined,
      level: levelFilter || undefined,
      technologyType: typeFilter || undefined,
      career: careerFilter || undefined,
      availability: availabilityFilter || undefined,
    });
    const matchedPathways = query.trim() ? searchPathways(query) : V2_CAREER_PATHWAYS;
    const pathways = matchedPathways.map((p) => ({
      ...p,
      progress: computePathwayProgress(p, snapshots),
    }));

    return NextResponse.json(
      {
        success: true,
        candidateAuthenticated: Boolean(candidateId),
        domains: searchRes.domains,
        skills: searchRes.skills,
        totalDomains: V2_DOMAINS.length,
        totalSkills: V2_SKILLS.length,
        totalPathways: V2_CAREER_PATHWAYS.length,
        clusters: CAREER_PATHWAY_CLUSTERS,
        pathways,
        snapshots,
      },
      { headers: candidateId ? DNA_NO_STORE_HEADERS : undefined }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load skill catalog." },
      { status: 500 }
    );
  }
}
