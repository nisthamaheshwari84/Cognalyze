/**
 * lib/skills/v2/student-preferences.ts
 *
 * Student-scoped Skill Practice preferences (Target Career Pathway + Saved Learning Bookmarks).
 * - Strictly isolated by authenticated candidateId.
 * - Uses file store backed cleanly with optional non-blocking Supabase sync (no destructive migrations).
 */

import fs from "node:fs";
import path from "node:path";
import { resolveSkillSlug, getSkillBySlug } from "./catalog";
import { getPathwayBySlug } from "./pathways";
import { isSupabaseAvailable, supabaseAdmin } from "@/lib/supabase";

export interface CandidateSkillPreferences {
  candidateId: string;
  selectedPathwaySlug: string | null;
  savedSkillSlugs: string[];
  updatedAt: string;
}

const PREFS_STORE_PATH = path.join(process.cwd(), "data", "skill-v2-preferences.json");
const PREFS_MEM = new Map<string, CandidateSkillPreferences>();
let loaded = false;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function loadPrefs(): void {
  if (loaded) return;
  loaded = true;
  try {
    if (fs.existsSync(PREFS_STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(PREFS_STORE_PATH, "utf8"));
      if (raw && typeof raw === "object") {
        for (const [cid, row] of Object.entries(raw)) {
          if (row && typeof row === "object") {
            const r = row as Partial<CandidateSkillPreferences>;
            PREFS_MEM.set(cid, {
              candidateId: cid,
              selectedPathwaySlug: typeof r.selectedPathwaySlug === "string" ? r.selectedPathwaySlug : null,
              savedSkillSlugs: Array.isArray(r.savedSkillSlugs)
                ? Array.from(new Set(r.savedSkillSlugs.map((s) => resolveSkillSlug(String(s)))))
                : [],
              updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : new Date().toISOString(),
            });
          }
        }
      }
    }
  } catch {
    // Graceful start
  }
}

function persistPrefs(): void {
  try {
    const dir = path.dirname(PREFS_STORE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const out: Record<string, CandidateSkillPreferences> = {};
    for (const [cid, prefs] of PREFS_MEM.entries()) {
      out[cid] = prefs;
    }
    fs.writeFileSync(PREFS_STORE_PATH, JSON.stringify(out, null, 2), "utf8");
  } catch {
    // Read-only runtime safe
  }
}

async function syncPrefsToSupabase(prefs: CandidateSkillPreferences): Promise<void> {
  if (!(await isSupabaseAvailable()) || !UUID_REGEX.test(prefs.candidateId)) return;
  try {
    await supabaseAdmin.from("student_skill_progress").upsert(
      {
        student_id: prefs.candidateId,
        domain_slug: "skill_practice_v2_prefs",
        stats_json: {
          selectedPathwaySlug: prefs.selectedPathwaySlug,
          savedSkillSlugs: prefs.savedSkillSlugs,
          updatedAt: prefs.updatedAt,
        },
        updated_at: prefs.updatedAt,
      },
      { onConflict: "student_id,domain_slug" }
    );
  } catch {
    // Non-blocking fallback
  }
}

export async function getCandidateSkillPreferences(
  candidateId: string
): Promise<CandidateSkillPreferences> {
  loadPrefs();
  const existing = PREFS_MEM.get(candidateId);
  if (existing) return existing;

  // Attempt Supabase hydration if valid UUID
  if ((await isSupabaseAvailable()) && UUID_REGEX.test(candidateId)) {
    try {
      const { data } = await supabaseAdmin
        .from("student_skill_progress")
        .select("stats_json,updated_at")
        .eq("student_id", candidateId)
        .eq("domain_slug", "skill_practice_v2_prefs")
        .maybeSingle();

      if (data?.stats_json && typeof data.stats_json === "object") {
        const stats = data.stats_json as Record<string, unknown>;
        const hydrated: CandidateSkillPreferences = {
          candidateId,
          selectedPathwaySlug:
            typeof stats.selectedPathwaySlug === "string" ? stats.selectedPathwaySlug : null,
          savedSkillSlugs: Array.isArray(stats.savedSkillSlugs)
            ? Array.from(new Set(stats.savedSkillSlugs.map((s) => resolveSkillSlug(String(s)))))
            : [],
          updatedAt: typeof data.updated_at === "string" ? data.updated_at : new Date().toISOString(),
        };
        PREFS_MEM.set(candidateId, hydrated);
        return hydrated;
      }
    } catch {
      // Fallback to empty preferences
    }
  }

  return {
    candidateId,
    selectedPathwaySlug: null,
    savedSkillSlugs: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function updateCandidateSkillPreferences(params: {
  candidateId: string;
  selectedPathwaySlug?: string | null;
  toggleSaveSkillSlug?: string;
  save?: boolean;
}): Promise<CandidateSkillPreferences> {
  const current = await getCandidateSkillPreferences(params.candidateId);
  const next: CandidateSkillPreferences = {
    candidateId: params.candidateId,
    selectedPathwaySlug: current.selectedPathwaySlug,
    savedSkillSlugs: [...current.savedSkillSlugs],
    updatedAt: new Date().toISOString(),
  };

  if (params.selectedPathwaySlug !== undefined) {
    if (params.selectedPathwaySlug === null || params.selectedPathwaySlug === "") {
      next.selectedPathwaySlug = null;
    } else {
      const pw = getPathwayBySlug(params.selectedPathwaySlug);
      if (!pw) {
        throw new Error(`Unknown career pathway '${params.selectedPathwaySlug}'.`);
      }
      next.selectedPathwaySlug = pw.slug;
    }
  }

  if (params.toggleSaveSkillSlug) {
    const resolved = resolveSkillSlug(params.toggleSaveSkillSlug);
    const skill = getSkillBySlug(resolved);
    if (!skill) {
      throw new Error(`Unknown skill '${params.toggleSaveSkillSlug}'.`);
    }
    const currentlySaved = next.savedSkillSlugs.includes(skill.slug);
    const shouldSave = params.save !== undefined ? params.save : !currentlySaved;
    if (shouldSave && !currentlySaved) {
      next.savedSkillSlugs.push(skill.slug);
    } else if (!shouldSave && currentlySaved) {
      next.savedSkillSlugs = next.savedSkillSlugs.filter((s) => s !== skill.slug);
    }
  }

  PREFS_MEM.set(params.candidateId, next);
  persistPrefs();
  await syncPrefsToSupabase(next);
  return next;
}
