/**
 * lib/resume/intelligence/jd-parser.ts
 * COGNALYZE — MULTI-SOURCE JOB DESCRIPTION PARSER
 *
 * Accepts:
 * 1. Raw Job Description Text
 * 2. Uploaded JD PDF extracted text
 * 3. Public Job Posting URL (strictly guarded with socket-level safeFetch SSRF validation)
 * 4. Cognalyze Opportunity Radar Opportunity ID (reuses canonical OpportunityService)
 * 5. General Role Framework fallback (clearly labeled as general framework, never fake employer)
 */

import { safeFetch } from "@/lib/opportunities/security/ssrf-guard";
import { opportunityService } from "@/lib/opportunities/opportunity-service";
import { TECHNOLOGY_ONTOLOGY, matchTokenWithBoundaries } from "@/lib/ai/result-engine/ontology";
import { ParsedJobDescription } from "./types";
import { hashText } from "./store";
import { resolveRoleFramework } from "./role-frameworks";

function stripHtmlToLines(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(p|li|div|h1|h2|h3|h4|br)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

function extractSkillsFromJdText(text: string): { mandatory: string[]; preferred: string[] } {
  const lower = text.toLowerCase();
  const preferredIdx = lower.search(/\b(preferred|nice to have|bonus|good to have|plus)\b/);
  const requiredPart = preferredIdx > 0 ? text.slice(0, preferredIdx) : text;
  const preferredPart = preferredIdx > 0 ? text.slice(preferredIdx) : "";

  const mandatory = new Set<string>();
  const preferred = new Set<string>();

  for (const entry of Object.values(TECHNOLOGY_ONTOLOGY)) {
    const terms = [entry.canonicalName, ...entry.synonyms];
    const inReq = terms.some((t) => matchTokenWithBoundaries(requiredPart, t));
    const inPref = preferredPart ? terms.some((t) => matchTokenWithBoundaries(preferredPart, t)) : false;
    if (inReq) mandatory.add(entry.canonicalName);
    else if (inPref) preferred.add(entry.canonicalName);
  }

  return {
    mandatory: Array.from(mandatory),
    preferred: Array.from(preferred),
  };
}

function extractExperienceExpectation(text: string): string {
  const match = text.match(/(\d+\s*(?:\+|to|-)\s*\d*\s*years?\s+of\s+[^.\n]{3,60}|0[-–]2\s*years|freshers?|currently enrolled|pursuing\s+(?:b\.?tech|b\.?s\.?|degree))/i);
  if (match) return match[0].trim();
  if (/\b(intern|internship|co-op|student)\b/i.test(text)) return "Internship / Student Cohort";
  if (/\b(senior|staff|principal|lead)\b/i.test(text)) return "Senior / Experienced Professional (exact years unspecified in JD)";
  return "Experience window not explicitly specified in provided JD";
}

function extractLinesMatching(text: string, sectionKeywords: RegExp, limit = 6): string[] {
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => l.length > 15 && l.length < 240);
  const matching = lines.filter((l) => sectionKeywords.test(l) || /^[-•*]/.test(l)).slice(0, limit);
  return matching.map((l) => l.replace(/^[-•*]\s*/, "").trim());
}

