import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://cognalyze-gules.vercel.app").replace(/\/+$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/about",
          "/opportunities",
          "/question-bank",
          "/post",
          "/skill-practice",
          "/o/",
          "/privacy",
          "/terms",
          "/cookies",
          "/refund",
          "/trust",
        ],
        disallow: [
          "/api/",
          "/student/",
          "/student-dna",
          "/admin/",
          "/recruiter/",
          "/interview/",
          "/secure-interview",
          "/login",
          "/signup",
          "/verify-email",
          "/forgot-password",
          "/reset-password",
          "/candidate",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
