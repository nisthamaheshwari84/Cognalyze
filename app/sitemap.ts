import type { MetadataRoute } from "next";
import { opportunityService } from "@/lib/opportunities/opportunity-service";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://cognalyze-gules.vercel.app").replace(/\/+$/, "");

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${siteUrl}/about`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/opportunities`,
      changeFrequency: "hourly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/question-bank`,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${siteUrl}/post`,
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/skill-practice`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/resume`,
      changeFrequency: "weekly",
      priority: 0.75,
    },
    {
      url: `${siteUrl}/privacy`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${siteUrl}/terms`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${siteUrl}/cookies`,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${siteUrl}/refund`,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${siteUrl}/trust`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];

  try {
    const opps = await opportunityService.ensureIngested();
    const publicOpps: MetadataRoute.Sitemap = opps
      .filter((opp) => opp.status !== "EXPIRED" && opp.status !== "REMOVED")
      .slice(0, 500)
      .map((opp) => {
        const slug = (opp.id || opp.title)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");
        const parsedDate = opp.updatedAt ? new Date(opp.updatedAt) : null;
        return {
          url: `${siteUrl}/o/${slug}`,
          ...(parsedDate && !Number.isNaN(parsedDate.getTime()) ? { lastModified: parsedDate } : {}),
          changeFrequency: "weekly" as const,
          priority: 0.8,
        };
      });

    return [...staticRoutes, ...publicOpps];
  } catch (err) {
    console.warn("[sitemap] Dynamic sitemap generation error:", err);
    return staticRoutes;
  }
}
