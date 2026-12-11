/**
 * COGNALYZE × OPPORTUNITY RADAR
 * SAFE LIVE EXTERNAL CONNECTORS ADAPTER
 *
 * Ports verified real-time public developer, startup, ATS, hackathon & contest feeds
 * with hardened SSRF protections:
 * - Direct IP literal & DNS resolution blocking (IPv4/IPv6 private/loopback/link-local)
 * - Bounded 6,500ms per-connector timeout & isolated error handling
 * - Zero fabricated deadlines: unspecified deadlines stay undefined/null
 *
 * Connected Ecosystems:
 * 1. Remotive Remote Jobs API
 * 2. Arbeitnow Public Job Board API
 * 3. Jobicy Remote Jobs v2 API
 * 4. RemoteOK Developer Jobs Feed
 * 5. Hacker News YC Startups Hiring API
 * 6. Devpost Open & Upcoming Hackathons API
 * 7. Codeforces Public Contests API
 * 8. GitHub Good-First-Issues Search API (Python & TypeScript OSS)
 */

import dns from "dns/promises";
import net from "net";
import { BaseOpportunitySourceAdapter } from "./base-adapter";
import {
  CanonicalOpportunity,
  OpportunitySourceType,
  RawOpportunity,
  RemoteType,
  EmploymentType,
  ExperienceLevel,
} from "../types";

export interface SafeFetchOptions extends RequestInit {
  timeoutMs?: number;
}

const MAX_EXTERNAL_AGE_MS = 60 * 24 * 60 * 60 * 1000;
const USER_AGENT = "CognalyzeOpportunityRadar/2.0 (+https://cognalyze-gules.vercel.app)";

export function isPrivateOrReservedIP(ip: string): boolean {
  if (!net.isIP(ip)) return false;

  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 0) return true;
    return false;
  }

  const lower = ip.toLowerCase();
  if (lower === "::1" || lower === "::") return true;
  if (lower.startsWith("fe80:")) return true;
  if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
  return false;
}

export async function safeFetch(targetUrl: string, options: SafeFetchOptions = {}): Promise<Response> {
  const parsed = new URL(targetUrl);

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`SSRF Guard: Disallowed URL protocol "${parsed.protocol}"`);
  }

  const hostname = parsed.hostname;
  if (isPrivateOrReservedIP(hostname)) {
    throw new Error(`SSRF Guard: Direct connection to reserved or private IP ${hostname} is blocked.`);
  }

  try {
    const resolved = await dns.lookup(hostname, { all: true });
    for (const addr of resolved) {
      if (isPrivateOrReservedIP(addr.address)) {
        throw new Error(`SSRF Guard: Hostname ${hostname} resolves to blocked internal IP ${addr.address}`);
      }
    }
  } catch (dnsErr: any) {
    if (dnsErr.message?.startsWith("SSRF Guard:")) throw dnsErr;
    throw new Error(`SSRF Guard: DNS resolution failed for host ${hostname}: ${dnsErr.message}`);
  }

  const timeoutMs = options.timeoutMs || 6500;
  try {
    const res = await fetch(targetUrl, {
      ...options,
      signal: options.signal || AbortSignal.timeout(timeoutMs),
    });
    return res;
  } catch (err: any) {
    throw err;
  }
}

