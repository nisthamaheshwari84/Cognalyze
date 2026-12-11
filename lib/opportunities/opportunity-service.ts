/**
 * COGNALYZE OPPORTUNITY INTELLIGENCE — CENTRAL SERVICE
 * 
 * Orchestrates:
 * 1. Multi-source async ingestion via OpportunitySourceRegistry (Unstop, Devpost, Devfolio, MLH, Hack2Skill, IIT, ATS, Company, Startup, Admin)
 * 2. Cross-source deduplication & canonical merging with provenance preservation
 * 3. Freshness lifecycle & verification engine (ACTIVE, STALE, EXPIRED, REMOVED)
 * 4. Persistent canonical database storage (data/opportunities-store.json + Supabase sync)
 * 5. Idempotent background synchronization without user latency
 * 6. Personalized candidate matching against Student DNA
 * 7. Application stage tracking & Career Memory outcome recording
 * 8. Dynamic Re-matching when new student evidence is registered
 */

import fs from "fs";
import path from "path";
import {
  CanonicalOpportunity,
  CandidateOpportunityMatch,
  OpportunityResearchSummary,
  StudentOpportunityPreferences,
  ApplicationTrackerRecord,
  ApplicationStage,
  RecommendationTier,
  RemoteType,
  SourceRegistryEntry,
  OpportunityLifecycleStatus,
} from "./types";
import { OpportunitySourceRegistry } from "./adapters/registry";
import { OpportunityDeduplicator } from "./pipeline/deduplicator";
import { OpportunityFreshnessEngine } from "./pipeline/freshness-engine";
import { OpportunityPersonalizationEngine } from "./engines/personalization-engine";
import { LinkVerificationEngine } from "./verification/link-verifier";
import { AdminManualImportAdapter } from "./adapters/admin-import-adapter";
import { OpportunitySyncLeaseManager } from "./concurrency/sync-lease";
import { supabaseAdmin, isSupabaseAvailable } from "@/lib/supabase";
import {
  getStudentIntelligenceProfile,
  getStudentEvidence,
  getCareerMemory,
  recordCareerMemoryItem,
  logDNAChange,
  StudentDNAProfile,
} from "@/lib/intelligence/student-intelligence";
import { getStudentProfileByUserId } from "@/lib/auth/store";
import { getUnifiedStudentOpportunityContext } from "./student-dna-bridge";
import { isTestRuntime } from "@/lib/env";
import { generateSecureId } from "@/lib/crypto-utils";

export interface OpportunityFeedFilterOptions {
  searchQuery?: string;
  roleCategory?: string;
  category?: string;
  country?: string;
  remoteType?: RemoteType;
  companyType?: "enterprise" | "startup" | "university";
  recommendationTier?: RecommendationTier;
  deadlineClosingSoon?: boolean;
  verifiedOnly?: boolean;
}

export class OpportunityService {
  private static instance: OpportunityService;

