import React from "react";
import LegalPageShell from "@/components/legal/LegalPageShell";
import { getPlatformLegalConfig } from "@/lib/legal/business-config";

export default function TermsOfServicePage() {
  const cfg = getPlatformLegalConfig();

  return (
    <LegalPageShell
      title="Terms of Service"
      subtitle="Platform eligibility, student and recruiter responsibilities, assistive AI boundaries, and governing terms for Cognalyze."
      lastUpdated={cfg.effectiveDate}
      activePath="/terms"
    >
      <section>
        <h2>1. Eligibility & Account Integrity</h2>
        <p>
          You must be at least 18 years old to register a personal account. Recruiter accounts require a verified corporate work email address. You are responsible for keeping credentials confidential and providing truthful academic, project, and employment claims.
        </p>
      </section>

      <section>
        <h2>2. No Employment or Placement Guarantee</h2>
        <p>
          Cognalyze is an evidence-first career preparation, project review, and hiring intelligence workspace. <strong>Cognalyze does NOT guarantee internships, full-time employment, college placements, interview shortlists, or ATS screening outcomes.</strong> External application links direct you to third-party company portals governed by each employer&apos;s hiring process.
        </p>
      </section>

      <section>
        <h2>3. Limitations of AI-Generated Evaluations</h2>
        <p>
          Technical critiques, complexity estimates, interview follow-up scores, project architecture reports, and resume diagnostics are generated using deterministic checks combined with assistive AI models. <strong>AI evaluations are educational and decision-support signals only — never sole automated human hiring decisions.</strong> Confidence limitations, inaccessible code, and unverified areas are disclosed openly.
        </p>
      </section>

      <section>
        <h2>4. Acceptable Use & Prohibited Conduct</h2>
        <ul>
          <li>Do not attempt cross-tenant access, IDOR exploitation, API rate abuse, SSRF probing, or sandbox escapes against Cognalyze code runners.</li>
          <li>Do not submit malicious code, plagiarized repositories claimed as original personal work, or automated scraping bots targeting private student dossiers.</li>
          <li>Recruiters may inspect candidate dossiers strictly within the candidate&apos;s authorized consent scope and organization boundary.</li>
        </ul>
      </section>

      <section>
        <h2>5. Intellectual Property & Uploaded Content</h2>
        <p>
          You retain full ownership of resumes, code, project repositories, and Brain Notes you upload or author. By submitting content for evaluation, you grant Cognalyze a limited, revocable license solely to execute analyses, sandbox tests, and authorized recruiter sharing requested by you.
        </p>
      </section>

      <section>
        <h2>6. Governing Law & Support Contact</h2>
        <p>
          These Terms are governed by the laws of {cfg.jurisdiction}. Support & legal notices: <strong>{cfg.supportEmail}</strong>.
        </p>
      </section>
    </LegalPageShell>
  );
}
