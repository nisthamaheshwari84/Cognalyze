/**
 * lib/legal/business-config.ts
 *
 * Verified Platform Business Configuration, Third-Party Processor Inventory,
 * and Asset Licensing Metadata for Cognalyze.
 * NEVER fabricates legal registration numbers, corporate addresses, or certifications.
 */

export interface PlatformLegalConfig {
  brandName: string;
  platformUrl: string;
  legalEntityName: string;
  legalEntityConfigured: boolean;
  registeredAddress: string;
  addressConfigured: boolean;
  supportEmail: string;
  grievanceOfficerName: string;
  grievanceEmail: string;
  grievanceConfigured: boolean;
  jurisdiction: string;
  monetizationModel: {
    hasPaidSubscriptions: boolean;
    paymentGatewayConfigured: boolean;
    summary: string;
  };
  policyVersion: string;
  effectiveDate: string;
}

export function getPlatformLegalConfig(): PlatformLegalConfig {
  const entityName = process.env.NEXT_PUBLIC_LEGAL_ENTITY_NAME?.trim() || "";
  const regAddress = process.env.NEXT_PUBLIC_REGISTERED_ADDRESS?.trim() || "";
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "";
  const grievanceEmail = process.env.NEXT_PUBLIC_GRIEVANCE_EMAIL?.trim() || supportEmail;
  const grievanceOfficer = process.env.NEXT_PUBLIC_GRIEVANCE_OFFICER_NAME?.trim() || "";
  const jurisdiction = process.env.NEXT_PUBLIC_JURISDICTION?.trim() || "India (Subject to Digital Personal Data Protection Act, 2023 framework)";

  return {
    brandName: "Cognalyze",
    platformUrl: process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://cognalyze-gules.vercel.app",
    legalEntityName: entityName || "Cognalyze Platform (Formal Legal Entity Name Pending Owner Configuration)",
    legalEntityConfigured: Boolean(entityName),
    registeredAddress: regAddress || "Registered Business Address Pending Owner Configuration (Set NEXT_PUBLIC_REGISTERED_ADDRESS)",
    addressConfigured: Boolean(regAddress),
    supportEmail: supportEmail || "Support contact configuration pending (Set NEXT_PUBLIC_SUPPORT_EMAIL)",
    grievanceOfficerName: grievanceOfficer || "Designated Grievance Officer Pending Owner Configuration",
    grievanceEmail: grievanceEmail || "Grievance contact configuration pending (Set NEXT_PUBLIC_GRIEVANCE_EMAIL)",
    grievanceConfigured: Boolean(grievanceEmail && grievanceOfficer),
    jurisdiction,
    monetizationModel: {
      hasPaidSubscriptions: false,
      paymentGatewayConfigured: false,
      summary:
        "Cognalyze currently provides free student and preview access with zero active payment gateway integration and zero automatic recurring billing charges.",
    },
    policyVersion: "2026-12-v1",
    effectiveDate: "December 11, 2026",
  };
}

export const VERIFIED_SUBPROCESSORS = [
  {
    provider: "Supabase",
    category: "Database, Auth & Row-Level Security",
    dataShared: "Account identifiers, encrypted credentials/sessions, Student DNA & structured records",
    leavesIndia: "Subject to configured Supabase project region",
    usedForModelTraining: "No (Infrastructure storage & database provider)",
    purpose: "Primary PostgreSQL database, access control policies, and authentication state",
  },
  {
    provider: "Groq Cloud API",
    category: "AI Inference Engine",
    dataShared: "Task-scoped resume text, project code snippets, or interview transcripts (stripped of credentials/passwords)",
    leavesIndia: "Yes (US/Global cloud inference servers)",
    usedForModelTraining: "Subject to Groq API commercial data terms — Cognalyze does not claim external zero-retention without signed DPA",
    purpose: "Multi-agent evaluation, interview follow-ups, and study critique",
  },
  {
    provider: "Google Gemini API & OpenAI API",
    category: "AI Inference Fallbacks",
    dataShared: "Structured analysis prompts scoped solely to active evaluation request",
    leavesIndia: "Yes (US/Global API endpoints)",
    usedForModelTraining: "Subject to respective API provider commercial data policies",
    purpose: "Resilient AI failover when primary provider hits capacity or timeout",
  },
  {
    provider: "GitHub REST API",
    category: "Code & Repository Evidence",
    dataShared: "Public repository URLs or student-authorized OAuth repo metadata",
    leavesIndia: "Yes (GitHub Global Infrastructure)",
    usedForModelTraining: "Controlled by GitHub Terms of Service",
    purpose: "Verify project structure, commits, and architecture for Project Lab & Student DNA",
  },
  {
    provider: "Brevo / Resend",
    category: "Transactional & Optional Email Delivery",
    dataShared: "Recipient email address, display name, OTP verification or preference-checked updates",
    leavesIndia: "Yes (EU/US SMTP REST endpoints)",
    usedForModelTraining: "No",
    purpose: "6-digit account verification codes, password resets, security alerts, and opted-in updates",
  },
  {
    provider: "Interview Intelligence Microservice (Cognalyze Studio)",
    category: "Live Voice/Video Interview Execution",
    dataShared: "Signed short-lived launch token, interview session prompts, speech transcripts",
    leavesIndia: "Vercel/Cloud edge runtime",
    usedForModelTraining: "No",
    purpose: "Deliver interactive technical mock interview environment",
  },
];

export const VERIFIED_ASSET_LICENSES = [
  {
    asset: "System UI Font Cascade (--font-inter / Apple System / Segoe UI)",
    source: "Client OS Native Typography",
    license: "OS Bundled System Fonts (Zero Google Fonts CDN tracking)",
    commercialUse: "Yes",
    attribution: "None required",
  },
  {
    asset: "Lucide Icons (lucide-react v1.49.0)",
    source: "Lucide Contributors (npm)",
    license: "ISC License",
    commercialUse: "Yes",
    attribution: "Copyright notice retained in bundled package",
  },
  {
    asset: "Cognalyze Logo, Wordmark & Icons",
    source: "Cognalyze First-Party Assets (/public)",
    license: "Proprietary — All Rights Reserved",
    commercialUse: "Cognalyze official brand use only",
    attribution: "N/A",
  },
  {
    asset: "MediaPipe Vision, face-api.js, Tesseract.js, pdf-parse, Recharts",
    source: "npm Open-Source Ecosystem",
    license: "MIT / Apache-2.0",
    commercialUse: "Yes",
    attribution: "Open-source LICENSE notices retained in dependencies",
  },
];