export async function resolveAndParseJobDescription(params: {
  jdText?: string;
  jdUrl?: string;
  jdPdfText?: string;
  opportunityId?: string;
  targetRole?: string;
}): Promise<{ parsed: ParsedJobDescription; warnings: string[] }> {
  const warnings: string[] = [];
  const now = new Date().toISOString();

  // 1. Cognalyze Opportunity Radar direct integration
  if (params.opportunityId && params.opportunityId.trim().length > 0) {
    try {
      const active = await opportunityService.ensureIngested(false);
      const found = active.find((o) => o.id === params.opportunityId?.trim());
      if (found) {
        const combinedText = `${found.title}\nCompany: ${found.companyName}\n${found.description || ""}\nRequired Skills: ${(found.requiredSkills || []).join(", ")}\nEligibility: ${(found.eligibilityRequirements || []).join("; ")}`;
        const extracted = extractSkillsFromJdText(combinedText);
        const mandatory = Array.from(new Set([...(found.requiredSkills || []), ...extracted.mandatory]));
        const preferred = Array.from(new Set([...(found.preferredSkills || []), ...extracted.preferred]));
        return {
          parsed: {
            jd_hash: hashText(combinedText),
            source_type: "opportunity_radar",
            source_reference: found.sourceUrl || found.applicationUrl,
            opportunity_id: found.id,
            role_title: found.title,
            company_name: found.companyName || found.organizer,
            mandatory_skills: mandatory,
            preferred_skills: preferred,
            experience_expectation: extractExperienceExpectation(combinedText),
            responsibilities: found.responsibilities || [],
            qualifications: found.eligibilityRequirements || [],
            raw_excerpt: combinedText.slice(0, 1200),
            retrieved_at: now,
            freshness_status: "FRESH",
          },
          warnings,
        };
      }
      warnings.push(`Opportunity ID "${params.opportunityId}" was not found in active Opportunity Radar listings.`);
    } catch (err: unknown) {
      warnings.push(`Opportunity Radar lookup error: ${err instanceof Error ? err.message : "unknown"}`);
    }
  }

  // 2. Public Job URL retrieval via SSRF-safe fetch
  let resolvedText = (params.jdText || params.jdPdfText || "").trim();
  let sourceType: ParsedJobDescription["source_type"] = params.jdPdfText ? "pdf" : "text";
  let sourceRef: string | undefined;

  if (!resolvedText && params.jdUrl && params.jdUrl.trim().length > 0) {
    const rawUrl = params.jdUrl.trim();
    sourceRef = rawUrl;
    sourceType = "url";
    try {
      const res = await safeFetch(rawUrl, {
        timeoutMs: 6500,
        headers: { "User-Agent": "CognalyzeResumeIntelligence/2.0" },
      });
      if (!res.ok) {
        warnings.push(`Job URL responded with HTTP ${res.status}; falling back to general role framework.`);
      } else {
        const bodyText = await res.text();
        const cleaned = stripHtmlToLines(bodyText);
        if (cleaned.length < 80) {
          warnings.push("Job URL returned too little readable text (likely client-side rendered); falling back to general role framework.");
        } else {
          resolvedText = cleaned.slice(0, 10000);
        }
      }
    } catch (err: unknown) {
      warnings.push(
        `Could not fetch job URL (${err instanceof Error ? err.message : "blocked or unreachable"}); falling back to general role framework.`
      );
    }
  }

  // 3. Parse supplied JD text if sufficient
  if (resolvedText.length >= 25) {
    const extracted = extractSkillsFromJdText(resolvedText);
    const { framework } = resolveRoleFramework(params.targetRole || "", resolvedText);
    const firstNonEmptyLine = resolvedText.split("\n").map((l) => l.trim()).find((l) => l.length > 3 && l.length < 90);
    return {
      parsed: {
        jd_hash: hashText(resolvedText),
        source_type: sourceType,
        source_reference: sourceRef,
        role_title: params.targetRole?.trim() || firstNonEmptyLine || framework.label,
        mandatory_skills: extracted.mandatory.length > 0 ? extracted.mandatory : framework.essential_competencies.slice(0, 4),
        preferred_skills: extracted.preferred.length > 0 ? extracted.preferred : framework.important_competencies.slice(0, 3),
        experience_expectation: extractExperienceExpectation(resolvedText),
        responsibilities: extractLinesMatching(resolvedText, /\b(build|design|develop|collaborate|maintain|lead|analyze|deploy)\b/i),
        qualifications: extractLinesMatching(resolvedText, /\b(degree|b\.tech|b\.s|experience|proficient|knowledge|familiar)\b/i, 4),
        raw_excerpt: resolvedText.slice(0, 1200),
        retrieved_at: now,
        freshness_status: "FRESH",
      },
      warnings,
    };
  }

  // 4. Honest fallback to documented Role Competency Framework
  const { framework } = resolveRoleFramework(params.targetRole || "Software Engineer", "");
  if (resolvedText.length > 0 && resolvedText.length < 25) {
    warnings.push("Provided job description was too brief (<25 chars) to extract employer-specific requirements; assessed against documented role framework.");
  }
  return {
    parsed: {
      jd_hash: hashText(`framework:${framework.id}`),
      source_type: "general_framework",
      role_title: params.targetRole?.trim() || framework.label,
      mandatory_skills: framework.essential_competencies,
      preferred_skills: framework.important_competencies,
      experience_expectation: "Based on general role competency framework (no employer JD supplied)",
      responsibilities: framework.expected_evidence.student_fresher,
      qualifications: [],
      raw_excerpt: `General Role Competency Framework: ${framework.label}`,
      retrieved_at: now,
      freshness_status: "FRAMEWORK_FALLBACK",
    },
    warnings,
  };
}
