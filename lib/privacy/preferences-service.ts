/**
 * lib/privacy/preferences-service.ts
 *
 * Centralized Privacy, Cookie Consent, Feature Consent & Email Unsubscribe Service.
 * Rules enforced:
 * - Essential cookies are always enabled (required for auth/CSRF/security).
 * - Non-essential categories (`functional`, `analytics`) and `marketingEmails` default to FALSE.
 * - Never pre-select optional consents; never treat browsing as consent.
 * - Unsubscribing from marketingEmails NEVER blocks transactional security/OTP emails.
 */

import crypto from "crypto";
import { resolveDomainSecret } from "@/lib/crypto/server-secret";

export const COOKIE_CONSENT_COOKIE_NAME = "cognalyze_cookie_consent";
export const CURRENT_PRIVACY_POLICY_VERSION = "2026-12-v1";

export interface CookieConsentPreferences {
  essential: true; // Always required for signed session & CSRF protection
  functional: boolean;
  analytics: boolean;
  policyVersion: string;
  decisionMade: boolean;
  decisionAction: "accepted_all" | "rejected_non_essential" | "customized" | "unset";
  updatedAt: string;
}

export interface EmailCommunicationPreferences {
  email: string;
  transactionalSecurityEmails: true; // Cannot be disabled while account active (OTP, password reset, security)
  marketingEmailsOptIn: boolean;
  optInTimestamp?: string;
  unsubscribedAt?: string;
  updatedAt: string;
}

export interface AgeAndRegistrationConsent {
  studentId: string;
  minimumAgeConfirmed: boolean;
  ageAssuranceMethod: "self_declaration_18_plus" | "parental_verification_pending";
  termsAccepted: boolean;
  privacyAccepted: boolean;
  acceptedVersion: string;
  acceptedAt: string;
}

const COOKIE_PREFS_BY_SUBJECT = new Map<string, CookieConsentPreferences>();
const EMAIL_PREFS_BY_EMAIL = new Map<string, EmailCommunicationPreferences>();
const AGE_CONSENT_BY_USER = new Map<string, AgeAndRegistrationConsent>();

export function defaultCookiePreferences(): CookieConsentPreferences {
  return {
    essential: true,
    functional: false,
    analytics: false,
    policyVersion: CURRENT_PRIVACY_POLICY_VERSION,
    decisionMade: false,
    decisionAction: "unset",
    updatedAt: new Date().toISOString(),
  };
}

export function getCookiePreferences(subjectId: string): CookieConsentPreferences {
  return COOKIE_PREFS_BY_SUBJECT.get(subjectId) || defaultCookiePreferences();
}

export function updateCookiePreferences(
  subjectId: string,
  input: {
    action: "accepted_all" | "rejected_non_essential" | "customized";
    functional?: boolean;
    analytics?: boolean;
  }
): CookieConsentPreferences {
  const functional =
    input.action === "accepted_all"
      ? true
      : input.action === "rejected_non_essential"
      ? false
      : Boolean(input.functional);

  const analytics =
    input.action === "accepted_all"
      ? true
      : input.action === "rejected_non_essential"
      ? false
      : Boolean(input.analytics);

  const saved: CookieConsentPreferences = {
    essential: true,
    functional,
    analytics,
    policyVersion: CURRENT_PRIVACY_POLICY_VERSION,
    decisionMade: true,
    decisionAction: input.action,
    updatedAt: new Date().toISOString(),
  };
  COOKIE_PREFS_BY_SUBJECT.set(subjectId, saved);
  return saved;
}

export function getEmailPreferences(rawEmail: string): EmailCommunicationPreferences {
  const email = (rawEmail || "").trim().toLowerCase();
  return (
    EMAIL_PREFS_BY_EMAIL.get(email) || {
      email,
      transactionalSecurityEmails: true,
      marketingEmailsOptIn: false, // Strictly opt-in; never pre-checked!
      updatedAt: new Date().toISOString(),
    }
  );
}

export function setMarketingEmailOptIn(rawEmail: string, optIn: boolean): EmailCommunicationPreferences {
  const email = (rawEmail || "").trim().toLowerCase();
  const now = new Date().toISOString();
  const existing = getEmailPreferences(email);
  const next: EmailCommunicationPreferences = {
    email,
    transactionalSecurityEmails: true,
    marketingEmailsOptIn: Boolean(optIn),
    optInTimestamp: optIn ? now : existing.optInTimestamp,
    unsubscribedAt: !optIn ? now : undefined,
    updatedAt: now,
  };
  EMAIL_PREFS_BY_EMAIL.set(email, next);
  return next;
}

export function canSendMarketingEmail(rawEmail: string): boolean {
  if (!rawEmail) return false;
  return getEmailPreferences(rawEmail).marketingEmailsOptIn === true;
}

const EMAIL_UNSUBSCRIBE_SECRET_OPTS = {
  domain: "email-unsubscribe",
  envKeys: ["EMAIL_UNSUBSCRIBE_SECRET", "PRIVACY_SIGNING_SECRET"],
};

export function createUnsubscribeToken(rawEmail: string): string {
  const email = rawEmail.trim().toLowerCase();
  const secret = resolveDomainSecret(EMAIL_UNSUBSCRIBE_SECRET_OPTS);
  const payload = Buffer.from(JSON.stringify({ email }), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(token: string): string | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const secret = resolveDomainSecret(EMAIL_UNSUBSCRIBE_SECRET_OPTS);
  const expectedSig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof decoded.email === "string" ? decoded.email.toLowerCase() : null;
  } catch {
    return null;
  }
}

export function recordRegistrationAgeAndLegalConsent(
  studentId: string,
  params: { minimumAgeConfirmed: boolean; termsAccepted: boolean; privacyAccepted: boolean }
): AgeAndRegistrationConsent {
  const record: AgeAndRegistrationConsent = {
    studentId,
    minimumAgeConfirmed: Boolean(params.minimumAgeConfirmed),
    ageAssuranceMethod: "self_declaration_18_plus",
    termsAccepted: Boolean(params.termsAccepted),
    privacyAccepted: Boolean(params.privacyAccepted),
    acceptedVersion: CURRENT_PRIVACY_POLICY_VERSION,
    acceptedAt: new Date().toISOString(),
  };
  AGE_CONSENT_BY_USER.set(studentId, record);
  return record;
}

export function getRegistrationAgeConsent(studentId: string): AgeAndRegistrationConsent | null {
  return AGE_CONSENT_BY_USER.get(studentId) || null;
}

export function purgePrivacyPreferencesForUser(subjectId: string, email?: string): void {
  COOKIE_PREFS_BY_SUBJECT.delete(subjectId);
  AGE_CONSENT_BY_USER.delete(subjectId);
  if (email) {
    EMAIL_PREFS_BY_EMAIL.delete(email.trim().toLowerCase());
  }
}
