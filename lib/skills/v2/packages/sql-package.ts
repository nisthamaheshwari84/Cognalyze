/**
 * lib/skills/v2/packages/sql-package.ts
 *
 * Production Batch 2 Curriculum Package: SQL & Analytical Querying
 * Grounded in PostgreSQL & SQLite official specifications; executes live
 * queries against `ecommerce_analytics` inside in-memory SQLite.
 */

import { FullSkillPackage } from "../types";
import { getSkillBySlug } from "../catalog";
import { getVerifiedSourcesForSkill } from "../source-registry";
import { SQL_ASSESSMENTS, SQL_DIAGNOSTIC_ASSESSMENT } from "./sql-assessments";

const sqlSkill = getSkillBySlug("sql")!;
const sqlSources = getVerifiedSourcesForSkill("sql");

export const SQL_SKILL_PACKAGE: FullSkillPackage = {
  skill: sqlSkill,
  sources: sqlSources,
  curriculumHierarchy: [
    {
      id: "sql-mod-0",
      levelNumber: 0,
      levelTitle: "Level 0: Entry Diagnostic",
      title: "Baseline SQL Joins, Aggregates & Index Check",
      objective: "Evaluate existing SQL fluency with LEFT JOIN predicates, HAVING vs WHERE, DENSE_RANK, and B-Tree indexing.",
      prerequisiteModuleIds: [],
      topics: [{ id: "sql-top-0", slug: "sql-diagnostic", title: "Entry Competency Probe", subtopics: ["LEFT JOIN ON vs WHERE", "HAVING Filter", "DENSE_RANK", "Composite Indexes & ACID"] }],
      moduleAssessmentId: "sql-assess-diagnostic-l0",
    },
    {
      id: "sql-mod-1",
      levelNumber: 1,
      levelTitle: "Level 1: Relational Foundations & Joins",
      title: "Module 1: Logical Execution Order, Joins & NULLs",
      objective: "Query relational tables accurately using execution pipeline order, LEFT JOIN semantics, and COALESCE.",
      prerequisiteModuleIds: [],
      topics: [{ id: "sql-top-1", slug: "execution-order-and-joins", title: "1.1 Logical Order, LEFT JOIN & NULLs", subtopics: ["FROM->WHERE->GROUP->SELECT", "LEFT JOIN ON vs WHERE", "IS NULL 3-valued logic", "COUNT(*) vs COUNT(col)"], lessonSlug: "execution-order-and-joins" }],
      checkpointAssessmentId: "sql-chk-m1",
    },
    {
      id: "sql-mod-2",
      levelNumber: 2,
      levelTitle: "Level 2: Analytical SQL & Windowing",
      title: "Module 2: CTEs & Window Functions",
      objective: "Write single-pass analytical reports with WITH CTEs, DENSE_RANK, LAG, and rolling sums.",
      prerequisiteModuleIds: ["sql-mod-1"],
      topics: [{ id: "sql-top-2", slug: "ctes-and-window-functions", title: "2.1 CTEs, DENSE_RANK & Running Totals", subtopics: ["PARTITION BY vs GROUP BY", "ROW_NUMBER/RANK/DENSE_RANK", "Rolling SUM() OVER", "CTE filtering pattern"], lessonSlug: "ctes-and-window-functions" }],
      checkpointAssessmentId: "sql-chk-m1",
    },
    {
      id: "sql-mod-3",
      levelNumber: 3,
      levelTitle: "Level 3: Performance & Query Optimization",
      title: "Module 3: B-Tree Indexes, SARGability & EXPLAIN",
      objective: "Design composite indexes, write index-friendly predicates, and eliminate N+1 query loops.",
      prerequisiteModuleIds: ["sql-mod-2"],
      topics: [{ id: "sql-top-3", slug: "indexing-and-query-plans", title: "3.1 B-Tree Indexing, EXPLAIN & SARGability", subtopics: ["Composite equality-then-range order", "Non-SARGable function trap", "EXPLAIN query plans", "N+1 JOIN batching"], lessonSlug: "indexing-and-query-plans" }],
      moduleAssessmentId: "sql-mod-assess-windows",
    },
    {
      id: "sql-mod-4",
      levelNumber: 4,
      levelTitle: "Level 4: Integrity, Concurrency & Placement",
      title: "Module 4: ACID Transactions, Schema 3NF & Placement",
      objective: "Prevent race double-spends with atomic conditional updates, normalization, and parameterized SQL.",
      prerequisiteModuleIds: ["sql-mod-3"],
      topics: [{ id: "sql-top-4", slug: "transactions-acid-and-normalization", title: "4.1 Transactions, Locks, 3NF & Security", subtopics: ["ACID Atomicity & CHECK bounds", "Conditional UPDATE race guard", "1NF/2NF/3NF anomalies", "Parameterized Injection defense"], lessonSlug: "transactions-acid-and-normalization" }],
      moduleAssessmentId: "sql-assess-final",
    },
  ],
  diagnosticAssessment: SQL_DIAGNOSTIC_ASSESSMENT,
  assessments: SQL_ASSESSMENTS,
  placementOverlayModuleIds: ["sql-mod-1", "sql-mod-2", "sql-mod-3", "sql-mod-4"],
  lessons: [
    {
      id: "sql-v2-lesson-1",
      skillSlug: "sql",
      moduleId: "sql-mod-1",
      moduleTitle: "Logical Execution Order, Joins & NULL Semantics",
      slug: "execution-order-and-joins",
      title: "SQL Logical Execution Order, LEFT JOIN Filters & Aggregate Integrity",
      order: 1,
      practiceMode: "sql_lab",
      prerequisites: [],
      estimatedMinutes: 25,
      sourceIds: ["src-sql-postgresql", "src-sql-sqlite"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "SQL is a declarative relational language evaluated in a strict logical pipeline (`FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> WINDOW -> SELECT -> ORDER BY -> LIMIT`) regardless of how `SELECT` appears first syntactically.",
        whyItMatters:
          "Putting right-table conditions inside `WHERE` turns a `LEFT JOIN` silently into an `INNER JOIN`, dropping unmatched users (`user 106` with zero orders) and corrupting retention metrics.",
        whereUsed:
          "Revenue rollups, cohort retention reporting, fraud transaction audits, and API backend analytics.",
        howItWorksInternally:
          "The query planner constructs join pairs first, filters row-level predicates in `WHERE`, forms groups in `GROUP BY` (collapsing NULLs into one group unless excluded), filters groups in `HAVING`, evaluates window functions over surviving rows, and only then aliases columns in `SELECT`. Note that `AVG(col)` ignores `NULL` rows, while `COUNT(*)` counts every row and `COUNT(col)` excludes `NULL`s.",
        detailedExplanation:
          "When writing analytical queries on `users` and `orders`, always distinguish filtering an attribute of the order (e.g., `o.status = 'completed'`) before vs after grouping: for a `LEFT JOIN users u LEFT JOIN orders o ON u.user_id = o.user_id AND o.status = 'completed'`, placing `o.status = 'completed'` inside `ON` keeps every user in the result with `0` completed revenue, whereas placing `WHERE o.status = 'completed'` discards zero-order customers entirely.",
        syntaxAndTerminology: [
          "`COALESCE(SUM(o.amount_cents), 0)`: converts unmatched LEFT JOIN NULL sums cleanly to `0`.",
          "`WHERE` filters pre-group rows; `HAVING` filters aggregated group rows.",
          "`COUNT(*)` vs `COUNT(col)`: `COUNT(col)` skips NULL values.",
        ],
        syntaxCallouts: [
          { token: "LEFT JOIN ... ON", label: "Keeps unmatched left rows", tone: "purple" },
          { token: "WHERE", label: "Filters before grouping", tone: "blue" },
          { token: "COALESCE(x, 0)", label: "Safe NULL -> 0 fallback", tone: "emerald" },
        ],
        flowchartSteps: [
          { id: "sq1-1", label: "1. FROM & JOIN (Pair Tables)", type: "start" },
          { id: "sq1-2", label: "2. WHERE (Row Filter) -> 3. GROUP BY -> HAVING", type: "process" },
          { id: "sq1-3", label: "4. WINDOW -> SELECT -> ORDER BY -> LIMIT", type: "end" },
        ],
        revisionNotes: {
          keyDefinitions: [
            { term: "Logical Pipeline", definition: "`FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> WINDOW -> SELECT -> ORDER BY -> LIMIT`." },
            { term: "`LEFT JOIN` ON vs WHERE", definition: "Right-table predicates inside `WHERE` discard unmatched NULL rows silently." },
          ],
          syntaxReference: ["`COALESCE(SUM(col), 0)`", "`IS NULL` / `IS NOT NULL`"],
          interviewBullets: ["Explain why `WHERE` drops zero-order users after `LEFT JOIN`", "`COUNT(*)` vs `COUNT(col)`"],
        },
        stepByStepExamples: [
          {
            title: "Preserve Zero-Order Users with LEFT JOIN + ON Predicate",
            code: `SELECT u.user_id, u.country, COUNT(o.order_id) AS completed_orders, COALESCE(SUM(o.amount_cents), 0) AS revenue_cents\nFROM users u\nLEFT JOIN orders o\n  ON u.user_id = o.user_id AND o.status = 'completed'\nGROUP BY u.user_id, u.country\nORDER BY revenue_cents DESC, u.user_id ASC;`,
            walkthrough:
              "Moving `o.status = 'completed'` into the `ON` clause keeps users 106 and 109 with `0` completed revenue.",
            expectedOutput: "10 rows including user_id 106 & 109 with revenue_cents = 0.",
          },
        ],
        visualDiagramAscii: `1. FROM users u -> 2. LEFT JOIN orders o ON (...) -> 3. WHERE -> 4. GROUP BY -> 5. HAVING -> 6. SELECT -> 7. ORDER BY`,
        commonMistakes: [
          {
            mistake: "Filtering right-side nullable columns in `WHERE` after a `LEFT JOIN`.",
            fix: "Move right-table match filters inside the `LEFT JOIN ... ON` condition.",
          },
          {
            mistake: "Expecting `NULL = NULL` to evaluate true in SQL predicates.",
            fix: "Always test nulls with `IS NULL` / `IS NOT NULL` (three-valued logic).",
          },
        ],
        industryApplications: ["SaaS billing reconciliation and active-vs-dormant customer segmentation."],
        interviewRelevance: ["SQL technical screens heavily test `LEFT JOIN` filter placement and `WHERE` vs `HAVING`."],
        connectionToPrevious: "Foundational relational model backing Window Functions and CTEs.",
      },
      hinglish: {
        whatIsIt:
          "SQL syntactic order (`SELECT` upar) se alag ek strict logical execution pipeline follow karta hai: `FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> WINDOW -> SELECT -> ORDER BY`.",
        whyItMatters:
          "`LEFT JOIN` ke baad right table ka filter `WHERE` mein dalne se unmatched rows (jaise bina order wale users) gayab ho jaati hain aur `LEFT JOIN` silently `INNER JOIN` ban jata hai.",
        whereUsed:
          "Revenue reports, churn cohorts, aur customer conversion funnels mein.",
        howItWorksInternally:
          "Engine pehle `FROM/JOIN` par rows jorta hai, phir `WHERE` lagata hai, phir `GROUP BY` aur `HAVING` chalata hai, aur `SELECT` aliases sabse baad mein assign hote hain. `AVG(col)` aur `COUNT(col)` `NULL` values ko skip karte hain jabki `COUNT(*)` sab rows ginta hai.",
        detailedExplanation:
          "Agar aap chahte hain ki zero completed orders wale customers (jaise `user_id 106` aur `109`) report mein `0` ke saath dikhein, toh `o.status = 'completed'` ko `WHERE` ke bajaye `LEFT JOIN orders o ON u.user_id = o.user_id AND o.status = 'completed'` mein likhein aur `COALESCE(SUM(...), 0)` lagayein.",
        syntaxAndTerminology: [
          "`COALESCE(x, 0)`: `NULL` sum ko safely `0` banata hai.",
          "`WHERE` group banne se pehle chalta hai; `HAVING` group banne ke baad.",
        ],
        stepByStepExamples: [
          {
            title: "LEFT JOIN Safe Customer Revenue Query",
            code: `SELECT u.user_id, COUNT(o.order_id) AS completed_orders, COALESCE(SUM(o.amount_cents), 0) AS revenue_cents\nFROM users u\nLEFT JOIN orders o ON u.user_id = o.user_id AND o.status = 'completed'\nGROUP BY u.user_id ORDER BY revenue_cents DESC;`,
            walkthrough: "Har user dikhta hai chahe uska koi completed order ho ya na ho.",
            expectedOutput: "All 10 users with exact integer revenue totals.",
          },
        ],
        commonMistakes: [
          {
            mistake: "Column alias jo `SELECT` mein banaya gaya use `WHERE` mein use karna.",
            fix: "Alias `WHERE` mein available nahi hota; poori expression likhein ya CTE use karein.",
          },
        ],
        industryApplications: ["Revenue attribution aur unengaged user cohorts nikalna."],
        interviewRelevance: ["Data Analyst & Backend SQL interviews mein `LEFT JOIN` + `NULL` checks classic traps hain."],
        connectionToPrevious: "Lesson 2 ke CTEs aur Window Functions isi execution order par chalte hain.",
        revisionNotes: {
          keyDefinitions: [
            { term: "Logical Order", definition: "`FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY`." },
          ],
          syntaxReference: ["`COALESCE(x, 0)`", "`LEFT JOIN ... ON`"],
          interviewBullets: ["`LEFT JOIN` predicate placement & `NULL` checks."],
        },
      },
      exercises: [
        {
          id: "sql-v2-ex-country-rev",
          kind: "guided_coding",
          difficulty: "guided",
          promptEn:
            "On `ecommerce_analytics` (`users`, `orders`), write a SQL query returning `country`, `completed_count` (count of completed orders), and `total_cents` (sum of `amount_cents`) per country for `status = 'completed'`, ordered by `total_cents DESC`.",
          promptHinglish:
            "`ecommerce_analytics` (`users`, `orders`) par query likho jo har country ke completed orders ka count (`completed_count`) aur total revenue (`total_cents`) `total_cents DESC` order mein return kare.",
          starterCode: `SELECT u.country,\n       COUNT(o.order_id) AS completed_count,\n       SUM(o.amount_cents) AS total_cents\nFROM users u\nJOIN orders o ON u.user_id = o.user_id\nWHERE o.status = 'completed'\nGROUP BY u.country\nORDER BY total_cents DESC;`,
          entryFunction: "ecommerce_analytics",
          language: "sql",
          testCases: [
            {
              id: "sqlt1",
              input: "Dataset: ecommerce_analytics",
              args: [
                "SELECT u.country, COUNT(o.order_id) AS completed_count, SUM(o.amount_cents) AS total_cents FROM users u JOIN orders o ON u.user_id = o.user_id WHERE o.status = 'completed' GROUP BY u.country ORDER BY total_cents DESC;",
              ],
              expected: "exact_sql_match",
              isHidden: false,
            },
          ],
          explanationEn: "Inner joining `users` and `orders` with `WHERE o.status = 'completed'` excludes cancelled order 1013 cleanly.",
          explanationHinglish: "`WHERE o.status = 'completed'` lagane se cancelled order (1013) accurately exclude hota hai.",
        },
        {
          id: "sql-v2-ex-mcq-1",
          kind: "assessment_mcq",
          difficulty: "beginner",
          promptEn: "In SQL logical execution order, why cannot you reference a column alias defined in `SELECT` inside the `WHERE` clause?",
          promptHinglish: "SQL mein `SELECT` mein banaya gaya column alias `WHERE` clause mein kyon nahi chal pata?",
          options: [
            "`WHERE` always runs after `ORDER BY`",
            "SQL executes `FROM/JOIN` and `WHERE` before evaluating `SELECT` aliases",
            "SQL prohibits aliases whenever a `JOIN` exists",
            "Aliases are only accessible inside `PRIMARY KEY` constraints",
          ],
          correctIndex: 1,
          explanationEn: "The database evaluates `FROM` -> `WHERE` -> `GROUP BY` -> `HAVING` -> `SELECT`, so `SELECT` expressions do not exist yet during `WHERE`.",
          explanationHinglish: "Engine `WHERE` ko `SELECT` se pehle chalata hai, isliye us waqt `SELECT` aliases exist hi nahi karte.",
        },
      ],
    },
    {
      id: "sql-v2-lesson-2",
      skillSlug: "sql",
      moduleId: "sql-mod-2",
      moduleTitle: "CTEs & Window Functions (DENSE_RANK, LAG, Running Totals)",
      slug: "ctes-and-window-functions",
      title: "Window Functions (`PARTITION BY`, `DENSE_RANK`) & Multi-Stage CTEs",
      order: 2,
      practiceMode: "sql_lab",
      prerequisites: ["execution-order-and-joins"],
      estimatedMinutes: 30,
      sourceIds: ["src-sql-sqlite", "src-sql-postgresql"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "Window functions compute values across a partition of rows related to the current row (`OVER (PARTITION BY ... ORDER BY ...)`) WITHOUT collapsing rows the way `GROUP BY` does.",
        whyItMatters:
          "Computing Top-N per country, cumulative revenue curves, and day-over-day `LAG()` deltas in a single query removes expensive self-joins and brittle application loops.",
        whereUsed:
          "Leaderboards, customer order sequence numbering, running LTV totals, and Top-K per category reports.",
        howItWorksInternally:
          "After `WHERE` and `GROUP BY`, SQL partitions surviving rows into independent buckets (`PARTITION BY col`), sorts each partition by `ORDER BY`, and evaluates ranking (`ROW_NUMBER`, `RANK`, `DENSE_RANK`) or rolling frames (`ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`). Filtering by a window rank requires wrapping the query inside a CTE or subquery because window functions evaluate after `WHERE`.",
        detailedExplanation:
          "`ROW_NUMBER()` assigns unique ties (`1, 2, 3`); `RANK()` leaves gaps after ties (`1, 1, 3`); `DENSE_RANK()` keeps consecutive ranks (`1, 1, 2`)—essential for 'second highest salary per department' problems. Notice also that `SUM(x) OVER (PARTITION BY p ORDER BY dt)` defaults to `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, which aggregates equal timestamps together unless you specify `ROWS BETWEEN`.",
        syntaxAndTerminology: [
          "`DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC)`: ties share rank without gaps.",
          "`CTE`: `WITH ranked AS (...) SELECT * FROM ranked WHERE rnk <= 2` filters window results cleanly.",
        ],
        stepByStepExamples: [
          {
            title: "Per-User Cumulative Completed Spend via CTE + Window Sum",
            code: `WITH completed AS (\n  SELECT order_id, user_id, order_date, amount_cents\n  FROM orders\n  WHERE status = 'completed'\n)\nSELECT order_id, user_id, order_date, amount_cents,\n       SUM(amount_cents) OVER (PARTITION BY user_id ORDER BY order_date, order_id) AS cumulative_cents\nFROM completed\nORDER BY user_id ASC, order_date ASC;`,
            walkthrough: "First CTE isolates completed orders, then `SUM(...) OVER` accumulates spend per customer chronologically.",
            expectedOutput: "Cumulative running total per user_id across each completed order.",
          },
        ],
        commonMistakes: [
          {
            mistake: "Writing `WHERE ROW_NUMBER() OVER (...) = 1` directly inside the same query.",
            fix: "Wrap the window computation inside a `WITH cte AS (...)` block and filter `cte` in the outer `WHERE`.",
          },
        ],
        industryApplications: ["Financial running ledger balances and Top-N product rankings."],
        interviewRelevance: ["90% of analytics/data SQL interviews ask `ROW_NUMBER` vs `RANK` vs `DENSE_RANK` + Top-N per group."],
        connectionToPrevious: "Combines execution order from Lesson 1 with CTE modularization.",
        flowchartSteps: [
          { id: "sq2-1", label: "Scan Surviving Rows after WHERE/GROUP BY", type: "start" },
          { id: "sq2-2", label: "Split into `PARTITION BY` Buckets & Sort", type: "process" },
          { id: "sq2-3", label: "Assign `DENSE_RANK` / `SUM OVER` without Row Collapse", type: "end" },
        ],
        revisionNotes: {
          keyDefinitions: [
            { term: "`DENSE_RANK()`", definition: "Assigns consecutive integer ranks (`1, 1, 2`) without skipping after ties." },
            { term: "CTE Wrapper", definition: "`WITH ranked AS (...)` lets you filter window results cleanly in outer `WHERE`." },
          ],
          syntaxReference: ["`WITH cte AS (...)`", "`DENSE_RANK() OVER (PARTITION BY col ORDER BY metric DESC)`"],
          interviewBullets: ["Compare `ROW_NUMBER`, `RANK`, and `DENSE_RANK`", "Top-N per group via CTE"],
        },
      },
      hinglish: {
        whatIsIt:
          "Window functions (`OVER (PARTITION BY ... ORDER BY ...)`) `GROUP BY` ki tarah rows ko collapse kiye bina har row par partition-wise ranking ya running total nikalte hain.",
        whyItMatters:
          "Top-N per category, cumulative spend aur customer's 2nd order jaise queries bina self-join ya Python loop ke single pass mein solve ho jate hain.",
        whereUsed:
          "Leaderboards, cumulative revenue charts aur customer sequence analysis mein.",
        howItWorksInternally:
          "Window functions `WHERE` aur `GROUP BY` ke baad aur `SELECT` phase ke time evaluate hote hain—isliye inke output par filter lagane ke liye CTE (`WITH cte AS (...)`) zaroori hota hai.",
        detailedExplanation:
          "Tie values par `ROW_NUMBER` 1,2,3 deta hai, `RANK` gap chhod kar 1,1,3 deta hai, aur `DENSE_RANK` 1,1,2 deta hai—'Top 2 distinct salaries per dept' mein hamesha `DENSE_RANK` use karein.",
        syntaxAndTerminology: [
          "`DENSE_RANK() OVER (PARTITION BY ... ORDER BY ... DESC)`",
          "`WITH cte AS (...)`: window rank ko filter karne ka clean tarika.",
        ],
        stepByStepExamples: [
          {
            title: "Running Customer Spend with CTE",
            code: `WITH completed AS (SELECT order_id, user_id, order_date, amount_cents FROM orders WHERE status = 'completed')\nSELECT order_id, user_id, amount_cents, SUM(amount_cents) OVER (PARTITION BY user_id ORDER BY order_date, order_id) AS cumulative_cents FROM completed;`,
            walkthrough: "Har customer ka order-by-order running total cleanly milta hai.",
            expectedOutput: "Cumulative spend rows ordered cleanly.",
          },
        ],
        commonMistakes: [
          {
            mistake: "`WHERE` clause ke andar direct window function likhna.",
            fix: "Pehle CTE mein compute karein phir outer query mein filter lagayein.",
          },
        ],
        industryApplications: ["Running ledger calculations aur cohort leaderboards."],
        interviewRelevance: ["`ROW_NUMBER` vs `RANK` vs `DENSE_RANK` most-asked SQL interview concept hai."],
        connectionToPrevious: "Lesson 1 ki logical pipeline explain karti hai ki CTE kyon chahiye.",
        revisionNotes: {
          keyDefinitions: [
            { term: "`DENSE_RANK` vs `RANK`", definition: "Ties ke baad `DENSE_RANK` gap nahi chhodta (`1,1,2`)." },
          ],
          syntaxReference: ["`WITH cte AS (...)`", "`OVER (PARTITION BY ...)`"],
          interviewBullets: ["Top-N per country CTE + `DENSE_RANK()`."],
        },
      },
      exercises: [
        {
          id: "sql-v2-ex-window",
          kind: "practical_lab",
          difficulty: "independent",
          promptEn:
            "On `ecommerce_analytics`, write a SQL query using `DENSE_RANK()` to return each completed customer's `user_id`, `full_name`, `country`, `total_cents`, and their `country_rank` (`1` = highest completed spend within that `country`).",
          promptHinglish:
            "`ecommerce_analytics` par `DENSE_RANK()` use karke har country ke andar users ko unke completed spend ke hisaab se `country_rank` (`1` = sabse zyada spend) dein.",
          starterCode: `WITH user_rev AS (\n  SELECT u.user_id, u.full_name, u.country, SUM(o.amount_cents) AS total_cents\n  FROM users u\n  JOIN orders o ON u.user_id = o.user_id\n  WHERE o.status = 'completed'\n  GROUP BY u.user_id, u.full_name, u.country\n)\nSELECT user_id, full_name, country, total_cents,\n       DENSE_RANK() OVER (PARTITION BY country ORDER BY total_cents DESC) AS country_rank\nFROM user_rev\nORDER BY country ASC, country_rank ASC, user_id ASC;`,
          entryFunction: "ecommerce_analytics",
          language: "sql",
          testCases: [
            {
              id: "sqlt2",
              input: "Dataset: ecommerce_analytics window rank",
              args: [
                "WITH user_rev AS (SELECT u.user_id, u.full_name, u.country, SUM(o.amount_cents) AS total_cents FROM users u JOIN orders o ON u.user_id = o.user_id WHERE o.status = 'completed' GROUP BY u.user_id, u.full_name, u.country) SELECT user_id, full_name, country, total_cents, DENSE_RANK() OVER (PARTITION BY country ORDER BY total_cents DESC) AS country_rank FROM user_rev ORDER BY country ASC, country_rank ASC, user_id ASC;",
              ],
              expected: "exact_sql_match",
              isHidden: false,
            },
          ],
          explanationEn: "Aggregate spend per user in a CTE first, then apply `DENSE_RANK() OVER (PARTITION BY country ORDER BY total_cents DESC)` cleanly.",
          explanationHinglish: "Pehle CTE mein har user ka total nikal kar bahar `PARTITION BY country` window rank lagayein.",
        },
        {
          id: "sql-v2-ex-mcq-2",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "If salaries in Engineering are [100, 100, 80], what rank does `DENSE_RANK() OVER (ORDER BY salary DESC)` assign to salary 80?",
          promptHinglish: "Agar Engineering salaries [100, 100, 80] hain, toh `DENSE_RANK() OVER (ORDER BY salary DESC)` salary 80 ko kaunsi rank dega?",
          options: ["3", "4", "2", "1"],
          correctIndex: 2,
          explanationEn: "`DENSE_RANK()` assigns consecutive ranks (1, 1, 2) without skipping gaps after ties, unlike `RANK()` (1, 1, 3).",
          explanationHinglish: "`DENSE_RANK()` ties ke baad gap nahi chhodta (1, 1, 2), jabki `RANK()` (1, 1, 3) deta hai.",
        },
        {
          id: "sql-v2-ex-mcq-3",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "You want to list ALL 10 users, showing completed order counts (`0` when a user has only cancelled or zero orders). Which query pattern is correct?",
          promptHinglish: "Sabhi 10 users ke completed orders count dikhane hain (`0` agar koi completed order na ho). Kaunsa SQL pattern sahi hai?",
          options: [
            "`FROM users u LEFT JOIN orders o ON u.user_id = o.user_id AND o.status = 'completed'`",
            "`FROM users u INNER JOIN orders o ON u.user_id = o.user_id WHERE o.status = 'completed'`",
            "`FROM users u LEFT JOIN orders o ON u.user_id = o.user_id WHERE o.status = 'completed'`",
            "`FROM orders o RIGHT JOIN users u ON o.user_id = u.user_id WHERE o.amount_cents > 0`",
          ],
          correctIndex: 0,
          explanationEn: "Putting `o.status = 'completed'` inside `LEFT JOIN ... ON` preserves unmatched users (`106`, `109`) rather than filtering them out in `WHERE`.",
          explanationHinglish: "`o.status = 'completed'` ko `LEFT JOIN ... ON` mein rakhne se zero-completed users retain rehte hain.",
        },
      ],
    },
    {
      id: "sql-v2-lesson-3",
      skillSlug: "sql",
      moduleId: "sql-mod-3",
      moduleTitle: "B-Tree Indexes, SARGability & Query Plans",
      slug: "indexing-and-query-plans",
      title: "Composite B-Tree Indexes, SARGable Predicates & Eliminating N+1 Queries",
      order: 3,
      levelNumber: 3,
      subtopics: ["Leftmost-prefix rule in B-Trees", "Equality before range column order", "Writing SARGable date filters", "Solving N+1 query cascades with JOINs"],
      practiceMode: "sql_lab",
      prerequisites: ["ctes-and-window-functions"],
      estimatedMinutes: 30,
      sourceIds: ["src-sql-postgresql", "src-sql-sqlite"],
      checkpointAssessmentId: "sql-mod-assess-windows",
      publicationStatus: "published",
      en: {
        whatIsIt:
          "Database B-Tree indexes store sorted key pointers (`O(log n)` lookup instead of `O(n)` full-table scan), but only when column order and predicate syntax keep the search rangeable (SARGable).",
        whyItMatters:
          "Adding wrong-ordered composite indexes or writing `WHERE YEAR(order_date) = 2026` forces millions of disk reads on every API request while bloating write overhead.",
        whereUsed:
          "Multi-tenant SaaS dashboards, order timelines, fast email logins, and API latency optimization.",
        howItWorksInternally:
          "A B-Tree sorts keys cleanly left-to-right: an index `(country, order_date)` first buckets rows by `country`, then sorts `order_date` monotonically inside each `country`. Putting equality `country = 'IN'` first lets the engine jump directly to `'IN'` and scan the contiguous range `order_date >= ...`.",
        detailedExplanation:
          "Never wrap indexed columns inside functions (`LOWER(email)`, `strftime('%Y', order_date) = '2026'`) during hot queries; instead write half-open ranges `order_date >= '2026-01-01' AND order_date < '2027-01-01'`. Check query execution via `EXPLAIN QUERY PLAN` / `EXPLAIN ANALYZE`.",
        syntaxAndTerminology: [
          "Leftmost Prefix Rule: index `(a, b)` accelerates `WHERE a = ?` and `WHERE a = ? AND b > ?`, NOT `WHERE b > ?` alone.",
          "SARGable: Search ARGument-able (`col >= val` uses B-Tree; `FN(col) = val` skips B-Tree).",
        ],
        stepByStepExamples: [
          {
            title: "SARGable Date Range Filtering by Country",
            code: `SELECT o.order_id, o.user_id, o.amount_cents\nFROM orders o\nWHERE o.status = 'completed'\n  AND o.order_date >= '2026-01-01'\n  AND o.order_date < '2027-01-01'\nORDER BY o.order_id ASC;`,
            walkthrough: "Half-open date range lets any `(status, order_date)` index seek cleanly without calling date functions per row.",
            expectedOutput: "Matching 2026 completed orders.",
          },
        ],
        visualDiagramAscii: `Index (country, order_date) -> Root -> [IN] -> [2026-01-01 .. 2026-12-31] (Fast Range Scan)`,
        revisionNotes: {
          keyDefinitions: [
            { term: "Equality Before Range", definition: "Put exact `=` columns first and `<` / `>=` range columns second in composite B-Trees." },
            { term: "SARGability", definition: "Keep indexed columns bare on the left side of operators (`col >= start AND col < end`)." },
          ],
          syntaxReference: ["`CREATE INDEX idx_orders_status_dt ON orders(status, order_date)`", "`EXPLAIN QUERY PLAN SELECT ...`"],
          interviewBullets: ["Explain leftmost prefix in composite B-Tree indexes", "Fix non-SARGable `YEAR(dt)` slow query"],
        },
        commonMistakes: [
          { mistake: "Creating indexes on every column blindly.", fix: "Indexes speed reads but slow every `INSERT/UPDATE`; index selective filter/join columns purposefully." },
        ],
        industryApplications: ["Sub-20ms SaaS list endpoints over 50M+ Postgres rows."],
        interviewRelevance: ["SQL performance tuning, `EXPLAIN`, and index column ordering."],
        connectionToPrevious: "Speeds up JOINs and CTE partitions taught in Lessons 1 & 2.",
      },
      hinglish: {
        whatIsIt:
          "B-Tree index keys ko sorted tree mein rakhta hai (`O(log n)` lookup), par tabhi kaam karta hai jab query predicate SARGable ho aur composite index order sahi ho.",
        whyItMatters:
          "`WHERE strftime('%Y', order_date) = '2026'` likhne par index skip ho jata hai aur millions rows ka full scan chalta hai.",
        whereUsed:
          "Fast API pagination, tenant lookups aur high-traffic analytics queries mein.",
        howItWorksInternally:
          "Composite index `(country, order_date)` pehle equality column `country` par jump karta hai aur phir sorted `order_date` range cleanly scan karta hai.",
        detailedExplanation:
          "Indexed column par function mat lagayein; date range ke liye hamesha `order_date >= '2026-01-01' AND order_date < '2027-01-01'` likhein.",
        syntaxAndTerminology: [
          "Leftmost Prefix: `(a, b)` index `WHERE a = ? AND b >= ?` tezi se chalata hai.",
        ],
        stepByStepExamples: [
          {
            title: "SARGable Order Date Query",
            code: `SELECT order_id, amount_cents FROM orders WHERE status = 'completed' AND order_date >= '2026-01-01' AND order_date < '2027-01-01' ORDER BY order_id;`,
            walkthrough: "Bina function lagaye date range clean index seek allow karti hai.",
            expectedOutput: "Completed 2026 order rows.",
          },
        ],
        revisionNotes: {
          keyDefinitions: [{ term: "SARGable Filter", definition: "Indexed column ko bina function ke seedha compare karna." }],
          syntaxReference: ["`EXPLAIN QUERY PLAN`", "`>= start AND < end`"],
          interviewBullets: ["Composite index equality-first rule."],
        },
        commonMistakes: [{ mistake: "`WHERE LOWER(col) = ...` likh kar index miss karna.", fix: "Expression index ya normalized lowercase column use karein." }],
        industryApplications: ["Large-table backend latency tuning."],
        interviewRelevance: ["Index column ordering & query optimization questions."],
        connectionToPrevious: "Lesson 1–2 ki analytical queries ko scale-ready banata hai.",
      },
      exercises: [
        {
          id: "sql-v2-ex-sargable-highvalue",
          kind: "practical_lab",
          difficulty: "intermediate",
          promptEn:
            "On `ecommerce_analytics`, return `order_id`, `user_id`, and `amount_cents` for `completed` orders with `amount_cents >= 10000` placed from `'2026-01-01'` onward (`>=`), ordered by `amount_cents DESC, order_id ASC`.",
          promptHinglish:
            "`ecommerce_analytics` par `completed` orders jinki `amount_cents >= 10000` aur `order_date >= '2026-01-01'` ho, unka `order_id, user_id, amount_cents` `amount_cents DESC, order_id ASC` order mein return karein.",
          starterCode: `SELECT order_id, user_id, amount_cents\nFROM orders\nWHERE status = 'completed'\n  AND amount_cents >= 10000\n  AND order_date >= '2026-01-01'\nORDER BY amount_cents DESC, order_id ASC;`,
          entryFunction: "ecommerce_analytics",
          language: "sql",
          testCases: [
            {
              id: "sqlt3",
              input: "Dataset: ecommerce_analytics high-value filter",
              args: [
                "SELECT order_id, user_id, amount_cents FROM orders WHERE status = 'completed' AND amount_cents >= 10000 AND order_date >= '2026-01-01' ORDER BY amount_cents DESC, order_id ASC;",
              ],
              expected: "exact_sql_match",
              isHidden: false,
            },
          ],
          explanationEn: "Direct SARGable comparisons (`status = 'completed'`, `amount_cents >= 10000`, `order_date >= '2026-01-01'`) allow index scans and clean sorting.",
          explanationHinglish: "Direct equality aur range predicates index scan support karte hain.",
        },
        {
          id: "sql-v2-ex-mcq-4",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "Given composite index `(tenant_id, status, created_at)`, which `WHERE` clause utilizes the index cleanly via leftmost-prefix?",
          promptHinglish: "`(tenant_id, status, created_at)` index ke liye kaunsa `WHERE` filter leftmost-prefix se fast chalega?",
          options: [
            "`WHERE created_at >= '2026-01-01'`",
            "`WHERE status = 'paid'`",
            "`WHERE tenant_id = 't1' AND status = 'paid' AND created_at >= '2026-01-01'`",
            "`WHERE LOWER(status) = 'paid'`",
          ],
          correctIndex: 2,
          explanationEn: "Starting cleanly from the leftmost column `tenant_id`, continuing `status`, then ranging on `created_at` traverses the B-Tree seamlessly.",
          explanationHinglish: "Leading columns `tenant_id` aur `status` ke saath range `created_at` dene se B-Tree directly seek karta hai.",
        },
      ],
    },
    {
      id: "sql-v2-lesson-4",
      skillSlug: "sql",
      moduleId: "sql-mod-4",
      moduleTitle: "Transactions, ACID & Schema Integrity",
      slug: "transactions-acid-and-normalization",
      title: "ACID Transactions, Conditional Race Guards, 3NF & Parameterized Safety",
      order: 4,
      levelNumber: 4,
      subtopics: ["ACID atomicity & CHECK constraints", "Preventing balance race double-spends", "3NF normalization vs update anomalies", "Parameterized query SQLi defense"],
      practiceMode: "sql_lab",
      prerequisites: ["indexing-and-query-plans"],
      estimatedMinutes: 30,
      sourceIds: ["src-sql-postgresql", "src-sql-sqlite"],
      checkpointAssessmentId: "sql-assess-final",
      publicationStatus: "published",
      en: {
        whatIsIt:
          "Relational schemas combine foreign keys, `CHECK` constraints, Third Normal Form (`3NF`), and ACID transactions so concurrent updates can never corrupt financial invariants or leave orphaned records.",
        whyItMatters:
          "Read-modify-write application code without SQL transactions allows concurrent requests to overdraft balances, while concatenated user strings open critical SQL injection holes.",
        whereUsed:
          "Wallet ledgers, seat reservation inventories, multi-tenant RBAC schemas, and financial audit logs.",
        howItWorksInternally:
          "Inside `BEGIN ... COMMIT`, statements share a single atomic unit: if any `CHECK (balance >= 0)` or foreign-key check fails, `ROLLBACK` restores the exact prior database snapshot cleanly.",
        detailedExplanation:
          "Enforce invariants inside SQL (`PRIMARY KEY`, `FOREIGN KEY`, `CHECK`, `NOT NULL`) instead of app code alone, bind all external parameters via placeholders (`$1` / `?`), and keep customer attributes in `users` (`3NF`) instead of duplicating editable metadata inside `orders`.",
        syntaxAndTerminology: [
          "ACID: Atomicity, Consistency, Isolation, Durability.",
          "Atomic Guard: `UPDATE wallets SET balance = balance - $1 WHERE id = $2 AND balance >= $1`.",
        ],
        stepByStepExamples: [
          {
            title: "Multi-Metric Customer Cohort Integrity Check (HAVING + Aggregates)",
            code: `SELECT u.user_id, u.full_name, COUNT(o.order_id) AS completed_orders, SUM(o.amount_cents) AS total_cents\nFROM users u\nJOIN orders o ON u.user_id = o.user_id\nWHERE o.status = 'completed'\nGROUP BY u.user_id, u.full_name\nHAVING COUNT(o.order_id) >= 2\nORDER BY total_cents DESC, u.user_id ASC;`,
            walkthrough: "Identifies repeat purchasing customers cleanly using `HAVING COUNT(o.order_id) >= 2`.",
            expectedOutput: "Repeat completed buyers ordered by total_cents DESC.",
          },
        ],
        visualDiagramAscii: `BEGIN -> Atomic UPDATE (WHERE balance >= amt) -> CHECK (>= 0) passes -> COMMIT (Durable)`,
        revisionNotes: {
          keyDefinitions: [
            { term: "Atomic Conditional Update", definition: "`UPDATE ... WHERE balance >= amt` avoids read-then-write race conditions." },
            { term: "3NF Rule", definition: "Every non-key column depends strictly on the primary key ('the key, the whole key, and nothing but the key')." },
          ],
          syntaxReference: ["`BEGIN; ... COMMIT;`", "`HAVING COUNT(...) >= 2`", "Parameterized `$1` / `?`"],
          interviewBullets: ["How to stop double-spend race conditions in SQL", "Why string concatenation causes SQLi"],
        },
        commonMistakes: [
          { mistake: "Checking `if (balance >= amt)` in Node/Python then running blind `UPDATE balance = balance - amt`.", fix: "Perform `UPDATE ... WHERE balance >= amt` inside SQL + `CHECK (balance >= 0)`." },
        ],
        industryApplications: ["Banking double-entry ledgers & inventory reservation locking."],
        interviewRelevance: ["System design + DB concurrency/locking & schema normalization rounds."],
        connectionToPrevious: "Completes relational mastery across querying, optimization, and transactional integrity.",
      },
      hinglish: {
        whatIsIt:
          "ACID transactions, foreign keys, `CHECK` constraints aur 3NF schema design milkar database data ko concurrent updates aur race conditions se safe rakhte hain.",
        whyItMatters:
          "Bina transaction ya conditional SQL `UPDATE` ke, ek hi waqt par aayi 2 requests wallet balance ko negative kar sakti hain (double spend bug).",
        whereUsed:
          "Wallet payments, ticket booking seats aur audit-logged systems mein.",
        howItWorksInternally:
          "`BEGIN ... COMMIT` ke beech saari queries atomic hoti hain—agar koi constraint fail ho toh `ROLLBACK` poora change safely undo kar deta hai.",
        detailedExplanation:
          "Data invariants (`balance >= 0`, `FOREIGN KEY`) database level par enforce karein aur hamesha parameterized queries (`$1`, `?`) use karein taaki SQL injection na ho.",
        syntaxAndTerminology: [
          "`HAVING`: aggregate groups ko filter karne ke liye.",
          "Atomic Update: `WHERE balance >= amount` seedha `UPDATE` mein.",
        ],
        stepByStepExamples: [
          {
            title: "Repeat Buyers Report with HAVING",
            code: `SELECT u.user_id, u.full_name, COUNT(o.order_id) AS completed_orders, SUM(o.amount_cents) AS total_cents FROM users u JOIN orders o ON u.user_id = o.user_id WHERE o.status = 'completed' GROUP BY u.user_id, u.full_name HAVING COUNT(o.order_id) >= 2 ORDER BY total_cents DESC, u.user_id ASC;`,
            walkthrough: "Kam se kam 2 completed orders wale repeat customers cleanly dikhte hain.",
            expectedOutput: "Repeat buyers sorted cleanly.",
          },
        ],
        revisionNotes: {
          keyDefinitions: [{ term: "ACID", definition: "Atomicity, Consistency, Isolation, Durability guarantees." }],
          syntaxReference: ["`BEGIN ... COMMIT`", "`HAVING COUNT(...) >= 2`"],
          interviewBullets: ["Preventing double-spend race & 3NF anomalies."],
        },
        commonMistakes: [{ mistake: "SQL string `+` concatenation se dynamic queries banana.", fix: "Parameterized bindings (`$1`, `?`) use karein." }],
        industryApplications: ["Wallet transactions aur order fulfillment consistency."],
        interviewRelevance: ["Backend DB concurrency & normalization interviews."],
        connectionToPrevious: "Indexing aur joins ke baad production data safety lock karta hai.",
      },
      exercises: [
        {
          id: "sql-v2-ex-repeat-buyers",
          kind: "practical_lab",
          difficulty: "advanced",
          promptEn:
            "On `ecommerce_analytics`, query `u.user_id`, `u.full_name`, `COUNT(o.order_id) AS completed_orders`, and `SUM(o.amount_cents) AS total_cents` for repeat buyers having `>= 2` completed orders (`HAVING`), ordered by `total_cents DESC, u.user_id ASC`.",
          promptHinglish:
            "`ecommerce_analytics` par kam se kam 2 completed orders (`HAVING COUNT >= 2`) wale users ka `user_id, full_name, completed_orders, total_cents` `total_cents DESC, user_id ASC` order mein return karein.",
          starterCode: `SELECT u.user_id, u.full_name,\n       COUNT(o.order_id) AS completed_orders,\n       SUM(o.amount_cents) AS total_cents\nFROM users u\nJOIN orders o ON u.user_id = o.user_id\nWHERE o.status = 'completed'\nGROUP BY u.user_id, u.full_name\nHAVING COUNT(o.order_id) >= 2\nORDER BY total_cents DESC, u.user_id ASC;`,
          entryFunction: "ecommerce_analytics",
          language: "sql",
          testCases: [
            {
              id: "sqlt4",
              input: "Dataset: ecommerce_analytics repeat buyers",
              args: [
                "SELECT u.user_id, u.full_name, COUNT(o.order_id) AS completed_orders, SUM(o.amount_cents) AS total_cents FROM users u JOIN orders o ON u.user_id = o.user_id WHERE o.status = 'completed' GROUP BY u.user_id, u.full_name HAVING COUNT(o.order_id) >= 2 ORDER BY total_cents DESC, u.user_id ASC;",
              ],
              expected: "exact_sql_match",
              isHidden: false,
            },
          ],
          explanationEn: "Filter `WHERE o.status = 'completed'` first, aggregate per customer, then enforce `HAVING COUNT(o.order_id) >= 2` cleanly.",
          explanationHinglish: "`WHERE` completed rows isolate karta hai aur `HAVING COUNT(o.order_id) >= 2` repeat buyers filter karta hai.",
        },
        {
          id: "sql-v2-ex-mcq-5",
          kind: "assessment_mcq",
          difficulty: "advanced",
          promptEn: "Which SQL pattern prevents SQL Injection vulnerabilities when filtering by a user-submitted email address?",
          promptHinglish: "User ke diye email par filter karte waqt SQL Injection rokne ka ekmatra safe tarika kya hai?",
          options: [
            "Escaping single quotes manually using `.replace(\"'\", \"\")` only",
            "Parameterized bound placeholders (`WHERE email = $1` / `?`) passed separately from SQL syntax",
            "Converting SQL keywords to uppercase",
            "Validating email length only in frontend JavaScript",
          ],
          correctIndex: 1,
          explanationEn: "Prepared/parameterized queries bind input strictly as literal data values so syntax parsing never executes user input as SQL.",
          explanationHinglish: "Parameterized bindings user input ko pure literal data rakhti hain, SQL command ke roop mein parse nahi hone detin.",
        },
      ],
    },
  ],
  projects: [
    {
      id: "proj-sql-beginner-country",
      skillSlug: "sql",
      title: "Project 1 (Beginner): Country Order & Zero-Order Coverage Report",
      difficulty: "beginner",
      problemStatement:
        "Query ALL users in `ecommerce_analytics` grouped by `u.country`, returning `u.country`, `COUNT(DISTINCT u.user_id) AS total_users`, and `COALESCE(SUM(o.amount_cents), 0) AS completed_revenue_cents` using `LEFT JOIN orders o ON u.user_id = o.user_id AND o.status = 'completed'`, ordered by `completed_revenue_cents DESC, u.country ASC`.",
      acceptanceCriteria: [
        "Uses `LEFT JOIN ... ON ... AND o.status = 'completed'` cleanly",
        "Guards empty sums with `COALESCE(..., 0)`",
        "Orders deterministically by `completed_revenue_cents DESC, u.country ASC`",
      ],
      starterTemplate: `SELECT u.country,\n       COUNT(DISTINCT u.user_id) AS total_users,\n       COALESCE(SUM(o.amount_cents), 0) AS completed_revenue_cents\nFROM users u\nLEFT JOIN orders o\n  ON u.user_id = o.user_id AND o.status = 'completed'\nGROUP BY u.country\nORDER BY completed_revenue_cents DESC, u.country ASC;`,
      verificationType: "code_tests",
      automatedChecks: [
        { id: "sqp1-left", label: "Uses LEFT JOIN with ON filter", patternOrExpectation: "LEFT JOIN" },
        { id: "sqp1-coal", label: "Uses COALESCE", patternOrExpectation: "COALESCE" },
      ],
      publicationStatus: "published",
      rubric: [
        { id: "sp1-r1", criterion: "Exact Country Coverage Parity", maxPoints: 50, evidenceRequirement: "Includes all countries accurately without INNER JOIN drops" },
        { id: "sp1-r2", criterion: "Null-Safe Sum Handling", maxPoints: 50, evidenceRequirement: "COALESCE replaces unmatched nulls with 0" },
      ],
    },
    {
      id: "proj-sql-channel-cohort",
      skillSlug: "sql",
      title: "Project 2 (Intermediate): Acquisition Channel Revenue & Customer Coverage Audit",
      difficulty: "intermediate",
      problemStatement:
        "Write a production analytical SQL query on `ecommerce_analytics` returning per `acquisition_channel`: `total_users` (all signups), `purchasing_users` (distinct users with at least 1 `completed` order), and `completed_revenue_cents` (`0` if none), ordered by `completed_revenue_cents DESC, acquisition_channel ASC`.",
      acceptanceCriteria: [
        "Preserve channels cleanly using `LEFT JOIN orders o ON u.user_id = o.user_id AND o.status = 'completed'`.",
        "Use `COUNT(DISTINCT u.user_id)` for `total_users` and `COUNT(DISTINCT o.user_id)` for `purchasing_users`.",
        "Use `COALESCE(SUM(o.amount_cents), 0)` so zero-revenue channels never produce NULL.",
      ],
      starterTemplate: `SELECT u.acquisition_channel,\n       COUNT(DISTINCT u.user_id) AS total_users,\n       COUNT(DISTINCT o.user_id) AS purchasing_users,\n       COALESCE(SUM(o.amount_cents), 0) AS completed_revenue_cents\nFROM users u\nLEFT JOIN orders o\n  ON u.user_id = o.user_id AND o.status = 'completed'\nGROUP BY u.acquisition_channel\nORDER BY completed_revenue_cents DESC, u.acquisition_channel ASC;`,
      verificationType: "code_tests",
      automatedChecks: [
        { id: "schk-left", label: "Uses LEFT JOIN with ON filter", patternOrExpectation: "LEFT JOIN" },
        { id: "schk-coalesce", label: "Guards NULL sums via COALESCE", patternOrExpectation: "COALESCE" },
      ],
      publicationStatus: "published",
      rubric: [
        { id: "sr1", criterion: "Exact Result Set Parity (SQLite Execution)", maxPoints: 50, evidenceRequirement: "Matches reference channel counts & revenue cents row-for-row." },
        { id: "sr2", criterion: "Null-Safe LEFT JOIN Semantics", maxPoints: 30, evidenceRequirement: "Preserves users with zero completed orders properly." },
        { id: "sr3", criterion: "Deterministic Ordering", maxPoints: 20, evidenceRequirement: "Breaks ties cleanly with acquisition_channel ASC." },
      ],
    },
    {
      id: "proj-sql-top-buyer-per-country",
      skillSlug: "sql",
      title: "Project 3 (Advanced): Top Spender Per Country Leaderboard (CTE + DENSE_RANK)",
      difficulty: "advanced",
      problemStatement:
        "Build a CTE + Window query on `ecommerce_analytics` computing total completed spend per user, ranking within `country` using `DENSE_RANK()`, and filtering strictly for rank `1` (`rnk = 1`) returning `country`, `user_id`, `full_name`, `total_cents`, ordered by `country ASC, user_id ASC`.",
      acceptanceCriteria: [
        "Aggregates completed orders in a `WITH` CTE first",
        "Applies `DENSE_RANK() OVER (PARTITION BY country ORDER BY total_cents DESC)`",
        "Filters `WHERE rnk = 1` cleanly in the final query",
      ],
      starterTemplate: `WITH user_totals AS (\n  SELECT u.user_id, u.full_name, u.country, SUM(o.amount_cents) AS total_cents\n  FROM users u\n  JOIN orders o ON u.user_id = o.user_id\n  WHERE o.status = 'completed'\n  GROUP BY u.user_id, u.full_name, u.country\n), ranked AS (\n  SELECT user_id, full_name, country, total_cents,\n         DENSE_RANK() OVER (PARTITION BY country ORDER BY total_cents DESC) AS rnk\n  FROM user_totals\n)\nSELECT country, user_id, full_name, total_cents\nFROM ranked\nWHERE rnk = 1\nORDER BY country ASC, user_id ASC;`,
      verificationType: "code_tests",
      automatedChecks: [
        { id: "sqp3-cte", label: "Uses WITH CTE", patternOrExpectation: "WITH " },
        { id: "sqp3-dr", label: "Uses DENSE_RANK()", patternOrExpectation: "DENSE_RANK" },
      ],
      publicationStatus: "published",
      rubric: [
        { id: "sp3-r1", criterion: "CTE + Window Execution Accuracy", maxPoints: 55, evidenceRequirement: "Matches Top-1 completed buyers per country row-for-row" },
        { id: "sp3-r2", criterion: "Zero GROUP BY / WHERE Leakage", maxPoints: 45, evidenceRequirement: "Clean multi-CTE separation" },
      ],
    },
  ],
  finalAssessmentQuestionIds: ["sql-fin-q1", "sql-fin-q2", "sql-fin-q3", "sql-fin-q4"],
};
