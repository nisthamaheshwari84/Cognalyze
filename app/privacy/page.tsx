import React from "react";
import LegalPageShell from "@/components/legal/LegalPageShell";
import { getPlatformLegalConfig, VERIFIED_SUBPROCESSORS } from "@/lib/legal/business-config";

export default function PrivacyPolicyPage() {
  const cfg = getPlatformLegalConfig();

  return (
    <LegalPageShell
      title="Privacy Policy"
      subtitle="How Cognalyze collects, processes, protects, restricts, and deletes your personal data across Student DNA, Placement Profile, Projects, Interviews, and Opportunity Radar."
      lastUpdated={cfg.effectiveDate}
      activePath="/privacy"
    >
      <section>
        <h2>1. Operating Entity & Scope</h2>
        <p>
          Platform: <strong>{cfg.brandName}</strong> ({cfg.platformUrl})<br />
          Operating Entity: <strong>{cfg.legalEntityName}</strong><br />
          Registered Address: <strong>{cfg.registeredAddress}</strong><br />
          Applicable Legal Framework: {cfg.jurisdiction}.
        </p>
      </section>

      <section>
        <h2>2. Personal Information We Collect</h2>
        <ul>
          <li><strong>Account Registration:</strong> Full name, email address, salted PBKDF2 password hash, account role (`student` or `recruiter`), and email verification status.</li>
          <li><strong>Student DNA & Placement Profile:</strong> Academic institution, degree, branch, graduation year, self-declared programming languages, target roles, target companies, location preferences, and verified skill evidence.</li>
          <li><strong>Resumes & Projects:</strong> Uploaded resume text/documents, repository URLs and authorized source excerpts connected inside Project Intelligence Lab, and technical evaluation scores.</li>
          <li><strong>Interviews & Group Discussions:</strong> Audio/speech transcripts, optional camera preview permissions (only when explicitly activated by you), written defenses, and skill evaluations.</li>
          <li><strong>Coding Practice & Technical Brain Notes:</strong> Code submissions executed inside sandboxed runners, test case pass counts, AI agent critiques, and your personal Brain Notes.</li>
          <li><strong>Recruiter & Opportunity Activity:</strong> Verified employer work email, organization affiliation, saved opportunities, and 9-stage application tracking entries.</li>
          <li><strong>Security & Session Telemetry:</strong> Essential signed session cookies (`cognalyze_session`), privacy preference consent timestamps, and security audit logs.</li>
        </ul>
      </section>

      <section>
        <h2>3. Purpose, Legal Basis & Private-by-Default Rule</h2>
        <p>
          We process personal data strictly on explicit user consent and legitimate platform functionality to deliver career readiness diagnostics, code/interview practice, project analysis, and opportunity matching.
          <strong> Uploading a resume, running a Project Defence, or building a Student DNA profile does NOT automatically share your full data with all recruiters.</strong> Student DNA remains strictly private to your authenticated account by default and is shared with an employer only when you grant explicit, revocable consent scope or submit an application.
        </p>
      </section>

      <section>
        <h2>4. External AI Processors & Cross-Border Transfers</h2>
        <p>
          Cognalyze invokes external cloud AI inference APIs ({VERIFIED_SUBPROCESSORS.map((s) => s.provider).join(", ")}) solely from server-side endpoints. Prompts exclude passwords, OAuth tokens, and unrelated students&apos; records. Several API providers operate cloud infrastructure outside India. Cognalyze does not claim zero-retention guarantees from third-party APIs unless backed by formal enterprise agreements.
        </p>
      </section>

      <section>
        <h2>5. Children&apos;s Data Eligibility (DPDP Act Compliance)</h2>
        <p>
          Cognalyze accounts are intended for individuals <strong>18 years of age or older</strong>. Registration requires an affirmative 18+ eligibility declaration. We do not collect unnecessary dates of birth, nor do we knowingly profile minor users for behavioral advertising.
        </p>
      </section>

      <section>
        <h2>6. Retention, Correction & Account Deletion Rights</h2>
        <p>
          You may inspect, correct, export (Brain Notes PDF/Markdown/TXT), withdraw optional consents, opt out of promotional emails, or trigger permanent account deletion anytime from the{" "}
          <a href="/trust" style={{ color: "#6D28D9", fontWeight: 600 }}>Trust & Data Rights Center (/trust)</a>. When deletion is confirmed, active account records, Student DNA, Placement Profile, projects, and Brain Notes are erased immediately across primary stores, while encrypted system backups age out automatically within 30 days.
        </p>
      </section>

      <section>
        <h2>7. Grievance Redressal</h2>
        <p>
          Grievance Officer: <strong>{cfg.grievanceOfficerName}</strong><br />
          Grievance / Privacy Contact: <strong>{cfg.grievanceEmail}</strong>
        </p>
      </section>
    </LegalPageShell>
  );
}
