/**
 * lib/projects/ast-graph.ts
 * Deterministic Structural Symbol, API Endpoint, Schema, Data-Flow & Static Risk Extractor
 * for Cognalyze Project Intelligence Lab 2.0.
 *
 * Replaces shallow keyword `.includes()` scanning with verifiable structural observations
 * anchored directly to exact file paths, function/route definitions, schema tables,
 * error-handling boundaries, and security primitives.
 */

import crypto from "crypto";
import {
  DataFlowEdge,
  ExtractedApiEndpoint,
  ExtractedDbTable,
  ProjectDomainType,
  ProjectFinding,
  ProjectSnapshot,
  StructuralSymbolNode,
} from "./types";

export interface ExtractedProjectStructure {
  symbols: StructuralSymbolNode[];
  dataFlowEdges: DataFlowEdge[];
  apiEndpoints: ExtractedApiEndpoint[];
  dbTables: ExtractedDbTable[];
  errorHandlingCoverage: {
    routesChecked: number;
    withTryCatch: number;
    withValidation: number;
    withAuthGuard: number;
    notes: string;
  };
  structuralSummaryText: string;
  staticDeepFindings: ProjectFinding[];
}

function inferApiRouteFromFile(filePath: string): string {
  const m = filePath.match(/\/api\/(.+?)\/route\.[jt]sx?$/i);
  if (m && m[1]) return `/api/${m[1].replace(/\[([^\]]+)\]/g, ":$1")}`;
  return filePath;
}

