import React from "react";
import LegalPageShell from "@/components/legal/LegalPageShell";
import { getPlatformLegalConfig } from "@/lib/legal/business-config";

export default function RefundPolicyPage() {
  const cfg = getPlatformLegalConfig();

  return (
    <LegalPageShell
      title="Refund & Cancellation Policy"
      subtitle="Clear, zero-hidden-fee policy accurately reflecting Cognalyze's current access model and billing commitments."
      lastUpdated={cfg.effectiveDate}
      activePath="/refund"
    >
      <section>
        <h2>1. Current Billing & Monetization Status</h2>
        <p>
          <strong>{cfg.monetizationModel.summary}</strong> Because no payment gateway (such as Razorpay or Stripe) is currently active inside Cognalyze checkout flows, you will never face hidden trials, unexpected charges, or silent auto-renewals.
        </p>
      </section>

      <section>
        <h2>2. Commitments When Paid Plans Are Introduced</h2>
        <p>Should Cognalyze launch optional paid student or recruiter subscriptions in the future, the following statutory standards will apply visibly prior to checkout:</p>
        <ul>
          <li><strong>Upfront Price & Taxes:</strong> Total price, currency, billing interval (monthly/annual), and applicable GST/taxes displayed before payment confirmation.</li>
          <li><strong>Self-Service Cancellation:</strong> One-click cancellation inside Account Settings effective at the end of the active billing period, retaining access until expiry.</li>
          <li><strong>Refund Eligibility & Timelines:</strong> Fair pro-rata or 7-day initial satisfaction refund requests processed to the original payment method within 5–10 business days, subject to verified usage rules disclosed at checkout.</li>
        </ul>
      </section>

      <section>
        <h2>3. Support Contact</h2>
        <p>Billing or cancellation inquiries: <strong>{cfg.supportEmail}</strong></p>
      </section>
    </LegalPageShell>
  );
}
