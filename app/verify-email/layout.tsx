import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo/metadata";

export const metadata = buildNoIndexMetadata(
  "Verify Email",
  "Enter your 6-digit verification code to activate your Cognalyze account."
);

export default function VerifyEmailLayout({ children }: { children: ReactNode }) {
  return children;
}
