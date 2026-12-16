import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo/metadata";

export const metadata = buildNoIndexMetadata(
  "Create Account",
  "Create a Cognalyze student or recruiter account."
);

export default function SignupLayout({ children }: { children: ReactNode }) {
  return children;
}
