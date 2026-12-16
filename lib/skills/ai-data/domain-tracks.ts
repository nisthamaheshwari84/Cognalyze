/**
 * lib/skills/ai-data/domain-tracks.ts
 *
 * Splits the combined AI & Data Arena into three clean, independent
 * learning domains while freezing ALL 14 canonical subject IDs, ALL 154
 * topic IDs, and ALL 14 DNA skill IDs for zero-data-loss migration.
 */

import { TargetRoleSlug } from "./types";

export type AiDataDomainSlug = "ai_ml" | "genai_ai_engineering" | "data_analytics" | "all";

export interface AiDataDomainTrackConfig {
  slug: Exclude<AiDataDomainSlug, "all">;
  title: string;
  shortLabel: string;
  description: string;
  accentColor: string;
  defaultRole: TargetRoleSlug;
  defaultTopicId: string;
  subjectIds: string[];
}

export const AI_DATA_DOMAIN_TRACKS: AiDataDomainTrackConfig[] = [
  {
    slug: "ai_ml",
    title: "AI & Machine Learning",
    shortLabel: "AI & ML",
    description: "Mathematical foundations, classical ML, deep learning, PyTorch, NLP, computer vision, and MLOps.",
    accentColor: "#6D28D9",
    defaultRole: "ml_engineer",
    defaultTopicId: "ml-001-what-is-ml",
    subjectIds: ["subj_ml", "subj_deep_learning", "subj_mlops"],
  },
  {
    slug: "genai_ai_engineering",
    title: "Generative AI & AI Engineering",
    shortLabel: "GenAI & Agents",
    description: "LLMs, prompt engineering, embeddings, hybrid RAG, tool-calling agents, evaluations, and applied capstones.",
    accentColor: "#9333EA",
    defaultRole: "ai_engineer",
    defaultTopicId: "genai-01-foundations-scaling",
    subjectIds: ["subj_genai_llm", "subj_rag", "subj_agents", "subj_ai_eval", "subj_ai_projects"],
  },
  {
    slug: "data_analytics",
    title: "Data & Analytics",
    shortLabel: "Data & Analytics",
    description: "Python data foundations, NumPy, Pandas tabular manipulation, analytical SQL, A/B statistics, and data pipelines.",
    accentColor: "#0D9488",
    defaultRole: "data_analyst",
    defaultTopicId: "pd-01-series-dataframe",
    subjectIds: ["subj_python", "subj_numpy", "subj_pandas", "subj_sql", "subj_stats_ab", "subj_data_engineering"],
  },
];

export const SUBJECT_TO_DOMAIN_TRACK: Record<string, Exclude<AiDataDomainSlug, "all">> = {
  subj_python: "data_analytics",
  subj_numpy: "data_analytics",
  subj_pandas: "data_analytics",
  subj_sql: "data_analytics",
  subj_stats_ab: "data_analytics",
  subj_data_engineering: "data_analytics",
  subj_ml: "ai_ml",
  subj_deep_learning: "ai_ml",
  subj_mlops: "ai_ml",
  subj_genai_llm: "genai_ai_engineering",
  subj_rag: "genai_ai_engineering",
  subj_agents: "genai_ai_engineering",
  subj_ai_eval: "genai_ai_engineering",
  subj_ai_projects: "genai_ai_engineering",
};

export const LEGACY_TRACK_ALIASES: Record<string, Exclude<AiDataDomainSlug, "all">> = {
  ai_data_arena: "ai_ml",
  ai_ml: "ai_ml",
  "ai-ml": "ai_ml",
  ml_engineer: "ai_ml",
  deep_learning: "ai_ml",
  nlp_engineer: "ai_ml",
  cv_engineer: "ai_ml",
  mlops_engineer: "ai_ml",
  genai: "genai_ai_engineering",
  genai_ai_engineering: "genai_ai_engineering",
  "genai-ai-engineering": "genai_ai_engineering",
  genai_engineer: "genai_ai_engineering",
  applied_ai_engineer: "genai_ai_engineering",
  ai_engineer: "genai_ai_engineering",
  data_analytics: "data_analytics",
  "data-analytics": "data_analytics",
  data_analyst: "data_analytics",
  data_scientist: "data_analytics",
  data_engineer: "data_analytics",
};

export function resolveAiDataDomainSlug(raw: string | null | undefined): AiDataDomainSlug {
  if (!raw) return "all";
  const clean = raw.trim().toLowerCase();
  if (clean === "all") return "all";
  return LEGACY_TRACK_ALIASES[clean] || "all";
}

export function getAiDataDomainConfig(slug: AiDataDomainSlug): AiDataDomainTrackConfig | null {
  if (slug === "all") return null;
  return AI_DATA_DOMAIN_TRACKS.find((d) => d.slug === slug) || null;
}

export function isSubjectInAiDataDomain(subjectId: string, domain: AiDataDomainSlug): boolean {
  if (domain === "all") return true;
  return SUBJECT_TO_DOMAIN_TRACK[subjectId] === domain;
}