export function extractProjectStructureGraph(params: {
  snapshot: ProjectSnapshot | null;
  domainType: ProjectDomainType;
}): ExtractedProjectStructure {
  const { snapshot, domainType } = params;
  const excerpts = snapshot?.fileExcerpts || [];
  const fileTree = snapshot?.fileTree || [];

  const symbols: StructuralSymbolNode[] = [];
  const dataFlowEdges: DataFlowEdge[] = [];
  const apiEndpoints: ExtractedApiEndpoint[] = [];
  const dbTables: ExtractedDbTable[] = [];
  const staticDeepFindings: ProjectFinding[] = [];

  for (const file of excerpts) {
    const p = file.path;
    const text = file.content;

    // 1. React / UI Components + client-to-API fetch edges
    const compMatches = text.matchAll(
      /export\s+(?:default\s+)?function\s+([A-Z][A-Za-z0-9_]*)\s*\(/g
    );
    for (const cm of compMatches) {
      const name = cm[1];
      const fetchCalls = Array.from(text.matchAll(/fetch\(\s*[`"'](\/api\/[^`"'\s$?]+)/g)).map(
        (m) => m[1]
      );
      symbols.push({
        id: `sym_comp_${name}_${p}`,
        kind: "component",
        name,
        filePath: p,
        details: fetchCalls.length > 0 ? `Calls APIs: ${Array.from(new Set(fetchCalls)).join(", ")}` : "UI component",
        connections: Array.from(new Set(fetchCalls)),
      });
      for (const apiPath of Array.from(new Set(fetchCalls)).slice(0, 6)) {
        dataFlowEdges.push({
          from: `${name} (${p})`,
          to: apiPath,
          mechanism: "HTTP fetch()",
          filePath: p,
          verified: true,
        });
      }
    }

    // 2. Backend HTTP Route Handlers (Next.js App Router, Express, FastAPI, Flask)
    const nextHandlers = Array.from(
      text.matchAll(/export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE)\s*\(/g)
    ).map((m) => m[1]);
    const expressHandlers = Array.from(
      text.matchAll(/(?:app|router)\.(get|post|put|patch|delete)\(\s*[`"']([^`"']+)[`"']/gi)
    ).map((m) => ({ method: m[1].toUpperCase(), path: m[2] }));
    const pyHandlers = Array.from(
      text.matchAll(/@(?:app|router)\.(get|post|put|patch|delete|route)\(\s*[`"']([^`"']+)[`"']/gi)
    ).map((m) => ({ method: m[1].toUpperCase() === "ROUTE" ? "ANY" : m[1].toUpperCase(), path: m[2] }));

    const hasAuthCheck =
      /(requireAuth|requireOwnedProject|getAuthenticatedContext|getServerSession|verifyToken|jwt\.verify|Depends\(|authorization|auth\.uid)/i.test(
        text
      );
    const hasTryCatch = /\btry\s*\{[\s\S]*?\}\s*catch|\bexcept\b/.test(text);
    const hasValidation =
      /(status:\s*400|status:\s*422|res\.status\(400\)|zod|safeParse|HTTPException|if\s*\(\s*!.*trim\(\)|Schema)/i.test(
        text
      );

    for (const m of nextHandlers) {
      const apiPath = inferApiRouteFromFile(p);
      apiEndpoints.push({
        method: m,
        path: apiPath,
        filePath: p,
        hasAuthCheck,
        hasTryCatch,
        hasValidation,
      });
    }
    for (const eh of expressHandlers) {
      apiEndpoints.push({
        method: eh.method,
        path: eh.path,
        filePath: p,
        hasAuthCheck,
        hasTryCatch,
        hasValidation,
      });
    }
    for (const ph of pyHandlers) {
      apiEndpoints.push({
        method: ph.method,
        path: ph.path,
        filePath: p,
        hasAuthCheck,
        hasTryCatch,
        hasValidation,
      });
    }

    if (nextHandlers.length > 0 || expressHandlers.length > 0 || pyHandlers.length > 0) {
      const methods = [
        ...nextHandlers,
        ...expressHandlers.map((e) => e.method),
        ...pyHandlers.map((py) => py.method),
      ];
      symbols.push({
        id: `sym_api_${p}`,
        kind: "api_route",
        name: inferApiRouteFromFile(p),
        filePath: p,
        details: `Methods: ${Array.from(new Set(methods)).join(", ")} | auth=${hasAuthCheck} | tryCatch=${hasTryCatch} | validation=${hasValidation}`,
        connections: [],
      });

      // API -> DB / External Service data-flow edges
      const dbCalls = text.match(/\.from\(\s*[`"']([a-zA-Z0-9_]+)[`"']\)|INSERT\s+INTO\s+([a-zA-Z0-9_.]+)|SELECT\s+.+\s+FROM\s+([a-zA-Z0-9_.]+)/gi);
      if (dbCalls && dbCalls.length > 0) {
        dataFlowEdges.push({
          from: inferApiRouteFromFile(p),
          to: "Database Storage",
          mechanism: hasAuthCheck ? "Authenticated DB query" : "DB query (auth guard not seen in file)",
          filePath: p,
          verified: true,
        });
      }
      if (/(groq|openai|generativelanguage|anthropic|ollama|callProjectAIGateway|groqFetch)/i.test(text)) {
        dataFlowEdges.push({
          from: inferApiRouteFromFile(p),
          to: "LLM / AI Provider",
          mechanism: "External AI completion call",
          filePath: p,
          verified: true,
        });
      }
    }

    // 3. Exported Server Functions & Classes
    const fnMatches = text.matchAll(
      /export\s+(?:async\s+)?function\s+([a-z][A-Za-z0-9_]*)\s*\(/g
    );
    for (const fm of fnMatches) {
      symbols.push({
        id: `sym_fn_${fm[1]}_${p}`,
        kind: "function",
        name: fm[1],
        filePath: p,
        details: `Exported function in ${p}`,
        connections: [],
      });
    }
    const pyDefs = text.matchAll(/^(?:async\s+)?def\s+([a-zA-Z_][A-Za-z0-9_]*)\s*\(/gm);
    for (const pd of pyDefs) {
      symbols.push({
        id: `sym_pyfn_${pd[1]}_${p}`,
        kind: "function",
        name: pd[1],
        filePath: p,
        details: `Python function in ${p}`,
        connections: [],
      });
    }
    const classMatches = text.matchAll(/(?:export\s+)?class\s+([A-Z][A-Za-z0-9_]*)/g);
    for (const cl of classMatches) {
      symbols.push({
        id: `sym_cls_${cl[1]}_${p}`,
        kind: "class",
        name: cl[1],
        filePath: p,
        details: `Class definition in ${p}`,
        connections: [],
      });
    }

    // 4. SQL / Prisma / Drizzle Tables
    const sqlTables = text.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_.]+)\s*\(([\s\S]*?)\);/gi);
    for (const st of sqlTables) {
      const tableName = st[1];
      const body = st[2];
      const fks = Array.from(body.matchAll(/REFERENCES\s+([a-zA-Z0-9_.]+)/gi)).map((m) => m[1]);
      const cols = body
        .split("\n")
        .map((l) => l.trim().split(/\s+/)[0])
        .filter((c) => c && !/^(PRIMARY|FOREIGN|CONSTRAINT|UNIQUE|CHECK|--)/i.test(c))
        .slice(0, 12);
      dbTables.push({ name: tableName, filePath: p, columns: cols, foreignKeys: fks });
      symbols.push({
        id: `sym_tbl_${tableName}`,
        kind: "db_table",
        name: tableName,
        filePath: p,
        details: `${cols.length} columns; FK refs: ${fks.join(", ") || "none"}`,
        connections: fks,
      });
    }

    const prismaModels = text.matchAll(/model\s+([A-Za-z0-9_]+)\s*\{([\s\S]*?)\}/g);
    for (const pm of prismaModels) {
      const modelName = pm[1];
      const cols = pm[2]
        .split("\n")
        .map((l) => l.trim().split(/\s+/)[0])
        .filter((c) => c && !c.startsWith("//") && !c.startsWith("@@"))
        .slice(0, 12);
      dbTables.push({ name: modelName, filePath: p, columns: cols, foreignKeys: [] });
      symbols.push({
        id: `sym_prisma_${modelName}`,
        kind: "db_table",
        name: modelName,
        filePath: p,
        details: `Prisma model (${cols.length} fields)`,
        connections: [],
      });
    }

    // 5. High-Precision Deep Code & Security Checks
    if (/(`SELECT\s+[^`]*\$\{|"SELECT\s+[^"]*"\s*\+|\bexecute\s*\(\s*f["']SELECT)/i.test(text)) {
      staticDeepFindings.push({
        id: `fnd_${crypto.randomUUID().slice(0, 8)}`,
        dimension: "security",
        severity: "critical",
        title: "Potential SQL string interpolation / concatenation",
        evidenceRef: p,
        origin: "observed",
        provenanceBucket: "verified_observation",
        confidence: "high",
        whyItMatters: "Constructing SQL queries with template interpolation allows SQL injection.",
        whatBreaksInProd: "An attacker can bypass filters or dump/modify unauthorized rows.",
        fixPriority: 1,
        explanation: `Inspected SQL construction pattern interpolating variables directly inside ${p}.`,
        suggestedImprovement: "Switch strictly to parameterized placeholders ($1, ?) or typed ORM query builders.",
        verificationMethod: "Test with quotes (`' OR '1'='1`) and confirm query fails safely / binds as literal.",
        status: "open",
      });
    }

    if (/\beval\s*\(|new\s+Function\s*\(|child_process.*exec\(/i.test(text) && !p.includes("test")) {
      staticDeepFindings.push({
        id: `fnd_${crypto.randomUUID().slice(0, 8)}`,
        dimension: "security",
        severity: "high",
        title: "Dynamic code/shell evaluation call detected",
        evidenceRef: p,
        origin: "observed",
        provenanceBucket: "verified_observation",
        confidence: "medium",
        whyItMatters: "eval(), new Function(), or unsanitized shell exec() risks remote code execution if untrusted input reaches it.",
        whatBreaksInProd: "User-supplied payloads can execute arbitrary system or runtime commands.",
        fixPriority: 1,
        explanation: `Observed dynamic evaluation/execution primitive in ${p}.`,
        suggestedImprovement: "Replace eval with explicit AST/JSON parsing or allowlisted spawn/execFile argument arrays.",
        verificationMethod: "Audit callers of that function and verify with malicious input unit tests.",
        status: "open",
      });
    }

    // Route missing try/catch or auth check on mutation routes (POST/PUT/PATCH/DELETE)
    const isRouteFile = nextHandlers.length > 0 || expressHandlers.length > 0 || pyHandlers.length > 0;
    const hasMutation =
      nextHandlers.some((m) => m !== "GET") ||
      expressHandlers.some((e) => e.method !== "GET") ||
      pyHandlers.some((py) => py.method !== "GET");
    if (isRouteFile && hasMutation && !hasAuthCheck && !/(login|signup|auth|health|demo|webhook)/i.test(p)) {
      staticDeepFindings.push({
        id: `fnd_${crypto.randomUUID().slice(0, 8)}`,
        dimension: "security",
        severity: domainType === "beginner_web" ? "medium" : "high",
        title: "Mutation route lacks visible server-side auth/ownership guard",
        evidenceRef: p,
        origin: "observed",
        provenanceBucket: "verified_observation",
        confidence: "medium",
        whyItMatters: "Without verifying the caller session and record ownership on mutation routes, unauthorized users can modify state.",
        whatBreaksInProd: "Any unauthenticated or cross-tenant HTTP request can trigger writes or deletions.",
        fixPriority: 2,
        explanation: `Route handler ${p} defines write methods (${nextHandlers.join(", ")}) without visible session/ownership verification inside this file.`,
        suggestedImprovement: "Invoke server session authentication at the top of the handler and scope queries strictly to authenticated user ID.",
        verificationMethod: "Send unauthenticated POST (expect 401) and cross-user IDOR request (expect 403/404).",
        status: "open",
      });
    }
    if (isRouteFile && !hasTryCatch && !domainType.startsWith("beginner")) {
      staticDeepFindings.push({
        id: `fnd_${crypto.randomUUID().slice(0, 8)}`,
        dimension: "api",
        severity: "medium",
        title: "Route handler lacks explicit try/catch error boundary",
        evidenceRef: p,
        origin: "observed",
        provenanceBucket: "verified_observation",
        confidence: "high",
        whyItMatters: "Unhandled JSON parse failures or DB timeouts can emit raw 500 stack traces or crash connections.",
        whatBreaksInProd: "Malformed requests or brief upstream outages leave clients hanging or expose internal error details.",
        fixPriority: 3,
        explanation: `Handler ${p} has no outer try/catch error boundary to convert runtime faults into clean structured JSON error responses.`,
        suggestedImprovement: "Wrap request parsing, upstream calls, and DB mutations in try/catch and return sanitized HTTP 400/502/500 JSON.",
        verificationMethod: "Submit invalid JSON body and verify handler returns structured 400 instead of unhandled crash.",
        status: "open",
      });
    }

    // ML Data Leakage Static Check
    if (
      domainType === "applied_ml_ai" &&
      /(StandardScaler|MinMaxScaler|TfidfVectorizer|fit_transform)/i.test(text) &&
      !text.includes("Pipeline(") &&
      /fit_transform\([^)]*\)[\s\S]*train_test_split/.test(text)
    ) {
      staticDeepFindings.push({
        id: `fnd_${crypto.randomUUID().slice(0, 8)}`,
        dimension: "ml_rigor",
        severity: "high",
        title: "Potential preprocessing fit_transform() called before train_test_split()",
        evidenceRef: p,
        origin: "observed",
        provenanceBucket: "verified_observation",
        confidence: "high",
        whyItMatters: "Fitting scalers or vectorizers across the full dataset leaks test distribution statistics into training.",
        whatBreaksInProd: "Offline validation metrics look artificially optimistic while real unseen production accuracy drops.",
        fixPriority: 1,
        explanation: `${p} appears to call fit_transform() prior to splitting train/test sets without a sklearn Pipeline.`,
        suggestedImprovement: "Split data first, then fit preprocessor strictly on X_train inside an sklearn Pipeline (or call .fit on X_train only).",
        verificationMethod: "Wrap preprocessing + estimator in sklearn Pipeline and re-verify cross-validation score.",
        status: "open",
      });
    }
  }

  // Compute route coverage summary
  const routesChecked = apiEndpoints.length;
  const withTryCatch = apiEndpoints.filter((r) => r.hasTryCatch).length;
  const withValidation = apiEndpoints.filter((r) => r.hasValidation).length;
  const withAuthGuard = apiEndpoints.filter((r) => r.hasAuthCheck).length;

  const errorHandlingCoverage = {
    routesChecked,
    withTryCatch,
    withValidation,
    withAuthGuard,
    notes:
      routesChecked === 0
        ? "No HTTP route handlers found in inspected file excerpts."
        : `Across ${routesChecked} inspected endpoints: ${withTryCatch} handle errors (try/catch), ${withValidation} enforce explicit validation, ${withAuthGuard} verify auth/ownership.`,
  };

  const compactSummaryLines = [
    `Indexed ${symbols.length} structural symbols across ${excerpts.length} excerpts (${fileTree.length} total files).`,
    apiEndpoints.length > 0
      ? `API Endpoints (${apiEndpoints.slice(0, 10).length}): ${apiEndpoints
          .slice(0, 10)
          .map((e) => `${e.method} ${e.path} [${e.filePath}; auth=${e.hasAuthCheck}, tryCatch=${e.hasTryCatch}]`)
          .join("; ")}`
      : "API Endpoints: None observed in inspected excerpts.",
    dbTables.length > 0
      ? `Database Tables/Models (${dbTables.length}): ${dbTables
          .slice(0, 8)
          .map((t) => `${t.name} (${t.columns.slice(0, 5).join(",")})`)
          .join("; ")}`
      : "Database Tables/Models: None extracted.",
    dataFlowEdges.length > 0
      ? `Observed Data Flows: ${dataFlowEdges
          .slice(0, 8)
          .map((e) => `${e.from} -> ${e.to} (${e.mechanism})`)
          .join(" | ")}`
      : "Observed Data Flows: Incomplete without client+route+storage files.",
  ];

  return {
    symbols: symbols.slice(0, 60),
    dataFlowEdges: dataFlowEdges.slice(0, 30),
    apiEndpoints: apiEndpoints.slice(0, 30),
    dbTables: dbTables.slice(0, 20),
    errorHandlingCoverage,
    structuralSummaryText: compactSummaryLines.join("\n"),
    staticDeepFindings: staticDeepFindings.slice(0, 12),
  };
}
