import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  AI_DATA_DOMAIN_TRACKS,
  SUBJECT_TO_DOMAIN_TRACK,
  LEGACY_TRACK_ALIASES,
  resolveAiDataDomainSlug,
} from "../lib/skills/ai-data/domain-tracks";
import {
  TAXONOMY_SUBJECTS,
  TOPIC_ID_ALIASES,
  getAllCurriculumTopicsFlat,
} from "../lib/skills/ai-data/master-curriculum-taxonomy";
import { buildTopicAssessment } from "../lib/skills/ai-data/assessment-engine";

describe("Skill Practice v2 Phase 3 — AI & Data Arena 3-Domain Zero-Data-Loss Migration", () => {
  it("1. Splits AI & Data Arena into 3 clean domains while preserving all 14 subjects & 154 topics", () => {
    assert.equal(AI_DATA_DOMAIN_TRACKS.length, 3);
    assert.deepEqual(
      AI_DATA_DOMAIN_TRACKS.map((d) => d.slug),
      ["ai_ml", "genai_ai_engineering", "data_analytics"]
    );

    const mappedSubjects = new Set(AI_DATA_DOMAIN_TRACKS.flatMap((d) => d.subjectIds));
    assert.equal(TAXONOMY_SUBJECTS.length, 14);
    for (const subj of TAXONOMY_SUBJECTS) {
      assert.ok(mappedSubjects.has(subj.id), `Subject ${subj.id} must map to a domain track`);
      assert.ok(SUBJECT_TO_DOMAIN_TRACK[subj.id], `SUBJECT_TO_DOMAIN_TRACK must include ${subj.id}`);
    }

    assert.equal(getAllCurriculumTopicsFlat().length, 154);
    assert.equal(resolveAiDataDomainSlug(LEGACY_TRACK_ALIASES.ml_engineer), "ai_ml");
    assert.equal(resolveAiDataDomainSlug("genai_engineer"), "genai_ai_engineering");
    assert.equal(resolveAiDataDomainSlug("data_analyst"), "data_analytics");
  });

  it("2. Repairs 100% of TOPIC_ID_ALIASES with zero broken targets", () => {
    const validIds = new Set(getAllCurriculumTopicsFlat().map((t) => t.topic.id));
    const entries = Object.entries(TOPIC_ID_ALIASES);
    assert.ok(entries.length >= 59);
    const broken = entries.filter(([, target]) => !validIds.has(target));
    assert.equal(broken.length, 0, `Broken aliases remain: ${JSON.stringify(broken)}`);
  });

  it("3. Eliminates hardcoded 'a' MCQ answer-key bias across AI & Data assessments", () => {
    const allTopics = getAllCurriculumTopicsFlat().slice(0, 15);
    const mcqCorrectIds = new Set<string>();
    for (const flat of allTopics) {
      const asmt = buildTopicAssessment(flat.topic.id);
      assert.ok(asmt);
      const mcq = asmt.items.find((i) => i.format === "mcq");
      assert.ok(mcq?.correctOptionIds?.[0]);
      mcqCorrectIds.add(mcq.correctOptionIds[0]);
    }
    assert.ok(
      mcqCorrectIds.size >= 2,
      `Expected varied MCQ correctOptionIds (a/b/c), saw only: ${Array.from(mcqCorrectIds).join(",")}`
    );
  });
});
