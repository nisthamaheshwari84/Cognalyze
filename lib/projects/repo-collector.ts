/**
 * lib/projects/repo-collector.ts
 * Bounded, SSRF-safe GitHub & code-bundle collector reusing Cognalyze manifest parsers.
 */

import crypto from "crypto";
import { getDecryptedTokenForUser } from "@/lib/auth/store";
import {
  isVendorOrGeneratedPath,
  parseCargoToml,
  parseGoMod,
  parsePackageJson,
  parsePyprojectToml,
  parseRequirementsTxt,
} from "@/lib/connectors/manifest-parser";
import { buildIsolatedProjectCacheKey, runWithCoalescing } from "./cache";
import {
  assertSafeGitHubOrExternalUrl,
  detectPotentialCommittedSecrets,
  sanitizeUntrustedCodeText,
} from "./sanitizer";
import { DeterministicRepoSignals, ProjectSnapshot, RepoFileExcerpt } from "./types";

const MAX_SOURCE_FILES_TO_FETCH = 28;
const MAX_SINGLE_FILE_BYTES = 32 * 1024;
const GITHUB_FILE_FETCH_CONCURRENCY = 4;

// GitHub global circuit breaker for rate-limit / upstream outage protection
let githubRateLimitedUntil = 0;

async function mapWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      await worker(items[idx]);
    }
  });
  await Promise.all(workers);
}

export interface CollectRepoInput {
  projectId: string;
  studentId: string;
  repoUrl?: string;
  providedFiles?: Array<{ path: string; content: string }>;
  existingSha?: string | null;
}

export interface CollectRepoOutput {
  ok: boolean;
  cachedUnchanged?: boolean;
  snapshot?: ProjectSnapshot;
  error?: string;
}

function parseGitHubRepoUrl(rawUrl: string): { owner: string; repo: string } | null {
  const safe = assertSafeGitHubOrExternalUrl(rawUrl);
  if (!safe.ok || !safe.sanitizedUrl) return null;
  try {
    const parsed = new URL(safe.sanitizedUrl);
    if (parsed.hostname !== "github.com" && parsed.hostname !== "www.github.com") {
      return null;
    }
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length < 2) return null;
    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/i, "");
    if (!/^[a-zA-Z0-9_.-]+$/.test(owner) || !/^[a-zA-Z0-9_.-]+$/.test(repo)) {
      return null;
    }
    return { owner, repo };
  } catch {
    return null;
  }
}

function inferLanguageFromPath(filePath: string): string {
  const ext = filePath.split(".").pop()?.toLowerCase() || "";
  const map: Record<string, string> = {
    ts: "TypeScript",
    tsx: "TypeScript/React",
    js: "JavaScript",
    jsx: "JavaScript/React",
    py: "Python",
    ipynb: "Jupyter Notebook",
    go: "Go",
    rs: "Rust",
    java: "Java",
    cpp: "C++",
    sql: "SQL",
    md: "Markdown",
    json: "JSON",
    yml: "YAML",
    yaml: "YAML",
  };
  return map[ext] || "Text";
}

function scoreSourceRelevance(filePath: string): number {
  const p = filePath.toLowerCase();
  if (p === "readme.md") return 100;
  if (/(package\.json|requirements\.txt|pyproject\.toml|go\.mod|cargo\.toml)$/.test(p)) return 95;
  if (/(schema\.sql|prisma\/schema\.prisma|models\.py|database\.)/.test(p)) return 90;
  if (/(auth|security|middleware|proxy|route\.ts|server\.ts|app\.py|main\.py|index\.ts)/.test(p)) return 85;
  if (/(train|model|pipeline|rag|eval|predict|inference)/.test(p)) return 80;
  if (/(api|controller|service|store|engine)/.test(p)) return 75;
  if (/(test|spec)\./.test(p)) return 65;
  if (/\.(ts|tsx|js|jsx|py|go|rs|java|sql|ipynb)$/.test(p)) return 50;
  return 10;
}

