import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo/metadata";

export const metadata = buildNoIndexMetadata(
  "Sign In",
  "Sign in to your Cognalyze student or recruiter workspace."
);

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children;
}
