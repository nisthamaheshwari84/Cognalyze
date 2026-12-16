import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function walkTsx(dir: string, out: string[] = []): string[] {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return out;
  for (const ent of fs.readdirSync(full, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walkTsx(p, out);
    else if (p.endsWith(".tsx")) out.push(p);
  }
  return out;
}

test("Global viewport & CSS responsive foundations are configured", () => {
  const layout = fs.readFileSync(path.join(ROOT, "app/layout.tsx"), "utf8");
  assert.match(layout, /width:\s*"device-width"/);
  assert.match(layout, /initialScale:\s*1/);
  assert.match(layout, /viewportFit:\s*"cover"/);

  const css = fs.readFileSync(path.join(ROOT, "app/globals.css"), "utf8");
  assert.match(css, /overflow-x:\s*clip/);
  assert.match(css, /\.cognalyze-table-wrap/);
  assert.match(css, /\.cognalyze-modal-dialog/);
  assert.match(css, /@media \(max-width: 1023px\)/);
  assert.match(css, /@media \(max-width: 767px\)/);
  assert.match(css, /90dvh/);
});

test("AppNav, NotificationBell, and Design System enforce viewport-safe bounds", () => {
  const appNav = fs.readFileSync(path.join(ROOT, "components/AppNav.tsx"), "utf8");
  assert.match(appNav, /mobileSearchOpen/);
  assert.match(appNav, /height:\s*"100dvh"/);
  assert.match(appNav, /env\(safe-area-inset-bottom\)/);

  const bell = fs.readFileSync(path.join(ROOT, "components/NotificationBell.tsx"), "utf8");
  assert.match(bell, /calc\(100vw - 24px\)/);
  assert.match(bell, /75dvh/);

  const ds = fs.readFileSync(path.join(ROOT, "components/ui/design-system.tsx"), "utf8");
  assert.match(ds, /minHeight:\s*44/);
  assert.match(ds, /minWidth:\s*0/);
  assert.match(ds, /flexWrap:\s*"wrap"/);
});

test("Resume DocumentCanvas scales A4/Letter pages dynamically for mobile viewports", () => {
  const canvas = fs.readFileSync(path.join(ROOT, "components/resume/live-editor/DocumentCanvas.tsx"), "utf8");
  assert.match(canvas, /ResizeObserver/);
  assert.match(canvas, /effectiveScale/);
  assert.match(canvas, /transformOrigin:\s*"top left"/);

  const editor = fs.readFileSync(path.join(ROOT, "components/resume/live-editor/LiveResumeEditor.tsx"), "utf8");
  assert.match(editor, /height:\s*"100dvh"/);
  assert.match(editor, /maxWidth:\s*"calc\(100vw - 20px\)"/);
});

test("No unwrapped raw HTML tables or fixed-width unscaled SVGs remain across routes & components", () => {
  const files = [...walkTsx("app"), ...walkTsx("components")];
  const unwrappedTables: string[] = [];
  const fixedSvgs: string[] = [];

  for (const rel of files) {
    const lines = fs.readFileSync(path.join(ROOT, rel), "utf8").split("\n");
    lines.forEach((line, idx) => {
      if (/<table[\s>]/.test(line)) {
        const ctx = lines.slice(Math.max(0, idx - 8), idx + 1).join(" ");
        if (!/overflowX|overflow-x-auto|overflow:\s*"auto"|cognalyze-table-wrap/.test(ctx)) {
          unwrappedTables.push(`${rel}:${idx + 1}`);
        }
      }
      if (/<svg[\s>]/.test(line)) {
        const ctx = lines.slice(idx, idx + 4).join(" ");
        if (/width=["'{]?\s*\d{3}/.test(ctx) && !/viewBox/.test(ctx)) {
          fixedSvgs.push(`${rel}:${idx + 1}`);
        }
      }
    });
  }

  assert.deepEqual(unwrappedTables, [], `Found unwrapped tables: ${unwrappedTables.join(", ")}`);
  assert.deepEqual(fixedSvgs, [], `Found SVGs missing viewBox: ${fixedSvgs.join(", ")}`);
});

test("Recruiter candidates, Decision Room, Interview, and AI Mentor use responsive wrappers", () => {
  const candidates = fs.readFileSync(path.join(ROOT, "app/recruiter/candidates/page.tsx"), "utf8");
  assert.match(candidates, /md:hidden divide-y/);

  const interview = fs.readFileSync(path.join(ROOT, "app/interview/page.tsx"), "utf8");
  assert.match(interview, /100dvh/);
  assert.match(interview, /lg:grid-cols-\[230px_1fr_240px\]/);

  const secure = fs.readFileSync(path.join(ROOT, "app/secure-interview/page.tsx"), "utf8");
  assert.match(secure, /100dvh/);
  assert.match(secure, /lg:grid-cols-\[210px_1fr_205px\]/);

  const mentor = fs.readFileSync(path.join(ROOT, "app/student/ai-mentor/page.tsx"), "utf8");
  assert.match(mentor, /env\(safe-area-inset-bottom\)/);
});