function buildManifestSummary(files: Array<{ path: string; content: string }>): Record<string, string[]> {
  const manifests: Record<string, string[]> = {};
  for (const f of files) {
    const lower = f.path.toLowerCase();
    if (lower.endsWith("package.json")) {
      const parsed = parsePackageJson(f.content);
      manifests["package.json"] = Array.from(new Set([...parsed.dependencies, ...parsed.frameworksFound])).slice(0, 40);
    } else if (lower.endsWith("requirements.txt")) {
      const parsed = parseRequirementsTxt(f.content);
      manifests["requirements.txt"] = Array.from(new Set([...parsed.dependencies, ...parsed.frameworksFound])).slice(0, 40);
    } else if (lower.endsWith("pyproject.toml")) {
      const parsed = parsePyprojectToml(f.content);
      manifests["pyproject.toml"] = Array.from(new Set([...parsed.dependencies, ...parsed.frameworksFound])).slice(0, 40);
    } else if (lower.endsWith("go.mod")) {
      const parsed = parseGoMod(f.content);
      manifests["go.mod"] = Array.from(new Set([...parsed.dependencies, ...parsed.frameworksFound])).slice(0, 40);
    } else if (lower.endsWith("cargo.toml")) {
      const parsed = parseCargoToml(f.content);
      manifests["cargo.toml"] = Array.from(new Set([...parsed.dependencies, ...parsed.frameworksFound])).slice(0, 40);
    }
  }
  return manifests;
}

function computeSignals(params: {
  fileTree: string[];
  excerpts: RepoFileExcerpt[];
  isFork?: boolean;
  commitCountRecent?: number;
  contributorCount?: number;
}): DeterministicRepoSignals {
  const lowerTree = params.fileTree.map((p) => p.toLowerCase());
  const hasReadme = lowerTree.some((p) => p.endsWith("readme.md"));
  const hasTests = lowerTree.some(
    (p) => p.includes("/test") || p.includes("__tests__") || /\.(test|spec)\.[jt]sx?$|^test_.*\.py$/.test(p.split("/").pop() || "")
  );
  const hasCiConfig = lowerTree.some((p) => p.startsWith(".github/workflows/") || p.includes("gitlab-ci"));
  const hasEnvExample = lowerTree.some((p) => p.endsWith(".env.example") || p.endsWith(".env.template"));
  const hasDockerfile = lowerTree.some((p) => p.endsWith("dockerfile") || p.includes("docker-compose"));
  const entryPoints = params.fileTree
    .filter((p) => /(src\/app|app\/page|main\.py|app\.py|server\.ts|index\.[jt]s|cmd\/main\.go)$/i.test(p))
    .slice(0, 8);

  const potentialSecretWarnings = detectPotentialCommittedSecrets(
    params.excerpts.map((e) => ({ path: e.path, content: e.content }))
  );

  return {
    totalFiles: params.fileTree.length,
    hasReadme,
    hasTests,
    hasCiConfig,
    hasEnvExample,
    hasDockerfile,
    isFork: Boolean(params.isFork),
    commitCountRecent: params.commitCountRecent ?? 0,
    contributorCount: params.contributorCount ?? 1,
    potentialSecretWarnings,
    entryPoints,
  };
}

