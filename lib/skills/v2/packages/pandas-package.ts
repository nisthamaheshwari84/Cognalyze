/**
 * lib/skills/v2/packages/pandas-package.ts
 *
 * Production Batch 2 Curriculum Package: Pandas Tabular Analytics
 * Grounded in pandas-dev official User Guide (.loc/.iloc, Copy-on-Write, GroupBy, Merge).
 * Coding labs execute tabular DataFrame-logic transforms cleanly in python3 -I.
 */

import { FullSkillPackage } from "../types";
import { getSkillBySlug } from "../catalog";
import { getVerifiedSourcesForSkill } from "../source-registry";

const pandasSkill = getSkillBySlug("pandas")!;
const pandasSources = getVerifiedSourcesForSkill("pandas");

export const PANDAS_SKILL_PACKAGE: FullSkillPackage = {
  skill: pandasSkill,
  sources: pandasSources,
  lessons: [
    {
      id: "pd-v2-lesson-1",
      skillSlug: "pandas",
      moduleId: "pd-mod-1",
      moduleTitle: "Indexing Semantics (.loc vs .iloc) & Copy-on-Write",
      slug: "loc-iloc-and-clean-mutations",
      title: "Label vs Positional Indexing (`.loc` vs `.iloc`) & Stopping Chained Assignment Bugs",
      order: 1,
      practiceMode: "code_runner",
      prerequisites: ["python", "numpy"],
      estimatedMinutes: 25,
      sourceIds: ["src-pandas-indexing"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "Pandas builds labeled tabular structures (`Series`, `DataFrame`) where `.loc[row_label, col_label]` indexes strictly by explicit index labels (inclusive end slice!) while `.iloc[row_pos, col_pos]` indexes strictly by zero-based integer positions (exclusive end slice!).",
        whyItMatters:
          "Chained indexing (`df[df['status'] == 'paid']['amount'] = 0`) fails silently on a temporary copy (`SettingWithCopyWarning`), leaving production analytics columns uncleaned.",
        whereUsed:
          "Dataset cleaning, outlier clipping, missing value imputation, and feature engineering.",
        howItWorksInternally:
          "Integer index labels (`0, 1, 2` after `.dropna()` or `.sort_values()`) frequently diverge from positional offsets (`0, 1, 2`). Using bare `df[0:3]` vs `df.loc[0:3]` mixes exclusive positional slicing with inclusive label slicing. Writing `df.loc[mask, 'col'] = val` compiles into a single `__setitem__` operation directly on the underlying BlockManager/Copy-on-Write buffer rather than an ephemeral slice.",
        detailedExplanation:
          "Also watch Pandas `groupby` and `merge` null defaults carefully: `df.groupby('country')` silently drops `NaN` group keys unless you pass `dropna=False`, distorting missing-category audits. Similarly, `pd.merge` between tables with duplicate keys performs a Cartesian fanout multiplying total revenue—always validate primary-key uniqueness (`validate='many_to_one'`) in joins!",
        syntaxAndTerminology: [
          "`.loc[rows, cols]`: label-based, inclusive end slices, safe single-step conditional assignment.",
          "`.iloc[r_pos, c_pos]`: 0-based integer position, half-open `[start, stop)` slices.",
          "`dropna=False`: prevents `groupby` from dropping null buckets silently.",
        ],
        stepByStepExamples: [
          {
            title: "Safe Record Filtering & Missing Metric Imputation Pipeline",
            code: `# Equivalent Pandas: clean = df.dropna(subset=['country']).copy(); clean['amount'] = clean['amount'].fillna(median)\ndef impute_missing_amounts(rows, fallback=0.0):\n    valid_vals = sorted([float(r['amount']) for r in rows if isinstance(r.get('amount'), (int, float)) and not isinstance(r.get('amount'), bool)])\n    fill = valid_vals[len(valid_vals) // 2] if valid_vals else fallback\n    return [{**r, 'amount': float(r['amount']) if isinstance(r.get('amount'), (int, float)) and not isinstance(r.get('amount'), bool) else fill} for r in rows]`,
            walkthrough: "Computes column median cleanly without mutating the source records and fills missing numeric cells safely.",
            expectedOutput: "Clean list of rows with zero None/NaN amount fields.",
          },
        ],
        visualDiagramAscii: `df.loc[mask, 'col'] = new_val    --> Single __setitem__ (Safe!)\ndf[mask]['col'] = new_val        --> Chained Copy Warning (Silent Bug!)`,
        commonMistakes: [
          {
            mistake: "Using `df[df['x'] > 0]['y'] = 1` expecting `df` to update.",
            fix: "Always write `df.loc[df['x'] > 0, 'y'] = 1` (single `.loc` indexer).",
          },
        ],
        industryApplications: ["Clean tabular ETL pipelines and model training feature stores."],
        interviewRelevance: ["`.loc` vs `.iloc` slice inclusivity and `SettingWithCopyWarning` elimination."],
        connectionToPrevious: "Bridges NumPy vector masks and Python dict/list semantics into labeled DataFrames.",
      },
      hinglish: {
        whatIsIt:
          "Pandas labeled `Series` aur `DataFrame` deta hai jisme `.loc[label]` explicit labels par chalta hai (end label INCLUSIVE!) aur `.iloc[pos]` integer positions par (end position EXCLUSIVE!).",
        whyItMatters:
          "Chained indexing (`df[df['status'] == 'paid']['amt'] = 0`) temporary slice par chalti hai aur original `df` ko silently update hi nahi karti (`SettingWithCopyWarning`).",
        whereUsed:
          "CSV/Parquet data cleaning, missing value imputation aur analytics feature engineering mein.",
        howItWorksInternally:
          "`.dropna()` ya `.sort_values()` ke baad index labels integer position `0, 1, 2...` se match nahi karte! Single-step `df.loc[mask, 'col'] = val` ek hi `__setitem__` call mein cleanly buffer update karta hai.",
        detailedExplanation:
          "`groupby('country')` by default `NaN` keys ko drop kar deta hai—missing bucket track karne ke liye `dropna=False` pass karein. Joins (`pd.merge`) mein duplicate keys revenue double kar sakti hain, isliye `validate='many_to_one'` zaroor lagayein.",
        syntaxAndTerminology: [
          "`.loc[mask, col] = val`: safe conditional assignment.",
          "`dropna=False`: GroupBy mein NULL categories retain karta hai.",
        ],
        stepByStepExamples: [
          {
            title: "Immutable Missing Amount Median Imputation",
            code: `# Fill None amounts with median cleanly without mutating caller rows`,
            walkthrough: "Median compute karke nayi cleaned rows return hoti hain.",
            expectedOutput: "Imputed table with zero nulls.",
          },
        ],
        commonMistakes: [
          {
            mistake: "`df.loc[0:2]` ko 2 rows samajhna (`0` aur `1`).",
            fix: "Labels `0, 1, 2` hone par `.loc[0:2]` 3 rows (inclusive) deta hai!",
          },
        ],
        industryApplications: ["Financial datasets aur ML training splits clean karna."],
        interviewRelevance: ["`.loc` vs `.iloc`, SettingWithCopyWarning aur merge explosion checks."],
        connectionToPrevious: "Lesson 2 ke GroupBy aggregations aur Left Joins ko clean karta hai.",
      },
      exercises: [
        {
          id: "pd-v2-ex-clean",
          kind: "guided_coding",
          difficulty: "guided",
          promptEn:
            "Implement `clean_and_normalize_records(rows: list[dict]) -> list[dict]` replacing `None`/missing `category` with `'unknown'` and converting numeric `amount` to float while dropping rows where `amount` is negative or non-numeric (`bool`/string).",
          promptHinglish:
            "`clean_and_normalize_records(rows)` likho jo missing `category` ko `'unknown'` set kare, valid `amount` ko float banaye, aur negative/non-numeric rows drop kare.",
          starterCode: `def clean_and_normalize_records(rows: list) -> list:\n    # Return cleaned rows preserving valid entries\n    pass\n`,
          entryFunction: "clean_and_normalize_records",
          language: "python",
          testCases: [
            {
              id: "pdt1",
              input: "[{'category': None, 'amount': 40}, {'category': 'saas', 'amount': -5}]",
              args: [[{ category: null, amount: 40 }, { category: "saas", amount: -5 }]],
              expected: [{ category: "unknown", amount: 40.0 }],
              isHidden: false,
            },
            {
              id: "pdt2",
              input: "[{'category': 'ops', 'amount': True}, {'category': 'ops', 'amount': 12.5}]",
              args: [[{ category: "ops", amount: true }, { category: "ops", amount: 12.5 }]],
              expected: [{ category: "ops", amount: 12.5 }],
              isHidden: true,
            },
          ],
          explanationEn: "Check `isinstance(amt, (int, float)) and not isinstance(amt, bool) and amt >= 0`; normalize category via `(r.get('category') or 'unknown').strip().lower()`.",
          explanationHinglish: "`not isinstance(amt, bool) and amt >= 0` check karke valid float entries ko clean dict mein return karein.",
        },
        {
          id: "pd-v2-ex-mcq-1",
          kind: "assessment_mcq",
          difficulty: "beginner",
          promptEn: "Given `df` with default integer index `[0, 1, 2, 3, 4]`, how many rows do `df.loc[1:3]` vs `df.iloc[1:3]` return?",
          promptHinglish: "Default index `[0, 1, 2, 3, 4]` wale DataFrame par `df.loc[1:3]` aur `df.iloc[1:3]` kitni rows return karenge?",
          options: [
            "Both return 2 rows",
            "`.loc[1:3]` returns 3 rows (labels 1, 2, 3 inclusive); `.iloc[1:3]` returns 2 rows (positions 1, 2 exclusive)",
            "`.loc[1:3]` returns 2 rows; `.iloc[1:3]` returns 3 rows",
            "Both return 3 rows",
          ],
          correctIndex: 1,
          explanationEn: "`.loc` slices include BOTH endpoints `[start, stop]` by label, while `.iloc` slices follow Python positional convention `[start, stop)`.",
          explanationHinglish: "`.loc` label slicing mein end inclusive hota hai (3 rows), jabki `.iloc` positional slicing mein end exclusive hota hai (2 rows).",
        },
      ],
    },
    {
      id: "pd-v2-lesson-2",
      skillSlug: "pandas",
      moduleId: "pd-mod-2",
      moduleTitle: "GroupBy Split-Apply-Combine & Join Cardinality Audits",
      slug: "groupby-and-merge-cardinality",
      title: "GroupBy Named Aggregations, transform() Broadcast & Preventing Merge Fanouts",
      order: 2,
      practiceMode: "code_runner",
      prerequisites: ["loc-iloc-and-clean-mutations"],
      estimatedMinutes: 30,
      sourceIds: ["src-pandas-groupby", "src-pandas-indexing"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "Pandas `groupby` splits a DataFrame into key partitions, applies vector aggregations (`.agg`) or row-aligned computations (`.transform`), and combines results—while `merge` joins relational tables with explicit cardinality validation.",
        whyItMatters:
          "Joining a `users` revenue table with a non-unique `sessions` table silently duplicates user revenue (`N x M` fanout), inflating executive KPIs without raising an error unless `validate=` is passed.",
        whereUsed:
          "Cohort summary tables, z-scoring within categories (`transform`), and multi-table customer 360 views.",
        howItWorksInternally:
          "`.agg(...)` reduces each group partition to one summary row per key. By contrast, `.transform(fn)` evaluates per group and aligns the output back onto the original row index (`len == len(df)`), ideal for adding `dept_mean` or group percentages directly alongside detail rows. Calling `pd.merge(..., how='left', validate='many_to_one')` checks right-side key uniqueness in O(n) and throws `MergeError` immediately if duplicates would corrupt totals.",
        detailedExplanation:
          "Whenever combining two transactional tables in analytics code, first deduplicate or pre-aggregate the right-hand table to one row per join key (`1:1` or `many:1`) before merging. This matches production SQL CTE discipline directly inside Python data pipelines.",
        syntaxAndTerminology: [
          "`.agg(total=('amt', 'sum'), count=('amt', 'count'))`: named flat output columns.",
          "`.transform('sum')`: keeps original row count for share-of-total ratios.",
          "`pd.merge(..., validate='many_to_one')`: fails loudly on accidental fanout keys.",
        ],
        stepByStepExamples: [
          {
            title: "Pre-Aggregated Safe Left Join Without Fanout",
            code: `def left_join_totals(users, orders):\n    spend_by_user = {}\n    for o in orders:\n        if o.get('status') == 'completed':\n            uid = o['user_id']\n            spend_by_user[uid] = spend_by_user.get(uid, 0) + o['amount_cents']\n    return [{**u, 'total_cents': spend_by_user.get(u['user_id'], 0)} for u in users]`,
            walkthrough: "Collapses `orders` to one row per `user_id` before joining `users`, guaranteeing 1:1 row conservation.",
            expectedOutput: "Exact 1 row per user with total_cents filled cleanly.",
          },
        ],
        commonMistakes: [
          {
            mistake: "Expecting `df.groupby('region')['rev'].sum()` to match `.transform('sum')` length.",
            fix: "Use `.agg()` for reduced group summaries and `.transform()` when keeping detail row shape.",
          },
        ],
        industryApplications: ["Cohort analytics, churn feature tables, and revenue attribution pipelines."],
        interviewRelevance: ["`.agg()` vs `.transform()`, `dropna=False`, and detecting join explosion bugs."],
        connectionToPrevious: "Applies clean indexing from Lesson 1 alongside SQL-like relational join safety.",
      },
      hinglish: {
        whatIsIt:
          "Pandas `groupby` data ko partitions mein baant kar `.agg()` (group summary) ya `.transform()` (original row count preserve) chalata hai, aur `merge` tables ko cardinality check ke saath join karta hai.",
        whyItMatters:
          "Duplicate join keys wale table ke saath bina check kiye `pd.merge()` karne par rows multiply (fanout) ho jati hain aur total revenue 2x-5x galat dikhne lagta hai.",
        whereUsed:
          "Group-relative normalization, customer 360 views aur BI ETL pipelines mein.",
        howItWorksInternally:
          "`.agg()` har group ko ek summary row mein collapse karta hai, jabki `.transform()` computed group value ko wapas har original detail row ke index par align kar deta hai (percentage of group nikalne ke liye best!). `validate='many_to_one'` duplicate right keys par turant `MergeError` deta hai.",
        detailedExplanation:
          "Do transactional tables ko join karne se pehle hamesha right-hand table ko join key par aggregate ya deduplicate kar lein taaki row count conserve rahe.",
        syntaxAndTerminology: [
          "`.transform()`: row-aligned group statistic.",
          "`validate='many_to_one'`: merge explosion rokne ka guard.",
        ],
        stepByStepExamples: [
          {
            title: "Safe Pre-Aggregated Join",
            code: `# Collapse orders per user_id first so user rows never duplicate on join`,
            walkthrough: "Left table ki har user row strictly 1 baar preserve rehti hai.",
            expectedOutput: "Exact user rows with summed spend.",
          },
        ],
        commonMistakes: [
          {
            mistake: "`groupby` mein `NaN` categories ko track kiye bina total compare karna.",
            fix: "`dropna=False` pass karein.",
          },
        ],
        industryApplications: ["Cohort tables aur multi-source tabular feature joins."],
        interviewRelevance: ["`agg` vs `transform` aur join cardinality verification."],
        connectionToPrevious: "Lesson 1 aur SQL join semantics ko Pandas workflows se jodta hai.",
      },
      exercises: [
        {
          id: "pd-v2-ex-groupby",
          kind: "practical_lab",
          difficulty: "independent",
          promptEn:
            "Implement `groupby_category_summary(rows: list[dict]) -> dict[str, dict]` grouping by `category` (using `'unknown'` if `None`/blank) and returning `{category: {'count': int, 'sum': float, 'pct_of_total': float}}` with `sum` & `pct_of_total` rounded to 2 decimal places.",
          promptHinglish:
            "`groupby_category_summary(rows)` implement karein jo har `category` (`None`/blank par `'unknown'`) ke liye `count`, `sum` aur `pct_of_total` (2 decimal rounded) compute kare.",
          starterCode: `def groupby_category_summary(rows: list) -> dict:\n    # Return {category: {"count": n, "sum": total, "pct_of_total": pct}}\n    pass\n`,
          entryFunction: "groupby_category_summary",
          language: "python",
          testCases: [
            {
              id: "pdt3",
              input: "[{'category':'A','amount':75},{'category':'B','amount':25},{'category':None,'amount':0}]",
              args: [[{ category: "A", amount: 75 }, { category: "B", amount: 25 }, { category: null, amount: 0 }]],
              expected: {
                A: { count: 1, sum: 75.0, pct_of_total: 75.0 },
                B: { count: 1, sum: 25.0, pct_of_total: 25.0 },
                unknown: { count: 1, sum: 0.0, pct_of_total: 0.0 },
              },
              isHidden: false,
            },
            {
              id: "pdt4",
              input: "empty rows",
              args: [[]],
              expected: {},
              isHidden: true,
            },
          ],
          explanationEn: "Aggregate counts and sums per normalized key first (keeping None keys as 'unknown'), then divide each category sum by grand total.",
          explanationHinglish: "Missing category ko `'unknown'` bana kar count/sum nikalein aur grand total se share percentage compute karein.",
        },
        {
          id: "pd-v2-ex-mcq-2",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "How does `df.groupby('dept')['salary'].transform('mean')` differ from `df.groupby('dept')['salary'].mean()`?",
          promptHinglish: "`df.groupby('dept')['salary'].transform('mean')` aur `.mean()` mein kya farak hai?",
          options: [
            "`.transform('mean')` returns a Series with the SAME length/index as `df` so you can compute `salary - dept_mean` row-by-row",
            "`.transform('mean')` drops duplicate departments automatically",
            "They produce identical objects",
            "`.transform` converts floats into strings",
          ],
          correctIndex: 0,
          explanationEn: "`.mean()` returns one aggregated row per department, whereas `.transform('mean')` broadcasts each department's mean back to all matching rows of `df`.",
          explanationHinglish: "`.mean()` har department ke liye 1 row deta hai, jabki `.transform('mean')` har original row par uske department ka mean align karke deta hai.",
        },
        {
          id: "pd-v2-ex-mcq-3",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "Which `pd.merge` parameter immediately raises a `MergeError` if a lookup dimension table unexpectedly contains duplicate join keys?",
          promptHinglish: "Agar lookup table mein galti se duplicate join keys aa jayein toh `pd.merge` mein kaunsa parameter turant `MergeError` raise karta hai?",
          options: [
            "`copy=False`",
            "`sort=True`",
            "`validate='many_to_one'`",
            "`suffixes=('_l', '_r')`",
          ],
          correctIndex: 2,
          explanationEn: "`validate='many_to_one'` enforces right-side key uniqueness before joining, catching silent fanout inflation before bad KPIs ship.",
          explanationHinglish: "`validate='many_to_one'` right table mein unique key verify karta hai taaki fanout row explosion na ho.",
        },
      ],
    },
  ],
  projects: [
    {
      id: "proj-pandas-churn-prep",
      skillSlug: "pandas",
      title: "Customer Revenue & Order Join Reconciliation Engine",
      difficulty: "intermediate",
      problemStatement:
        "Implement `build_customer_revenue_table(users: list[dict], orders: list[dict]) -> list[dict]` that deduplicates/validates `users` by `user_id`, aggregates only `completed` orders with non-negative numeric amounts, performs a fanout-free left join preserving every user, and returns sorted records `{user_id, country, completed_orders, total_spend}` ordered by `total_spend DESC, user_id ASC`.",
      acceptanceCriteria: [
        "Preserve all unique users (including users with 0 completed orders) with `completed_orders: 0, total_spend: 0.0`.",
        "Ignore cancelled/refunded/invalid orders without crashing.",
        "Prevent join duplication if a `user_id` appears twice in `users`.",
      ],
      starterTemplate: `def build_customer_revenue_table(users: list, orders: list) -> list:\n    # Safe deduplicated user table left-joined with pre-aggregated completed orders\n    pass\n`,
      verificationType: "code_tests",
      automatedChecks: [
        { id: "pchk-status", label: "Filters completed orders strictly", patternOrExpectation: "completed" },
        { id: "pchk-sort", label: "Sorts deterministically", patternOrExpectation: "sort" },
      ],
      publicationStatus: "published",
      rubric: [
        { id: "pr1", criterion: "Zero-Fanout Join Parity", maxPoints: 45, evidenceRequirement: "One output row per unique user_id with zero duplicate inflation." },
        { id: "pr2", criterion: "Zero-Order User Preservation", maxPoints: 30, evidenceRequirement: "Users with 0 completed orders appear cleanly with 0.0 spend." },
        { id: "pr3", criterion: "Dirty Record Resilience", maxPoints: 25, evidenceRequirement: "Skips cancelled/boolean/negative order rows cleanly." },
      ],
    },
  ],
  finalAssessmentQuestionIds: ["pd-v2-ex-mcq-1", "pd-v2-ex-mcq-2", "pd-v2-ex-mcq-3"],
};
