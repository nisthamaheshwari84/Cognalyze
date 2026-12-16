/**
 * lib/skills/v2/packages/typescript-package.ts
 *
 * Production Batch 01 Curriculum Package: TypeScript (PROG-007)
 * Structural Typing, `unknown` vs `any`, Discriminated Unions, Generics & Compile-vs-Runtime Safety.
 * Grounded strictly in Microsoft TypeScript Handbook & Type Narrowing Docs.
 */

import { FullSkillPackage } from "../types";
import { getSkillBySlug } from "../catalog";
import { getVerifiedSourcesForSkill } from "../source-registry";

const tsSkill = getSkillBySlug("typescript")!;
const tsSources = getVerifiedSourcesForSkill("typescript");

export const TYPESCRIPT_SKILL_PACKAGE: FullSkillPackage = {
  skill: tsSkill,
  sources: tsSources,
  lessons: [
    {
      id: "ts-v2-lesson-1",
      skillSlug: "typescript",
      moduleId: "ts-mod-1",
      moduleTitle: "Structural Typing, Narrowing & `unknown` vs `any`",
      slug: "narrowing-and-discriminated-unions",
      title: "Structural Types, `unknown` Safety & Exhaustive Discriminated Unions",
      order: 1,
      practiceMode: "code_runner",
      prerequisites: ["javascript"],
      estimatedMinutes: 30,
      sourceIds: ["src-ts-handbook", "src-ts-narrowing"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "TypeScript adds a structural compile-time type checker on top of JavaScript: compatibility is determined by member shape rather than nominal class names, and all type annotations are erased before JavaScript execution.",
        whyItMatters:
          "Treating external JSON payloads with `any` or blind type assertions (`as User`) hides runtime crashes; narrowing `unknown` inputs and using discriminated unions lets the compiler catch unhandled states at build time.",
        whereUsed:
          "API response contracts, Redux/state-machine actions, form validation boundaries, and shared full-stack SDKs.",
        howItWorksInternally:
          "During compilation (`tsc`), control-flow analysis tracks type guards (`typeof`, `in`, equality on literal discriminant `kind`, and `x is T` predicates) to narrow union types along each branch. Assigning a variable of type `never` in a `default:` switch branch forces a compile error whenever a new union variant is added later. Crucially, runtime validation still requires explicit guards because TypeScript types do not exist in emitted JS.",
        detailedExplanation:
          "Always type untrusted inputs (`JSON.parse`, request bodies, `catch (err)`) as `unknown`, never `any`. While `any` disables type-checking everywhere it flows, `unknown` forbids property access or calls until narrowed explicitly. Combine `strict: true` and `strictNullChecks` in `tsconfig.json` with tagged unions like `{ ok: true; data: T } | { ok: false; error: string }` so callers cannot read `.data` before checking `.ok`.",
        syntaxAndTerminology: [
          "`unknown` vs `any`: `unknown` is the type-safe top type requiring narrowing; `any` turns off type checking.",
          "Discriminated union: union of objects sharing a common literal property (`status: 'ok' | 'err'`).",
          "`never`: bottom type representing unreachable execution paths (ideal for exhaustiveness checks).",
        ],
        stepByStepExamples: [
          {
            title: "Exhaustive Result Handling with `never` Check",
            code: `type ApiRes = { status: "ok"; count: number } | { status: "err"; code: number };\n\nfunction describeRes(res: ApiRes): string {\n  switch (res.status) {\n    case "ok": return \`items=\${res.count}\`;\n    case "err": return \`code=\${res.code}\`;\n    default: {\n      const _exhaustive: never = res;\n      return String(_exhaustive);\n    }\n  }\n}`,
            walkthrough: "If someone later adds `{ status: 'pending' }` to `ApiRes`, `tsc` fails cleanly at `const _exhaustive: never = res`.",
            expectedOutput: `items=3 or code=404`,
          },
        ],
        visualDiagramAscii: `raw: unknown --(runtime type guards)--> Narrowed Variant A | Variant B --(default: never)--> Exhaustiveness Proof`,
        commonMistakes: [
          {
            mistake: "Using `(await res.json()) as OrderDto` and assuming invalid server payloads will fail type checking at runtime.",
            fix: "Type assertions only silence the compiler (`tsc`); validate external JSON fields explicitly at runtime.",
          },
          {
            mistake: "Reaching for `any` on dynamic API dictionaries instead of `Record<string, unknown>`.",
            fix: "Use `Record<string, unknown>` and narrow keys safely.",
          },
        ],
        industryApplications: [
          "End-to-end typed Next.js API handlers & state reducers.",
          "Catching missing enum/union cases during large multi-team refactors.",
        ],
        interviewRelevance: [
          "`unknown` vs `any` vs `never`, discriminated unions, and why runtime validation still matters are core TypeScript interview topics.",
        ],
        connectionToPrevious: "Extends JavaScript runtime objects with static structural guarantees verified prior to runtime.",
      },
      hinglish: {
        whatIsIt:
          "TypeScript JavaScript par ek structural compile-time type checker lagata hai jo shapes check karta hai, aur compile ke baad type annotations erase ho jaati hain.",
        whyItMatters:
          "API payloads par `any` ya `as User` lagane se compile error toh chhup jaata hai par runtime crash aa jaata hai. `unknown` narrowing aur discriminated unions build time par hi missing cases pakad lete hain.",
        whereUsed:
          "API contracts, state machines, shared SDKs aur large Next.js codebases mein.",
        howItWorksInternally:
          "`tsc` control-flow analysis `typeof`, `in`, aur literal tag (`status === 'ok'`) ke basis par union narrow karta hai. `default:` mein `never` assign karne se naya variant add karte hi compiler error de deta hai. Par yaad rakhein: runtime JSON validation abhi bhi explicit JS guards se karni padti hai.",
        detailedExplanation:
          "Untrusted data (`JSON.parse`, `catch (e)`) ke liye hamesha `unknown` use karein, `any` nahi. `unknown` tab tak property access nahi karne deta jab tak aap type verify na kar lein.",
        syntaxAndTerminology: [
          "`unknown` vs `any`: `unknown` safe top type hai; `any` type safety khatam kar deta hai.",
          "`never`: unreachable branch ka type jo exhaustiveness check mein kaam aata hai.",
        ],
        stepByStepExamples: [
          {
            title: "Exhaustive Union Switch in TypeScript",
            code: `type ApiRes = { status: "ok"; count: number } | { status: "err"; code: number };\nfunction describeRes(res: ApiRes): string {\n  switch (res.status) {\n    case "ok": return \`items=\${res.count}\`;\n    case "err": return \`code=\${res.code}\`;\n  }\n}`,
            walkthrough: "Har union variant alag safe properties expose karta hai.",
            expectedOutput: `items=3`,
          },
        ],
        commonMistakes: [
          {
            mistake: "Yeh samajhna ki `interface` ya `as Foo` runtime JSON bugs ko automatically rok dega.",
            fix: "Types compile ke baad hat jaate hain — external data par runtime checks lagayein.",
          },
        ],
        industryApplications: ["Type-safe API response handlers aur refactoring safety."],
        interviewRelevance: ["`unknown` vs `any`, `never`, aur compile-vs-runtime semantics har TS interview mein aate hain."],
        connectionToPrevious: "JavaScript code ke upar zero-runtime-overhead compile-time safety add karta hai.",
      },
      exercises: [
        {
          id: "ts-v2-ex-narrow-unknown",
          kind: "guided_coding",
          difficulty: "guided",
          promptEn:
            "Implement `extractValidScore(payload: unknown): number` in TypeScript: validate at runtime that `payload` is a non-null object containing numeric finite `score` between 0 and 100 inclusive; return that rounded integer or `-1` otherwise.",
          promptHinglish:
            "TypeScript mein `extractValidScore(payload: unknown): number` likho jo runtime par verify kare ki `payload` ek object hai jisme finite `score` 0..100 ke beech hai; valid par rounded score return karein warna `-1`.",
          starterCode: `function extractValidScore(payload: unknown): number {\n  if (typeof payload !== "object" || payload === null) return -1;\n  return -1;\n}\n`,
          entryFunction: "extractValidScore",
          language: "typescript",
          testCases: [
            { id: "ts-t1", input: "{ score: 87.6 }", args: [{ score: 87.6 }], expected: 88, isHidden: false },
            { id: "ts-t2", input: "null", args: [null], expected: -1, isHidden: false },
            { id: "ts-t3", input: "{ score: '95' }", args: [{ score: "95" }], expected: -1, isHidden: true },
            { id: "ts-t4", input: "{ score: 150 }", args: [{ score: 150 }], expected: -1, isHidden: true },
          ],
          explanationEn: "Check `'score' in payload`, narrow `val = (payload as { score?: unknown }).score`, verify `typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= 100`.",
          explanationHinglish: "`unknown` ko `typeof`, `null !==`, aur `Number.isFinite` se safely narrow karke bounds verify karein.",
        },
        {
          id: "ts-v2-ex-mcq-1",
          kind: "assessment_mcq",
          difficulty: "beginner",
          promptEn: "Why does assigning an external API JSON payload to `unknown` provide stronger safety than `any`?",
          promptHinglish: "External API JSON ko `any` ke bajaye `unknown` type karne se kya safety milti hai?",
          options: [
            "`unknown` forces callers to narrow/check runtime properties before reading them, while `any` bypasses type checks",
            "`unknown` automatically generates runtime JSON Schema checks",
            "`unknown` runs faster in V8 engines",
            "There is no difference when strict mode is enabled",
          ],
          correctIndex: 0,
          explanationEn: "`unknown` refuses unsafe member access until narrowed cleanly, whereas `any` disables compile-time verification.",
          explanationHinglish: "`unknown` bina runtime check/narrowing ke property access allow hi nahi karta.",
        },
      ],
    },
    {
      id: "ts-v2-lesson-2",
      skillSlug: "typescript",
      moduleId: "ts-mod-2",
      moduleTitle: "Generics, Constraints & Reusable Utility Contracts",
      slug: "generics-and-utility-types",
      title: "Generic Constraints, `keyof` Lookup Types & Utility Transformations",
      order: 2,
      practiceMode: "code_runner",
      prerequisites: ["narrowing-and-discriminated-unions"],
      estimatedMinutes: 35,
      sourceIds: ["src-ts-handbook", "src-ts-narrowing"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "Generics (`<T>`) parameterize functions, interfaces, and helper contracts over arbitrary types while preserving exact relationship between inputs and outputs (`<T, K extends keyof T>`), unlike `any` which destroys return type precision.",
        whyItMatters:
          "Reusable data utilities, typed REST wrappers, and React table components rely on constrained generics (`extends`, `keyof`, `Pick`, `Omit`, `Record`) so callers enjoy full autocomplete and compile-time key checks.",
        whereUsed:
          "Typed fetch clients (`fetchJson<User>()`), state containers, form mappers, and library APIs.",
        howItWorksInternally:
          "When invoking a generic function `pluck(obj, key)`, TypeScript infers type variables `T` and `K` from call arguments. Adding `K extends keyof T` restricts `key` exclusively to valid property names of `T`, and the return type `T[K]` preserves the exact property type rather than widening to `any`.",
        detailedExplanation:
          "Combine `interface` / `type` utilities (`Partial<T>`, `Readonly<T>`, `Pick<T, K>`, `Omit<T, K>`) cleanly instead of duplicating similar DTO interfaces. Remember structural typing means two interfaces with identical fields are assignable to one another; prefer `type` for unions/tuples/mapped compositions and `interface` for extensible object contracts.",
        syntaxAndTerminology: [
          "`<T, K extends keyof T>`: enforces `K` is strictly one of object `T`'s keys.",
          "`T[K]` indexed access type: yields the exact type of property `K` on `T`.",
          "`Readonly<T>` / `Pick<T, K>` / `Omit<T, K>`: mapped standard-library transformations.",
        ],
        stepByStepExamples: [
          {
            title: "Type-Safe Property Picker with `keyof`",
            code: `function pickFields<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Pick<T, K> {\n  const out = {} as Pick<T, K>;\n  for (const k of keys) {\n    if (Object.prototype.hasOwnProperty.call(obj, k)) out[k] = obj[k];\n  }\n  return out;\n}`,
            walkthrough: "Passing an invalid key triggers a compile-time error while preserving returned property types.",
            expectedOutput: `Typed subset object matching Pick<T, K>`,
          },
        ],
        visualDiagramAscii: `obj: User, keys: ["id", "role"] --(K extends keyof User)--> Return: Pick<User, "id" | "role">`,
        commonMistakes: [
          {
            mistake: "Returning `any` from helper utilities instead of parameterized `<T>`.",
            fix: "Capture input shape in `<T>` so callers retain strict downstream typing.",
          },
          {
            mistake: "Confusing `Pick<T, K>` (white-listing properties) with `Omit<T, K>` (black-listing properties).",
            fix: "Prefer `Pick` when projecting sensitive models for public/client DTOs so newly added secret columns never leak accidentally.",
          },
        ],
        industryApplications: [
          "Safe API response projection DTOs omitting internal fields.",
          "Reusable data-grid column sorters keyed with `keyof Row`.",
        ],
        interviewRelevance: [
          "`Pick` vs `Omit`, `keyof` generic constraints, and `interface` vs `type` trade-offs are standard TS questions.",
        ],
        connectionToPrevious: "Pairs structural narrowing from Lesson 1 with reusable type-level parameterization.",
      },
      hinglish: {
        whatIsIt:
          "Generics (`<T>`) reusable functions aur contracts ko types ke upar parameterize karte hain (`<T, K extends keyof T>`) taaki `any` lagaye bina input aur output ka type relation barkaraar rahe.",
        whyItMatters:
          "Typed API clients, DTO filters aur UI components mein generics autocomplete aur invalid key prevention dono dete hain.",
        whereUsed:
          "REST clients, reusable table helpers, aur DTO projections (`Pick`/`Omit`) mein.",
        howItWorksInternally:
          "`K extends keyof T` batata hai ki key `K` strictly `T` ke valid properties mein se hi ho sakti hai, aur return type `T[K]` exact field type preserve rakhta hai.",
        detailedExplanation:
          "Client DTO projections ke liye `Omit` ke bajaye `Pick<T, K>` prefer karein kyunki future mein object mein koi naya secret field add hone par `Pick` use leak hone se bachata hai.",
        syntaxAndTerminology: [
          "`keyof T`: object ke sabhi keys ka union.",
          "`Pick<T, K>` vs `Omit<T, K>`: allowlist vs denylist property selection.",
        ],
        stepByStepExamples: [
          {
            title: "Safe Key Projection Helper",
            code: `function pickFields<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Pick<T, K> {\n  const out = {} as Pick<T, K>;\n  for (const k of keys) if (k in obj) out[k] = obj[k];\n  return out;\n}`,
            walkthrough: "Wrong key pass karte hi compile check fail hota hai aur output typed milta hai.",
            expectedOutput: `Typed subset object`,
          },
        ],
        commonMistakes: [
          {
            mistake: "DTO sanitize karne ke liye `Omit<User, 'password'>` rakhna jisse naye secret columns leak ho sakte hain.",
            fix: "`Pick<User, 'id' | 'name'>` explicit allowlist use karein.",
          },
        ],
        industryApplications: ["API response sanitization aur generic table helpers."],
        interviewRelevance: ["Generics with `keyof`, `Pick`/`Omit` aur mapped utilities frequently puche jaate hain."],
        connectionToPrevious: "Lesson 1 ki narrowing rules ko reusable generic functions par generalize karta hai.",
      },
      exercises: [
        {
          id: "ts-v2-ex-group-generic",
          kind: "practical_lab",
          difficulty: "intermediate",
          promptEn:
            "Implement generic `indexByKey<T extends Record<string, unknown>>(items: readonly T[], keyField: keyof T): Record<string, T>` indexing objects whose `keyField` is a non-empty string.",
          promptHinglish:
            "TypeScript generic `indexByKey<T extends Record<string, unknown>>(items: readonly T[], keyField: keyof T)` likho jo non-empty string key wale items ko lookup object mein map kare.",
          starterCode: `function indexByKey<T extends Record<string, unknown>>(items: readonly T[], keyField: keyof T): Record<string, T> {\n  const map: Record<string, T> = {};\n  return map;\n}\n`,
          entryFunction: "indexByKey",
          language: "typescript",
          testCases: [
            { id: "ts-g1", input: 'users by id', args: [[{ id: "u1", name: "A" }, { id: "u2", name: "B" }], "id"], expected: { u1: { id: "u1", name: "A" }, u2: { id: "u2", name: "B" } }, isHidden: false },
            { id: "ts-g2", input: 'skip invalid/empty keys', args: [[{ id: "", name: "Bad" }, { id: 123, name: "Num" }, { id: "u3", name: "Ok" }], "id"], expected: { u3: { id: "u3", name: "Ok" } }, isHidden: true },
          ],
          explanationEn: "Read `const val = item[keyField];`, verify `typeof val === 'string' && val.length > 0`, then assign `map[val] = item`.",
          explanationHinglish: "`typeof val === 'string' && val.length > 0` guard se non-string ya empty keys ko skip karein.",
        },
        {
          id: "ts-v2-ex-mcq-2",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "Do TypeScript `interface` definitions automatically validate incoming HTTP `fetch()` JSON payloads at runtime?",
          promptHinglish: "Kya TypeScript `interface` definitions runtime par incoming HTTP `fetch()` JSON ko automatically validate karti hain?",
          options: [
            "Yes, `tsc` inserts runtime assertions for every interface",
            "Only inside generic functions",
            "No — interfaces are completely erased during compilation; runtime validation requires explicit checks",
            "Yes, whenever `strictNullChecks` is enabled",
          ],
          correctIndex: 2,
          explanationEn: "TypeScript performs static compile-time checking only; all interfaces and type aliases vanish in compiled JavaScript.",
          explanationHinglish: "TypeScript types compile time ke baad erase ho jaate hain; runtime par explicit validation zaroori hai.",
        },
        {
          id: "ts-v2-ex-mcq-3",
          kind: "assessment_mcq",
          difficulty: "advanced",
          promptEn: "Why is `Pick<User, 'id' | 'displayName'>` safer than `Omit<User, 'passwordHash'>` when shaping public API responses?",
          promptHinglish: "Public API DTO banate waqt `Omit<User, 'passwordHash'>` se behtar `Pick<User, 'id' | 'displayName'>` kyon hai?",
          options: [
            "`Omit` fails to compile on classes",
            "`Pick` runs faster at runtime",
            "`Pick` enforces an explicit allowlist so future sensitive fields (like `mfaSecret`) are never accidentally exposed",
            "`Pick` allows `any` properties",
          ],
          correctIndex: 2,
          explanationEn: "An explicit allowlist (`Pick`) fails closed against future internal fields added to `User`.",
          explanationHinglish: "Explicit allowlist (`Pick`) future mein add hone wale private fields ko galti se expose hone se rokta hai.",
        },
      ],
    },
  ],
  projects: [
    {
      id: "ts-v2-proj-validator",
      skillSlug: "typescript",
      title: "Type-Safe Discriminated Union Event Validator",
      difficulty: "intermediate",
      problemStatement:
        "Implement `parseEventBatch(rawItems: readonly unknown[])` in TypeScript returning `{ validCount: number; rejectedCount: number; validIds: string[] }`. Accept only objects where `id` is a non-empty string and `kind` is `'view' | 'submit' | 'complete'`.",
      acceptanceCriteria: [
        "Parameters typed strictly with `unknown` (zero `any` bypasses)",
        "Performs explicit runtime checks matching the union contract",
        "Accurately counts valid vs rejected payloads and preserves valid IDs",
      ],
      starterTemplate: `type ValidKind = "view" | "submit" | "complete";\nfunction isValidKind(k: unknown): k is ValidKind {\n  return k === "view" || k === "submit" || k === "complete";\n}\nfunction parseEventBatch(rawItems: readonly unknown[]): { validCount: number; rejectedCount: number; validIds: string[] } {\n  const validIds: string[] = [];\n  let rejectedCount = 0;\n  for (const item of rawItems) {\n    if (typeof item === "object" && item !== null && "id" in item && "kind" in item) {\n      const rec = item as { id: unknown; kind: unknown };\n      if (typeof rec.id === "string" && rec.id.length > 0 && isValidKind(rec.kind)) {\n        validIds.push(rec.id);\n        continue;\n      }\n    }\n    rejectedCount += 1;\n  }\n  return { validCount: validIds.length, rejectedCount, validIds };\n}\n`,
      rubric: [
        { id: "ts-r1", criterion: "Strict compile-time safety without `any`", maxPoints: 35, evidenceRequirement: "Uses `unknown` and user-defined type predicate `k is ValidKind`" },
        { id: "ts-r2", criterion: "Runtime payload validation parity", maxPoints: 35, evidenceRequirement: "Rejects null, missing keys, and unknown event kinds cleanly" },
        { id: "ts-r3", criterion: "Deterministic test suite verification", maxPoints: 30, evidenceRequirement: "Passes transpilation and public/hidden assertions" },
      ],
      verificationType: "code_tests",
      publicationStatus: "published",
    },
  ],
  finalAssessmentQuestionIds: ["ts-v2-ex-mcq-1", "ts-v2-ex-mcq-2", "ts-v2-ex-mcq-3"],
};