export async function collectProjectEvidence(input: CollectRepoInput): Promise<CollectRepoOutput> {
  // Path A: Direct code / archive bundle provided by student (works offline, in tests, or for private code)
  if (Array.isArray(input.providedFiles) && input.providedFiles.length > 0) {
    const cleanFiles = input.providedFiles
      .filter((f) => f && typeof f.path === "string" && typeof f.content === "string" && !isVendorOrGeneratedPath(f.path))
      .slice(0, 60);

    const fileTree = cleanFiles.map((f) => f.path);
    const prioritized = [...cleanFiles]
      .sort((a, b) => scoreSourceRelevance(b.path) - scoreSourceRelevance(a.path))
      .slice(0, MAX_SOURCE_FILES_TO_FETCH);

    const excerpts: RepoFileExcerpt[] = prioritized.map((f) => {
      const byteLength = Buffer.byteLength(f.content, "utf8");
      const content = sanitizeUntrustedCodeText(f.content, MAX_SINGLE_FILE_BYTES);
      return {
        path: f.path,
        language: inferLanguageFromPath(f.path),
        byteLength,
        truncated: byteLength > MAX_SINGLE_FILE_BYTES,
        content,
      };
    });

    const shaHash = crypto
      .createHash("sha256")
      .update(cleanFiles.map((f) => `${f.path}:${f.content.length}:${f.content.slice(0, 200)}`).join("|"))
      .digest("hex")
      .slice(0, 16);

    if (input.existingSha && input.existingSha === shaHash) {
      return { ok: true, cachedUnchanged: true };
    }

    const manifests = buildManifestSummary(excerpts);
    const signals = computeSignals({ fileTree, excerpts });

    return {
      ok: true,
      cachedUnchanged: false,
      snapshot: {
        id: `snap_${crypto.randomUUID().slice(0, 12)}`,
        projectId: input.projectId,
        studentId: input.studentId,
        commitSha: shaHash,
        sourceKind: "archive",
        metadata: { fetchedFilesCount: excerpts.length },
        fileTree,
        manifests,
        fileExcerpts: excerpts,
        deterministicSignals: signals,
        createdAt: new Date().toISOString(),
      },
    };
  }

  // Path B: GitHub URL Retrieval (SSRF-validated, bounded tree & source fetch)
  if (!input.repoUrl) {
    return { ok: false, error: "Provide a valid GitHub repository URL or upload key source files." };
  }

  const parsed = parseGitHubRepoUrl(input.repoUrl);
  if (!parsed) {
    return {
      ok: false,
      error: "Invalid GitHub repository URL. Only public/authorized https://github.com/<owner>/<repo> URLs are allowed.",
    };
  }

  if (Date.now() < githubRateLimitedUntil) {
    const secs = Math.max(1, Math.ceil((githubRateLimitedUntil - Date.now()) / 1000));
    return {
      ok: false,
      error: `GitHub API rate-limit cooldown active (${secs}s remaining). Preserving latest snapshot; upload key source files directly or retry shortly.`,
    };
  }

  const ghCacheKey = buildIsolatedProjectCacheKey({
    studentId: input.studentId,
    projectId: input.projectId,
    operation: "gh_repo_collect",
    discriminator: `${parsed.owner}/${parsed.repo}@${input.existingSha || "latest"}`,
  });

  const coalesced = await runWithCoalescing<CollectRepoOutput>(
    ghCacheKey,
    120_000, // 2-minute cache on identical SHA/repo metadata
    async () => collectGitHubRepoUncached(input, parsed),
    { bypassCache: Boolean(!input.existingSha) }
  );
  return coalesced.value;
}

