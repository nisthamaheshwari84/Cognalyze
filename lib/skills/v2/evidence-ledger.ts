/**
 * lib/skills/v2/evidence-ledger.ts
 *
 * 8-Tier Verified Evidence Ledger for Skill Practice v2.
 * Strict rules:
 * - Isolated per candidateId.
 * - Page opens (Tier 1 Exposure) NEVER unlock mastery tiers or credit assessments.
 * - Server-verified execution/assessments/projects propagate cleanly into:
 *   1) Student DNA (lib/dna/store.ts)
 *   2) Placement Profile (lib/skills/placement-profile-engine.ts)
 *   3) Unified Student Intelligence OS (lib/intelligence/unified-student-os.ts)
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  CandidateSkillMasterySnapshot,
  EVIDENCE_TIERS,
  EvidenceTierNumber,
  SkillEvidenceRecord,
} from "./types";
import { getSkillBySlug, resolveSkillSlug, V2_SKILLS } from "./catalog";
import { addStudentEvidenceRecord, getStudentEvidenceList, invalidateUserDNAScope } from "@/lib/dna/store";
import { recordCompetencyEvidence, KnowledgeTier } from "@/lib/skills/placement-profile-engine";
import { isSupabaseAvailable, supabaseAdmin } from "@/lib/supabase";

const STORE_PATH = path.join(process.cwd(), "data", "skill-v2-evidence.json");
const LEDGER_MEM = new Map<string, SkillEvidenceRecord[]>();
let isLoaded = false;

function loadLedger(): void {
  if (isLoaded) return;
  isLoaded = true;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
      if (raw && typeof raw === "object") {
        for (const [cid, rows] of Object.entries(raw)) {
          if (Array.isArray(rows)) {
            LEDGER_MEM.set(cid, rows as SkillEvidenceRecord[]);
          }
        }
      }
    }
  } catch {
    // Graceful start if file absent or corrupted
  }
}

function persistLedger(): void {
  try {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const out: Record<string, SkillEvidenceRecord[]> = {};
    for (const [cid, rows] of LEDGER_MEM.entries()) {
      out[cid] = rows;
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(out, null, 2), "utf8");
  } catch {
    // Non-fatal in read-only edge runtimes
  }
}

export async function recordV2SkillEvidence(params: {
  candidateId: string;
  skillSlug: string;
  evidenceTier: EvidenceTierNumber;
  sourceModule: string;
  referenceId: string;
  score: number;
  verifiedOnServer: boolean;
  metadata?: Record<string, unknown>;
}): Promise<{ recorded: boolean; record: SkillEvidenceRecord; syncedToDna: boolean }> {
  loadLedger();
  const canonicalSlug = resolveSkillSlug(params.skillSlug);
  const clampedTier = Math.min(8, Math.max(1, params.evidenceTier)) as EvidenceTierNumber;

  // Rule: Tiers 2..8 require verifiedOnServer === true. Downgrade unverified claims cleanly to Tier 1 Exposure.
  const effectiveTier: EvidenceTierNumber =
    clampedTier >= 2 && !params.verifiedOnServer ? 1 : clampedTier;

  const tierMeta = EVIDENCE_TIERS[effectiveTier];
  const record: SkillEvidenceRecord = {
    id: `ev2-${crypto.randomBytes(6).toString("hex")}`,
    candidateId: params.candidateId,
    skillSlug: canonicalSlug,
    evidenceTier: effectiveTier,
    tierLabel: tierMeta.label,
    sourceModule: params.sourceModule,
    referenceId: params.referenceId,
    score: Math.max(0, Math.min(100, Math.round(params.score))),
    verifiedOnServer: Boolean(params.verifiedOnServer),
    recordedAt: new Date().toISOString(),
    metadata: params.metadata || {},
  };

  const list = LEDGER_MEM.get(params.candidateId) || [];
  // Deduplicate exact referenceId + tier within candidate scope
  const existingIdx = list.findIndex(
    (e) =>
      e.skillSlug === record.skillSlug &&
      e.referenceId === record.referenceId &&
      e.evidenceTier === record.evidenceTier
  );
  if (existingIdx >= 0) {
    list[existingIdx] = record;
  } else {
    list.unshift(record);
  }
  LEDGER_MEM.set(params.candidateId, list.slice(0, 500));
  persistLedger();

  // Persist non-blockingly to Supabase if configured
  void (async () => {
    try {
      const ok = await isSupabaseAvailable();
      if (!ok || !supabaseAdmin) return;
      await supabaseAdmin.from("student_skill_evidence").insert({
        id: record.id,
        candidate_id: record.candidateId,
        skill_id: record.skillSlug,
        evidence_tier: record.evidenceTier,
        tier_label: record.tierLabel,
        source_module: record.sourceModule,
        reference_id: record.referenceId,
        score: record.score,
        verified_on_server: record.verifiedOnServer,
        metadata: record.metadata || {},
        recorded_at: record.recordedAt,
      });
    } catch {
      // Non-fatal
    }
  })();

  let syncedToDna = false;
  // Sync Tiers >= 3 verified evidence into Student DNA + Placement Profile
  if (record.verifiedOnServer && effectiveTier >= 3 && record.score >= 60) {
    try {
      const dnaRes = await addStudentEvidenceRecord(params.candidateId, {
        userId: params.candidateId,
        sourceType:
          effectiveTier >= 8
            ? "github"
            : effectiveTier >= 7
            ? "project"
            : "assessment",
        sourceId: `skillv2:${record.skillSlug}:${record.referenceId}`,
        skillRaw: record.skillSlug,
        evidenceType: `skill_v2_tier_${effectiveTier}`,
        claim: `Verified ${tierMeta.label} (${record.score}/100) for ${record.skillSlug} via ${record.sourceModule}.`,
        strength: Math.min(1, Math.max(0.35, tierMeta.weight * (record.score / 100))),
        timestamp: record.recordedAt,
        trustedServerVerified: true,
        metadata: {
          score: record.score,
          evidenceTier: effectiveTier,
          tierLabel: tierMeta.label,
          sourceModule: record.sourceModule,
          referenceId: record.referenceId,
          ...record.metadata,
        },
      });
      invalidateUserDNAScope(params.candidateId);

      // Propagate cleanly into matching Placement Profile competencies when a Placement Profile exists
      const skillMeta = getSkillBySlug(record.skillSlug);
      const competencyKey = mapSkillToPlacementCompetencyKey(
        record.skillSlug,
        skillMeta?.domainId || ""
      );
      if (competencyKey) {
        const placementTier: KnowledgeTier =
          effectiveTier >= 7
            ? "verified_external"
            : effectiveTier >= 3
            ? "code_demonstrated"
            : "question_assessed";
        recordCompetencyEvidence(
          params.candidateId,
          competencyKey,
          placementTier,
          record.score,
          `Skill Practice Tier ${effectiveTier} (${record.skillSlug}: ${record.score}/100 via ${record.sourceModule})`
        );
      }

      syncedToDna = dnaRes.success;
    } catch {
      // Non-fatal
    }
  }

  return { recorded: true, record, syncedToDna };
}

function mapSkillToPlacementCompetencyKey(skillSlug: string, domainId: string): string | null {
  if (skillSlug.includes("binary-search")) return "dsa_binary_search";
  if (skillSlug.includes("array") || skillSlug.includes("string") || skillSlug.includes("two-pointers"))
    return "dsa_arrays_strings";
  if (skillSlug.includes("sliding-window")) return "dsa_sliding_window";
  if (skillSlug.includes("tree") || skillSlug.includes("graph")) return "dsa_trees_graphs";
  if (skillSlug.includes("dynamic-programming") || skillSlug === "dp") return "dsa_dp";
  if (skillSlug.includes("sql") || skillSlug.includes("postgres") || domainId === "dom-h-databases")
    return "sql_window_functions";
  if (skillSlug === "operating-systems" || skillSlug.includes("linux")) return "os_virtual_mem";
  if (skillSlug === "dbms" || skillSlug.includes("database-design")) return "dbms";
  if (skillSlug === "computer-networks" || skillSlug.includes("networking")) return "cn";
  if (skillSlug === "oop" || skillSlug === "object-oriented-design") return "oop";
  if (domainId === "dom-g-system-design") return "system_design";
  if (skillSlug.includes("concurrency") || skillSlug.includes("multithreading")) return "concurrency";
  if (domainId === "dom-b-dsa") return "dsa_arrays_strings";
  if (skillSlug.includes("aptitude") || skillSlug.includes("reasoning")) return "aptitude";
  if (domainId === "dom-r-career") return "behavioral";
  return `skill_v2_${skillSlug}`;
}

export function purgeV2SkillEvidenceForUser(candidateId: string): number {
  loadLedger();
  const existing = LEDGER_MEM.get(candidateId) || [];
  const count = existing.length;
  LEDGER_MEM.delete(candidateId);
  persistLedger();
  return count;
}

export function getCandidateSkillEvidenceRecords(
  candidateId: string,
  skillSlug?: string
): SkillEvidenceRecord[] {
  loadLedger();
  const rows = LEDGER_MEM.get(candidateId) || [];
  if (!skillSlug) return rows;
  const resolved = resolveSkillSlug(skillSlug);
  return rows.filter((r) => r.skillSlug === resolved);
}

export async function getCandidateAllSkillMasterySnapshots(
  candidateId: string
): Promise<Record<string, CandidateSkillMasterySnapshot>> {
  loadLedger();
  const directRecords = LEDGER_MEM.get(candidateId) || [];
  let dnaEvidence: Awaited<ReturnType<typeof getStudentEvidenceList>> = [];
  try {
    dnaEvidence = await getStudentEvidenceList(candidateId);
  } catch {
    dnaEvidence = [];
  }

  const snapshots: Record<string, CandidateSkillMasterySnapshot> = {};

  for (const skill of V2_SKILLS) {
    const matchingLedger = directRecords.filter((r) => r.skillSlug === skill.slug);
    const matchingDna = dnaEvidence.filter(
      (ev) =>
        ev.verificationStatus === "VERIFIED" &&
        (resolveSkillSlug(ev.skillId || "") === skill.slug ||
          skill.aliases.includes((ev.skillId || "").toLowerCase()))
    );

    let highestTier: EvidenceTierNumber | 0 = 0;
    let verifiedCount = 0;
    let lastAt: string | null = null;
    let weightedMax = 0;

    for (const r of matchingLedger) {
      if (r.verifiedOnServer) verifiedCount += 1;
      if (r.evidenceTier > highestTier) highestTier = r.evidenceTier;
      const tierWeight = EVIDENCE_TIERS[r.evidenceTier]?.weight || 0.1;
      weightedMax = Math.max(weightedMax, Math.round(tierWeight * Math.max(50, r.score)));
      if (!lastAt || r.recordedAt > lastAt) lastAt = r.recordedAt;
    }

    // Integrate existing verified DNA evidence (without overwriting higher tiers)
    for (const ev of matchingDna) {
      verifiedCount += 1;
      const explicitTier = Number(ev.metadata?.evidenceTier);
      const inferredTier: EvidenceTierNumber =
        explicitTier >= 1 && explicitTier <= 8
          ? (explicitTier as EvidenceTierNumber)
          : ev.sourceType === "github"
          ? 8
          : ev.sourceType === "project"
          ? 7
          : ev.sourceType === "assessment"
          ? 6
          : 4;
      if (inferredTier > highestTier) highestTier = inferredTier;
      weightedMax = Math.max(weightedMax, Math.round(EVIDENCE_TIERS[inferredTier].weight * 88));
      const ts = ev.observedAt || ev.createdAt;
      if (ts && (!lastAt || ts > lastAt)) lastAt = ts;
    }

    const readinessLabel: CandidateSkillMasterySnapshot["readinessLabel"] =
      highestTier >= 6
        ? "Verified Mastery"
        : highestTier >= 4
        ? "Proficient"
        : highestTier >= 2
        ? "Practicing"
        : highestTier === 1
        ? "Exploring"
        : "Not Started";

    snapshots[skill.slug] = {
      skillSlug: skill.slug,
      highestTier,
      highestTierLabel:
        highestTier > 0
          ? EVIDENCE_TIERS[highestTier as EvidenceTierNumber].label
          : "None",
      evidenceCount: matchingLedger.length + matchingDna.length,
      verifiedEvidenceCount: verifiedCount,
      readinessLabel,
      masteryPercent: Math.min(100, weightedMax),
      lastEvidenceAt: lastAt,
    };
  }

  return snapshots;
}