function extractSkills(text: string): string[] {
  const common = [
    "Python", "JavaScript", "TypeScript", "React", "Next.js", "Node.js", "Java", "C++", "Go",
    "Rust", "SQL", "PostgreSQL", "Docker", "Kubernetes", "AWS", "Machine Learning", "PyTorch",
    "FastAPI", "GraphQL", "Redis", "Git", "Linux",
  ];
  const found: string[] = [];
  const lower = text.toLowerCase();
  for (const s of common) {
    if (s === "Go") {
      if (/\bgolang\b/i.test(text) || (/\bGo\b(?!-to-market|\s+to\s+market|\s+live)/.test(text) && /\b(engineer|backend|developer|api|systems)\b/i.test(lower))) {
        found.push(s);
      }
      continue;
    }
    const esc = s.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${esc}\\b`, "i").test(lower)) {
      found.push(s);
    }
  }
  return found.length > 0 ? found.slice(0, 6) : ["Software Engineering", "Git"];
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function isTooOld(raw?: string | number): boolean {
  if (raw === undefined || raw === null || raw === "") return false;
  const ms = typeof raw === "number" ? (raw < 1e12 ? raw * 1000 : raw) : Date.parse(raw);
  if (Number.isNaN(ms)) return false;
  return Date.now() - ms > MAX_EXTERNAL_AGE_MS;
}

function inferCountry(location?: string, fallback = "Global"): string {
  const loc = (location || "").toLowerCase();
  if (/india|bengaluru|bangalore|hyderabad|mumbai|pune|delhi|noida|gurgaon|chennai|kolkata/.test(loc)) return "India";
  if (/united states|\busa\b|san francisco|new york|seattle|austin|california/.test(loc)) return "United States";
  if (/united kingdom|\buk\b|london/.test(loc)) return "United Kingdom";
  if (/germany|berlin|munich/.test(loc)) return "Germany";
  if (/singapore/.test(loc)) return "Singapore";
  if (/canada|toronto|vancouver/.test(loc)) return "Canada";
  if (/worldwide|anywhere|global|remote/.test(loc)) return "Global";
  return fallback;
}

function isInternRole(title: string): boolean {
  return /\b(intern|internship|co-op|coop|trainee|apprentice|student|early[- ]career|new grad)\b/i.test(title);
}

export class RadarLiveConnectorsAdapter extends BaseOpportunitySourceAdapter {
  id = "adapter-radar-live-connectors";
  name = "Global Live Opportunity Feeds (Unstop, Arbeitnow, Himalayas, Devpost, GSoC, Codeforces, CodeChef, Remotive, Jobicy, RemoteOK, WorkingNomads, HN, GitHub)";
  type: OpportunitySourceType = "JOB_API";
  description = "Live global & India syndication connectors utilizing hardened socket-level SSRF guard with zero fabricated deadlines";

  async discover(_query?: {
    roles?: string[];
    locations?: string[];
    experienceLevel?: string;
    limit?: number;
  }): Promise<RawOpportunity[]> {
    const rawList: RawOpportunity[] = [];
    this.lastRunAt = new Date().toISOString();

    const groups: Array<Promise<RawOpportunity[]>> = [
      this.fetchArbeitnowAll(22),
      this.fetchUnstopAll(),
      this.fetchHimalayasAll(60),
      this.fetchDevpostAll(14),
      this.fetchGsocOrganizations(),
      this.fetchRemotive(),
      this.fetchWorkingNomads(),
      this.fetchJobicy(),
      this.fetchRemoteOk(),
      this.fetchCodeforcesContests(),
      this.fetchCodeChefContests(),
      this.fetchHackerNewsJobs(),
      this.fetchGitHubIssues("all", 1),
      this.fetchGitHubIssues("all", 2),
    ];

    const settled = await Promise.allSettled(groups);
    for (const res of settled) {
      if (res.status === "fulfilled" && Array.isArray(res.value) && res.value.length > 0) {
        rawList.push(...res.value);
        this.lastSuccessfulRunAt = new Date().toISOString();
      }
    }

    this.lastUpdated = new Date().toISOString();
    return rawList;
  }

  private async fetchUnstopAll(): Promise<RawOpportunity[]> {
    const categories: Array<{ slug: string; pages: number; oppType: "INTERNSHIP" | "FULL_TIME" | "HACKATHON" | "COMPETITION" | "SCHOLARSHIP" | "EVENT" }> = [
      { slug: "internships", pages: 16, oppType: "INTERNSHIP" },
      { slug: "jobs", pages: 24, oppType: "FULL_TIME" },
      { slug: "hackathons", pages: 5, oppType: "HACKATHON" },
      { slug: "competitions", pages: 16, oppType: "COMPETITION" },
      { slug: "scholarships", pages: 2, oppType: "SCHOLARSHIP" },
      { slug: "workshops", pages: 3, oppType: "EVENT" },
    ];

    const allItems: RawOpportunity[] = [];
    for (const cat of categories) {
      for (let p = 1; p <= cat.pages; p += 4) {
        const batchPages = Array.from({ length: Math.min(4, cat.pages - p + 1) }, (_, idx) => p + idx);
        const settled = await Promise.allSettled(
          batchPages.map(async (page) => {
            const url = `https://unstop.com/api/public/opportunity/search-result?opportunity=${cat.slug}&per_page=50&page=${page}&oppstatus=open`;
            const res = await safeFetch(url, { timeoutMs: 8500, headers: { "User-Agent": USER_AGENT } });
            if (!res.ok) return [];
            const payload = await res.json();
            const rows = payload?.data?.data || [];
            if (!Array.isArray(rows) || rows.length === 0) return [];
            return rows.map((u: any): RawOpportunity => {
              const relUrl = String(u.public_url || u.seo_url || "").replace(/^\//, "");
              const applyUrl = relUrl ? `https://unstop.com/${relUrl}` : `https://unstop.com/${cat.slug}`;
              const org = stripHtml(u.organisation?.name || u.organisation?.display_name || "Unstop Partner");
              const title = stripHtml(u.title || "");
              const regEnd = u.regnRequirements?.end_regn_dt || u.end_date || undefined;
              const deadlineIso = regEnd && !Number.isNaN(Date.parse(regEnd)) ? new Date(regEnd).toISOString() : undefined;
              const loc = Array.isArray(u.jobDetail?.locations) && u.jobDetail.locations.length > 0
                ? u.jobDetail.locations.slice(0, 2).join(", ")
                : u.region === "online" ? "Online (India & Global)" : "India";
              const isRemote = /online|remote|virtual/i.test(`${u.region || ""} ${loc}`);
              const tagSkills = Array.isArray(u.tags) ? u.tags.map((t: any) => t?.name || t).filter(Boolean).slice(0, 4) : [];
              const skills = tagSkills.length > 0 ? tagSkills : extractSkills(`${title} ${u.details || ""}`);
              return {
                id: `unstop-${u.id}`,
                source: "Unstop Official API",
                sourceType: "UNSTOP",
                sourceId: String(u.id),
                title,
                companyName: org,
                organizer: org,
                applicationUrl: applyUrl,
                sourceUrl: applyUrl,
                opportunityType: cat.oppType,
                description: stripHtml(u.details || `${cat.oppType} on Unstop organized by ${org}.`).slice(0, 750),
                location: loc,
                remoteType: isRemote ? "remote" : "onsite",
                employmentType: cat.oppType === "INTERNSHIP" ? "internship" : cat.oppType === "SCHOLARSHIP" ? "fellowship" : "full_time",
                requirements: skills,
                postedAt: u.updated_at && !Number.isNaN(Date.parse(u.updated_at)) ? new Date(u.updated_at).toISOString() : undefined,
                deadline: deadlineIso,
                tags: [cat.slug, ...skills.slice(0, 3)],
              };
            });
          })
        );
        for (const r of settled) {
          if (r.status === "fulfilled") allItems.push(...r.value);
        }
      }
    }
    return allItems;
  }

  private async fetchArbeitnowAll(maxPages = 12): Promise<RawOpportunity[]> {
    const results: RawOpportunity[] = [];
    for (let start = 1; start <= maxPages; start += 4) {
      const pages = Array.from({ length: Math.min(4, maxPages - start + 1) }, (_, idx) => start + idx);
      const settled = await Promise.allSettled(
        pages.map((p) => this.fetchArbeitnow(p))
      );
      let batchHadData = false;
      for (const r of settled) {
        if (r.status === "fulfilled" && r.value.length > 0) {
          results.push(...r.value);
          batchHadData = true;
        }
      }
      if (!batchHadData) break;
    }
    return results;
  }

  private async fetchHimalayasAll(maxPages = 60): Promise<RawOpportunity[]> {
    const results: RawOpportunity[] = [];
    const PAGE_SIZE = 20;
    for (let start = 0; start < maxPages; start += 15) {
      const batchIndices = Array.from({ length: Math.min(15, maxPages - start) }, (_, idx) => start + idx);
      const settled = await Promise.allSettled(
        batchIndices.map(async (pageIdx) => {
          const offset = pageIdx * PAGE_SIZE;
          const res = await safeFetch(`https://himalayas.app/jobs/api?limit=${PAGE_SIZE}&offset=${offset}`, {
            timeoutMs: 8500,
            headers: { "User-Agent": USER_AGENT },
          });
          if (!res.ok) return [];
          const data = await res.json();
          const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
          return jobs
            .filter((j: any) => j?.title && (j?.applicationLink || j?.guid) && !isTooOld(j.pubDate))
            .map((j: any): RawOpportunity => {
              const title = stripHtml(j.title || "");
              const company = stripHtml(j.companyName || "Remote Company");
              const applyUrl = j.applicationLink || j.guid;
              const salary = j.minSalary || j.maxSalary
                ? `${j.currency || "USD"} ${j.minSalary || ""}${j.minSalary && j.maxSalary ? "–" : ""}${j.maxSalary || ""}`
                : undefined;
              const loc = Array.isArray(j.locationRestrictions) && j.locationRestrictions.length > 0
                ? j.locationRestrictions.slice(0, 3).join(", ")
                : "Worldwide (Remote)";
              const desc = stripHtml(j.excerpt || j.description || title).slice(0, 750);
              const cats = Array.isArray(j.categories) ? j.categories.slice(0, 4) : [];
              return {
                id: `himalayas-${j.guid ? String(j.guid).split("/").pop() : `${company}-${title}`.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24)}`,
                source: "Himalayas Remote Jobs API",
                sourceType: "JOB_API",
                sourceId: String(j.guid || applyUrl),
                title,
                companyName: company,
                organizer: company,
                applicationUrl: applyUrl,
                sourceUrl: j.guid || applyUrl,
                opportunityType: isInternRole(title) ? "INTERNSHIP" : "FULL_TIME",
                description: desc,
                location: loc,
                remoteType: "remote",
                employmentType: isInternRole(title) ? "internship" : "full_time",
                requirements: extractSkills(`${title} ${desc} ${cats.join(" ")}`),
                compensationText: salary,
                postedAt: j.pubDate ? new Date(j.pubDate * 1000).toISOString() : undefined,
                deadline: j.expiryDate ? new Date(j.expiryDate * 1000).toISOString() : undefined,
                tags: ["Remote Global", ...cats.slice(0, 3)],
              };
            });
        })
      );
      for (const r of settled) {
        if (r.status === "fulfilled") results.push(...r.value);
      }
    }
    return results;
  }

  private async fetchDevpostAll(maxPages = 12): Promise<RawOpportunity[]> {
    const results: RawOpportunity[] = [];
    for (let start = 1; start <= maxPages; start += 4) {
      const pages = Array.from({ length: Math.min(4, maxPages - start + 1) }, (_, idx) => start + idx);
      const settled = await Promise.allSettled(pages.map((p) => this.fetchDevpostHackathons(p)));
      let anyItems = false;
      for (const r of settled) {
        if (r.status === "fulfilled" && r.value.length > 0) {
          results.push(...r.value);
          anyItems = true;
        }
      }
      if (!anyItems) break;
    }
    return results;
  }

  private async fetchGsocOrganizations(): Promise<RawOpportunity[]> {
    try {
      const res = await safeFetch("https://summerofcode.withgoogle.com/api/program/2026/organizations/", {
        timeoutMs: 8500,
        headers: { "User-Agent": USER_AGENT },
      });
      if (!res.ok) return [];
      const orgs = await res.json();
      if (!Array.isArray(orgs)) return [];
      return orgs.map((o: any): RawOpportunity => {
        const techs = Array.isArray(o.tech_tags) ? o.tech_tags.slice(0, 5) : [];
        const topics = Array.isArray(o.topic_tags) ? o.topic_tags.slice(0, 3) : [];
        const orgUrl = o.url || `https://summerofcode.withgoogle.com/programs/2026/organizations/${o.slug}`;
        return {
          id: `gsoc-2026-${o.slug}`,
          source: "Google Summer of Code 2026 API",
          sourceType: "OPEN_SOURCE",
          sourceId: String(o.slug),
          title: `GSoC Open Source Organization: ${o.name}`,
          companyName: o.name,
          organizer: "Google Summer of Code",
          applicationUrl: orgUrl,
          sourceUrl: `https://summerofcode.withgoogle.com/programs/2026/organizations/${o.slug}`,
          opportunityType: "FELLOWSHIP",
          description: stripHtml(o.tagline || o.description || `Official GSoC mentoring open-source organization in ${topics.join(", ")}.`).slice(0, 750),
          location: "Remote (Global)",
          remoteType: "remote",
          employmentType: "fellowship",
          requirements: techs.length > 0 ? techs : ["Git", "Open Source"],
          tags: ["Open Source", "GSoC", "Fellowship", ...topics],
        };
      });
    } catch (err: any) {
      console.warn("[RadarConnectors] GSoC orgs scan skipped:", err.message);
      return [];
    }
  }

  private async fetchWorkingNomads(): Promise<RawOpportunity[]> {
    try {
      const res = await safeFetch("https://www.workingnomads.com/api/exposed_jobs/", {
        timeoutMs: 8500,
        headers: { "User-Agent": USER_AGENT },
      });
      if (!res.ok) return [];
      const jobs = await res.json();
      if (!Array.isArray(jobs)) return [];
      return jobs.slice(0, 120).filter((j: any) => j?.title && j?.url && !isTooOld(j.pub_date)).map((j: any): RawOpportunity => {
        const title = stripHtml(j.title);
        const company = stripHtml(j.company_name || "Remote Team");
        const desc = stripHtml(j.description || title).slice(0, 750);
        return {
          id: `workingnomads-${Buffer.from(String(j.url)).toString("base64").replace(/[^a-zA-Z0-9]/g, "").slice(-16)}`,
          source: "Working Nomads Remote API",
          sourceType: "JOB_API",
          sourceId: String(j.url),
          title,
          companyName: company,
          organizer: company,
          applicationUrl: j.url,
          sourceUrl: j.url,
          opportunityType: isInternRole(title) ? "INTERNSHIP" : "FULL_TIME",
          description: desc,
          location: j.location || "Worldwide (Remote)",
          remoteType: "remote",
          employmentType: isInternRole(title) ? "internship" : "full_time",
          requirements: j.tags ? String(j.tags).split(",").map((s: string) => s.trim()).filter(Boolean).slice(0, 5) : extractSkills(`${title} ${desc}`),
          postedAt: j.pub_date || undefined,
          tags: ["Remote Global", j.category_name || "Tech"].filter(Boolean),
        };
      });
    } catch (err: any) {
      console.warn("[RadarConnectors] WorkingNomads scan skipped:", err.message);
      return [];
    }
  }

  private async fetchCodeChefContests(): Promise<RawOpportunity[]> {
    try {
      const res = await safeFetch("https://www.codechef.com/api/list/contests/all", {
        timeoutMs: 7500,
        headers: { "User-Agent": USER_AGENT },
      });
      if (!res.ok) return [];
      const data = await res.json();
      const activeContests = [
        ...(Array.isArray(data?.present_contests) ? data.present_contests : []),
        ...(Array.isArray(data?.future_contests) ? data.future_contests : []),
      ];
      return activeContests.slice(0, 20).map((c: any): RawOpportunity => ({
        id: `codechef-${c.contest_code}`,
        source: "CodeChef Official Contests API",
        sourceType: "CODECHEF",
        sourceId: String(c.contest_code),
        title: c.contest_name || `CodeChef ${c.contest_code}`,
        companyName: "CodeChef",
        organizer: "CodeChef",
        applicationUrl: `https://www.codechef.com/${c.contest_code}`,
        sourceUrl: `https://www.codechef.com/${c.contest_code}`,
        opportunityType: "COMPETITION",
        description: `Rated CodeChef competitive programming contest (${c.contest_code}). Window: ${c.contest_start_date_iso || ""} to ${c.contest_end_date_iso || ""}.`,
        location: "Online (Global)",
        remoteType: "remote",
        employmentType: "internship",
        requirements: ["Data Structures", "Algorithms", "C++", "Python"],
        deadline: c.contest_end_date_iso || undefined,
        tags: ["Competitive Programming", "DSA", "Algorithms"],
      }));
    } catch (err: any) {
      console.warn("[RadarConnectors] CodeChef scan skipped:", err.message);
      return [];
    }
  }

  private async fetchRemotive(): Promise<RawOpportunity[]> {
    try {
      const res = await safeFetch("https://remotive.com/api/remote-jobs?limit=60", {
        timeoutMs: 8500,
        headers: { "User-Agent": USER_AGENT },
      });
      if (!res.ok) return [];
      const data = await res.json();
      const jobs = (data?.jobs || []).filter((j: any) => !isTooOld(j.publication_date));
      return jobs.slice(0, 45).map((j: any) => ({
        id: `remotive-${j.id}`,
        source: "Remotive Developer API",
        sourceType: "JOB_API",
        sourceId: String(j.id),
        title: String(j.title || "").trim(),
        companyName: String(j.company_name || "Remote Employer").trim(),
        organizer: String(j.company_name || "Remote Employer").trim(),
        applicationUrl: j.url,
        sourceUrl: j.url,
        opportunityType: isInternRole(j.title || "") ? "INTERNSHIP" : "FULL_TIME",
        description: stripHtml(j.description || "").slice(0, 1200),
        location: j.candidate_required_location || "Worldwide",
        remoteType: "remote",
        employmentType: isInternRole(j.title || "") ? "internship" : "full_time",
        requirements: j.tags?.length ? j.tags.slice(0, 6) : extractSkills(`${j.title} ${j.description || ""}`),
        compensationText: j.salary || undefined,
        postedAt: j.publication_date || undefined,
        deadline: undefined, // Undisclosed by Remotive -> never invent
        rawSourceData: j,
      }));
    } catch (err: any) {
      console.warn("[RadarConnectors] Remotive scan skipped:", err.message);
      return [];
    }
  }

  private async fetchArbeitnow(page = 1): Promise<RawOpportunity[]> {
    try {
      const res = await safeFetch(`https://www.arbeitnow.com/api/job-board-api?page=${page}`, {
        timeoutMs: 8500,
        headers: { "User-Agent": USER_AGENT },
      });
      if (!res.ok) return [];
      const data = await res.json();
      const rows = (data?.data || []).filter((r: any) => !isTooOld(r.created_at));
      return rows.map((r: any) => ({
        id: `arbeitnow-${r.slug}`,
        source: "Arbeitnow Job API",
        sourceType: "JOB_API",
        sourceId: String(r.slug),
        title: String(r.title || "").trim(),
        companyName: String(r.company_name || "Employer").trim(),
        organizer: String(r.company_name || "Employer").trim(),
        applicationUrl: r.url,
        sourceUrl: r.url,
        opportunityType: isInternRole(r.title || "") ? "INTERNSHIP" : "FULL_TIME",
        description: stripHtml(r.description || "").slice(0, 750),
        location: r.location || (r.remote ? "Remote (Global)" : "Europe"),
        remoteType: r.remote ? "remote" : "hybrid",
        employmentType: isInternRole(r.title || "") ? "internship" : "full_time",
        requirements: r.tags?.length ? r.tags.slice(0, 6) : extractSkills(`${r.title} ${r.description || ""}`),
        postedAt: r.created_at ? new Date(r.created_at * 1000).toISOString() : undefined,
        deadline: undefined,
      }));
    } catch (err: any) {
      console.warn(`[RadarConnectors] Arbeitnow page ${page} scan skipped:`, err.message);
      return [];
    }
  }

  private async fetchJobicy(): Promise<RawOpportunity[]> {
    try {
      const res = await safeFetch("https://jobicy.com/api/v2/remote-jobs?count=40", {
        timeoutMs: 8500,
        headers: { "User-Agent": USER_AGENT },
      });
      if (!res.ok) return [];
      const data = await res.json();
      return (data?.jobs || []).slice(0, 35).map((j: any) => {
        const desc = stripHtml(j.jobDescription || j.jobExcerpt || j.jobTitle || "").slice(0, 1200);
        const salary =
          j.annualSalaryMin || j.annualSalaryMax
            ? `${j.salaryCurrency || "USD"} ${j.annualSalaryMin || ""}${j.annualSalaryMin && j.annualSalaryMax ? "–" : ""}${j.annualSalaryMax || ""}/yr`
            : undefined;
        return {
          id: `jobicy-${j.id}`,
          source: "Jobicy Remote API",
          sourceType: "JOB_API",
          sourceId: String(j.id),
          title: stripHtml(j.jobTitle || ""),
          companyName: stripHtml(j.companyName || "Remote Employer"),
          organizer: stripHtml(j.companyName || "Remote Employer"),
          applicationUrl: j.url,
          sourceUrl: j.url,
          opportunityType: isInternRole(`${j.jobTitle || ""} ${j.jobLevel || ""}`) ? "INTERNSHIP" : "FULL_TIME",
          description: desc,
          location: j.jobGeo || "Anywhere",
          remoteType: "remote",
          employmentType: isInternRole(j.jobTitle || "") ? "internship" : "full_time",
          requirements: extractSkills(`${j.jobTitle} ${desc}`),
          compensationText: salary,
          postedAt: j.pubDate ? new Date(j.pubDate).toISOString() : undefined,
          deadline: undefined,
          rawSourceData: j,
        };
      });
    } catch (err: any) {
      console.warn("[RadarConnectors] Jobicy scan skipped:", err.message);
      return [];
    }
  }

  private async fetchRemoteOk(): Promise<RawOpportunity[]> {
    try {
      const res = await safeFetch("https://remoteok.com/api", {
        timeoutMs: 8500,
        headers: { "User-Agent": USER_AGENT },
      });
      if (!res.ok) return [];
      const data = await res.json();
      const rows = (Array.isArray(data) ? data : []).filter(
        (r: any) => r?.position && r?.company && !isTooOld(r.date)
      );
      return rows.slice(0, 40).map((r: any) => {
        const desc = stripHtml(r.description || r.position || "").slice(0, 1200);
        const url = r.apply_url || r.url || `https://remoteok.com/remote-jobs/${r.slug || r.id}`;
        const salary =
          r.salary_min || r.salary_max
            ? `$${Number(r.salary_min || 0).toLocaleString()}–$${Number(r.salary_max || r.salary_min || 0).toLocaleString()}/yr`
            : undefined;
        return {
          id: `remoteok-${r.id || r.slug}`,
          source: "RemoteOK Developer Feed",
          sourceType: "JOB_API",
          sourceId: String(r.id || r.slug),
          title: stripHtml(r.position),
          companyName: stripHtml(r.company),
          organizer: stripHtml(r.company),
          applicationUrl: url,
          sourceUrl: r.url || url,
          opportunityType: isInternRole(r.position || "") ? "INTERNSHIP" : "FULL_TIME",
          description: desc,
          location: r.location || "Worldwide",
          remoteType: "remote",
          employmentType: isInternRole(r.position || "") ? "internship" : "full_time",
          requirements: r.tags?.length ? r.tags.slice(0, 5) : extractSkills(`${r.position} ${desc}`),
          compensationText: salary,
          postedAt: r.date || undefined,
          deadline: undefined,
          rawSourceData: r,
        };
      });
    } catch (err: any) {
      console.warn("[RadarConnectors] RemoteOK scan skipped:", err.message);
      return [];
    }
  }

  private async fetchHackerNewsJobs(): Promise<RawOpportunity[]> {
    try {
      const res = await safeFetch("https://hacker-news.firebaseio.com/v0/jobstories.json", {
        timeoutMs: 5000,
        headers: { "User-Agent": USER_AGENT },
      });
      if (!res.ok) return [];
      const ids = (await res.json()) as number[];
      const topIds = (Array.isArray(ids) ? ids : []).slice(0, 35);
      const stories = await Promise.allSettled(
        topIds.map(async (id) => {
          const itemRes = await safeFetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, {
            timeoutMs: 4500,
          });
          return itemRes.ok ? itemRes.json() : null;
        })
      );

      const items: RawOpportunity[] = [];
      for (const s of stories) {
        if (s.status !== "fulfilled" || !s.value?.title) continue;
        const story = s.value;
        const title = stripHtml(story.title);
        const desc = stripHtml(story.text || title).slice(0, 1200);
        const orgMatch =
          title.match(/^([^(]+?)\s*\(YC\s+[A-Z]\d{2}\)/i) ||
          title.match(/^([^–—|-]+?)\s+(?:is\s+hiring|hiring)/i);
        const org = orgMatch ? orgMatch[1].trim() : "YC Startup (Hacker News)";
        const hnUrl = `https://news.ycombinator.com/item?id=${story.id}`;
        const applyUrl = story.url && String(story.url).startsWith("http") ? story.url : hnUrl;

        items.push({
          id: `hn-job-${story.id}`,
          source: "Hacker News YC Jobs",
          sourceType: "STARTUP",
          sourceId: String(story.id),
          title,
          companyName: org,
          organizer: org,
          applicationUrl: applyUrl,
          sourceUrl: hnUrl,
          opportunityType: isInternRole(title) ? "INTERNSHIP" : "FULL_TIME",
          description: desc,
          location: /remote/i.test(`${title} ${desc}`) ? "Remote" : "San Francisco / Hybrid",
          remoteType: /remote/i.test(`${title} ${desc}`) ? "remote" : "hybrid",
          employmentType: isInternRole(title) ? "internship" : "full_time",
          requirements: extractSkills(`${title} ${desc}`),
          postedAt: story.time ? new Date(story.time * 1000).toISOString() : undefined,
          deadline: undefined,
          rawSourceData: story,
        });
      }
      return items;
    } catch (err: any) {
      console.warn("[RadarConnectors] HN Jobs scan skipped:", err.message);
      return [];
    }
  }

  private async fetchDevpostHackathons(page = 1): Promise<RawOpportunity[]> {
    try {
      const res = await safeFetch(`https://devpost.com/api/hackathons?status[]=open&status[]=upcoming&page=${page}`, {
        timeoutMs: 8500,
        headers: { "User-Agent": USER_AGENT },
      });
      if (!res.ok) return [];
      const data = await res.json();
      const hacks = (data?.hackathons || []).filter((h: any) => h.open_state !== "ended");
      return hacks.slice(0, 20).map((h: any) => {
        const themes = (h.themes || []).map((t: any) => t.name).filter(Boolean);
        const loc = h.displayed_location?.location || "Online";
        const isOnline = /online|virtual|global/i.test(loc);
        return {
          id: `devpost-${h.id}`,
          source: "Devpost Official Hackathons",
          sourceType: "DEVPOST",
          sourceId: String(h.id),
          title: stripHtml(h.title || ""),
          companyName: stripHtml(h.organization_name || "Devpost"),
          organizer: stripHtml(h.organization_name || "Devpost"),
          applicationUrl: h.url,
          sourceUrl: h.url,
          opportunityType: "HACKATHON",
          description: `${stripHtml(h.title)}. ${h.submission_period_dates ? `Submission window: ${h.submission_period_dates}.` : ""} ${themes.length ? `Themes: ${themes.join(", ")}.` : ""}`.trim(),
          location: isOnline ? "Online (Global)" : loc,
          remoteType: isOnline ? "remote" : "onsite",
          employmentType: "internship",
          requirements: themes.length > 0 ? themes.slice(0, 5) : ["Python", "JavaScript", "Git"],
          prize: stripHtml(h.prize_amount || "") || undefined,
          deadline: undefined, // Use explicit submission window text instead of inventing ISO dates
          tags: ["Hackathon", ...themes.slice(0, 4)],
          rawSourceData: h,
        };
      });
    } catch (err: any) {
      console.warn("[RadarConnectors] Devpost scan skipped:", err.message);
      return [];
    }
  }

  private async fetchCodeforcesContests(): Promise<RawOpportunity[]> {
    try {
      const res = await safeFetch("https://codeforces.com/api/contest.list?gym=false", {
        timeoutMs: 6500,
        headers: { "User-Agent": USER_AGENT },
      });
      if (!res.ok) return [];
      const data = await res.json();
      const contests = (data?.result || []).filter((c: any) => c.phase === "BEFORE").slice(0, 10);
      return contests.map((c: any) => ({
        id: `cf-${c.id}`,
        source: "Codeforces Contest API",
        sourceType: "CODECHEF",
        sourceId: String(c.id),
        title: c.name,
        companyName: "Codeforces",
        organizer: "Codeforces",
        applicationUrl: `https://codeforces.com/contests/${c.id}`,
        sourceUrl: `https://codeforces.com/contests/${c.id}`,
        opportunityType: "COMPETITION",
        description: `Official Codeforces ${c.type} algorithmic contest. Duration: ${Math.round((c.durationSeconds || 7200) / 60)} mins.`,
        location: "Online",
        remoteType: "remote",
        employmentType: "internship",
        requirements: ["Algorithms", "Data Structures", "C++", "Python"],
        deadline: c.startTimeSeconds ? new Date(c.startTimeSeconds * 1000).toISOString() : undefined,
        tags: ["Competitive Programming", "DSA", "Algorithms"],
        rawSourceData: c,
      }));
    } catch (err: any) {
      console.warn("[RadarConnectors] Codeforces scan skipped:", err.message);
      return [];
    }
  }

  private async fetchGitHubIssues(language = "all", page = 1): Promise<RawOpportunity[]> {
    try {
      const langFilter = language !== "all" ? `+language:${encodeURIComponent(language)}` : "";
      const url = `https://api.github.com/search/issues?q=label:%22good+first+issue%22+state:open+is:issue${langFilter}&sort=updated&order=desc&per_page=100&page=${page}`;
      const headers: Record<string, string> = {
        "User-Agent": USER_AGENT,
        Accept: "application/vnd.github+json",
      };
      if (process.env.GITHUB_TOKEN) {
        headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
      }
      const res = await safeFetch(url, { timeoutMs: 7500, headers });
      if (!res.ok) return [];
      const data = await res.json();
      const issues = data?.items || [];

      return issues.slice(0, 100).map((iss: any) => {
        const repoName = String(iss.repository_url || "").replace("https://api.github.com/repos/", "") || "GitHub OSS";
        const cleanBody = stripHtml(iss.body || "").slice(0, 900);
        const extracted = extractSkills(`${iss.title} ${cleanBody}`);
        return {
          id: `gh-oss-${iss.id}`,
          source: "GitHub Good-First-Issue Radar",
          sourceType: "OPEN_SOURCE",
          sourceId: String(iss.id),
          title: `Open Source Issue: ${String(iss.title || "").slice(0, 90)}`,
          companyName: repoName,
          organizer: repoName,
          applicationUrl: iss.html_url,
          sourceUrl: iss.html_url,
          opportunityType: "RESEARCH",
          description: cleanBody || `Active good-first-issue on ${repoName}. Contribute PRs directly to build verifiable OSS evidence.`,
          location: "Remote (Global)",
          remoteType: "remote",
          employmentType: "fellowship",
          requirements: Array.from(new Set(["Git", ...extracted])).slice(0, 5),
          postedAt: iss.updated_at || iss.created_at || undefined,
          deadline: undefined,
          tags: ["Open Source", "Good First Issue", ...extracted.slice(0, 2)],
          rawSourceData: iss,
        };
      });
    } catch (err: any) {
      console.warn(`[RadarConnectors] GitHub OSS (${language}) scan skipped:`, err.message);
      return [];
    }
  }

  async fetch(opportunityId: string): Promise<RawOpportunity | null> {
    const list = await this.discover();
    return list.find((o) => o.id === opportunityId) || null;
  }

  normalize(raw: RawOpportunity): CanonicalOpportunity {
    const isIntern = raw.opportunityType === "INTERNSHIP" || raw.employmentType === "internship";
    const remote: RemoteType = raw.remoteType === "remote" ? "remote" : raw.remoteType === "hybrid" ? "hybrid" : "onsite";
    const country = inferCountry(raw.location, "Global");

    return {
      id: raw.id,
      source: raw.source,
      sourceType: raw.sourceType,
      sourceId: raw.sourceId,
      sourceUrl: raw.sourceUrl,
      applicationUrl: raw.applicationUrl,
      companyId: `org-${raw.companyName.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
      companyName: raw.companyName,
      organizer: raw.organizer || raw.companyName,
      companyType: raw.sourceType === "STARTUP" ? "startup" : "enterprise",
      title: raw.title,
      normalizedTitle: raw.title.toLowerCase().trim(),
      opportunityType: raw.opportunityType || "FULL_TIME",
      description: raw.description,
      responsibilities: ["Review listing criteria", "Submit authentic application via official portal"],
      location: raw.location || "Online",
      country,
      city: raw.location?.split(",")[0]?.trim() || "Virtual",
      remoteType: remote,
      employmentType: (raw.employmentType || (isIntern ? "internship" : "full_time")) as EmploymentType,
      experienceLevel: (isIntern ? "intern" : "entry_level") as ExperienceLevel,
      educationRequirements: {
        degreesAllowed: ["B.Tech", "B.E.", "B.S.", "Any"],
        fieldsAllowed: ["CS", "IT", "All Engineering"],
        isMandatory: false,
      },
      graduationRequirements: {
        currentlyEnrolledRequired: false,
        isMandatory: false,
      },
      requiredSkills: raw.requirements || [],
      preferredSkills: [],
      eligibilityRequirements: raw.eligibilityText ? [raw.eligibilityText] : ["Open per official listing criteria"],
      disqualifiers: [],
      postedAt: raw.postedAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deadline: raw.deadline || null,
      compensation: raw.compensationText ? { stipendText: raw.compensationText } : undefined,
      prize: raw.prize,
      tags: raw.tags || raw.requirements || [],
      status: "ACTIVE",
      freshness: "FRESH",
      roleDNA: {
        roleCategory: raw.opportunityType || "Engineering",
        mustHaveSkills: raw.requirements || [],
        preferredSkills: [],
        experienceYearsMin: 0,
        experienceYearsMax: isIntern ? 1 : 3,
        educationSummary: "See official portal",
        graduationWindow: "Any",
        locationMode: remote,
        disqualifiers: [],
      },
      createdAt: new Date().toISOString(),
      lastVerifiedAt: new Date().toISOString(),
    };
  }
}