async function collectGitHubRepoUncached(
  input: CollectRepoInput,
  parsed: { owner: string; repo: string }
): Promise<CollectRepoOutput> {
  let token: string | null = null;
  try {
    token = getDecryptedTokenForUser(input.studentId, "github");
  } catch {
    token = null;
  }
  if (!token) {
    token = process.env.GITHUB_TOKEN || process.env.GITHUB_PAT || null;
  }

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "Cognalyze-Project-Lab/1.0",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const repoRes = await fetch(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}`, {
      headers,
      signal: AbortSignal.timeout(6000),
    });

    const remHeader = Number(repoRes.headers.get("x-ratelimit-remaining") || "-1");
    if (remHeader === 0 || repoRes.status === 403 || repoRes.status === 429) {
      githubRateLimitedUntil = Date.now() + 30_000;
    }

    if (!repoRes.ok) {
      if (repoRes.status === 404) {
        return {
          ok: false,
          error: "Repository not found or is private. For private repos, upload key project files or connect an authorized token.",
        };
      }
      if (repoRes.status === 403 || repoRes.status === 429) {
        return { ok: false, error: "GitHub API rate limit reached. Upload key source files directly or retry shortly." };
      }
      return { ok: false, error: `GitHub API returned HTTP ${repoRes.status}.` };
    }

    const repoData = await repoRes.json();
    const defaultBranch = repoData.default_branch || "main";

    // Resolve HEAD commit SHA cleanly
    const branchRes = await fetch(
      `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/branches/${encodeURIComponent(defaultBranch)}`,
      { headers, signal: AbortSignal.timeout(5000) }
    ).catch(() => null);
    const branchData = branchRes && branchRes.ok ? await branchRes.json() : null;
    const commitSha: string = branchData?.commit?.sha || repoData.pushed_at || `${defaultBranch}-latest`;

    if (input.existingSha && input.existingSha === commitSha) {
      return { ok: true, cachedUnchanged: true };
    }

    // Fetch recursive tree + commits/contributors counts in parallel
    const [treeRes, commitsRes, contributorsRes] = await Promise.all([
      fetch(
        `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/git/trees/${encodeURIComponent(commitSha)}?recursive=1`,
        { headers, signal: AbortSignal.timeout(6000) }
      ).catch(() => null),
      fetch(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}/commits?per_page=30`, {
        headers,
        signal: AbortSignal.timeout(5000),
      }).catch(() => null),
      fetch(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}/contributors?per_page=15`, {
        headers,
        signal: AbortSignal.timeout(5000),
      }).catch(() => null),
    ]);

    const treeJson = treeRes && treeRes.ok ? await treeRes.json() : { tree: [] };
    const allPaths: string[] = Array.isArray(treeJson?.tree)
      ? (treeJson.tree as Array<{ type?: string; path?: string }>)
          .filter((item): item is { type: string; path: string } => item?.type === "blob" && typeof item.path === "string" && !isVendorOrGeneratedPath(item.path))
          .map((item) => item.path)
          .slice(0, 400)
      : [];

    const commitsJson = commitsRes && commitsRes.ok ? await commitsRes.json() : [];
    const contributorsJson = contributorsRes && contributorsRes.ok ? await contributorsRes.json() : [];

    // Select bounded high-signal files
    const targetPaths = [...allPaths]
      .sort((a, b) => scoreSourceRelevance(b) - scoreSourceRelevance(a))
      .slice(0, MAX_SOURCE_FILES_TO_FETCH);

    const excerpts: RepoFileExcerpt[] = [];
    await mapWithConcurrency(targetPaths, GITHUB_FILE_FETCH_CONCURRENCY, async (filePath) => {
      try {
        const encodedPath = filePath.split("/").map(encodeURIComponent).join("/");
        const fileRes = await fetch(
          `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/contents/${encodedPath}?ref=${encodeURIComponent(commitSha)}`,
          { headers, signal: AbortSignal.timeout(4500) }
        );
        if (!fileRes.ok) return;
        const fileJson = await fileRes.json();
        if (fileJson?.encoding === "base64" && typeof fileJson.content === "string") {
          const rawText = Buffer.from(fileJson.content, "base64").toString("utf8");
          const byteLength = Buffer.byteLength(rawText, "utf8");
          excerpts.push({
            path: filePath,
            language: inferLanguageFromPath(filePath),
            byteLength,
            truncated: byteLength > MAX_SINGLE_FILE_BYTES,
            content: sanitizeUntrustedCodeText(rawText, MAX_SINGLE_FILE_BYTES),
          });
        }
      } catch {
        // Skip unreadable single file safely
      }
    });

    const manifests = buildManifestSummary(excerpts);
    const authorCounts = new Map<string, number>();
    if (Array.isArray(commitsJson)) {
      for (const c of commitsJson as Array<{ commit?: { author?: { name?: string } }; author?: { login?: string } }>) {
        const name = c?.author?.login || c?.commit?.author?.name;
        if (name) authorCounts.set(name, (authorCounts.get(name) || 0) + 1);
      }
    }
    const commitAuthors = Array.from(authorCounts.entries())
      .map(([author, commits]) => ({ author, commits }))
      .sort((a, b) => b.commits - a.commits)
      .slice(0, 8);

    const signals = computeSignals({
      fileTree: allPaths,
      excerpts,
      isFork: Boolean(repoData.fork),
      commitCountRecent: Array.isArray(commitsJson) ? commitsJson.length : 0,
      contributorCount: Array.isArray(contributorsJson) ? contributorsJson.length : 1,
    });

    return {
      ok: true,
      cachedUnchanged: false,
      snapshot: {
        id: `snap_${crypto.randomUUID().slice(0, 12)}`,
        projectId: input.projectId,
        studentId: input.studentId,
        commitSha,
        sourceKind: "github",
        metadata: {
          owner: parsed.owner,
          repoName: parsed.repo,
          defaultBranch,
          stars: Number(repoData.stargazers_count) || 0,
          description: typeof repoData.description === "string" ? repoData.description : "",
          isPrivate: Boolean(repoData.private),
          fetchedFilesCount: excerpts.length,
          commitAuthors,
        },
        fileTree: allPaths,
        manifests,
        fileExcerpts: excerpts,
        deterministicSignals: signals,
        createdAt: new Date().toISOString(),
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "network error";
    return {
      ok: false,
      error: `Unable to inspect GitHub repository (${msg}). You can upload key source files directly instead.`,
    };
  }
}
