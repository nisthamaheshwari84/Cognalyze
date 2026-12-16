import type { ReactNode } from "react";
import { buildPublicMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicMetadata({
  title: "Opportunity Radar — Live Internships, Jobs & Hackathons",
  description: "Discover active software engineering internships, graduate roles, hackathons, and open-source programs matched to your Student DNA.",
  canonicalPath: "/opportunities",
});

export default function OpportunitiesLayout({ children }: { children: ReactNode }) {
  return children;
}
