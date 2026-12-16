/**
 * lib/skills/v2/source-registry.ts
 *
 * Official, license-respecting, domain-allowlisted Source Registry for
 * Cognalyze Skill Practice v2 lessons and assessments.
 * Rejects scraped commercial prep sheets or low-trust aggregators.
 */

import { SkillSourceRecord } from "./types";

export const TRUSTED_SOURCE_PUBLISHERS: Record<
  string,
  { hostPatterns: string[]; trustLevel: "official" | "standard" | "academic" | "permitted_media" }
> = {
  "Python Software Foundation": { hostPatterns: ["docs.python.org", "peps.python.org"], trustLevel: "official" },
  "OpenJDK / Oracle Dev.java": { hostPatterns: ["dev.java", "docs.oracle.com"], trustLevel: "official" },
  "Meta / React Team": { hostPatterns: ["react.dev"], trustLevel: "official" },
  "Vercel / Next.js": { hostPatterns: ["nextjs.org"], trustLevel: "official" },
  "MDN Web Docs": { hostPatterns: ["developer.mozilla.org"], trustLevel: "standard" },
  "PostgreSQL Global Dev Group": { hostPatterns: ["www.postgresql.org"], trustLevel: "official" },
  "NumPy Developers": { hostPatterns: ["numpy.org"], trustLevel: "official" },
  "pandas-dev": { hostPatterns: ["pandas.pydata.org"], trustLevel: "official" },
  "Scikit-learn Consortium": { hostPatterns: ["scikit-learn.org"], trustLevel: "official" },
  "PyTorch Foundation": { hostPatterns: ["pytorch.org"], trustLevel: "official" },
  "OWASP Foundation": { hostPatterns: ["owasp.org", "cheatsheetseries.owasp.org"], trustLevel: "standard" },
  "Kubernetes / CNCF": { hostPatterns: ["kubernetes.io"], trustLevel: "official" },
  "Docker Docs": { hostPatterns: ["docs.docker.com"], trustLevel: "official" },
  "SQLite Consortium": { hostPatterns: ["www.sqlite.org", "sqlite.org"], trustLevel: "official" },
  "freeCodeCamp / YouTube (Permitted)": { hostPatterns: ["www.youtube.com", "youtube.com"], trustLevel: "permitted_media" },
  // Batch 01 — Programming Languages & Foundations
  "MIT OpenCourseWare": { hostPatterns: ["ocw.mit.edu"], trustLevel: "academic" },
  "Harvard CS50": { hostPatterns: ["cs50.harvard.edu"], trustLevel: "academic" },
  "cppreference.com (C/C++ Community Reference)": { hostPatterns: ["en.cppreference.com"], trustLevel: "standard" },
  "Ecma International (TC39)": { hostPatterns: ["tc39.es"], trustLevel: "official" },
  "TypeScript Team (Microsoft)": { hostPatterns: ["www.typescriptlang.org", "typescriptlang.org"], trustLevel: "official" },
  "Go Project (Google)": { hostPatterns: ["go.dev"], trustLevel: "official" },
  "The Rust Project": { hostPatterns: ["doc.rust-lang.org"], trustLevel: "official" },
  "Kotlin Foundation / JetBrains": { hostPatterns: ["kotlinlang.org"], trustLevel: "official" },
  "Swift.org": { hostPatterns: ["www.swift.org", "swift.org"], trustLevel: "official" },
  "The PHP Group": { hostPatterns: ["www.php.net", "php.net"], trustLevel: "official" },
  "Microsoft Learn (.NET / C#)": { hostPatterns: ["learn.microsoft.com"], trustLevel: "official" },
  "Dart Team (Google)": { hostPatterns: ["dart.dev"], trustLevel: "official" },
  "WHATWG (HTML Living Standard)": { hostPatterns: ["html.spec.whatwg.org"], trustLevel: "standard" },
};

