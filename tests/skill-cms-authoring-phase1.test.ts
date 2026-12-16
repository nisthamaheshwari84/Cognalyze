import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { GET as cmsGet, POST as cmsPost } from "../app/api/admin/skills-cms/route";
import { getUniversalWorkspacePackage } from "../lib/skills/v2/packages/registry";

const CMS_FILE = path.join(process.cwd(), "data", "skill-v2-cms.json");

describe("Phase 1 — Admin Authoring CMS, Quality Gates, Draft Isolation & Rollback", () => {
  it("1. Strictly blocks non-admin / unauthenticated requests across CMS endpoints", async () => {
    const prevKey = process.env.ADMIN_SECRET_KEY;
    process.env.ADMIN_SECRET_KEY = "phase1-test-admin-secret";
    try {
      const unauthGet = await cmsGet(
        new NextRequest("http://localhost:3000/api/admin/skills-cms?skillSlug=rust")
      );
      assert.ok([401, 403].includes(unauthGet.status));

      const badPost = await cmsPost(
        new NextRequest("http://localhost:3000/api/admin/skills-cms", {
          method: "POST",
          headers: { "x-admin-key": "wrong-secret" },
          body: JSON.stringify({ action: "save_draft", entityId: "rust" }),
        })
      );
      assert.ok([401, 403].includes(badPost.status));
    } finally {
      if (prevKey === undefined) delete process.env.ADMIN_SECRET_KEY;
      else process.env.ADMIN_SECRET_KEY = prevKey;
    }
  });

  it("2. Supports draft authoring, video/source verification, strict draft isolation, publishing & rollback", async () => {
    const prevKey = process.env.ADMIN_SECRET_KEY;
    process.env.ADMIN_SECRET_KEY = "phase1-test-admin-secret";
    const hadCmsFile = fs.existsSync(CMS_FILE);
    const prevCmsContents = hadCmsFile ? fs.readFileSync(CMS_FILE, "utf8") : null;

    try {
      const adminHeaders = {
        "Content-Type": "application/json",
        "x-admin-key": "phase1-test-admin-secret",
      };

      // A. Fetch full authoring package for Rust
      const getRes = await cmsGet(
        new NextRequest("http://localhost:3000/api/admin/skills-cms?skillSlug=rust", {
          headers: { "x-admin-key": "phase1-test-admin-secret" },
        })
      );
      assert.equal(getRes.status, 200);
      const getJson = await getRes.json();
      assert.equal(getJson.success, true);
      assert.ok(getJson.draftPackage);
      assert.ok(getJson.previewStudentPackage);
      // Preview payload strips answer keys
      const firstMcq = getJson.previewStudentPackage.lessons[0].exercises.find(
        (e: { kind: string }) => e.kind === "assessment_mcq"
      );
      assert.equal(firstMcq.correctIndex, undefined);

      // B. Add verified official source + unverified video check
      const badSrcRes = await cmsPost(
        new NextRequest("http://localhost:3000/api/admin/skills-cms", {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({
            action: "save_source",
            sourceData: {
              skillSlug: "rust",
              title: "Sketchy Link",
              publisher: "The Rust Project",
              url: "http://evil-untrusted-site.example.com/rust",
            },
          }),
        })
      );
      assert.equal(badSrcRes.status, 400);

      // C. Save an edited package containing a DRAFT-only lesson + invalid placeholder to verify isolation & block
      const editedPkg = structuredClone(getJson.draftPackage);
      const baselineLessonsCount = getUniversalWorkspacePackage("rust", { includeDraft: false })!.lessons.length;

      const draftLesson = structuredClone(editedPkg.lessons[0]);
      draftLesson.id = "rust-draft-secret-l99";
      draftLesson.slug = "rust-draft-unreleased";
      draftLesson.title = "Unreleased Draft Lifetimes Deep Dive";
      draftLesson.publicationStatus = "draft";
      draftLesson.en.whatIsIt = "Draft lifetime explanation";
      editedPkg.lessons.push(draftLesson);

      // Attach an unverified video URL to lesson 0 first -> publish MUST fail quality gate
      editedPkg.lessons[0].videos = [
        {
          id: "vid-bad",
          title: "Rust Video",
          creator: "Author",
          url: "http://insecure.example.com/video.mp4",
          durationMinutes: 5,
          topicRelevance: "Rust",
          verificationStatus: "verified",
        },
      ];

      const saveBadDraftRes = await cmsPost(
        new NextRequest("http://localhost:3000/api/admin/skills-cms", {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({
            action: "save_draft",
            entityId: "rust",
            packageData: editedPkg,
          }),
        })
      );
      const saveBadJson = await saveBadDraftRes.json();
      assert.equal(saveBadDraftRes.status, 200);
      assert.equal(saveBadJson.validationReport.passed, false);

      // Attempt publish with quality error -> blocked (403)
      const blockedPub = await cmsPost(
        new NextRequest("http://localhost:3000/api/admin/skills-cms", {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({
            action: "transition",
            entityId: "rust",
            targetStatus: "published",
            packageData: editedPkg,
          }),
        })
      );
      assert.equal(blockedPub.status, 403);

      // Student view MUST NOT see draft lesson or unapproved edits
      const studentCheck1 = getUniversalWorkspacePackage("rust", { includeDraft: false })!;
      assert.equal(studentCheck1.lessons.length, baselineLessonsCount);
      assert.equal(
        studentCheck1.lessons.some((l) => l.slug === "rust-draft-unreleased"),
        false
      );

      // Admin preview CAN inspect the draft lesson before publish
      const adminPreview1 = getUniversalWorkspacePackage("rust", { includeDraft: true })!;
      assert.equal(
        adminPreview1.lessons.some((l) => l.slug === "rust-draft-unreleased"),
        true
      );

      // D. Fix video URL to allowed HTTPS educational host -> publish v1 (keep draftLesson as draft so student still excludes only unpublished lesson!)
      editedPkg.lessons[0].videos = [
        {
          id: "vid-good-1",
          title: "Rust Ownership Visual Walkthrough",
          creator: "Cognalyze Instructor",
          url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
          durationMinutes: 6,
          topicRelevance: "Ownership",
          verificationStatus: "verified",
          videoKind: "original_instructor",
          language: "en",
          learningObjective: "Understand Rust move semantics visually.",
          chapters: [{ timestampSec: 0, title: "Stack vs Heap" }],
        },
      ];
      editedPkg.lessons[0].title = "Rust Ownership V1 Custom";

      const pubV1Res = await cmsPost(
        new NextRequest("http://localhost:3000/api/admin/skills-cms", {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({
            action: "transition",
            entityId: "rust",
            targetStatus: "published",
            packageData: editedPkg,
          }),
        })
      );
      assert.equal(pubV1Res.status, 200);
      const pubV1Json = await pubV1Res.json();
      assert.equal(pubV1Json.success, true);
      const v1Id = pubV1Json.publication.id;

      // Student receives published lesson V1 title + video, STILL excludes draft-status lesson!
      const studentLiveV1 = getUniversalWorkspacePackage("rust", { includeDraft: false })!;
      assert.equal(studentLiveV1.lessons[0].title, "Rust Ownership V1 Custom");
      assert.equal(studentLiveV1.lessons[0].videos?.length, 1);
      assert.equal(
        studentLiveV1.lessons.some((l) => l.slug === "rust-draft-unreleased"),
        false
      );

      // E. Publish V2 with updated title, then Rollback to V1
      const v2Pkg = structuredClone(editedPkg);
      v2Pkg.lessons[0].title = "Rust Ownership V2 Updated";
      const pubV2Res = await cmsPost(
        new NextRequest("http://localhost:3000/api/admin/skills-cms", {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({
            action: "transition",
            entityId: "rust",
            targetStatus: "published",
            packageData: v2Pkg,
          }),
        })
      );
      assert.equal(pubV2Res.status, 200);
      assert.equal(
        getUniversalWorkspacePackage("rust", { includeDraft: false })!.lessons[0].title,
        "Rust Ownership V2 Updated"
      );

      const rollbackRes = await cmsPost(
        new NextRequest("http://localhost:3000/api/admin/skills-cms", {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({
            action: "rollback",
            entityId: "rust",
            versionId: v1Id,
          }),
        })
      );
      assert.equal(rollbackRes.status, 200);
      assert.equal(
        getUniversalWorkspacePackage("rust", { includeDraft: false })!.lessons[0].title,
        "Rust Ownership V1 Custom"
      );
    } finally {
      if (prevKey === undefined) delete process.env.ADMIN_SECRET_KEY;
      else process.env.ADMIN_SECRET_KEY = prevKey;

      if (hadCmsFile && prevCmsContents !== null) {
        fs.writeFileSync(CMS_FILE, prevCmsContents, "utf8");
      } else if (!hadCmsFile && fs.existsSync(CMS_FILE)) {
        fs.unlinkSync(CMS_FILE);
      }
    }
  });
});
