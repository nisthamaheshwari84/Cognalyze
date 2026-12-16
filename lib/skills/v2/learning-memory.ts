/**
 * lib/skills/v2/learning-memory.ts
 *
 * Student-isolated Active Recall Flashcard Scheduling & Personal Lesson Notes.
 * - Spaced intervals:
 *   - "know": +72 hours
 *   - "revise": +12 hours
 *   - "difficult": +2 hours
 * - Strictly isolated per authenticated candidateId.
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { resolveSkillSlug } from "./catalog";
import { isSupabaseAvailable, supabaseAdmin } from "@/lib/supabase";

export type FlashcardStatus = "know" | "revise" | "difficult";

export interface StudentFlashcardState {
  id: string;
  candidateId: string;
  skillSlug: string;
  lessonSlug: string;
  cardId: string;
  status: FlashcardStatus;
  reviewCount: number;
  nextReviewAt: string;
  updatedAt: string;
}

export interface StudentLessonNote {
  id: string;
  candidateId: string;
  skillSlug: string;
  lessonSlug: string;
  noteText: string;
  updatedAt: string;
}

interface CandidateMemoryStore {
  flashcards: Record<string, StudentFlashcardState>; // key = `${skillSlug}:${cardId}`
  notes: Record<string, StudentLessonNote>; // key = `${skillSlug}:${lessonSlug}`
}

const STORE_PATH = path.join(process.cwd(), "data", "skill-v2-learning-memory.json");
const MEM = new Map<string, CandidateMemoryStore>();
let isLoaded = false;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function loadStore(): void {
  if (isLoaded) return;
  isLoaded = true;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
      if (raw && typeof raw === "object") {
        for (const [cid, entry] of Object.entries(raw)) {
          if (entry && typeof entry === "object") {
            const e = entry as Partial<CandidateMemoryStore>;
            MEM.set(cid, {
              flashcards: e.flashcards && typeof e.flashcards === "object" ? e.flashcards : {},
              notes: e.notes && typeof e.notes === "object" ? e.notes : {},
            });
          }
        }
      }
    }
  } catch {
    // Graceful start
  }
}

function persistStore(): void {
  try {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const out: Record<string, CandidateMemoryStore> = {};
    for (const [cid, data] of MEM.entries()) {
      out[cid] = data;
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(out, null, 2), "utf8");
  } catch {
    // Non-fatal in read-only runtimes
  }
}

function getOrInitCandidateStore(candidateId: string): CandidateMemoryStore {
  loadStore();
  const existing = MEM.get(candidateId);
  if (existing) return existing;
  const created: CandidateMemoryStore = { flashcards: {}, notes: {} };
  MEM.set(candidateId, created);
  return created;
}

function computeNextReviewIso(status: FlashcardStatus): string {
  const hours = status === "know" ? 72 : status === "revise" ? 12 : 2;
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}

export async function recordFlashcardReview(params: {
  candidateId: string;
  skillSlug: string;
  lessonSlug: string;
  cardId: string;
  status: FlashcardStatus;
}): Promise<StudentFlashcardState> {
  const store = getOrInitCandidateStore(params.candidateId);
  const canonicalSkill = resolveSkillSlug(params.skillSlug);
  const key = `${canonicalSkill}:${params.cardId}`;
  const prev = store.flashcards[key];
  const now = new Date().toISOString();

  const updated: StudentFlashcardState = {
    id: prev?.id || `fc-${crypto.randomBytes(6).toString("hex")}`,
    candidateId: params.candidateId,
    skillSlug: canonicalSkill,
    lessonSlug: params.lessonSlug,
    cardId: params.cardId,
    status: params.status,
    reviewCount: (prev?.reviewCount || 0) + 1,
    nextReviewAt: computeNextReviewIso(params.status),
    updatedAt: now,
  };

  store.flashcards[key] = updated;
  persistStore();

  if ((await isSupabaseAvailable()) && UUID_REGEX.test(params.candidateId)) {
    try {
      await supabaseAdmin.from("student_flashcard_states").upsert(
        {
          id: updated.id,
          candidate_id: updated.candidateId,
          skill_slug: updated.skillSlug,
          lesson_slug: updated.lessonSlug,
          card_id: updated.cardId,
          status: updated.status,
          review_count: updated.reviewCount,
          next_review_at: updated.nextReviewAt,
          updated_at: updated.updatedAt,
        },
        { onConflict: "candidate_id,skill_slug,card_id" }
      );
    } catch {
      // Non-blocking sync
    }
  }

  return updated;
}

export async function saveStudentLessonNote(params: {
  candidateId: string;
  skillSlug: string;
  lessonSlug: string;
  noteText: string;
}): Promise<StudentLessonNote> {
  const store = getOrInitCandidateStore(params.candidateId);
  const canonicalSkill = resolveSkillSlug(params.skillSlug);
  const key = `${canonicalSkill}:${params.lessonSlug}`;
  const prev = store.notes[key];
  const now = new Date().toISOString();

  const note: StudentLessonNote = {
    id: prev?.id || `note-${crypto.randomBytes(6).toString("hex")}`,
    candidateId: params.candidateId,
    skillSlug: canonicalSkill,
    lessonSlug: params.lessonSlug,
    noteText: params.noteText.slice(0, 8000),
    updatedAt: now,
  };

  store.notes[key] = note;
  persistStore();

  if ((await isSupabaseAvailable()) && UUID_REGEX.test(params.candidateId)) {
    try {
      await supabaseAdmin.from("student_lesson_notes").upsert(
        {
          id: note.id,
          candidate_id: note.candidateId,
          skill_slug: note.skillSlug,
          lesson_slug: note.lessonSlug,
          note_text: note.noteText,
          updated_at: note.updatedAt,
        },
        { onConflict: "candidate_id,skill_slug,lesson_slug" }
      );
    } catch {
      // Non-blocking sync
    }
  }

  return note;
}

export function getCandidateLearningMemory(
  candidateId: string,
  skillSlug?: string
): {
  flashcards: StudentFlashcardState[];
  notes: StudentLessonNote[];
  revisionQueue: StudentFlashcardState[];
} {
  const store = getOrInitCandidateStore(candidateId);
  const canonicalSkill = skillSlug ? resolveSkillSlug(skillSlug) : "";

  const allCards = Object.values(store.flashcards).filter(
    (c) => !canonicalSkill || c.skillSlug === canonicalSkill
  );
  const allNotes = Object.values(store.notes).filter(
    (n) => !canonicalSkill || n.skillSlug === canonicalSkill
  );

  const nowMs = Date.now();
  const revisionQueue = allCards
    .filter(
      (c) =>
        c.status === "difficult" ||
        c.status === "revise" ||
        new Date(c.nextReviewAt).getTime() <= nowMs
    )
    .sort((a, b) => {
      const rank = { difficult: 0, revise: 1, know: 2 };
      return rank[a.status] - rank[b.status];
    });

  return {
    flashcards: allCards,
    notes: allNotes,
    revisionQueue,
  };
}

export function purgeV2LearningMemoryForUser(candidateId: string): number {
  loadStore();
  const existing = MEM.get(candidateId);
  const count = existing
    ? Object.keys(existing.flashcards).length + Object.keys(existing.notes).length
    : 0;
  MEM.delete(candidateId);
  persistStore();
  return count;
}
