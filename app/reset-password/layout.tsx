import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo/metadata";

export const metadata = buildNoIndexMetadata(
  "Reset Password",
  "Set a new password for your Cognalyze account."
);

export default function ResetPasswordLayout({ children }: { children: ReactNode }) {
  return children;
}