export const V2_VERIFIED_SOURCES: SkillSourceRecord[] = [
  // Python
  {
    id: "src-py-docs-tutorial",
    skillSlug: "python",
    title: "The Python Tutorial & Language Reference",
    publisher: "Python Software Foundation",
    url: "https://docs.python.org/3/tutorial/index.html",
    sourceType: "official_docs",
    licenseOrPermission: "PSF License / Official Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-13",
    summary: "Authoritative semantics for Python execution model, data structures, scopes, modules, and exceptions.",
  },
  {
    id: "src-py-datamodel",
    skillSlug: "python",
    title: "Python Data Model (Dunder Protocols & Mutability)",
    publisher: "Python Software Foundation",
    url: "https://docs.python.org/3/reference/datamodel.html",
    sourceType: "official_docs",
    licenseOrPermission: "PSF License / Official Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-13",
    summary: "Internal reference on object identity, reference counting, descriptors, and iterators.",
  },
  {
    id: "src-py-collections",
    skillSlug: "python",
    title: "collections & itertools Standard Library Docs",
    publisher: "Python Software Foundation",
    url: "https://docs.python.org/3/library/collections.html",
    sourceType: "official_docs",
    licenseOrPermission: "PSF License / Official Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-13",
    summary: "Reference documentation for Counter, deque, defaultdict, and O(1) dictionary lookups.",
  },
  {
    id: "src-py-errors",
    skillSlug: "python",
    title: "Errors, Exceptions & Context Managers (Python Docs)",
    publisher: "Python Software Foundation",
    url: "https://docs.python.org/3/tutorial/errors.html",
    sourceType: "official_docs",
    licenseOrPermission: "PSF License / Official Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-15",
    summary: "Authoritative coverage of exception chaining (raise ... from), cleanup finally blocks, and with context managers.",
  },
  {
    id: "src-py-classes",
    skillSlug: "python",
    title: "Python Classes, Inheritance & C3 Method Resolution Order",
    publisher: "Python Software Foundation",
    url: "https://docs.python.org/3/tutorial/classes.html",
    sourceType: "official_docs",
    licenseOrPermission: "PSF License / Official Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-15",
    summary: "Official semantics for class vs instance namespaces, super() MRO, descriptors, and iterators/generators.",
  },
  {
    id: "src-py-asyncio-typing",
    skillSlug: "python",
    title: "Python typing & asyncio Official Library Reference",
    publisher: "Python Software Foundation",
    url: "https://docs.python.org/3/library/asyncio.html",
    sourceType: "official_docs",
    licenseOrPermission: "PSF License / Official Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-15",
    summary: "Concurrency event-loop primitives, coroutine scheduling, GIL trade-offs, and runtime context management.",
  },

  // Java
  {
    id: "src-java-dev-learn",
    skillSlug: "java",
    title: "Dev.java — Mastering Java Language & Collections",
    publisher: "OpenJDK / Oracle Dev.java",
    url: "https://dev.java/learn/",
    sourceType: "official_docs",
    licenseOrPermission: "Official OpenJDK Documentation Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-13",
    summary: "Official Java developer guide covering types, OOP, generics, lambda streams, and collections.",
  },
  {
    id: "src-java-se-spec",
    skillSlug: "java",
    title: "Java SE API Specification (java.util Collections & Concurrency)",
    publisher: "OpenJDK / Oracle Dev.java",
    url: "https://docs.oracle.com/en/java/javase/21/docs/api/",
    sourceType: "standard_spec",
    licenseOrPermission: "Official Javadoc Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-13",
    summary: "Standard library contracts for HashMap, ArrayList, Stream API, and CompletableFuture.",
  },

  // React.js
  {
    id: "src-react-learn",
    skillSlug: "react",
    title: "React Official Learn Documentation",
    publisher: "Meta / React Team",
    url: "https://react.dev/learn",
    sourceType: "official_docs",
    licenseOrPermission: "CC-BY-4.0 Official Docs Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-13",
    summary: "Official mental model for describing UI with JSX, thinking in React, state snapshots, and effects.",
  },
  {
    id: "src-react-reference-hooks",
    skillSlug: "react",
    title: "React Built-in Hooks API Reference",
    publisher: "Meta / React Team",
    url: "https://react.dev/reference/react/hooks",
    sourceType: "official_docs",
    licenseOrPermission: "CC-BY-4.0 Official Docs Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-13",
    summary: "Canonical reference for useState, useEffect cleanup, useMemo, useRef, and custom hook rules.",
  },
  {
    id: "src-mdn-dom-events",
    skillSlug: "react",
    title: "MDN Web Docs — Event Propagation & Accessibility Forms",
    publisher: "MDN Web Docs",
    url: "https://developer.mozilla.org/en-US/docs/Learn/Forms",
    sourceType: "standard_spec",
    licenseOrPermission: "CC-BY-SA-2.5 Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-13",
    summary: "Web standards backing accessible form inputs, labels, and browser event handling in React.",
  },
  // HTML Living Standard & MDN Web Docs (Batch 01 / Frontend Vertical Slice)
  {
    id: "src-html-whatwg",
    skillSlug: "html",
    title: "HTML Living Standard — Elements, Semantics & Forms",
    publisher: "WHATWG (HTML Living Standard)",
    url: "https://html.spec.whatwg.org/multipage/",
    sourceType: "standard_spec",
    licenseOrPermission: "BSD / CC-BY 4.0 Open Standard Reference",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-15",
    summary: "Normative browser parsing specification for document trees, anchor relationships, forms, media, and ARIA conformance.",
  },
  {
    id: "src-html-mdn-elements",
    skillSlug: "html",
    title: "MDN Web Docs — HTML Elements, Landmarks & Accessibility",
    publisher: "MDN Web Docs",
    url: "https://developer.mozilla.org/en-US/docs/Web/HTML",
    sourceType: "official_docs",
    licenseOrPermission: "CC-BY-SA-2.5 Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-15",
    summary: "Authoritative developer reference on semantic HTML5 landmarks, accessible forms, anchor rel attributes, and metadata.",
  },

  // Preserved Foundations & Batch 2 (SQL, NumPy, Pandas)
  {
    id: "src-sql-sqlite",
    skillSlug: "sql",
    title: "SQLite Query Language & Window Functions",
    publisher: "SQLite Consortium",
    url: "https://www.sqlite.org/windowfunctions.html",
    sourceType: "standard_spec",
    licenseOrPermission: "Public Domain Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-13",
    summary: "Official specification for SQL window framing, PARTITION BY, and aggregation execution order.",
  },
  {
    id: "src-sql-postgresql",
    skillSlug: "sql",
    title: "PostgreSQL Official Tutorial & Query Performance Documentation",
    publisher: "PostgreSQL Global Dev Group",
    url: "https://www.postgresql.org/docs/current/queries-table-expressions.html",
    sourceType: "official_docs",
    licenseOrPermission: "PostgreSQL License / Official Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-13",
    summary: "Authoritative SQL execution pipeline: joins, WHERE vs HAVING filters, CTEs, and grouping sets.",
  },
  {
    id: "src-numpy-broadcasting",
    skillSlug: "numpy",
    title: "NumPy User Guide — Broadcasting & Vectorized Array Fundamentals",
    publisher: "NumPy Developers",
    url: "https://numpy.org/doc/stable/user/basics.broadcasting.html",
    sourceType: "official_docs",
    licenseOrPermission: "BSD-3-Clause Official Docs Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-13",
    summary: "Official specification of trailing-dimension broadcasting alignment, strides, and vectorized arithmetic.",
  },
  {
    id: "src-numpy-ndarray",
    skillSlug: "numpy",
    title: "NumPy Reference — The N-Dimensional Array (ndarray)",
    publisher: "NumPy Developers",
    url: "https://numpy.org/doc/stable/reference/arrays.ndarray.html",
    sourceType: "official_docs",
    licenseOrPermission: "BSD-3-Clause Official Docs Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-13",
    summary: "Contiguous C/Fortran memory strides, views vs copies, and dtype numeric overflow boundaries.",
  },
  {
    id: "src-pandas-indexing",
    skillSlug: "pandas",
    title: "pandas User Guide — Indexing, Selecting & Copy-on-Write",
    publisher: "pandas-dev",
    url: "https://pandas.pydata.org/docs/user_guide/indexing.html",
    sourceType: "official_docs",
    licenseOrPermission: "BSD-3-Clause Official Docs Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-13",
    summary: "Official guidance on .loc vs .iloc indexing semantics and eliminating SettingWithCopyWarning bugs.",
  },
  {
    id: "src-pandas-groupby",
    skillSlug: "pandas",
    title: "pandas User Guide — GroupBy: Split-Apply-Combine & Merge",
    publisher: "pandas-dev",
    url: "https://pandas.pydata.org/docs/user_guide/groupby.html",
    sourceType: "official_docs",
    licenseOrPermission: "BSD-3-Clause Official Docs Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-13",
    summary: "Authoritative behavior for named aggregations, transform(), merge() cardinality, and missing-key handling.",
  },
  {
    id: "src-owasp-top10",
    skillSlug: "owasp-top-10",
    title: "OWASP Top 10 & Cheat Sheet Series",
    publisher: "OWASP Foundation",
    url: "https://cheatsheetseries.owasp.org/",
    sourceType: "standard_spec",
    licenseOrPermission: "CC-BY-SA-4.0 Open Security Standard",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-13",
    summary: "Authoritative defensive guidance for authentication, access control, injection, and secrets hygiene.",
  },

  // Batch 01 — Programming Foundations, C, C++, JavaScript, TypeScript & Cross-Language Registry
  {
    id: "src-pf-mit-ocw",
    skillSlug: "programming-fundamentals",
    title: "MIT OCW — Introduction to Computer Science and Programming",
    publisher: "MIT OpenCourseWare",
    url: "https://ocw.mit.edu/",
    sourceType: "academic_text",
    licenseOrPermission: "CC-BY-NC-SA 4.0 Open Educational Resource",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Foundational academic treatment of computation, abstraction, decomposition, testing, and algorithmic complexity.",
  },
  {
    id: "src-pf-harvard-cs50",
    skillSlug: "programming-fundamentals",
    title: "Harvard CS50 — Computational Thinking, Control Flow & Problem Decomposition",
    publisher: "Harvard CS50",
    url: "https://cs50.harvard.edu/",
    sourceType: "academic_text",
    licenseOrPermission: "CC-BY-NC-SA 4.0 Open Courseware Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Language-neutral entry principles covering pseudocode, memory intuition, edge cases, and debugging methodology.",
  },
  {
    id: "src-c-cppref",
    skillSlug: "c-programming",
    title: "cppreference — C Language & Standard Library Reference (C17/C23)",
    publisher: "cppreference.com (C/C++ Community Reference)",
    url: "https://en.cppreference.com/w/c",
    sourceType: "standard_spec",
    licenseOrPermission: "CC-BY-SA 3.0 Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Authoritative specification of C storage classes, pointer arithmetic, malloc/free lifetime, structs, and undefined behavior.",
  },
  {
    id: "src-c-memory-stdlib",
    skillSlug: "c-programming",
    title: "cppreference — C Dynamic Memory Management (<stdlib.h>)",
    publisher: "cppreference.com (C/C++ Community Reference)",
    url: "https://en.cppreference.com/w/c/memory",
    sourceType: "standard_spec",
    licenseOrPermission: "CC-BY-SA 3.0 Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Precise contract semantics for malloc, calloc, realloc, free, null handling, and pointer provenance.",
  },
  {
    id: "src-cpp-cppref",
    skillSlug: "cpp",
    title: "cppreference — Modern C++ Language & STL Reference (C++20)",
    publisher: "cppreference.com (C/C++ Community Reference)",
    url: "https://en.cppreference.com/w/cpp",
    sourceType: "standard_spec",
    licenseOrPermission: "CC-BY-SA 3.0 Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Reference semantics for RAII, Rule of 0/3/5, smart pointers, virtual dispatch, STL iterators, templates, and concurrency.",
  },
  {
    id: "src-cpp-memory-raii",
    skillSlug: "cpp",
    title: "cppreference — Dynamic Memory & Smart Pointers (<memory>)",
    publisher: "cppreference.com (C/C++ Community Reference)",
    url: "https://en.cppreference.com/w/cpp/memory",
    sourceType: "standard_spec",
    licenseOrPermission: "CC-BY-SA 3.0 Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Ownership semantics for std::unique_ptr, std::shared_ptr, std::weak_ptr, and deterministic resource cleanup.",
  },
  {
    id: "src-js-mdn-guide",
    skillSlug: "javascript",
    title: "MDN Web Docs — JavaScript Guide, Closures & Event Loop",
    publisher: "MDN Web Docs",
    url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide",
    sourceType: "official_docs",
    licenseOrPermission: "CC-BY-SA-2.5 Reference Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Canonical explanations of lexical closures, prototypes, this binding, Promises, and async/await semantics.",
  },
  {
    id: "src-js-ecma262",
    skillSlug: "javascript",
    title: "ECMAScript Language Specification (ECMA-262)",
    publisher: "Ecma International (TC39)",
    url: "https://tc39.es/ecma262/",
    sourceType: "standard_spec",
    licenseOrPermission: "Ecma Official Specification Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Normative specification for execution contexts, coercion rules, equality algorithms, and microtask job queues.",
  },
  {
    id: "src-ts-handbook",
    skillSlug: "typescript",
    title: "TypeScript Official Handbook (Narrowing, Generics & Type Manipulation)",
    publisher: "TypeScript Team (Microsoft)",
    url: "https://www.typescriptlang.org/docs/handbook/intro.html",
    sourceType: "official_docs",
    licenseOrPermission: "Apache-2.0 Official Docs Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Authoritative coverage of structural subtyping, unknown vs never, discriminated unions, generics, and mapped types.",
  },
  {
    id: "src-ts-narrowing",
    skillSlug: "typescript",
    title: "TypeScript Reference — Narrowing & Type Predicates",
    publisher: "TypeScript Team (Microsoft)",
    url: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
    sourceType: "official_docs",
    licenseOrPermission: "Apache-2.0 Official Docs Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Control-flow type narrowing, exhaustiveness checking with never, and compile-time vs runtime validation.",
  },
  {
    id: "src-go-docs",
    skillSlug: "go",
    title: "Go Official Documentation & Effective Go",
    publisher: "Go Project (Google)",
    url: "https://go.dev/doc/",
    sourceType: "official_docs",
    licenseOrPermission: "BSD-3-Clause Official Docs Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Official Go language reference for slices, implicit interfaces, explicit errors, goroutines, and channels.",
  },
  {
    id: "src-rust-book",
    skillSlug: "rust",
    title: "The Rust Programming Language & Official Reference",
    publisher: "The Rust Project",
    url: "https://doc.rust-lang.org/book/",
    sourceType: "official_docs",
    licenseOrPermission: "MIT / Apache-2.0 Official Docs Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Official Rust reference covering ownership, borrowing, lifetimes, traits, Result/Option, and Send/Sync.",
  },
  {
    id: "src-kotlin-docs",
    skillSlug: "kotlin",
    title: "Kotlin Official Language & Coroutines Documentation",
    publisher: "Kotlin Foundation / JetBrains",
    url: "https://kotlinlang.org/docs/",
    sourceType: "official_docs",
    licenseOrPermission: "Apache-2.0 Official Docs Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Canonical guide for Kotlin null-safety, data/sealed classes, scope functions, and structured coroutines.",
  },
  {
    id: "src-swift-docs",
    skillSlug: "swift",
    title: "The Swift Programming Language Guide",
    publisher: "Swift.org",
    url: "https://www.swift.org/documentation/",
    sourceType: "official_docs",
    licenseOrPermission: "Apache-2.0 Official Docs Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Authoritative documentation for value semantics, Optionals, protocol-oriented design, ARC, and Actors.",
  },
  {
    id: "src-php-manual",
    skillSlug: "php",
    title: "PHP Manual — Language Reference, PDO & Security",
    publisher: "The PHP Group",
    url: "https://www.php.net/manual/",
    sourceType: "official_docs",
    licenseOrPermission: "CC-BY 3.0 Official Manual Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Official PHP 8 manual covering strict types, traits, PDO prepared statements, sessions, and web security.",
  },
  {
    id: "src-csharp-docs",
    skillSlug: "csharp",
    title: "Microsoft C# Language Guide (.NET / LINQ / Async)",
    publisher: "Microsoft Learn (.NET / C#)",
    url: "https://learn.microsoft.com/dotnet/csharp/",
    sourceType: "official_docs",
    licenseOrPermission: "CC-BY-4.0 Official Docs Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Official C# specification and .NET guide for CLR value/reference types, LINQ deferred queries, and async/await.",
  },
  {
    id: "src-dart-docs",
    skillSlug: "dart",
    title: "Dart Language Guides (Null Safety, Streams & Isolates)",
    publisher: "Dart Team (Google)",
    url: "https://dart.dev/guides",
    sourceType: "official_docs",
    licenseOrPermission: "BSD-3-Clause Official Docs Link",
    verificationStatus: "verified",
    lastVerifiedAt: "2026-12-14",
    summary: "Official Dart guides covering sound null safety, mixins, records/patterns, async streams, and isolates.",
  },
];