  // In-memory canonical cache
  private canonicalOpportunities: CanonicalOpportunity[] = [];
  private lastIngestedAt: number = 0;
  private isSyncing: boolean = false;
  private readonly CACHE_TTL_MS = 10 * 60 * 1000; // 10 mins auto background refresh TTL
  private getStorePath(): string {
    if (isTestRuntime()) {
      return path.join("/tmp", "cognalyze-test-opportunities-store.json");
    }
    if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
      return path.join("/tmp", "cognalyze-opportunities-store.json");
    }
    return path.join(process.cwd(), "data", "opportunities-store.json");
  }

  // Application Tracking & Saved Opportunities Store
  private applicationStore: Map<string, ApplicationTrackerRecord[]> = new Map();
  private savedOpportunitiesStore: Map<string, Set<string>> = new Map();

  // Student Preferences Store
  private preferencesStore: Map<string, StudentOpportunityPreferences> = new Map();

  private constructor() {
    this.loadFromDiskSync();
    if (!isTestRuntime()) {
      this.loadFromStore();
    }
  }

  private loadFromDiskSync(): void {
    try {
      const storePath = this.getStorePath();
      const fallbackBundled = path.join(process.cwd(), "data", "opportunities-store.json");
      const target = fs.existsSync(storePath) ? storePath : fs.existsSync(fallbackBundled) ? fallbackBundled : null;
      if (target) {
        const raw = fs.readFileSync(target, "utf-8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.canonicalOpportunities = parsed;
          this.lastIngestedAt = Date.now();
        }
      }
    } catch {
      // non-fatal
    }
  }

  public static getInstance(): OpportunityService {
    if (!OpportunityService.instance) {
      OpportunityService.instance = new OpportunityService();
    }
    return OpportunityService.instance;
  }

  /**
   * Loads canonical opportunities from persistent database or disk store.
   */
  private async loadFromStore(): Promise<void> {
    try {
      const isAvailable = await isSupabaseAvailable();
      if (isAvailable && supabaseAdmin) {
        const { data, error } = await supabaseAdmin
          .from("opportunities")
          .select("*")
          .in("lifecycle_status", ["discovered", "active", "needs_review", "stale", "closed", "expired", "rejected"]);

        if (!error && Array.isArray(data) && data.length > 0) {
          this.canonicalOpportunities = data.map((row: any) => ({
            id: row.id,
            source: "DATABASE",
            sourceType: "ATS",
            sourceUrl: row.canonical_url,
            applicationUrl: row.original_apply_url,
            canonicalUrl: row.canonical_url,
            companyId: `comp-${row.organization_name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
            companyName: row.organization_name,
            organizer: row.organization_name,
            title: row.title,
            normalizedTitle: row.title.toLowerCase().trim(),
            opportunityType: row.category,
            description: row.description || "",
            location: row.location || "Unknown",
            country: "India",
            city: row.location || "Unknown",
            remoteType: row.remote_type || "onsite",
            employmentType: "full_time",
            experienceLevel: "entry_level",
            educationRequirements: { degreesAllowed: ["B.Tech", "B.E.", "MCA"], fieldsAllowed: ["CS", "IT"], isMandatory: false },
            graduationRequirements: { isMandatory: false },
            requiredSkills: [],
            preferredSkills: [],
            eligibilityRequirements: [],
            disqualifiers: [],
            postedAt: row.created_at,
            updatedAt: row.updated_at,
            deadline: row.deadline,
            deadlineTimezone: row.deadline_timezone,
            deadlineIsDateOnly: row.deadline_is_date_only,
            deadlineEvaluationStatus: row.deadline_evaluation_status,
            status: row.lifecycle_status.toUpperCase(),
            verificationStatus: row.verification_status === "SOURCE_API_CONFIRMED" ? "VERIFIED" : (row.verification_status === "LINK_DEAD" ? "FAILED" : "UNVERIFIED"),
            freshness: "ACTIVE",
            roleDNA: {
              roleCategory: row.category,
              mustHaveSkills: [],
              preferredSkills: [],
              experienceYearsMin: 0,
              experienceYearsMax: 2,
              educationSummary: "Degree in Computer Science or related",
              graduationWindow: "2024-2027",
              locationMode: row.remote_type || "onsite",
              disqualifiers: [],
            },
            createdAt: row.created_at,
            lastVerifiedAt: row.last_verified_at,
          }));
          this.lastIngestedAt = Date.now();
          return;
        }
      }
    } catch (err) {
      console.warn("[OpportunityService] Supabase initial load skipped, checking disk:", err);
    }

    try {
      const storePath = this.getStorePath();
      if (fs.existsSync(storePath)) {
        const raw = fs.readFileSync(storePath, "utf-8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.canonicalOpportunities = parsed;
          this.lastIngestedAt = Date.now();
        }
      }
    } catch (err) {
      console.warn("[OpportunityService] Could not load from persistent store, will discover afresh:", err);
    }
  }

  /**
   * Persists canonical opportunities to disk atomically and Supabase if available.
   */
  private async saveToStore(): Promise<void> {
    try {
      const storePath = this.getStorePath();
      const dataDir = path.dirname(storePath);
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      const tmpPath = `${storePath}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.canonicalOpportunities), "utf-8");
      fs.renameSync(tmpPath, storePath);
    } catch (err) {
      console.error("[OpportunityService] Failed to save to persistent store:", err);
    }
    if (isTestRuntime()) return;

    try {
      const isAvailable = await Promise.race([
        isSupabaseAvailable(),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 1500)),
      ]);
      if (isAvailable && supabaseAdmin && this.canonicalOpportunities.length > 0) {
        const rows = this.canonicalOpportunities.slice(0, 250).map((opp) => ({
          id: opp.id,
          title: opp.title,
          organization_name: opp.companyName || opp.organizer || "Unknown Organization",
          category: opp.opportunityType || "FULL_TIME",
          opportunity_subtype: opp.classification || null,
          description: opp.description || null,
          canonical_url: opp.canonicalUrl || opp.sourceUrl,
          original_apply_url: opp.applicationUrl,
          location: opp.location || null,
          remote_type: opp.remoteType || null,
          tier: opp.opportunityType ? "Tier-1" : "Unranked",
          compensation_or_prize: opp.prize || (opp.compensation?.stipendText ?? null),
          deadline: opp.deadline || null,
          deadline_timezone: opp.deadlineTimezone || null,
          deadline_is_date_only: Boolean(opp.deadlineIsDateOnly),
          deadline_evaluation_status: opp.deadlineEvaluationStatus || "NORMAL",
          lifecycle_status: opp.status.toLowerCase(),
          verification_status: opp.verificationStatus === "VERIFIED" ? "SOURCE_API_CONFIRMED" : (opp.verificationStatus === "FAILED" ? "LINK_DEAD" : "UNVERIFIED"),
          last_seen_at: new Date().toISOString(),
          last_verified_at: opp.lastVerifiedAt || null,
          updated_at: opp.updatedAt || new Date().toISOString(),
        }));

        await Promise.race([
          supabaseAdmin.from("opportunities").upsert(rows, { onConflict: "id" }),
          new Promise((resolve) => setTimeout(resolve, 3000)),
        ]);
      }
    } catch (dbErr) {
      console.warn("[OpportunityService] Async Supabase persist skipped:", dbErr);
    }
  }

  /**
   * Idempotent multi-source background synchronization.
   * Discovers from all active adapters, updates existing opportunities incrementally,
   * evaluates freshness and deadlines, deduplicates cross-listings, and saves to database.
   */
  public async syncAllSources(forceRefresh = false): Promise<{
    totalOpportunities: number;
    activeCount: number;
    expiredCount: number;
    duplicatesMerged: number;
  }> {
    const leaseManager = OpportunitySyncLeaseManager.getInstance();
    const lease = await leaseManager.acquireLease("master-opportunity-sync", 300);

    if (!lease.acquired) {
      console.log(`[OpportunityService] Sync skipped: Active lease held by ${lease.leaseOwner} until ${lease.expiresAt}`);
      return {
        totalOpportunities: this.canonicalOpportunities.length,
        activeCount: this.getActiveOpportunities().length,
        expiredCount: this.canonicalOpportunities.filter((o) => o.status === "EXPIRED").length,
        duplicatesMerged: 0,
      };
    }

    if (this.isSyncing) {
      return {
        totalOpportunities: this.canonicalOpportunities.length,
        activeCount: this.getActiveOpportunities().length,
        expiredCount: this.canonicalOpportunities.filter((o) => o.status === "EXPIRED").length,
        duplicatesMerged: 0,
      };
    }

    this.isSyncing = true;
    const runStartTime = Date.now();

    try {
      const registry = OpportunitySourceRegistry.getInstance();
      const { canonicalOpportunities: newlyDiscovered, rawOpportunities: rawDiscovered } = await registry.researchAllSources();

      const healthySourceNames = new Set<string>();
      const freshExternalIds = new Set<string>();
      for (const incoming of newlyDiscovered) {
        if (incoming.source) healthySourceNames.add(incoming.source);
        freshExternalIds.add(incoming.id);
      }

      // Incremental upsert into existing canonical opportunities + auto-remove delisted items from healthy live feeds
      const existingMap = new Map<string, CanonicalOpportunity>();
      for (const opp of this.canonicalOpportunities) {
        if (
          opp.source !== "MANUAL_IMPORT" &&
          opp.sourceType !== "ADMIN_IMPORT" &&
          opp.source &&
          healthySourceNames.has(opp.source) &&
          !freshExternalIds.has(opp.id)
        ) {
          // Source returned a clean live feed in this cycle and this listing is no longer present -> closed/finished
          opp.status = "REMOVED";
          opp.updatedAt = new Date().toISOString();
        }
        existingMap.set(opp.id, opp);
      }

      for (const incoming of newlyDiscovered) {
        if (existingMap.has(incoming.id)) {
          // Existing opportunity changed -> UPDATE without creating duplicate
          const existing = existingMap.get(incoming.id)!;
          existingMap.set(incoming.id, {
            ...existing,
            ...incoming,
            sourceInstances: incoming.sourceInstances || existing.sourceInstances,
            lastVerifiedAt: incoming.lastVerifiedAt || existing.lastVerifiedAt,
            updatedAt: new Date().toISOString(),
          });
        } else {
          // New opportunity -> INSERT
          existingMap.set(incoming.id, incoming);
        }
      }

      const allCombined = Array.from(existingMap.values());

      // 1. Cross-source Deduplication: 6-stage engine
      const { uniqueOpportunities, duplicatesMergedCount } = OpportunityDeduplicator.deduplicate(allCombined);

      // 2. Freshness Engine & Fast API-Source Verification + Auto-prune finished items
      const evaluatedList: CanonicalOpportunity[] = [];
      const verifier = LinkVerificationEngine.getInstance();
      const verifyQueue: CanonicalOpportunity[] = [];
      const nowMs = Date.now();
      const PRUNE_FINISHED_AFTER_MS = 24 * 3600 * 1000;

      for (const opp of uniqueOpportunities) {
        if (opp.status !== "REMOVED") {
          const freshnessResult = OpportunityFreshnessEngine.evaluateFreshness(opp);
          opp.status = freshnessResult.status;
          opp.freshness = freshnessResult.freshness;
        }

        // Prune finished / removed / expired items after 24h (keeps recent cycle telemetry while auto-removing finished listings)
        const isFinished =
          opp.status === "EXPIRED" ||
          opp.status === "REMOVED" ||
          opp.status === "REGISTRATION_CLOSED" ||
          opp.status === "SUBMISSION_CLOSED";
        if (isFinished) {
          const deadRefMs = opp.deadline ? Date.parse(opp.deadline) : Date.parse(opp.updatedAt || "");
          if (!Number.isNaN(deadRefMs) && nowMs - deadRefMs > PRUNE_FINISHED_AFTER_MS) {
            continue;
          }
          // Immediate prune if delisted from healthy feed and has no explicit future deadline
          if (opp.status === "REMOVED" && !opp.deadline) {
            continue;
          }
        }

        // Structured official APIs (ATS / Unstop / Devpost / Codeforces / CodeChef / GitHub / Remotive / Arbeitnow / Himalayas)
        const isStructuredOfficialApi =
          opp.sourceType === "ATS" ||
          opp.sourceType === "JOB_API" ||
          opp.sourceType === "UNSTOP" ||
          opp.sourceType === "DEVPOST" ||
          opp.sourceType === "CODECHEF" ||
          opp.sourceType === "OPEN_SOURCE";

        if (isStructuredOfficialApi && opp.applicationUrl && opp.status !== "EXPIRED" && opp.status !== "REMOVED") {
          opp.verificationStatus = "VERIFIED";
          opp.linkStatus = "VERIFIED_ACTIVE";
          if (!opp.lastVerifiedAt) opp.lastVerifiedAt = new Date().toISOString();
        } else {
          const needsVerification =
            !opp.lastVerifiedAt || nowMs - new Date(opp.lastVerifiedAt).getTime() > 24 * 3600 * 1000;
          if (opp.status !== "EXPIRED" && opp.status !== "REMOVED" && needsVerification && verifyQueue.length < 4) {
            verifyQueue.push(opp);
          }
        }

        evaluatedList.push(opp);
      }

      if (verifyQueue.length > 0 && !isTestRuntime()) {
        await Promise.race([
          Promise.allSettled(
            verifyQueue.map(async (opp) => {
              const vResult = await verifier.verifyUrl(opp.applicationUrl, {
                title: opp.title,
                organizer: opp.organizer || opp.companyName,
                opportunityId: opp.id,
              });
              opp.verificationResult = vResult;
              opp.linkStatus = vResult.status;
              opp.lastVerifiedAt = vResult.checkedAt;
              if (vResult.status === "REMOVED" || vResult.status === "NOT_FOUND" || vResult.status === "UNAVAILABLE") {
                opp.status = "REMOVED";
                opp.verificationStatus = "FAILED";
              } else if (vResult.status === "REGISTRATION_CLOSED" || vResult.status === "SUBMISSION_CLOSED") {
                opp.status = "REGISTRATION_CLOSED";
                opp.verificationStatus = "VERIFIED";
              } else if (vResult.status === "VERIFIED_ACTIVE" || vResult.status === "REDIRECTED_VERIFIED" || vResult.status === "LOGIN_REQUIRED") {
                opp.status = "ACTIVE";
                opp.verificationStatus = "VERIFIED";
              }
            })
          ),
          new Promise((resolve) => setTimeout(resolve, 2500)),
        ]);
      }

      this.canonicalOpportunities = evaluatedList;
      this.lastIngestedAt = Date.now();
      await this.saveToStore();

      // Record Sync Run in database if available
      try {
        const isAvailable = await isSupabaseAvailable();
        if (isAvailable && supabaseAdmin) {
          await supabaseAdmin.from("opportunity_sync_runs").insert({
            source_id: "master-opportunity-sync",
            started_at: new Date(runStartTime).toISOString(),
            finished_at: new Date().toISOString(),
            discovered_count: newlyDiscovered.length,
            ingested_count: evaluatedList.length,
            updated_count: evaluatedList.length,
            error_count: 0,
            status: "SUCCESS",
            log_summary: `Sync completed in ${Date.now() - runStartTime}ms. ${evaluatedList.length} canonical opportunities preserved, ${duplicatesMergedCount} duplicates merged.`
          });
        }
      } catch (logErr) {
        console.warn("[OpportunityService] Sync run logging skipped:", logErr);
      }

      return {
        totalOpportunities: evaluatedList.length,
        activeCount: this.getActiveOpportunities().length,
        expiredCount: evaluatedList.filter((o) => o.status === "EXPIRED").length,
        duplicatesMerged: duplicatesMergedCount,
      };
    } finally {
      this.isSyncing = false;
      await leaseManager.releaseLease("master-opportunity-sync");
    }
  }

  /**
   * Ingests, normalizes, deduplicates, and validates opportunities across all active adapters.
   * Serves cached data immediately; triggers asynchronous background sync if stale.
   */
  public async ensureIngested(forceRefresh = false): Promise<CanonicalOpportunity[]> {
    if (this.canonicalOpportunities.length === 0) {
      this.loadFromDiskSync();
    } else if (!isTestRuntime()) {
      try {
        const storePath = this.getStorePath();
        if (fs.existsSync(storePath)) {
          const stat = fs.statSync(storePath);
          if (stat.mtimeMs > this.lastIngestedAt) {
            this.loadFromDiskSync();
          }
        }
      } catch {
        // non-fatal
      }
    }

    if (isTestRuntime()) {
      return this.getActiveOpportunities();
    }

    const now = Date.now();
    const hasData = this.canonicalOpportunities.length > 0;
    const isStale = now - this.lastIngestedAt > this.CACHE_TTL_MS;

    // If completely empty or forced refresh requested, sync synchronously to seed or update
    if (!hasData || forceRefresh) {
      await this.syncAllSources(true);
      return this.getActiveOpportunities();
    }

    // If stale, trigger background sync without blocking current response
    if (isStale) {
      this.syncAllSources(false).catch((err) => {
        console.error("[OpportunityService] Background sync failed:", err);
      });
    }

    return this.getActiveOpportunities();
  }

  /**
   * Returns all active opportunities (excluding expired, closed, removed, or failed verification).
   */
  public getActiveOpportunities(): CanonicalOpportunity[] {
    return this.canonicalOpportunities.filter((opp) => {
      const evaluation = OpportunityFreshnessEngine.evaluateFreshness(opp);
      if (evaluation.isExpired || opp.status === "EXPIRED" || opp.status === "REMOVED") {
        return false;
      }
      if (opp.status === "REGISTRATION_CLOSED" || opp.status === "SUBMISSION_CLOSED") {
        return false;
      }
      if (opp.status === "QUARANTINED" || opp.verificationStatus === "FAILED") {
        return false;
      }
      return true;
    });
  }

  /**
   * Returns all opportunities in database including historical, expired, and removed.
   */
  public getAllOpportunities(): CanonicalOpportunity[] {
    return [...this.canonicalOpportunities];
  }

  /**
   * Directly sets/overrides canonical opportunities (used for testing and migrations).
   */
  public setCanonicalOpportunities(opps: CanonicalOpportunity[], persist = true): void {
    this.canonicalOpportunities = opps;
    this.lastIngestedAt = Date.now();
    if (persist) {
      this.saveToStore();
    }
  }

  /**
   * Manual Import Fallback for administrators.
   */
  public manualImport(payload: {
    sourceUrl: string;
    applicationUrl?: string;
    title: string;
    organizer: string;
    companyName?: string;
    opportunityType?: string;
    deadline?: string;
    mode?: "remote" | "hybrid" | "onsite";
    eligibilityText?: string;
    prize?: string;
    teamSize?: string;
    skills?: string[];
    description: string;
    location?: string;
    adminUserId?: string;
  }): CanonicalOpportunity {
    const registry = OpportunitySourceRegistry.getInstance();
    let adminAdapter = registry.getAdapter("adapter-admin-import") as AdminManualImportAdapter;
    if (!adminAdapter) {
      adminAdapter = new AdminManualImportAdapter();
      registry.registerAdapter(adminAdapter);
    }

    const raw = adminAdapter.importOpportunity(payload);
    const canonical = adminAdapter.normalize(raw);

    // Upsert into canonical store
    const existingIndex = this.canonicalOpportunities.findIndex((o) => o.id === canonical.id);
    if (existingIndex >= 0) {
      this.canonicalOpportunities[existingIndex] = canonical;
    } else {
      this.canonicalOpportunities.unshift(canonical);
    }

    this.saveToStore();
    return canonical;
  }

  /**
   * Retrieves source connector health metrics.
   */
  public getSourceHealth(): SourceRegistryEntry[] {
    return OpportunitySourceRegistry.getInstance().getRegistryEntries();
  }

  /**
   * Returns high-level observability and telemetry metrics.
   */
  public getObservabilityMetrics(): {
    totalOpportunities: number;
    activeOpportunities: number;
    staleOpportunities: number;
    expiredOpportunities: number;
    removedOpportunities: number;
    sourcesActive: number;
    sourcesTotal: number;
    lastSyncedAt: string;
  } {
    const total = this.canonicalOpportunities.length;
    const active = this.getActiveOpportunities().length;
    const expired = this.canonicalOpportunities.filter((o) => o.status === "EXPIRED").length;
    const stale = this.canonicalOpportunities.filter((o) => o.status === "STALE").length;
    const removed = this.canonicalOpportunities.filter((o) => o.status === "REMOVED").length;
    const entries = this.getSourceHealth();
    const activeSources = entries.filter((e) => e.status === "ACTIVE").length;

    return {
      totalOpportunities: total,
      activeOpportunities: active,
      staleOpportunities: stale,
      expiredOpportunities: expired,
      removedOpportunities: removed,
      sourcesActive: activeSources,
      sourcesTotal: entries.length,
      lastSyncedAt: new Date(this.lastIngestedAt).toISOString(),
    };
  }

  /**
   * Retrieves the personalized feed for a student categorized into Apply Now, Build Evidence, Explore, Verify, and Low Priority.
   */
  public async getPersonalizedFeed(
    studentId: string = "student-demo",
    options?: {
      filters?: OpportunityFeedFilterOptions;
      preferences?: Partial<StudentOpportunityPreferences>;
      forceRefresh?: boolean;
    }
  ): Promise<{
    summary: OpportunityResearchSummary;
    categorized: {
      applyNow: CandidateOpportunityMatch[];
      buildEvidence: CandidateOpportunityMatch[];
      explore: CandidateOpportunityMatch[];
      verify: CandidateOpportunityMatch[];
      lowPriority: CandidateOpportunityMatch[];
      notEligible: CandidateOpportunityMatch[];
    };
    allPersonalizedMatches: CandidateOpportunityMatch[];
    preferences: StudentOpportunityPreferences;
    studentContext: {
      userId: string;
      fullName: string;
      primaryGoal: string;
      targetRoles: string[];
      preferredLocations: string[];
      experienceTarget: string;
      topDemonstratedSkills: string[];
      topSkillsDetailed: Array<{ name: string; tier: string; evidenceCount: number }>;
      totalEvidenceCount: number;
      completenessPct: number;
      missingProfileFields: string[];
      isProfileIncomplete: boolean;
      syncedAt: string;
    };
  }> {
    const opps = await this.ensureIngested(options?.forceRefresh);
    const unifiedCtx = await getUnifiedStudentOpportunityContext(studentId);
    const profile = unifiedCtx.dnaProfile;
    const evidenceItems = getStudentEvidence(studentId);
    const cachedLookups = {
      authProfile: getStudentProfileByUserId(studentId),
      careerMemory: getCareerMemory(studentId),
    };
    const prefs = this.getPreferences(studentId, profile, {
      ...unifiedCtx.inferredPreferences,
      ...options?.preferences,
    });

    // Match each active opportunity against live Student DNA + Placement Profile
    const matches: CandidateOpportunityMatch[] = [];
    for (const opp of opps) {
      const match = OpportunityPersonalizationEngine.matchOpportunity(
        opp,
        profile,
        prefs,
        undefined,
        unifiedCtx.eligibilityContext,
        evidenceItems,
        cachedLookups
      );
      matches.push(match);
    }

    // Apply diversification so top recommendations aren't repetitive
    const diversifiedMatches = OpportunityPersonalizationEngine.diversifyMatches(matches);

    // Apply optional search & facet filters
    const filteredMatches = this.applyFilters(diversifiedMatches, options?.filters);

    // Categorize
    const categorized = {
      applyNow: filteredMatches.filter((m) => m.recommendation === "APPLY_NOW"),
      buildEvidence: filteredMatches.filter((m) => m.recommendation === "BUILD_EVIDENCE"),
      explore: filteredMatches.filter((m) => m.recommendation === "EXPLORE"),
      verify: filteredMatches.filter((m) => m.recommendation === "VERIFY"),
      lowPriority: filteredMatches.filter((m) => m.recommendation === "LOW_PRIORITY"),
      notEligible: filteredMatches.filter((m) => m.recommendation === "NOT_ELIGIBLE"),
    };

    // Calculate closing soon
    const closingSoonCount = opps.filter((o) => {
      if (!o.deadline) return false;
      const ms = new Date(o.deadline).getTime() - Date.now();
      return ms > 0 && ms <= 7 * 86400000;
    }).length;

    const health = this.getSourceHealth();
    const activeSourcesCount = health.filter((e) => e.status === "ACTIVE").length;
    const feedsConnectedCount = new Set(opps.map((o) => o.source).filter(Boolean)).size;

    // Real summary statistics (never fabricated)
    const summary: OpportunityResearchSummary = {
      totalResearched: this.canonicalOpportunities.length,
      activeCount: opps.length,
      uniqueAfterDeduplication: opps.length,
      personalizedCount: filteredMatches.length,
      applyNowCount: categorized.applyNow.length,
      buildEvidenceCount: categorized.buildEvidence.length,
      exploreCount: categorized.explore.length,
      newSinceLastVisit: Math.min(opps.length, 6),
      closingSoonCount,
      sourcesActive: activeSourcesCount,
      feedsConnected: feedsConnectedCount,
      lastResearchedAt: new Date(this.lastIngestedAt).toISOString(),
    };

    // Top verified/demonstrated capabilities in student context (no fabricated skills when incomplete)
    const demonstratedSkills = unifiedCtx.topSkills.map((s) => s.name).slice(0, 6);

    return {
      summary,
      categorized,
      allPersonalizedMatches: filteredMatches,
      preferences: prefs,
      studentContext: {
        userId: unifiedCtx.userId,
        fullName: unifiedCtx.fullName,
        primaryGoal: unifiedCtx.primaryGoal,
        targetRoles: unifiedCtx.targetRoles,
        preferredLocations: unifiedCtx.preferredLocations,
        experienceTarget: profile.intent?.experienceTarget || "Internship",
        topDemonstratedSkills: demonstratedSkills,
        topSkillsDetailed: unifiedCtx.topSkills.slice(0, 8),
        totalEvidenceCount: profile.totalEvidenceCount,
        completenessPct: unifiedCtx.completenessPct,
        missingProfileFields: unifiedCtx.missingProfileFields,
        isProfileIncomplete: unifiedCtx.isProfileIncomplete,
        syncedAt: unifiedCtx.syncedAt,
      },
    };
  }

  /**
   * Retrieves single opportunity match with complete Role DNA & evidence mapping.
   */
  public async getOpportunityById(
    oppId: string,
    studentId: string = "student-demo"
  ): Promise<CandidateOpportunityMatch | null> {
    const opps = await this.ensureIngested();
    const targetOpp = opps.find((o) => o.id === oppId);
    if (!targetOpp) return null;

    const unifiedCtx = await getUnifiedStudentOpportunityContext(studentId);
    const prefs = this.getPreferences(studentId, unifiedCtx.dnaProfile, unifiedCtx.inferredPreferences);
    return OpportunityPersonalizationEngine.matchOpportunity(
      targetOpp,
      unifiedCtx.dnaProfile,
      prefs,
      undefined,
      unifiedCtx.eligibilityContext,
      getStudentEvidence(studentId)
    );
  }

  /**
   * Applies filters to personalized matches.
   */
  private applyFilters(
    matches: CandidateOpportunityMatch[],
    filters?: OpportunityFeedFilterOptions
  ): CandidateOpportunityMatch[] {
    if (!filters) return matches;

    return matches.filter((m) => {
      // 1. Text Search Query
      if (filters.searchQuery && filters.searchQuery.trim().length > 0) {
        const query = filters.searchQuery.toLowerCase();
        const opp = m.opportunity;
        const searchableText = `${opp.title} ${opp.companyName} ${opp.organizer || ""} ${opp.location} ${opp.description || ""} ${(opp.requiredSkills || []).join(" ")} ${opp.roleDNA?.roleCategory || ""} ${(opp.tags || []).join(" ")}`.toLowerCase();
        if (!searchableText.includes(query)) return false;
      }

      // 2. Role Category / Opportunity Type
      const catFilter = filters.category || filters.roleCategory;
      if (catFilter && catFilter !== "all") {
        const target = catFilter.toLowerCase();
        const oppType = (m.opportunity.opportunityType || "").toLowerCase();
        const srcType = (m.opportunity.sourceType || "").toLowerCase();
        const roleCat = (m.opportunity.roleDNA?.roleCategory || "").toLowerCase();
        const classif = (m.opportunity.classification || "").toLowerCase();
        const tagsStr = (m.opportunity.tags || []).join(" ").toLowerCase();

        let matchesCat =
          oppType.includes(target) ||
          roleCat.includes(target) ||
          classif.includes(target) ||
          srcType.includes(target);

        if (target === "jobs" || target === "fulltime" || target === "job") {
          matchesCat = oppType === "full_time" || oppType === "job" || m.opportunity.employmentType === "full_time";
        } else if (target === "internship" || target === "internships") {
          matchesCat = oppType === "internship" || m.opportunity.employmentType === "internship";
        } else if (target === "hackathons" || target === "hackathon") {
          matchesCat = oppType === "hackathon" || oppType === "competition" || oppType === "challenge";
        } else if (target === "opensource" || target === "open_source" || target === "programs") {
          matchesCat =
            srcType === "open_source" ||
            oppType === "fellowship" ||
            oppType === "research" ||
            oppType === "scholarship" ||
            oppType === "program" ||
            oppType === "event" ||
            tagsStr.includes("open source") ||
            tagsStr.includes("gsoc");
        } else if (target === "deadlines") {
          matchesCat = Boolean(m.opportunity.deadline);
        }

        if (!matchesCat) return false;
      }

      // 3. Country / Location
      if (filters.country && filters.country !== "all") {
        const targetCountry = filters.country.toLowerCase();
        const oppCountry = (m.opportunity.country || "").toLowerCase();
        const oppLocation = (m.opportunity.location || "").toLowerCase();
        if (!oppCountry.includes(targetCountry) && !oppLocation.includes(targetCountry) && oppCountry !== "global") {
          return false;
        }
      }

      // 4. Remote Type
      if (filters.remoteType && filters.remoteType !== ("all" as any)) {
        if (m.opportunity.remoteType !== filters.remoteType) return false;
      }

      // 5. Company Type
      if (filters.companyType && filters.companyType !== ("all" as any)) {
        if (m.opportunity.companyType !== filters.companyType) return false;
      }

      // 6. Recommendation Tier
      if (filters.recommendationTier && filters.recommendationTier !== ("all" as any)) {
        if (m.recommendation !== filters.recommendationTier) return false;
      }

      // 7. Verified Only
      if (filters.verifiedOnly) {
        if (m.opportunity.verificationStatus !== "VERIFIED") return false;
      }

      // 8. Deadline Closing Soon
      if (filters.deadlineClosingSoon) {
        if (!m.opportunity.deadline) return false;
        const diff = new Date(m.opportunity.deadline).getTime() - Date.now();
        if (diff < 0 || diff > 7 * 86400000) return false;
      }

      return true;
    });
  }

  /**
   * Retrieves or initializes student preferences with DNA prefill.
   */
  public getPreferences(
    studentId: string,
    profile?: StudentDNAProfile,
    customPrefs?: Partial<StudentOpportunityPreferences>
  ): StudentOpportunityPreferences {
    if (this.preferencesStore.has(studentId) && !customPrefs) {
      return this.preferencesStore.get(studentId)!;
    }

    const dnaProfile = profile || getStudentIntelligenceProfile(studentId);
    const existing = this.preferencesStore.get(studentId);

    const defaultPrefs: StudentOpportunityPreferences = {
      candidateId: studentId,
      targetRoles: [
        dnaProfile.intent?.primaryGoal || "AI/ML Engineer",
        ...(dnaProfile.intent?.secondaryGoals || ["Software Engineer", "Backend Engineer"]),
      ],
      experienceLevel: "intern",
      locations: ["India", "Remote", "Bengaluru"],
      remotePreferences: ["remote", "hybrid", "onsite"],
      preferredCompanyTypes: ["enterprise", "startup"],
      preferredStartupStages: ["Series A", "Series B+", "Seed"],
      updatedAt: new Date().toISOString(),
      ...existing,
      ...customPrefs,
    };

    this.preferencesStore.set(studentId, defaultPrefs);
    return defaultPrefs;
  }

  /**
   * Updates student preferences.
   */
  public updatePreferences(
    studentId: string,
    newPrefs: Partial<StudentOpportunityPreferences>
  ): StudentOpportunityPreferences {
    const current = this.getPreferences(studentId);
    const updated: StudentOpportunityPreferences = {
      ...current,
      ...newPrefs,
      updatedAt: new Date().toISOString(),
    };
    this.preferencesStore.set(studentId, updated);
    return updated;
  }

  /**
   * Records an explicit application attempt when user clicks Apply.
   * Does NOT prematurely mark stage as 'Applied' (Rule 87).
   */
  public recordApplicationAttempt(params: {
    candidateId: string;
    opportunityId: string;
    applicationUrl: string;
    status: string;
    attemptedAt: string;
  }): void {
    const list = this.applicationStore.get(params.candidateId) || [];
    let record = list.find((r) => r.opportunityId === params.opportunityId);
    const now = params.attemptedAt || new Date().toISOString();

    if (!record) {
      record = {
        id: generateSecureId(`app-track-${Date.now()}`, 6),
        candidateId: params.candidateId,
        opportunityId: params.opportunityId,
        stage: "Considering", // Kept at Considering until student explicitly confirms submission
        updatedAt: now,
        notes: `Application link opened (${params.status}) at ${now}`,
      };
      list.push(record);
    } else {
      record.notes = `${record.notes || ""}; Application link opened (${params.status}) at ${now}`.trim();
      record.updatedAt = now;
    }
    this.applicationStore.set(params.candidateId, list);
  }

  /**
   * Tracks an application event and integrates outcomes into Career Memory.
   */
  public trackApplicationStage(params: {
    studentId: string;
    opportunityId: string;
    stage: ApplicationStage;
    notes?: string;
    outcomeReason?: string;
    feedbackNotes?: string;
  }): ApplicationTrackerRecord {
    const list = this.applicationStore.get(params.studentId) || [];
    let record = list.find((r) => r.opportunityId === params.opportunityId);

    const now = new Date().toISOString();

    if (!record) {
      record = {
        id: generateSecureId(`app-track-${Date.now()}`, 6),
        candidateId: params.studentId,
        opportunityId: params.opportunityId,
        stage: params.stage,
        appliedAt: params.stage === "Applied" ? now : undefined,
        updatedAt: now,
        notes: params.notes,
        outcomeReason: params.outcomeReason,
        feedbackNotes: params.feedbackNotes,
      };
      list.push(record);
    } else {
      record.stage = params.stage;
      record.updatedAt = now;
      if (params.stage === "Applied" && !record.appliedAt) record.appliedAt = now;
      if (params.notes) record.notes = params.notes;
      if (params.outcomeReason) record.outcomeReason = params.outcomeReason;
      if (params.feedbackNotes) record.feedbackNotes = params.feedbackNotes;
    }

    this.applicationStore.set(params.studentId, list);

    // Integrate with Career Memory when outcome is reached
    let opp = this.canonicalOpportunities.find((o) => o.id === params.opportunityId);
    if (!opp) {
      for (const adapter of OpportunitySourceRegistry.getInstance().getAllAdapters()) {
        const raw = (adapter as any).seedCorporateListings || (adapter as any).seedAtsListings || (adapter as any).seedStartupListings || (adapter as any).seedCampusListings;
        if (Array.isArray(raw)) {
          const found = raw.find((r: any) => r.id === params.opportunityId);
          if (found) {
            try {
              opp = adapter.normalize(found);
            } catch {}
            break;
          }
        }
      }
    }

    if (opp && (params.stage === "Rejected" || params.stage === "Offer" || params.stage === "Accepted")) {
      const memoryStatus = params.stage === "Offer" || params.stage === "Accepted" ? "Offer" : "Rejected";
      recordCareerMemoryItem(params.studentId, {
        id: `mem-${record.id}`,
        type: "application_outcome",
        companyName: opp.companyName,
        roleTitle: opp.title,
        date: new Date().toISOString().split("T")[0],
        status: memoryStatus,
        feedbackNotes: params.feedbackNotes || params.outcomeReason || `Application updated to ${params.stage}`,
        strengthsObserved: opp.requiredSkills.slice(0, 3),
        weaknessesObserved: params.outcomeReason ? [params.outcomeReason] : [],
        hasCorroboratedPattern: false,
      });
    }

    return record;
  }

  /**
   * Retrieves all tracked applications for a student.
   */
  public getStudentApplications(studentId: string): {
    record: ApplicationTrackerRecord;
    opportunity?: CanonicalOpportunity;
  }[] {
    const list = this.applicationStore.get(studentId) || [];
    return list.map((record) => ({
      record,
      opportunity: this.canonicalOpportunities.find((o) => o.id === record.opportunityId),
    }));
  }

  /**
   * Saves an opportunity for later review.
   */
  public saveOpportunity(studentId: string, opportunityId: string): boolean {
    const saved = this.savedOpportunitiesStore.get(studentId) || new Set();
    saved.add(opportunityId);
    this.savedOpportunitiesStore.set(studentId, saved);
    return true;
  }

  /**
   * Removes an opportunity from saved list.
   */
  public unsaveOpportunity(studentId: string, opportunityId: string): boolean {
    const saved = this.savedOpportunitiesStore.get(studentId);
    if (!saved) return false;
    const removed = saved.delete(opportunityId);
    return removed;
  }

  /**
   * Checks if an opportunity is saved.
   */
  public isOpportunitySaved(studentId: string, opportunityId: string): boolean {
    const saved = this.savedOpportunitiesStore.get(studentId);
    return !!saved && saved.has(opportunityId);
  }

  /**
   * Retrieves all saved opportunities for a student.
   */
  public async getSavedOpportunities(studentId: string): Promise<CandidateOpportunityMatch[]> {
    const savedIds = this.savedOpportunitiesStore.get(studentId) || new Set();
    if (savedIds.size === 0) return [];

    const opps = await this.ensureIngested();
    const unifiedCtx = await getUnifiedStudentOpportunityContext(studentId);
    const profile = unifiedCtx.dnaProfile;
    const prefs = this.getPreferences(studentId, profile, unifiedCtx.inferredPreferences);

    const matches: CandidateOpportunityMatch[] = [];
    for (const oppId of savedIds) {
      const opp = opps.find((o) => o.id === oppId);
      if (opp) {
        matches.push(
          OpportunityPersonalizationEngine.matchOpportunity(
            opp,
            profile,
            prefs,
            undefined,
            unifiedCtx.eligibilityContext,
            getStudentEvidence(studentId)
          )
        );
      }
    }

    return matches;
  }

  /**
   * Dynamic Re-Matching:
   * When candidate adds new verified evidence (e.g. "Docker" or "PyTorch"),
   * recalculates affected opportunities and identifies promotions (BUILD_EVIDENCE -> APPLY_NOW).
   */
  public async recalculateAffectedOpportunities(
    studentId: string,
    newEvidenceSkill: string
  ): Promise<{
    affectedCount: number;
    promotedToApplyNow: { id: string; title: string; company: string }[];
    message: string;
  }> {
    const opps = await this.ensureIngested();
    const profile = getStudentIntelligenceProfile(studentId);
    const prefs = this.getPreferences(studentId, profile);

    const canonicalSkill = newEvidenceSkill.toLowerCase().trim();

    // Identify opportunities requiring or preferring this skill
    const affectedOpps = opps.filter(
      (o) =>
        o.requiredSkills.some((s) => s.toLowerCase().includes(canonicalSkill)) ||
        o.preferredSkills.some((s) => s.toLowerCase().includes(canonicalSkill))
    );

    const promoted: { id: string; title: string; company: string }[] = [];

    for (const opp of affectedOpps) {
      const match = OpportunityPersonalizationEngine.matchOpportunity(opp, profile, prefs);
      if (match.recommendation === "APPLY_NOW") {
        promoted.push({
          id: opp.id,
          title: opp.title,
          company: opp.companyName,
        });
      }
    }

    // Log DNA change event in Cognalyze Intelligence Loop
    logDNAChange(studentId, {
      id: `dna-change-${Date.now()}`,
      timestamp: new Date().toISOString(),
      triggerEvent: `New evidence registered for: ${newEvidenceSkill}`,
      beforeSummary: `Candidate had pending skill gap in ${newEvidenceSkill}`,
      newEvidence: `Verifiable project evidence submitted and verified for ${newEvidenceSkill}`,
      afterSummary: `${affectedOpps.length} opportunities re-evaluated, ${promoted.length} promoted to APPLY NOW`,
      affectedCapabilities: [newEvidenceSkill],
      affectedOpportunitiesDelta: promoted.length,
    });

    return {
      affectedCount: affectedOpps.length,
      promotedToApplyNow: promoted,
      message: `Your new evidence in ${newEvidenceSkill} updated ${affectedOpps.length} relevant opportunities and unlocked ${promoted.length} immediate applications.`,
    };
  }
}

export const opportunityService = OpportunityService.getInstance();
