import type { ReactNode } from "react";
import { buildPublicMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicMetadata({
  title: "Trust Center, Subprocessors & Data Rights",
  description: "Inspect Cognalyze third-party subprocessors, open-source licenses, cookie controls, communication preferences, and account deletion.",
  canonicalPath: "/trust",
});

export default function TrustLayout({ children }: { children: ReactNode }) {
  return children;
}