export function validateSourceUrl(url: string, publisher: string): { valid: boolean; reason?: string } {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") {
      return { valid: false, reason: "Only HTTPS source URLs are allowed." };
    }
    const pubConfig = TRUSTED_SOURCE_PUBLISHERS[publisher];
    if (!pubConfig) {
      return { valid: false, reason: `Publisher '${publisher}' is not in the approved source registry.` };
    }
    const matchesHost = pubConfig.hostPatterns.some(
      (h) => parsed.hostname === h || parsed.hostname.endsWith(`.${h}`)
    );
    if (!matchesHost) {
      return { valid: false, reason: `Hostname '${parsed.hostname}' does not match publisher '${publisher}'.` };
    }
    return { valid: true };
  } catch {
    return { valid: false, reason: "Invalid URL format." };
  }
}

export function getVerifiedSourcesForSkill(skillSlug: string): SkillSourceRecord[] {
  return V2_VERIFIED_SOURCES.filter(
    (s) => s.skillSlug === skillSlug && s.verificationStatus === "verified"
  );
}

const TRUSTED_VIDEO_HOSTS = [
  "youtube.com",
  "www.youtube.com",
  "youtu.be",
  "vimeo.com",
  "player.vimeo.com",
  "ocw.mit.edu",
  "cs50.harvard.edu",
  "cognalyze.app",
  "cdn.cognalyze.app",
  "videodelivery.net",
  "cloudflarestream.com",
];

export function validateVideoResourceUrl(url: string): { valid: boolean; reason?: string } {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") {
      return { valid: false, reason: "Only HTTPS video URLs are permitted." };
    }
    const host = parsed.hostname.toLowerCase();
    const okHost = TRUSTED_VIDEO_HOSTS.some(
      (h) => host === h || host.endsWith(`.${h}`)
    );
    if (!okHost) {
      return {
        valid: false,
        reason: `Video host '${parsed.hostname}' is not in the permitted educational media allowlist.`,
      };
    }
    return { valid: true };
  } catch {
    return { valid: false, reason: "Invalid video URL format." };
  }
}
