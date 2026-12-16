import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo/metadata";

export const metadata = buildNoIndexMetadata(
  "Forgot Password",
  "Request a password reset link for your Cognalyze account."
);

export default function ForgotPasswordLayout({ children }: { children: ReactNode }) {
  return children;
}
