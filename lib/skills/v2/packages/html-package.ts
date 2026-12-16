/**
 * lib/skills/v2/packages/html-package.ts
 *
 * Production Vertical Slice Curriculum Package: HTML (DOM-D Frontend Engineering)
 * Complete Level 0 -> Level 1 -> Level 2 -> Level 3 -> Level 4 -> Level 5 coverage
 * grounded strictly in WHATWG HTML Living Standard & MDN Web Docs.
 */

import { FullSkillPackage, SkillLessonPackage } from "../types";
import { getSkillBySlug } from "../catalog";
import { getVerifiedSourcesForSkill } from "../source-registry";
import { HTML_ASSESSMENTS, HTML_DIAGNOSTIC_ASSESSMENT } from "./html-assessments";

const htmlSkill = getSkillBySlug("html")!;
const htmlSources = getVerifiedSourcesForSkill("html");

const HTML_LESSONS: SkillLessonPackage[] = [
  // ── L1-M1: DOCUMENT STRUCTURE & METADATA ──────────────────────────────────
  {
    id: "html-v2-lesson-1",
    skillSlug: "html",
    moduleId: "html-mod-1",
    moduleTitle: "HTML Fundamentals & Document Structure",
    slug: "html-document-structure",
    title: "How HTML Works: DOCTYPE, Head Metadata & Heading Hierarchy",
    order: 1,
    levelNumber: 1,
    subtopics: ["<!DOCTYPE html> Standards Mode", "<html>, <head>, <body> tree", "Viewport & UTF-8 meta", "Logical h1–h6 outline"],
    practiceMode: "frontend_live_preview",
    prerequisites: [],
    estimatedMinutes: 15,
    sourceIds: ["src-html-whatwg", "src-html-mdn-elements"],
    checkpointAssessmentId: "html-chk-m1",
    publicationStatus: "published",
    en: {
      whatIsIt:
        "HTML (HyperText Markup Language) defines the structural document tree (DOM) of every webpage using semantic opening/closing elements, starting with `<!DOCTYPE html>` and root `<html>` containing metadata (`<head>`) and visible content (`<body>`).",
      whyItMatters:
        "Missing `<!DOCTYPE html>`, missing UTF-8 encoding, or skipping `<meta name=\"viewport\">` breaks mobile scaling, garbles Unicode symbols, and degrades CSS box sizing into Quirks Mode.",
      whereUsed:
        "Every website, email template, Single-Page App shell (`index.html`), Next.js `RootLayout`, and SEO landing page.",
      howItWorksInternally:
        "1. Browsers tokenize raw HTML bytes using the WHATWG HTML5 state machine and construct live DOM tree nodes.\n2. `<head>` elements (`<meta>`, `<title>`, `<link>`) inform encoding, browser tab title, and stylesheet fetching without rendering boxes in the viewport.\n3. Semantic headings (`<h1>` through `<h6>`) expose an accessible document outline consumed by screen readers and search engines.",
      detailedExplanation:
        "Treat HTML strictly as structural meaning, NEVER visual styling. Always include one primary `<h1>` describing the page, nest subsections cleanly with `<h2>` -> `<h3>`, and leave font sizing or spacing to CSS classes.",
      mentalModel: "HTML = structural skeleton + semantic meaning; CSS = presentation & layout; JS = interactive behavior.",
      syntaxAndTerminology: [
        "`<!DOCTYPE html>` activates Standards Mode at byte 0.",
        "`<html lang=\"en\">` declares primary language for screen readers & translation tools.",
        "`<meta charset=\"UTF-8\" />` and `<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />`.",
        "Headings `<h1>` to `<h6>`: logical document outline hierarchy.",
      ],
      analogySteps: [
        { title: "1. DOCTYPE Passport", detail: "Tells browser: render cleanly in modern HTML5 Standards Mode." },
        { title: "2. `<head>` Blueprint", detail: "Tab title, UTF-8 encoding, mobile viewport, and CSS metadata." },
        { title: "3. `<body>` Canvas", detail: "Visible semantic headings (`h1–h6`), lists, forms, and media." },
      ],
      syntaxCallouts: [
        { token: "<!DOCTYPE html>", label: "Standards Mode", tone: "purple" },
        { token: "lang=\"en\"", label: "Screen-reader language", tone: "blue" },
        { token: "charset=\"UTF-8\"", label: "Unicode safety", tone: "emerald" },
      ],
      flowchartSteps: [
        { id: "h1-1", label: "Byte Stream -> HTML5 Tokenizer", type: "start" },
        { id: "h1-2", label: "Parse `<head>` Metadata & Styles", type: "process" },
        { id: "h1-3", label: "Build DOM Nodes (`<body>`) + Accessibility Tree", type: "end" },
      ],
      attributeOrRuleTable: [
        { name: "<!DOCTYPE html>", description: "Enables HTML5 Standards Mode in all browsers", example: "<!DOCTYPE html>" },
        { name: "lang", description: "Sets natural language on `<html>` for accessibility", example: "<html lang=\"en\">" },
        { name: "meta viewport", description: "Matches CSS layout width cleanly to mobile devices", example: "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">" },
      ],
      stepByStepExamples: [
        {
          title: "Standards-Compliant HTML5 Profile Document",
          code: `<header>\n  <h1>Aarav Mehta — Software Portfolio</h1>\n  <p>Building accessible web apps and distributed backends.</p>\n</header>\n<section>\n  <h2>Core Skills</h2>\n  <p>Semantic HTML, CSS Grid, TypeScript &amp; SQL.</p>\n</section>`,
          walkthrough: "`<h1>` names the entire document; `<h2>` introduces the nested subsection.",
          expectedOutput: "Renders structured page title with clean section heading underneath.",
        },
      ],
      visualDiagramAscii: `Document Root\n └── <html> (lang="en")\n      ├── <head>  -> <meta charset>, <meta viewport>, <title>\n      └── <body>  -> <h1> Title, <h2> Subsection, <p> Body Copy`,
      revisionNotes: {
        keyDefinitions: [
          { term: "Standards vs Quirks Mode", definition: "`<!DOCTYPE html>` prevents legacy IE-era box-model quirks across modern browsers." },
          { term: "Heading Outline", definition: "Never jump from `<h1>` straight to `<h4>` simply for smaller bold text; use CSS font utilities instead." },
        ],
        syntaxReference: ["`<!DOCTYPE html>`", "`<html lang=\"en\">`", "`<h1>...</h1>` to `<h6>...</h6>`"],
        interviewBullets: ["Purpose of `<!DOCTYPE html>`", "Why declare `lang` on `<html>` and single logical `<h1>`"],
      },
      commonMistakes: [
        { mistake: "Using `<h3>` or `<h5>` based purely on how big the text looks visually.", fix: "Follow strict semantic outline nesting (`h1 -> h2 -> h3`) and adjust appearance in CSS." },
      ],
      industryApplications: ["Root SSR shells in Next.js/Remix & SEO-indexed documentation portals."],
      interviewRelevance: ["Standards Mode, mobile viewport meta, and semantic outline accessibility."],
      connectionToPrevious: "Foundational module of the Domain D Frontend path.",
    },
    hinglish: {
      whatIsIt:
        "HTML har webpage ka structural DOM skeleton define karta hai — `<!DOCTYPE html>` se start hokar `<html>` mein `<head>` (metadata) aur `<body>` (visible content) rakhta hai.",
      whyItMatters:
        "`<!DOCTYPE html>` ya `viewport` meta chhodne se mobile layout toot jaata hai aur browser Quirks Mode mein chala jaata hai.",
      whereUsed:
        "Har website, React/Next.js root HTML aur SEO landing pages mein.",
      howItWorksInternally:
        "Browser HTML bytes ko parse karke DOM tree banata hai. `<head>` tab title, charset aur styles load karta hai, aur `<h1>`–`<h6>` screen readers ko page outline batate hain.",
      detailedExplanation:
        "HTML ko sirf structure aur meaning dene ke liye use karein — colors aur font sizes hamesha CSS se control karein.",
      mentalModel: "HTML = Skeleton & Meaning; CSS = Design; JS = Behavior.",
      syntaxAndTerminology: [
        "`<!DOCTYPE html>` Standards Mode on karta hai.",
        "`<h1>` se `<h6>`: logical heading outline.",
      ],
      attributeOrRuleTable: [
        { name: "lang=\"en\"", description: "Screen readers ko page ki language batata hai", example: "<html lang=\"en\">" },
        { name: "charset=\"UTF-8\"", description: "Hindi/English/Emoji sabhi characters sahi dikhata hai", example: "<meta charset=\"UTF-8\">" },
      ],
      stepByStepExamples: [
        {
          title: "Clean Semantic Header & Section",
          code: `<header>\n  <h1>Aarav Mehta — Software Portfolio</h1>\n  <p>Building accessible web apps.</p>\n</header>\n<section>\n  <h2>Core Skills</h2>\n  <p>Semantic HTML &amp; TypeScript.</p>\n</section>`,
          walkthrough: "`<h1>` page title aur `<h2>` sub-section clearly divide karta hai.",
          expectedOutput: "Clean hierarchy render.",
        },
      ],
      visualDiagramAscii: `<html> -> <head> (meta/title) + <body> (<h1> -> <h2> -> <p>)`,
      revisionNotes: {
        keyDefinitions: [{ term: "Quirks Mode", definition: "Bina `<!DOCTYPE html>` ke purane buggy layout rules active ho jaate hain." }],
        syntaxReference: ["`<!DOCTYPE html>`", "`<html lang=\"en\">`", "`<h1>`..`<h6>`"],
        interviewBullets: ["`<!DOCTYPE html>` kyon zaroori hai aur heading hierarchy rules."],
      },
      commonMistakes: [{ mistake: "Chote bold text ke liye seedhe `<h5>` laga dena.", fix: "Sequential headings + CSS font-size use karein." }],
      industryApplications: ["Frontend SEO aur root SSR HTML shells."],
      interviewRelevance: ["DOM parsing basics aur viewport scaling."],
      connectionToPrevious: "Frontend Domain D ka pehla entry lesson hai.",
    },
    exercises: [
      {
        id: "html-ex-m1-structure",
        kind: "guided_coding",
        difficulty: "beginner",
        promptEn:
          "Build a structured HTML snippet inside the editor containing one `<h1>` page title, a descriptive `<p>` intro, and an `<h2>` section followed by an unordered `<ul>` list of 2 skills.",
        promptHinglish:
          "Editor mein ek `<h1>`, ek `<p>`, ek `<h2>` section aur 2 items wali `<ul>` list likho.",
        starterCode: `<h1>My Developer Profile</h1>\n<p>Learning web foundations step by step.</p>\n<!-- Add <h2> and <ul> with <li> items below -->\n`,
        starterCss: `h1 { color: #162A43; margin-bottom: 6px; } h2 { color: #6D28D9; }`,
        language: "html",
        expectedDomChecks: ["<h1", "<h2", "<ul", "<li"],
        testCases: [
          { id: "html-m1-tc1", input: "Has primary <h1> & section <h2>", args: ["<h1", "<h2"], expected: true },
          { id: "html-m1-tc2", input: "Has unordered list <ul> with <li> items", args: ["<ul", "<li"], expected: true },
        ],
        explanationEn: "Nest `<h1>` -> `<p>` -> `<h2>` -> `<ul><li>...</li><li>...</li></ul>` cleanly.",
        explanationHinglish: "`<h1>` ke baad `<h2>` aur `<ul>` mein valid `<li>` items add karein.",
      },
      {
        id: "html-mcq-m1",
        kind: "assessment_mcq",
        difficulty: "beginner",
        promptEn: "What is the primary purpose of `<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">`?",
        promptHinglish: "`<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">` lagane ka main reason kya hai?",
        options: [
          "Compresses PNG images automatically",
          "Instructs mobile browsers to match layout width to device CSS width cleanly at 1:1 scale",
          "Enables server-side cookies",
          "Disables JavaScript popups",
        ],
        correctIndex: 1,
        explanationEn: "Without the viewport meta tag, mobile browsers pretend the screen is ~980px wide and shrink everything unreadably.",
        explanationHinglish: "Viewport meta ke bina mobile browser desktop width assume karke page ko zoom-out kar deta hai.",
      },
    ],
  },

  // ── L1-M2: ANCHOR TAG (<a>) & NAVIGATION (MATCHING SCREENSHOT SHOWCASE) ─────
  {
    id: "html-v2-lesson-2",
    skillSlug: "html",
    moduleId: "html-mod-2",
    moduleTitle: "HTML Elements, Anchor Tags & Links",
    slug: "anchor-tags-and-navigation",
    title: "Anchor (<a>) Tag, Link Destinations, Fragments & Security (`rel`)",
    order: 2,
    levelNumber: 1,
    subtopics: ["href vs display text", "target='_blank' & rel='noopener noreferrer'", "mailto:/tel:/#fragment links", "Accessible link phrasing"],
    practiceMode: "frontend_live_preview",
    prerequisites: ["html-document-structure"],
    estimatedMinutes: 12,
    sourceIds: ["src-html-whatwg", "src-html-mdn-elements"],
    checkpointAssessmentId: "html-chk-m1",
    publicationStatus: "published",
    en: {
      whatIsIt:
        "The `<a>` (anchor) tag creates a hyperlink in an HTML page, letting users navigate to external websites, internal routes, downloadable files, email/phone actions, or `#section` anchors within the same page.",
      whyItMatters:
        "Writing vague links ('Click here'), misusing `<a>` without `href` instead of `<button>`, or opening external URLs with `target=\"_blank\"` without `rel=\"noopener noreferrer\"` introduces accessibility failures and tabnabbing security risks.",
      whereUsed:
        "Navigation bars, documentation cross-links, table-of-contents anchors (`#pricing`), download links, and action footers.",
      howItWorksInternally:
        "1. The `<a>` tag becomes an interactive focusable link ONLY when a valid `href` attribute is present.\n2. Clicking a standard URL triggers browser navigation (or opens a new tab if `target=\"_blank\"`).\n3. Adding `rel=\"noopener noreferrer\"` severs the new tab's `window.opener` back-reference so untrusted external sites cannot hijack your original tab.",
      detailedExplanation:
        "Never use `<a href=\"#\" onclick=\"...\">` for in-page state mutations—links navigate to URLs/anchors, while `<button type=\"button\">` performs in-page actions. Use descriptive link text ('Read API Authentication Docs' rather than 'Click here') so screen-reader users navigating by link list know exactly where each link goes.",
      mentalModel: "Navigation to a URL or page section -> `<a href=\"...\">`; triggering an action without URL navigation -> `<button>`.",
      syntaxAndTerminology: [
        "`<a href=\"URL\">Link Text</a>`: standard hyperlink.",
        "`target=\"_blank\" rel=\"noopener noreferrer\"`: opens external URL securely in a new tab.",
        "`href=\"#pricing\"` (fragment), `href=\"mailto:team@example.com\"`, `href=\"tel:+911234567890\"`, `download`.",
      ],
      attributeOrRuleTable: [
        { name: "href", description: "Specifies the destination URL, fragment (`#id`), `mailto:`, or `tel:`", example: "<a href=\"https://cognalyze.com\">Visit Cognalyze</a>" },
        { name: "target", description: "Specifies where to open the link (`_self` default, `_blank` new tab)", example: "target=\"_blank\"" },
        { name: "rel", description: "Relationship & security isolation (`noopener noreferrer` on external `_blank`)", example: "rel=\"noopener noreferrer\"" },
        { name: "download", description: "Prompts the linked URL to download rather than navigate", example: "<a href=\"/cv.pdf\" download>Download Resume</a>" },
      ],
      stepByStepExamples: [
        {
          title: "External Secure Link vs Email & Fragment Links",
          code: `<h2>HTML Anchor Examples</h2>\n<p><a href="https://developer.mozilla.org" target="_blank" rel="noopener noreferrer">Open MDN Docs safely ↗</a></p>\n<p><a href="#section-details">Jump to Details (#section-details)</a></p>\n<p><a href="mailto:mentor@example.com">Email Support</a></p>`,
          walkthrough: "`rel=\"noopener noreferrer\"` protects external `_blank` navigation; `#section-details` scrolls internally.",
          expectedOutput: "Clickable blue underlined links with clean security isolation.",
        },
      ],
      visualDiagramAscii: `<a href="https://cognalyze.com" target="_blank" rel="noopener noreferrer">\n   ▲            ▲                         ▲\n   │            │                         └── Blocks window.opener hijacking\n   │            └── Destination URL / #id\n   └── Interactive Anchor Element ("Visit Cognalyze")`,
      revisionNotes: {
        keyDefinitions: [
          { term: "`href` attribute", definition: "Mandatory attribute giving an anchor tag keyboard focusability and a destination URI." },
          { term: "Reverse Tabnabbing", definition: "Risk where an external `_blank` page manipulates `window.opener.location` unless `noopener` is active." },
        ],
        syntaxReference: ["`<a href=\"https://...\" target=\"_blank\" rel=\"noopener noreferrer\">Text</a>`", "`<a href=\"#top\">Back to top</a>`"],
        comparisonRows: [
          { aspect: "Purpose", leftLabel: "`<a>` Tag", leftValue: "Navigates to URL / `#id` / file", rightLabel: "`<button>` Tag", rightValue: "Triggers JS action or submits `<form>`" },
        ],
        interviewBullets: ["Why `rel=\"noopener noreferrer\"` with `target=\"_blank\"`?", "Anchor links vs `<button>` accessibility differences."],
      },
      commonMistakes: [
        { mistake: "Using descriptive text like 'Click here' inside links.", fix: "Make the link phrase itself describe the target ('View Pricing Guide')." },
        { mistake: "Attaching JavaScript click handlers to `<a href=\"#\">` instead of a `<button type=\"button\">`.", fix: "Always use semantic `<button>` for UI actions." },
      ],
      industryApplications: ["App navigation headers, footer legal links, and accessible document anchors."],
      interviewRelevance: ["Tested in Frontend coding + Security (tabnabbing) interviews."],
      connectionToPrevious: "Places interactive links cleanly inside the semantic headings taught in Module 1.",
    },
    hinglish: {
      whatIsIt:
        "`<a>` (Anchor) tag HTML page mein hyperlink banata hai jisse user doosri websites, same page ke kisi section (`#id`), downloadable files, ya `mailto:`/`tel:` actions par jaa sakta hai.",
      whyItMatters:
        "`target=\"_blank\"` ke saath `rel=\"noopener noreferrer\"` na lagana security vulnerability (tabnabbing) laata hai, aur `Click here` jaise vague words accessibility kharab karte hain.",
      whereUsed:
        "Navbar links, documentation, footer policies aur `#section` table of contents mein.",
      howItWorksInternally:
        "`<a>` tag tabhi real keyboard-focusable link banta hai jab usmein valid `href` attribute ho. External links ko naye tab (`_blank`) mein kholte waqt `rel=\"noopener noreferrer\"` opened page ko aapke purane tab se isolate rakhta hai.",
      detailedExplanation:
        "Kisi button action (jaise modal kholna) ke liye `<a href=\"#\">` mat banayein—hamesha `<button type=\"button\">` use karein. Navigation ke liye hamesha `<a>` use karein.",
      mentalModel: "Kahani/URL pe le jaana ho -> `<a href=\"...\">`; koi UI action chalana ho -> `<button>`.",
      syntaxAndTerminology: [
        "`href`: target URL, `#fragment`, `mailto:`, `tel:`.",
        "`rel=\"noopener noreferrer\"`: external `_blank` tab security isolation.",
      ],
      attributeOrRuleTable: [
        { name: "href", description: "Link ka destination URL set karta hai", example: "href=\"https://cognalyze.com\"" },
        { name: "target", description: "Link kahan khulega (`_blank` naya tab)", example: "target=\"_blank\"" },
        { name: "rel", description: "External link par `noopener noreferrer` security deta hai", example: "rel=\"noopener noreferrer\"" },
      ],
      stepByStepExamples: [
        {
          title: "Safe External & Internal Links",
          code: `<h2>Anchor Links</h2>\n<p><a href="https://cognalyze.com" target="_blank" rel="noopener noreferrer">Visit Cognalyze ↗</a></p>\n<p><a href="#details">Jump to Details</a></p>`,
          walkthrough: "External link safe `rel` ke saath khulta hai aur fragment link same page par scroll karta hai.",
          expectedOutput: "Two working clickable hyperlinks.",
        },
      ],
      visualDiagramAscii: `<a href="..." target="_blank" rel="noopener noreferrer">Visit</a>`,
      revisionNotes: {
        keyDefinitions: [{ term: "`href`", definition: "Hyperlink ka destination URL set karta hai." }],
        syntaxReference: ["`<a href=\"...\" target=\"_blank\" rel=\"noopener noreferrer\">...</a>`"],
        interviewBullets: ["`<a>` vs `<button>` aur `noopener` tabnabbing prevention."],
      },
      commonMistakes: [{ mistake: "Action trigger ke liye `<a href=\"#\">` use karna.", fix: "`<button type=\"button\">` use karein." }],
      industryApplications: ["Navigation bars aur security-hardened external links."],
      interviewRelevance: ["Frontend interviews mein `rel=\"noopener\"` aur anchor accessibility poochha jata hai."],
      connectionToPrevious: "Module 1 ke headings ke baad interactive page navigation jodata hai.",
    },
    exercises: [
      {
        id: "html-ex-m2-anchor",
        kind: "guided_coding",
        difficulty: "beginner",
        promptEn:
          "Create a navigation block `<nav>` containing an external `<a href=\"https://developer.mozilla.org\" target=\"_blank\" rel=\"noopener noreferrer\">` link AND an internal fragment link `href=\"#contact\"`.",
        promptHinglish:
          "`<nav>` ke andar ek external safe anchor (`target=\"_blank\" rel=\"noopener noreferrer\"`) aur ek same-page link `href=\"#contact\"` banayein.",
        starterCode: `<nav>\n  <!-- Add secure external link and #contact fragment link -->\n  <a href="https://developer.mozilla.org">MDN Web Docs</a>\n</nav>\n<section id="contact">\n  <h2>Contact</h2>\n</section>\n`,
        language: "html",
        expectedDomChecks: ["<nav", "href=", "target=\"_blank\"", "noopener", "#contact"],
        testCases: [
          { id: "html-m2-tc1", input: "Contains semantic <nav> and target=\"_blank\" with noopener", args: ["<nav", "noopener"], expected: true },
          { id: "html-m2-tc2", input: "Contains internal fragment link #contact", args: ["href=", "#contact"], expected: true },
        ],
        explanationEn: "Add `target=\"_blank\" rel=\"noopener noreferrer\"` on external links and a matching `<a href=\"#contact\">Contact</a>` link inside `<nav>`.",
        explanationHinglish: "External link par `target=\"_blank\" rel=\"noopener noreferrer\"` aur `<a href=\"#contact\">` add karein.",
      },
      {
        id: "html-mcq-m2",
        kind: "assessment_mcq",
        difficulty: "beginner",
        promptEn: "Which attribute is used to specify the destination URL of a link in HTML?",
        promptHinglish: "HTML mein link ka destination URL specify karne ke liye kaunsa attribute use hota hai?",
        options: ["src", "href", "link", "target"],
        correctIndex: 1,
        explanationEn: "`href` specifies the link's URL target, whereas `src` embeds media assets like `<img>` or `<script>`.",
        explanationHinglish: "`href` anchor link ka URL set karta hai jabki `src` image/script assets embed karta hai.",
      },
    ],
  },

  // ── L2-M3: ACCESSIBLE TABLES & MEDIA ELEMENTS ─────────────────────────────
  {
    id: "html-v2-lesson-3",
    skillSlug: "html",
    moduleId: "html-mod-3",
    moduleTitle: "Tables, Responsive Images & Media",
    slug: "tables-and-media-elements",
    title: "Accessible Data Tables (`<thead>`/`<th scope>`) & Responsive Media (`alt`, `width`/`height`)",
    order: 3,
    levelNumber: 2,
    subtopics: ["<figure> / <figcaption> / alt rules", "Preventing CLS with width/height", "<picture> art direction", "<caption>, <thead>, <tbody>, <th scope>"],
    practiceMode: "frontend_live_preview",
    prerequisites: ["anchor-tags-and-navigation"],
    estimatedMinutes: 20,
    sourceIds: ["src-html-whatwg", "src-html-mdn-elements"],
    checkpointAssessmentId: "html-mod-assess-forms",
    publicationStatus: "published",
    en: {
      whatIsIt:
        "Structured HTML media pairs `<img alt>` / `<figure>` / `<video>` with explicit dimensions to eliminate page layout shifts, while semantic data tables bind every data cell `<td>` to titled `<th>` headers via `scope`.",
      whyItMatters:
        "Missing `alt` leaves screen-reader users blind on charts, omitting `width`/`height` creates jarring Cumulative Layout Shift (CLS) jumps during page load, and `<div>`-based fake tables break keyboard/assistive table navigation.",
      whereUsed:
        "Pricing comparison matrices, SaaS analytics tables, product galleries, and responsive hero media.",
      howItWorksInternally:
        "When an `<img>` specifies explicit intrinsic `width` and `height` attributes alongside CSS `max-width: 100%; height: auto;`, the browser pre-computes the exact aspect ratio box BEFORE image bytes finish downloading. Inside `<table>`, grouping rows into `<thead>` and `<tbody>` and tagging headers with `scope=\"col\"` or `scope=\"row\"` constructs the exact accessibility table mapping.",
      detailedExplanation:
        "Distinguish informative vs decorative images strictly: charts/photos need descriptive `alt`, while purely decorative icons use `alt=\"\"` so screen readers skip them cleanly. Never drop HTML tables in favor of grid-of-divs for genuinely tabular rows and columns—and never use tables for non-tabular page layout.",
      mentalModel: "Reserve `<table>` strictly for real rows x columns data; reserve `alt=\"\"` strictly for decorative graphics.",
      syntaxAndTerminology: [
        "`<figure><img src=\"...\" alt=\"Revenue chart\" width=\"600\" height=\"320\" loading=\"lazy\"><figcaption>Q4 Growth</figcaption></figure>`",
        "`<th scope=\"col\">` / `<th scope=\"row\">` inside `<thead>` / `<tbody>` + `<caption>`.",
      ],
      stepByStepExamples: [
        {
          title: "Accessible Quarterly Plan Comparison Table",
          code: `<table>\n  <caption>Cognalyze Plans Comparison</caption>\n  <thead>\n    <tr><th scope="col">Tier</th><th scope="col">Projects</th><th scope="col">Price</th></tr>\n  </thead>\n  <tbody>\n    <tr><th scope="row">Starter</th><td>3 Labs</td><td>Free</td></tr>\n    <tr><th scope="row">Pro</th><td>All Pathways</td><td>$12/mo</td></tr>\n  </tbody>\n</table>`,
          walkthrough: "`<caption>` names the table and `scope=\"col\"`/`\"row\"` anchors column/row navigation.",
          expectedOutput: "Clean semantic pricing table with bordered rows and headers.",
        },
      ],
      visualDiagramAscii: `<table> -> <caption> Title\n        -> <thead> -> <tr> -> <th scope="col">\n        -> <tbody> -> <tr> -> <th scope="row"> + <td> Data`,
      revisionNotes: {
        keyDefinitions: [
          { term: "CLS Prevention", definition: "Providing `width` and `height` lets CSS aspect-ratio reserve exact box space pre-load." },
          { term: "`alt` Contract", definition: "Missing `alt` reads raw filenames aloud; explicit `alt=\"\"` silences decorative images." },
        ],
        syntaxReference: ["`<th scope=\"col\">`", "`<img src=... alt=... width=... height=... loading=\"lazy\">`"],
        interviewBullets: ["Why CSS grids are for layouts while `<table>` stays critical for tabular accessibility", "Preventing CLS on images"],
      },
      commonMistakes: [
        { mistake: "Using `<td class=\"bold\">` instead of `<th scope=\"col\">` for header cells.", fix: "Use `<th>` with explicit `scope`." },
      ],
      industryApplications: ["Accessible fintech ledgers, SaaS pricing tables, and high-Core-Web-Vitals image feeds."],
      interviewRelevance: ["CLS optimization, `<picture>`, `alt=\"\"` vs missing `alt`, and accessible tables."],
      connectionToPrevious: "Builds multi-element structured blocks cleanly below links and document headers.",
    },
    hinglish: {
      whatIsIt:
        "Semantic media tags (`<img>`, `<figure>`, `<picture>`) aur accessible data tables (`<caption>`, `<thead>`, `<th scope>`) content ko visual aur assistive technologies dono ke liye clear banate hain.",
      whyItMatters:
        "Bina `width`/`height` ke images load hote waqt layout jump (CLS) karti hain, aur bina `<th>` wale tables screen readers ko confuse karte hain.",
      whereUsed:
        "Pricing tables, dashboards, aur responsive galleries mein.",
      howItWorksInternally:
        "`width` aur `height` dene se image download hone se pehle hi browser exact box size reserve kar leta hai. `<table>` mein `scope=\"col\"` aur `scope=\"row\"` headers ko cells se map karte hain.",
      detailedExplanation:
        "Informative images par concise `alt` description dein aur decorative icons par `alt=\"\"` (empty string) lagayein; kabhi `alt` attribute poora delete mat karein.",
      mentalModel: "Real row-column data ke liye `<table>`, layout ke liye CSS Flexbox/Grid.",
      syntaxAndTerminology: ["`<th scope=\"col\">`", "`<caption>`", "`loading=\"lazy\"`"],
      stepByStepExamples: [
        {
          title: "Semantic Table Example",
          code: `<table>\n  <caption>Course Tiers</caption>\n  <thead><tr><th scope="col">Plan</th><th scope="col">Access</th></tr></thead>\n  <tbody><tr><th scope="row">Free</th><td>All Foundations</td></tr></tbody>\n</table>`,
          walkthrough: "`<thead>` headers aur `<tbody>` data rows ko clearly separate karta hai.",
          expectedOutput: "Clean bordered HTML data table.",
        },
      ],
      visualDiagramAscii: `<table> -> <caption> + <thead>(<th scope="col">) + <tbody>(<td>)`,
      revisionNotes: {
        keyDefinitions: [{ term: "Decorative `alt`", definition: "Explicit `alt=\"\"` screen readers ko decorative icons skip karne deta hai." }],
        syntaxReference: ["`<caption>`", "`<th scope=\"col\">`", "`loading=\"lazy\"`"],
        interviewBullets: ["CLS layout shift aur table `scope` accessibility."],
      },
      commonMistakes: [{ mistake: "Header row ke liye `<td><b>Title</b></td>` use karna.", fix: "`<thead>` ke andar `<th scope=\"col\">` lagayein." }],
      industryApplications: ["Financial tables aur SaaS media galleries."],
      interviewRelevance: ["Core Web Vitals CLS aur HTML table semantics."],
      connectionToPrevious: "Navigation ke baad structured media aur tabular data represent karta hai.",
    },
    exercises: [
      {
        id: "html-ex-m3-table",
        kind: "practical_lab",
        difficulty: "intermediate",
        promptEn:
          "Author an accessible HTML `<table>` including a `<caption>`, `<thead>` with two `<th scope=\"col\">` headers, and a `<tbody>` holding at least one data row.",
        promptHinglish:
          "Accessible `<table>` likho jisme `<caption>`, `<thead>` ke andar `<th scope=\"col\">` headers aur `<tbody>` mein data rows hon.",
        starterCode: `<table>\n  <!-- Add caption, thead with th scope="col", and tbody -->\n  <tr><td>Python</td><td>Available</td></tr>\n</table>\n`,
        language: "html",
        expectedDomChecks: ["<table", "<caption", "<thead", "scope=\"col\"", "<tbody"],
        testCases: [
          { id: "html-m3-tc1", input: "Contains <table>, <caption>, and <thead>", args: ["<table", "<caption", "<thead"], expected: true },
          { id: "html-m3-tc2", input: "Contains <th scope=\"col\"> and <tbody>", args: ["scope=\"col\"", "<tbody"], expected: true },
        ],
        explanationEn: "Add `<caption>Skills Status</caption>`, wrap header cells inside `<thead><tr><th scope=\"col\">Skill</th><th scope=\"col\">Status</th></tr></thead>`, and wrap body rows in `<tbody>`.",
        explanationHinglish: "`<caption>`, `<thead>` (`<th scope=\"col\">`), aur `<tbody>` add karke table ko semantic banayein.",
      },
      {
        id: "html-mcq-m3",
        kind: "assessment_mcq",
        difficulty: "intermediate",
        promptEn: "How do explicit `width` and `height` attributes on `<img src=\"hero.jpg\" ...>` help Web Performance?",
        promptHinglish: "`<img>` tag par explicit `width` aur `height` attributes lagane se Web Performance ko kya fayda hota hai?",
        options: [
          "They automatically convert JPEG into WebP on the server",
          "They reserve exact aspect-ratio layout space before the image loads, preventing Cumulative Layout Shift (CLS)",
          "They cache images forever in cookies",
          "They double image DPI",
        ],
        correctIndex: 1,
        explanationEn: "Modern browsers compute aspect ratio directly from `width`/`height` HTML attributes before pixels arrive.",
        explanationHinglish: "Browser image load hone se pehle hi exact box area reserve kar leta hai jisse layout shift (CLS) zero rehta hai.",
      },
    ],
  },

  // ── L3-M4: FORMS, LABELS & NATIVE CONSTRAINT VALIDATION ────────────────────
  {
    id: "html-v2-lesson-4",
    skillSlug: "html",
    moduleId: "html-mod-4",
    moduleTitle: "Forms, User Input & Native Validation",
    slug: "forms-labels-and-validation",
    title: "Accessible `<form>`, Explicit `<label for>`, Fieldsets & Native Constraints",
    order: 4,
    levelNumber: 2,
    subtopics: ["<label for> + id association", "Input types (email, number, url, date)", "Native validation (required, minlength, pattern)", "button type='submit' vs type='button'"],
    practiceMode: "frontend_live_preview",
    prerequisites: ["tables-and-media-elements"],
    estimatedMinutes: 25,
    sourceIds: ["src-html-whatwg", "src-html-mdn-elements"],
    checkpointAssessmentId: "html-mod-assess-forms",
    publicationStatus: "published",
    en: {
      whatIsIt:
        "HTML forms collect user input interactively using typed controls (`<input>`, `<select>`, `<textarea>`), programmatic `<label for>` bindings, grouped `<fieldset>`/`<legend>`, and built-in constraint validation.",
      whyItMatters:
        "Missing `label` bindings fail WCAG accessibility audits, forgetting `name` attributes sends empty form payloads, and forgetting `type=\"button\"` on helper form buttons triggers accidental form submissions.",
      whereUsed:
        "Login/signup flows, checkout billing forms, feedback filters, and multi-step onboarding wizards.",
      howItWorksInternally:
        "Matching `<label for=\"user-email\">` to `<input id=\"user-email\" name=\"email\" type=\"email\" required>` clicks-to-focus the input, speaks the label cleanly via assistive technology, and participates in `form.checkValidity()` before `submit` fires. Meanwhile, `name=` (NOT `id`) keys serialized form data.",
      detailedExplanation:
        "Use specific semantic input types (`email`, `tel`, `url`, `number`, `password`, `date`) so mobile devices automatically open appropriate keyboards and browsers enforce native format checks. Group related radio buttons/checkboxes inside `<fieldset><legend>...</legend>...</fieldset>`.",
      mentalModel: "`id` binds CSS & `<label for>`; `name` names the data field submitted by the `<form>`; `type=\"button\"` prevents unintended submits.",
      syntaxAndTerminology: [
        "`<label for=\"email\">Email</label><input id=\"email\" name=\"email\" type=\"email\" required>`",
        "`<fieldset><legend>Role</legend>...</fieldset>`: groups radio controls semantically.",
        "`button type=\"submit\"` vs `button type=\"button\"`.",
      ],
      attributeOrRuleTable: [
        { name: "for + id", description: "Explicitly links `<label>` to `<input>` for screen readers & click focus", example: "<label for=\"u\">Name</label><input id=\"u\">" },
        { name: "name", description: "Field key transmitted during form submission / `FormData`", example: "<input name=\"fullName\">" },
        { name: "required / minlength", description: "Built-in native constraint validation before submit", example: "required minlength=\"3\"" },
      ],
      stepByStepExamples: [
        {
          title: "Accessible Registration Form with Validation & Group",
          code: `<form>\n  <fieldset>\n    <legend>Create Student Account</legend>\n    <p>\n      <label for="stu-email">Email Address</label><br />\n      <input id="stu-email" name="email" type="email" required placeholder="you@domain.com" />\n    </p>\n    <button type="submit">Register</button>\n    <button type="reset">Clear</button>\n  </fieldset>\n</form>`,
          walkthrough: "Trying to submit blank or invalid email displays native browser constraint feedback automatically.",
          expectedOutput: "Labeled interactive email input + validation on submit.",
        },
      ],
      visualDiagramAscii: `<form> -> <fieldset> + <legend>\n       -> <label for="x"> ---> Focus/Label ---> <input id="x" name="x" required>\n       -> <button type="submit"> (fires constraint check)`,
      revisionNotes: {
        keyDefinitions: [
          { term: "`placeholder` != `<label>`", definition: "Placeholders disappear as soon as a user types and do not reliably expose accessible field names." },
        ],
        syntaxReference: ["`<label for=\"x\">` + `<input id=\"x\" name=\"x\">`", "`<button type=\"button\">` inside `<form>`"],
        interviewBullets: ["`id` vs `name` in HTML forms", "Default `<button>` behavior inside `<form>`"],
      },
      commonMistakes: [
        { mistake: "Using `<button>` without `type=\"button\"` for non-submit actions inside a `<form>`.", fix: "Always declare `type=\"button\"` explicitly unless intending submission." },
      ],
      industryApplications: ["Signup forms, WCAG-compliant checkout flows, and progressive-enhancement server forms."],
      interviewRelevance: ["Tested in virtually every Frontend HTML/Accessibility screen."],
      connectionToPrevious: "Advances interactive pages beyond read-only tables into accessible user inputs.",
    },
    hinglish: {
      whatIsIt:
        "HTML forms `<input>`, `<label for>`, `<fieldset>`, aur native constraint validation attributes (`required`, `type=\"email\"`) ke saath user data safely collect karte hain.",
      whyItMatters:
        "Sirf placeholder rakhne se accessibility fail hoti hai, `name` attribute chhodne par form data server tak nahi pahunchta, aur `<form>` ke andar plain `<button>` page ko galti se submit kar deta hai.",
      whereUsed:
        "Signup, login, filter forms aur billing wizards mein.",
      howItWorksInternally:
        "`<label for=\"em\">` aur `<input id=\"em\">` milkar accessibility label aur click-to-focus dete hain, jabki `name=\"email\"` `FormData` mein payload key set karta hai.",
      detailedExplanation:
        "Mobile keyboards aur browser validation ke liye semantic input types (`email`, `number`, `url`) aur `<fieldset><legend>` radio groups use karein.",
      mentalModel: "`for + id` accessibility & focus jodata hai; `name` data bhejta hai.",
      syntaxAndTerminology: ["`<label for=\"id\">`", "`name=\"...\"`", "`required` / `minlength`"],
      stepByStepExamples: [
        {
          title: "Accessible Email Signup Form",
          code: `<form>\n  <label for="stu-email">Email</label>\n  <input id="stu-email" name="email" type="email" required />\n  <button type="submit">Join</button>\n</form>`,
          walkthrough: "Blank submit par browser khud native validation dikhata hai.",
          expectedOutput: "Interactive validated email form.",
        },
      ],
      visualDiagramAscii: `<label for="em"> --> <input id="em" name="email" type="email" required>`,
      revisionNotes: {
        keyDefinitions: [{ term: "`id` vs `name`", definition: "`id` `<label>`/`CSS` ke liye; `name` backend form key ke liye." }],
        syntaxReference: ["`<label for=...>`", "`<button type=\"button\">`"],
        interviewBullets: ["`placeholder` vs `<label>` aur `<form>` ke andar `<button>` default type."],
      },
      commonMistakes: [{ mistake: "`<form>` mein helper button par `type=\"button\"` na lagana.", fix: "Always write explicit `type=\"button\"`." }],
      industryApplications: ["Accessible checkout aur auth forms."],
      interviewRelevance: ["HTML forms & WCAG accessibility interview questions."],
      connectionToPrevious: "Static tables ke baad interactive accessible inputs introduce karta hai.",
    },
    exercises: [
      {
        id: "html-ex-m4-form",
        kind: "practical_lab",
        difficulty: "intermediate",
        promptEn:
          "Build an accessible `<form>` using a `<fieldset>`, a `<label for=\"full-name\">` linked to `<input id=\"full-name\" name=\"fullName\" required>`, and an email `<input type=\"email\" required>` with `<button type=\"submit\">`.",
        promptHinglish:
          "Accessible `<form>` likho jisme `<fieldset>`, `<label for=\"full-name\">` linked with `<input id=\"full-name\" required>`, aur `type=\"email\"` + `<button type=\"submit\">` ho.",
        starterCode: `<form>\n  <label for="full-name">Full Name</label>\n  <input id="full-name" name="fullName" />\n  <button>Submit</button>\n</form>\n`,
        language: "html",
        expectedDomChecks: ["<fieldset", "for=\"full-name\"", "type=\"email\"", "required", "type=\"submit\""],
        testCases: [
          { id: "html-m4-tc1", input: "Contains <fieldset> & matching label for=\"full-name\"", args: ["<fieldset", "for=\"full-name\""], expected: true },
          { id: "html-m4-tc2", input: "Enforces type=\"email\", required, and type=\"submit\"", args: ["type=\"email\"", "required", "type=\"submit\""], expected: true },
        ],
        explanationEn: "Wrap inputs cleanly inside `<fieldset><legend>...</legend>...</fieldset>`, mark both required fields `required`, add `type=\"email\"`, and make submit explicit with `type=\"submit\"`.",
        explanationHinglish: "`<fieldset>`, `type=\"email\"`, `required`, aur `type=\"submit\"` add karein.",
      },
      {
        id: "html-mcq-m4",
        kind: "assessment_mcq",
        difficulty: "intermediate",
        promptEn: "Which HTML attribute determines the key name sent in `FormData` / query string when an input is submitted?",
        promptHinglish: "Form submit hone par `FormData` mein field key kis attribute se set hoti hai?",
        options: ["id", "class", "name", "placeholder"],
        correctIndex: 2,
        explanationEn: "`name` keys submitted form controls; `id` matches `<label for>` and CSS/JS lookups without serializing into form submissions.",
        explanationHinglish: "`name` attribute `FormData` mein payload key set karta hai; `id` sirf DOM/label linking ke liye hota hai.",
      },
    ],
  },

  // ── L4-M5: SEMANTIC LANDMARKS, <DIALOG> & ACCESSIBILITY (ARIA) ──────────────
  {
    id: "html-v2-lesson-5",
    skillSlug: "html",
    moduleId: "html-mod-5",
    moduleTitle: "Semantic Landmarks, Interactive <dialog> & ARIA",
    slug: "semantic-landmarks-and-aria",
    title: "Semantic Landmarks (`<main>`, `<article>`, `<aside>`), Native `<dialog>` & First Rule of ARIA",
    order: 5,
    levelNumber: 3,
    subtopics: ["Landmarks (<header>, <nav>, <main>, <article>, <aside>, <footer>)", "Native <dialog> modal & <details>/<summary>", "Accessibility Tree vs DOM Tree", "First Rule of ARIA: native before role="],
    practiceMode: "frontend_live_preview",
    prerequisites: ["forms-labels-and-validation"],
    estimatedMinutes: 25,
    sourceIds: ["src-html-whatwg", "src-html-mdn-elements"],
    checkpointAssessmentId: "html-assess-final",
    publicationStatus: "published",
    en: {
      whatIsIt:
        "Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<article>`, `<aside>`, `<footer>`) and native interactive elements (`<details>`, `<dialog>`) expose an accurate Accessibility Tree automatically so keyboard and assistive users navigate cleanly without custom JavaScript hacks.",
      whyItMatters:
        "Div-soup (`<div class=\"btn\" onclick=\"...\">`) breaks Tab focus, Space/Enter activation, and screen-reader landmark jumps—creating legal WCAG accessibility violations and brittle UI behavior.",
      whereUsed:
        "Dashboards, accordions (`<details>`/`<summary>`), accessible dialogs (`<dialog>`), and multi-panel documentation layouts.",
      howItWorksInternally:
        "Along with the visual render tree, browsers derive a parallel Accessibility Tree exposing each node's `Role`, `Name`, and `State`. Semantic tags (`<nav>`, `<main>`, `<button>`, `<details>`) populate this tree natively. Native `<dialog>` opened with `.showModal()` elevates into the browser Top Layer and marks background content inert automatically. Follow ARIA Rule #1: NEVER re-create `<div role=\"button\">` where native `<button>` fits.",
      detailedExplanation:
        "Ensure each document contains exactly ONE visible `<main>` landmark, wrap standalone reusable entries (blog cards, comments, posts) inside `<article>`, use `<details><summary>` for zero-JS accessible accordions, and reserve ARIA (`aria-expanded`, `aria-live=\"polite\"`, `aria-describedby`) strictly for dynamic states native HTML cannot express alone.",
      mentalModel: "Accessibility Tree mirrors your semantic tags—meaningful HTML tags give free keyboard + screen reader support.",
      syntaxAndTerminology: [
        "`<main>` (unique primary content), `<article>` (self-contained entry), `<aside>` (tangential sidebar).",
        "`<details><summary>Toggle Info</summary><p>Revealed details</p></details>`.",
        "`<dialog>` native modal + `.showModal()` top-layer focus trapping.",
      ],
      stepByStepExamples: [
        {
          title: "Zero-JS Semantic Page + Native Accordion Disclosure",
          code: `<header><nav aria-label="Primary"><a href="#content">Skip links</a></nav></header>\n<main id="content">\n  <article>\n    <h2>Release Notes</h2>\n    <details>\n      <summary>View Migration Details</summary>\n      <p>Zero downtime additive upgrade supported cleanly.</p>\n    </details>\n  </article>\n</main>\n<footer><p>© Cognalyze Learning</p></footer>`,
          walkthrough: "`<details>` + `<summary>` handles keyboard Enter/Space toggle and `aria-expanded` state natively with zero JavaScript.",
          expectedOutput: "Interactive accordion inside semantic `<main>` + `<article>` layout.",
        },
      ],
      visualDiagramAscii: `Visual DOM: <nav> / <main> / <article> / <button>  ===>  Accessibility Tree: navigation / main / article / button (Keyboard + VoiceOver ready)`,
      revisionNotes: {
        keyDefinitions: [
          { term: "First Rule of ARIA", definition: "Prefer native HTML elements (`<button>`, `<a>`, `<details>`, `<dialog>`) over custom `<div role=...>` widgets." },
          { term: "Accessibility Tree", definition: "Semantic tree of Roles, Names & States derived from DOM markup for assistive tech." },
        ],
        syntaxReference: ["`<main>...</main>` (once per document)", "`<details><summary>...</summary></details>`", "`aria-live=\"polite\"`"],
        interviewBullets: ["Explain Accessibility Tree derivation", "Native `<dialog>` vs custom `<div>` modal trade-offs"],
      },
      commonMistakes: [
        { mistake: "Attaching `onClick` to a `<div>` or `<span>` for interactive buttons.", fix: "Replace with native `<button type=\"button\">` cleanly." },
      ],
      industryApplications: ["Enterprise WCAG AA/AAA web products & SaaS modals/accordions."],
      interviewRelevance: ["Heavy focus in Frontend/UI Engineering interviews (landmarks, ARIA, `<dialog>`)."],
      connectionToPrevious: "Extends form accessibility (Module 4) across full application landmarks and interactive primitives.",
    },
    hinglish: {
      whatIsIt:
        "Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<article>`, `<footer>`) aur native elements (`<details>`, `<dialog>`) browser ki Accessibility Tree automatically build karte hain taaki keyboard aur screen readers seamlessly kaam karein.",
      whyItMatters:
        "Har jagah `<div>` aur `<div onclick>` lagane se Tab focus, Enter/Space key press aur WCAG accessibility breaks hote hain.",
      whereUsed:
        "Dashboards, FAQ accordions (`<details>`), aur accessible dialogs (`<dialog>`) mein.",
      howItWorksInternally:
        "Browser DOM ke saath ek parallel Accessibility Tree banata hai jisme har element ka Role, Name aur State hota hai. `<details>/<summary>` bina JavaScript ke accordion expand/collapse aur keyboard handling khud deta hai.",
      detailedExplanation:
        "ARIA ka Pehla Rule yaad rakhein: jab native HTML element (`<button>`, `<a>`, `<dialog>`) maujood ho toh kabhi `div role=\"button\"` mat banayein.",
      mentalModel: "Semantic HTML -> Free Accessibility Tree + Free Keyboard Support.",
      syntaxAndTerminology: ["`<main>` (page mein ek baar)", "`<details><summary>...</summary></details>`"],
      stepByStepExamples: [
        {
          title: "Native Accordion inside `<main>` Landmark",
          code: `<main>\n  <article>\n    <h2>HTML Landmarks</h2>\n    <details>\n      <summary>Why use native details?</summary>\n      <p>Built-in keyboard focus & toggle with zero JS!</p>\n    </details>\n  </article>\n</main>`,
          walkthrough: "`<summary>` click ya Enter dabane par natively expand hota hai.",
          expectedOutput: "Working accessible interactive toggle inside `<main>`.",
        },
      ],
      visualDiagramAscii: `DOM (<main> -> <details>) ===> Accessibility Tree (landmark + disclosure state)`,
      revisionNotes: {
        keyDefinitions: [{ term: "First Rule of ARIA", definition: "Native semantic element hamesha custom `div` + ARIA role se behtar hota hai." }],
        syntaxReference: ["`<main>`", "`<article>`", "`<details><summary>`"],
        interviewBullets: ["ARIA Rule #1 aur native `<dialog>.showModal()` advantages."],
      },
      commonMistakes: [{ mistake: "Clickable card button ko `<div onclick>` se banana.", fix: "Real `<button>` ya `<a href>` use karein." }],
      industryApplications: ["Enterprise dashboards aur accessible modals."],
      interviewRelevance: ["Accessibility Tree, ARIA, aur semantic HTML landmarks."],
      connectionToPrevious: "Module 4 ki form accessibility ko full-page architecture tak le jaata hai.",
    },
    exercises: [
      {
        id: "html-ex-m5-landmarks",
        kind: "practical_lab",
        difficulty: "advanced",
        promptEn:
          "Author a complete semantic layout containing `<header>`, `<nav>`, `<main>` with an `<article>` and native interactive `<details><summary>`, plus a `<footer>`.",
        promptHinglish:
          "Semantic structure banayein jisme `<header>`, `<nav>`, `<main>` (with `<article>` & `<details><summary>`), aur `<footer>` shamil hon.",
        starterCode: `<header>\n  <nav><a href="#guide">Guide</a></nav>\n</header>\n<!-- Add <main>, <article>, <details>/<summary>, and <footer> -->\n`,
        language: "html",
        expectedDomChecks: ["<header", "<nav", "<main", "<article", "<details", "<summary", "<footer"],
        testCases: [
          { id: "html-m5-tc1", input: "Contains landmarks <header>, <nav>, <main>, <article>, <footer>", args: ["<header", "<nav", "<main", "<footer"], expected: true },
          { id: "html-m5-tc2", input: "Contains native <details> and <summary>", args: ["<details", "<summary"], expected: true },
        ],
        explanationEn: "Structure `<main id=\"guide\"><article><h2>...</h2><details><summary>...</summary><p>...</p></details></article></main><footer>...</footer>`.",
        explanationHinglish: "`<main>`, `<article>`, `<details>/<summary>` aur `<footer>` properly nest karein.",
      },
      {
        id: "html-mcq-m5",
        kind: "assessment_mcq",
        difficulty: "advanced",
        promptEn: "Which native element pair creates a keyboard-accessible expand/collapse widget without writing any JavaScript?",
        promptHinglish: "Bina ek bhi line JavaScript likhe keyboard-accessible expand/collapse widget kaunse native tags se banta hai?",
        options: [
          "`<section>` and `<span>`",
          "`<details>` wrapping a `<summary>` element",
          "`<marquee>` and `<legend>`",
          "`<article>` and `<aside>`",
        ],
        correctIndex: 1,
        explanationEn: "`<details>` with a first-child `<summary>` builds an interactive browser-native accordion widget.",
        explanationHinglish: "`<details>` aur `<summary>` browser mein native accessible accordion banate hain.",
      },
    ],
  },

  // ── L4-M6: SEO METADATA, PERFORMANCE & SECURITY HYGIENE ───────────────────
  {
    id: "html-v2-lesson-6",
    skillSlug: "html",
    moduleId: "html-mod-6",
    moduleTitle: "SEO Metadata, Defer Scripts & Security",
    slug: "seo-metadata-and-security",
    title: "SEO Metadata (`<title>`, Canonical, Open Graph), `<script defer>` & Injection Safety",
    order: 6,
    levelNumber: 4,
    subtopics: ["<title> & <meta name='description'>", "Canonical <link rel='canonical'> & og:* tags", "<script defer> vs blocking script", "DOM XSS risks with unescaped HTML"],
    practiceMode: "frontend_live_preview",
    prerequisites: ["semantic-landmarks-and-aria"],
    estimatedMinutes: 20,
    sourceIds: ["src-html-whatwg", "src-html-mdn-elements"],
    checkpointAssessmentId: "html-assess-placement",
    publicationStatus: "published",
    en: {
      whatIsIt:
        "Production HTML combines discoverable SEO metadata (`<title>`, `<meta description>`, `<link rel=\"canonical\">`), non-blocking script scheduling (`defer`), and XSS-safe DOM boundaries.",
      whyItMatters:
        "Blocking `<script>` tags inside `<head>` freeze first-contentful-paint rendering, missing canonicals split search ranking across URL duplicates, and injecting unsanitized user strings into `innerHTML` causes Cross-Site Scripting (XSS).",
      whereUsed:
        "Public web apps, Next.js `Metadata` exports, marketing pages, and security-audited UI renders.",
      howItWorksInternally:
        "1. `<script src=\"...\">` in `<head>` halts HTML DOM construction until fetched and executed; `<script defer>` fetches concurrently and executes in document order just before `DOMContentLoaded`.\n2. Use `element.textContent = userStr` instead of `element.innerHTML = userStr` when displaying untrusted text so angle brackets are rendered literally rather than parsed as executable `<script>`/`onerror` markup.",
      detailedExplanation:
        "Keep every public page `<title>` unique, accurate (`50-60` chars), paired with a natural `<meta name=\"description\">`, a canonical `<link rel=\"canonical\">`, and Open Graph tags (`og:title`, `og:description`) for social link previews.",
      mentalModel: "Metadata describes the page reliably for crawlers/shares; `defer` keeps rendering fast; `textContent` stops XSS.",
      syntaxAndTerminology: [
        "`<link rel=\"canonical\" href=\"https://cognalyze.example/guide\" />`",
        "`<script src=\"app.js\" defer></script>` (non-blocking ordered execution)",
        "`el.textContent` (safe literal text) vs `el.innerHTML` (HTML parser sink).",
      ],
      stepByStepExamples: [
        {
          title: "Safe Text Rendering vs Unescaped HTML Injection",
          code: `<div id="greeting"></div>\n<p>Inspect Console or Preview for safe literal rendering.</p>`,
          walkthrough: "Setting `.textContent` displays user text safely instead of executing embedded `<img onerror=...>` scripts.",
          expectedOutput: "Renders literal safe output even on angle-bracket strings.",
        },
      ],
      visualDiagramAscii: `Head Parser + <script defer>  -->  HTML parses concurrently (Zero Paint Stall!)  -->  Runs ordered before DOMContentLoaded`,
      revisionNotes: {
        keyDefinitions: [
          { term: "`defer` vs `async`", definition: "`defer` preserves script order and runs after parsing; `async` runs immediately whenever download finishes (unordered)." },
          { term: "`textContent` XSS Guard", definition: "Renders text nodes literally rather than invoking the HTML parser." },
        ],
        syntaxReference: ["`<link rel=\"canonical\" href=\"...\">`", "`<script defer src=\"...\">`", "`node.textContent = val`"],
        interviewBullets: ["Blocking `<script>` vs `async` vs `defer` timeline", "Why `innerHTML` creates DOM XSS risks"],
      },
      commonMistakes: [{ mistake: "Writing `element.innerHTML = apiBio` on user-submitted profiles.", fix: "Use `element.textContent` cleanly." }],
      industryApplications: ["SEO launch checklists and AppSec-hardened frontend widgets."],
      interviewRelevance: ["`async` vs `defer`, canonical URLs, and DOM XSS prevention."],
      connectionToPrevious: "Completes full HTML5 production readiness before styling (CSS) or UI frameworks (React/Next.js).",
    },
    hinglish: {
      whatIsIt:
        "Production HTML SEO tags (`<title>`, `<meta description>`, `canonical`), non-blocking `<script defer>` loading aur XSS-safe text handling ko combine karta hai.",
      whyItMatters:
        "`<head>` mein normal blocking `<script>` lagane se page rendering ruk jaati hai, aur user input ko seedhe `innerHTML` mein dalne se Cross-Site Scripting (XSS) vulnerability aati hai.",
      whereUsed:
        "Public landing pages, SEO apps aur security-hardened frontends mein.",
      howItWorksInternally:
        "`<script defer>` parallel mein download hokar DOM parsing poori hone ke baad sequence mein run hota hai. `textContent` `<` aur `>` ko execute hone ke bajaye plain text dikhata hai.",
      detailedExplanation:
        "Har public route par unique `<title>`, accurate `<meta name=\"description\">`, `<link rel=\"canonical\">` aur Open Graph (`og:title`) rakhein.",
      mentalModel: "`defer` speed ke liye; `textContent` XSS rokne ke liye; `canonical` duplicate URL SEO fix ke liye.",
      syntaxAndTerminology: ["`<script defer>`", "`<link rel=\"canonical\">`", "`el.textContent`"],
      stepByStepExamples: [
        {
          title: "Safe Text Output Container",
          code: `<section>\n  <h2>XSS Safe Profile Render</h2>\n  <div id="user-bio">Safe preview container ready</div>\n</section>`,
          walkthrough: "`JS` tab mein `document.getElementById('user-bio').textContent = '<script>'` test karne par tag execute nahi hota, safely text dikhta hai.",
          expectedOutput: "Escaped text rendered cleanly.",
        },
      ],
      visualDiagramAscii: `Parallel Download (<script defer>) -> DOM Parse Completes -> Ordered Script Execution`,
      revisionNotes: {
        keyDefinitions: [{ term: "`defer` vs `async`", definition: "`defer` order maintain karke DOM ke baad chalta hai; `async` download hote hi kisi bhi order mein chal jaata hai." }],
        syntaxReference: ["`<script defer src=\"...\">`", "`el.textContent`"],
        interviewBullets: ["`async` vs `defer` aur `innerHTML` vs `textContent`."],
      },
      commonMistakes: [{ mistake: "Untrusted API string par `innerHTML` lagana.", fix: "Hamesha `textContent` ya proper React escaping use karein." }],
      industryApplications: ["SEO audit readiness aur frontend AppSec."],
      interviewRelevance: ["Script loading lifecycle aur DOM XSS defense."],
      connectionToPrevious: "HTML vertical slice ko CSS aur JS modules se pehle complete production quality par laata hai.",
    },
    exercises: [
      {
        id: "html-ex-m6-seo",
        kind: "practical_lab",
        difficulty: "advanced",
        promptEn:
          "Author semantic SEO head/content metadata markup demonstrating a `<title>`, `<meta name=\"description\">`, `<link rel=\"canonical\">`, and `<main>` article container cleanly.",
        promptHinglish:
          "SEO metadata markup likho jisme `<title>`, `<meta name=\"description\">`, `<link rel=\"canonical\">`, aur `<main>` shamil ho.",
        starterCode: `<head>\n  <title>Cognalyze Web Guide</title>\n  <!-- Add description meta and canonical link -->\n</head>\n<main>\n  <h1>HTML Production Checklist</h1>\n</main>\n`,
        starterJs: `console.log("SEO metadata live check active");`,
        language: "html",
        expectedDomChecks: ["<title", "name=\"description\"", "rel=\"canonical\"", "<main"],
        testCases: [
          { id: "html-m6-tc1", input: "Contains <title> and meta name=\"description\"", args: ["<title", "name=\"description\""], expected: true },
          { id: "html-m6-tc2", input: "Contains link rel=\"canonical\" and <main>", args: ["rel=\"canonical\"", "<main"], expected: true },
        ],
        explanationEn: "Include `<meta name=\"description\" content=\"...\">` and `<link rel=\"canonical\" href=\"https://...\">` cleanly inside document head.",
        explanationHinglish: "`<head>` mein `meta description` aur `link rel=\"canonical\"` add karein.",
      },
      {
        id: "html-mcq-m6",
        kind: "assessment_mcq",
        difficulty: "advanced",
        promptEn: "Which DOM property safely renders untrusted user text (`'<img onerror=alert(1)>'`) without letting the browser parse it as executable HTML?",
        promptHinglish: "Untrusted user text dikhate waqt XSS script execution rokne ke liye kaunsi DOM property safe hai?",
        options: ["innerHTML", "outerHTML", "textContent", "insertAdjacentHTML"],
        correctIndex: 2,
        explanationEn: "`textContent` escapes text purely into character data (TextNode) without invoking the HTML parser, eliminating DOM XSS sinks.",
        explanationHinglish: "`textContent` input ko plain TextNode ki tarah dikhata hai aur HTML/script tags execute nahi hone deta.",
      },
    ],
  },
];

export const HTML_SKILL_PACKAGE: FullSkillPackage = {
  skill: htmlSkill,
  sources: htmlSources,
  curriculumHierarchy: [
    {
      id: "html-mod-0",
      levelNumber: 0,
      levelTitle: "Level 0: Entry Diagnostic",
      title: "Baseline HTML & Accessibility Diagnostic",
      objective: "Evaluate existing knowledge of DOCTYPE, anchor rel security, labels, and landmarks.",
      prerequisiteModuleIds: [],
      topics: [{ id: "html-top-0", slug: "html-diagnostic", title: "Entry Competency Check", subtopics: ["DOCTYPE & Quirks Mode", "Anchor Tabnabbing Security", "Form Labels", "Semantic Landmarks"] }],
      moduleAssessmentId: "html-assess-diagnostic-l0",
    },
    {
      id: "html-mod-1",
      levelNumber: 1,
      levelTitle: "Level 1: Web & HTML Foundations",
      title: "Module 1: Document Structure & Metadata",
      objective: "Author Standards-Mode documents with semantic heading outlines and UTF-8/viewport config.",
      prerequisiteModuleIds: [],
      topics: [{ id: "html-top-1", slug: "html-document-structure", title: "1.1 Document Structure, DOCTYPE & Headings", subtopics: ["<!DOCTYPE html>", "<html lang> & <head>", "<meta viewport>", "h1–h6 semantic hierarchy"], lessonSlug: "html-document-structure" }],
      checkpointAssessmentId: "html-chk-m1",
    },
    {
      id: "html-mod-2",
      levelNumber: 1,
      levelTitle: "Level 1: Web & HTML Foundations",
      title: "Module 2: Anchor Tags, Navigation & Links",
      objective: "Master internal/external hyperlinks, fragments, mailto/tel protocols, and tabnabbing defense.",
      prerequisiteModuleIds: ["html-mod-1"],
      topics: [{ id: "html-top-2", slug: "anchor-tags-and-navigation", title: "2.1 Anchor (<a>) Tag & Link Attributes", subtopics: ["href vs display text", "target='_blank' & rel='noopener noreferrer'", "mailto:/tel:/#fragments", "<a> vs <button>"], lessonSlug: "anchor-tags-and-navigation" }],
      checkpointAssessmentId: "html-chk-m1",
    },
    {
      id: "html-mod-3",
      levelNumber: 2,
      levelTitle: "Level 2: Content, Tables & Media",
      title: "Module 3: Tables & Responsive Media",
      objective: "Prevent CLS layout shifts and build screen-reader-friendly data tables.",
      prerequisiteModuleIds: ["html-mod-2"],
      topics: [{ id: "html-top-3", slug: "tables-and-media-elements", title: "3.1 Accessible Tables (<thead>) & Responsive Media", subtopics: ["alt='' vs informative alt", "width/height CLS guard", "<caption>, <thead> & <th scope>"], lessonSlug: "tables-and-media-elements" }],
      moduleAssessmentId: "html-mod-assess-forms",
    },
    {
      id: "html-mod-4",
      levelNumber: 2,
      levelTitle: "Level 2: Content, Tables & Media",
      title: "Module 4: Forms & Native Validation",
      objective: "Build accessible forms with matching labels, fieldsets, and native constraint checks.",
      prerequisiteModuleIds: ["html-mod-3"],
      topics: [{ id: "html-top-4", slug: "forms-labels-and-validation", title: "4.1 Accessible Forms, <label for> & Constraints", subtopics: ["for + id association", "name serialization vs id", "required/minlength/email", "type='button' safety"], lessonSlug: "forms-labels-and-validation" }],
      moduleAssessmentId: "html-mod-assess-forms",
    },
    {
      id: "html-mod-5",
      levelNumber: 3,
      levelTitle: "Level 3: Landmarks, Dialogs & Accessibility",
      title: "Module 5: Semantic Landmarks & ARIA",
      objective: "Structure Accessible Trees via landmarks and native <details>/<dialog> components.",
      prerequisiteModuleIds: ["html-mod-4"],
      topics: [{ id: "html-top-5", slug: "semantic-landmarks-and-aria", title: "5.1 Landmarks (<main>, <article>), <details> & ARIA", subtopics: ["Landmark roles", "Native <details>/<summary>", "Native <dialog>.showModal()", "First Rule of ARIA"], lessonSlug: "semantic-landmarks-and-aria" }],
      moduleAssessmentId: "html-assess-final",
    },
    {
      id: "html-mod-6",
      levelNumber: 4,
      levelTitle: "Level 4: SEO, Performance & Placement",
      title: "Module 6: SEO, <script defer> & DOM Security",
      objective: "Optimize crawlability, script non-blocking loading, and XSS-safe DOM updates.",
      prerequisiteModuleIds: ["html-mod-5"],
      topics: [{ id: "html-top-6", slug: "seo-metadata-and-security", title: "6.1 SEO Meta, Canonical Links, <script defer> & XSS", subtopics: ["Canonical & <title> SEO", "async vs defer execution", "textContent vs innerHTML"], lessonSlug: "seo-metadata-and-security" }],
      moduleAssessmentId: "html-assess-placement",
    },
  ],
  diagnosticAssessment: HTML_DIAGNOSTIC_ASSESSMENT,
  assessments: HTML_ASSESSMENTS,
  placementOverlayModuleIds: ["html-mod-2", "html-mod-4", "html-mod-5", "html-mod-6"],
  lessons: HTML_LESSONS,
  projects: [
    {
      id: "html-v2-proj-portfolio",
      skillSlug: "html",
      title: "Project 1 (Beginner): Semantic Developer Profile & Secure Nav",
      difficulty: "beginner",
      problemStatement:
        "Build a semantic profile webpage featuring `<header>` with `<nav>`, `<h1>` profile title, `<main>` bio `<section>`, external portfolio `<a target=\"_blank\" rel=\"noopener noreferrer\">`, and a `<footer>`.",
      acceptanceCriteria: [
        "Uses `<header>`, `<nav>`, `<main>`, `<h1>`, and `<footer>` landmarks",
        "External `target=\"_blank\"` link includes `rel=\"noopener noreferrer\"`",
        "Zero placeholder text or non-semantic click `<div>` elements",
      ],
      starterTemplate: `<header>\n  <nav aria-label="Primary">\n    <a href="#about">About</a>\n    <a href="https://github.com" target="_blank" rel="noopener noreferrer">GitHub ↗</a>\n  </nav>\n</header>\n<main id="about">\n  <h1>Aarav Mehta — Full-Stack Builder</h1>\n  <section>\n    <h2>Focus Areas</h2>\n    <ul><li>Semantic HTML5</li><li>Accessible Forms</li></ul>\n  </section>\n</main>\n<footer><p>© Cognalyze Portfolio Lab</p></footer>`,
      verificationType: "code_tests",
      automatedChecks: [
        { id: "h-p1-main", label: "Contains <main> and <header>", patternOrExpectation: "<main" },
        { id: "h-p1-rel", label: "Secures external link with noopener", patternOrExpectation: "noopener" },
      ],
      publicationStatus: "published",
      rubric: [
        { id: "h-r1", criterion: "Landmark Semantics (<header>, <nav>, <main>, <footer>)", maxPoints: 50, evidenceRequirement: "All required structural landmarks present" },
        { id: "h-r2", criterion: "Anchor Security (`rel=\"noopener\"`)", maxPoints: 50, evidenceRequirement: "External _blank navigation protected against tabnabbing" },
      ],
    },
    {
      id: "html-v2-proj-accessible-form",
      skillSlug: "html",
      title: "Project 2 (Intermediate): Accessible Registration Form & Plan Table",
      difficulty: "intermediate",
      problemStatement:
        "Create an accessible SaaS registration page combining a `<table>` (with `<caption>`, `<thead>`, `<th scope=\"col\">`, `<tbody>`) alongside a `<form>` containing `<fieldset><legend>`, explicit `<label for>`, email/required native validation, and `<button type=\"submit\">`.",
      acceptanceCriteria: [
        "Data table uses `<caption>`, `<thead>`, `<th scope=\"col\">`, and `<tbody>` cleanly",
        "Form inputs associate matching `<label for=\"...\">` and `id=\"...\"` + `name` attributes",
        "Enforces native `type=\"email\"` and `required` constraints cleanly",
      ],
      starterTemplate: `<main>\n  <table>\n    <caption>Membership Plans</caption>\n    <thead><tr><th scope="col">Tier</th><th scope="col">Price</th></tr></thead>\n    <tbody><tr><th scope="row">Pro</th><td>$12/mo</td></tr></tbody>\n  </table>\n  <form>\n    <fieldset>\n      <legend>Sign Up</legend>\n      <label for="reg-email">Email</label>\n      <input id="reg-email" name="email" type="email" required />\n      <button type="submit">Create Account</button>\n    </fieldset>\n  </form>\n</main>`,
      verificationType: "code_tests",
      automatedChecks: [
        { id: "h-p2-table", label: "Includes semantic <table> + <caption> + scope", patternOrExpectation: "scope=\"col\"" },
        { id: "h-p2-form", label: "Includes <fieldset> + <label for> + email constraint", patternOrExpectation: "type=\"email\"" },
      ],
      publicationStatus: "published",
      rubric: [
        { id: "h2-r1", criterion: "WCAG Table Markup", maxPoints: 45, evidenceRequirement: "Includes <caption>, <thead>, and scope='col'" },
        { id: "h2-r2", criterion: "Form Accessibility & Native Validation", maxPoints: 55, evidenceRequirement: "Matching label/id pairs + fieldset + required/email" },
      ],
    },
    {
      id: "html-v2-proj-event-portal",
      skillSlug: "html",
      title: "Project 3 (Advanced): Accessible Event Schedule with <details> & SEO Meta",
      difficulty: "advanced",
      problemStatement:
        "Author a production HTML portal combining SEO `<head>` tags (`<title>`, `<meta name=\"description\">`, `<link rel=\"canonical\">`), `<main><article>`, interactive zero-JS `<details><summary>` FAQ disclosure, and `<footer>`.",
      acceptanceCriteria: [
        "Includes `<title>`, `<meta name=\"description\">`, and `<link rel=\"canonical\">`",
        "Uses semantic `<main>`, `<article>`, and interactive `<details>/<summary>`",
        "Zero non-semantic interactive controls",
      ],
      starterTemplate: `<head>\n  <title>Cognalyze Tech Summit Schedule</title>\n  <meta name="description" content="Hands-on engineering workshops and schedule." />\n  <link rel="canonical" href="https://cognalyze.example/summit" />\n</head>\n<main>\n  <article>\n    <h1>Engineering Summit</h1>\n    <details>\n      <summary>Session Prerequisites</summary>\n      <p>Laptop with modern browser and HTML fundamentals.</p>\n    </details>\n  </article>\n</main>\n<footer><p>© Cognalyze Summit</p></footer>`,
      verificationType: "code_tests",
      automatedChecks: [
        { id: "h-p3-seo", label: "Contains canonical & meta description", patternOrExpectation: "rel=\"canonical\"" },
        { id: "h-p3-details", label: "Uses native <details>/<summary>", patternOrExpectation: "<details" },
      ],
      publicationStatus: "published",
      rubric: [
        { id: "h3-r1", criterion: "SEO Head Hygiene", maxPoints: 45, evidenceRequirement: "Title, description meta, and canonical present" },
        { id: "h3-r2", criterion: "Accessible Landmarks & Interactive Disclosure", maxPoints: 55, evidenceRequirement: "Semantic main/article + native details/summary" },
      ],
    },
  ],
  finalAssessmentQuestionIds: ["html-fin-q1", "html-fin-q2", "html-fin-q3", "html-fin-q4"],
};
