"use client";

import React, { useEffect, useState } from "react";
import LegalPageShell from "@/components/legal/LegalPageShell";
import {
  getPlatformLegalConfig,
  VERIFIED_ASSET_LICENSES,
  VERIFIED_SUBPROCESSORS,
} from "@/lib/legal/business-config";

export default function TrustAndDataRightsPage() {
  const cfg = getPlatformLegalConfig();
  const [authenticated, setAuthenticated] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [deletionReceipt, setDeletionReceipt] = useState<any | null>(null);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (s?.authenticated && s?.user?.email) {
          setAuthenticated(true);
          setUserEmail(s.user.email);
        }
      })
      .catch(() => {});

    fetch("/api/privacy/preferences")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.emailPreferences) {
          setMarketingOptIn(Boolean(d.emailPreferences.marketingEmailsOptIn));
        }
      })
      .catch(() => {});
  }, []);

  const handleToggleMarketing = async (nextVal: boolean) => {
    const res = await fetch("/api/privacy/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ marketingEmailsOptIn: nextVal }),
    });
    if (res.ok) {
      setMarketingOptIn(nextVal);
      setStatusMessage(
        nextVal
          ? "Opted in to optional product updates."
          : "Unsubscribed from promotional emails. Essential OTP & security alerts stay active."
      );
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== "IRREVOCABLE_DELETE") {
      setStatusMessage("Type IRREVOCABLE_DELETE exactly to confirm permanent account erasure.");
      return;
    }
    const res = await fetch("/api/candidate/privacy/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmation: "IRREVOCABLE_DELETE" }),
    });
    const data = await res.json();
    if (res.ok) {
      setDeletionReceipt(data.receipt);
      setAuthenticated(false);
      setStatusMessage(data.message);
    } else {
      setStatusMessage(data.message || data.error || "Deletion request failed.");
    }
  };

  return (
    <LegalPageShell
      title="Trust Center, Subprocessors, Licenses & Data Rights"
      subtitle="Verify third-party data processors, asset licenses, email communication controls, and permanent account erasure."
      lastUpdated={cfg.effectiveDate}
      activePath="/trust"
    >
      <section>
        <h2>1. Verified Business & Grievance Details</h2>
        <div style={{ padding: 14, borderRadius: 10, backgroundColor: "#FAF9F6", border: "1px solid #E5E7EB", fontSize: 13 }}>
          <div><strong>Brand:</strong> {cfg.brandName} ({cfg.platformUrl})</div>
          <div><strong>Operating Entity:</strong> {cfg.legalEntityName}</div>
          <div><strong>Registered Address:</strong> {cfg.registeredAddress}</div>
          <div><strong>Support Email:</strong> {cfg.supportEmail}</div>
          <div><strong>Grievance Officer:</strong> {cfg.grievanceOfficerName} ({cfg.grievanceEmail})</div>
        </div>
      </section>

      <section>
        <h2>2. Data Rights: Email Preferences & Permanent Deletion</h2>
        {!authenticated ? (
          <div style={{ padding: 14, borderRadius: 10, backgroundColor: "#F5F3FF", border: "1px solid #DDD6FE", fontSize: 13 }}>
            Sign in on <a href="/login" style={{ color: "#6D28D9", fontWeight: 700 }}>/login</a> to manage account marketing preferences or trigger verified account erasure.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ padding: 14, borderRadius: 10, border: "1px solid #E5E7EB", backgroundColor: "#FAF9F6" }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>Email Communication Preferences ({userEmail})</div>
              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(e) => handleToggleMarketing(e.target.checked)}
                />
                <span>Receive optional product digests & promotional updates (transactional security OTPs are always delivered).</span>
              </label>
            </div>

            <div style={{ padding: 16, borderRadius: 10, border: "1px solid #FECACA", backgroundColor: "#FEF2F2" }}>
              <div style={{ fontWeight: 800, color: "#991B1B", marginBottom: 6 }}>Permanent Account & Student DNA Deletion</div>
              <p style={{ fontSize: 12.5, color: "#7F1D1D", margin: "0 0 10px" }}>
                Deletes your active account, sessions, Student DNA, Placement Profile, projects, resume analyses, and Technical Brain Notes. Encrypted database backups age out within 30 days.
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input
                  type="text"
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder="Type IRREVOCABLE_DELETE"
                  aria-label="Confirmation text for permanent deletion"
                  style={{ padding: "8px 10px", borderRadius: 7, border: "1px solid #FCA5A5", fontSize: 12.5 }}
                />
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  style={{ padding: "8px 14px", borderRadius: 7, border: "none", backgroundColor: "#DC2626", color: "#FFF", fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}
                >
                  Delete My Data Permanently
                </button>
              </div>
            </div>
          </div>
        )}
        {statusMessage && <div role="status" style={{ marginTop: 8, fontSize: 13, fontWeight: 600, color: "#4C1D95" }}>{statusMessage}</div>}
        {deletionReceipt && (
          <pre style={{ marginTop: 8, padding: 12, borderRadius: 8, backgroundColor: "#F9FAFB", fontSize: 11.5, overflowX: "auto" }}>
            {JSON.stringify(deletionReceipt, null, 2)}
          </pre>
        )}
      </section>

      <section>
        <h2>3. Third-Party SDKs & Data Subprocessors</h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
            <thead>
              <tr style={{ textAlign: "left", backgroundColor: "#FAF9F6", borderBottom: "1px solid #E5E7EB" }}>
                <th style={{ padding: 8 }}>Provider</th>
                <th style={{ padding: 8 }}>Purpose</th>
                <th style={{ padding: 8 }}>Data Shared</th>
                <th style={{ padding: 8 }}>Cross-Border</th>
              </tr>
            </thead>
            <tbody>
              {VERIFIED_SUBPROCESSORS.map((sp) => (
                <tr key={sp.provider} style={{ borderBottom: "1px solid #E5E7EB" }}>
                  <td style={{ padding: 8, fontWeight: 700 }}>{sp.provider}</td>
                  <td style={{ padding: 8 }}>{sp.purpose}</td>
                  <td style={{ padding: 8 }}>{sp.dataShared}</td>
                  <td style={{ padding: 8 }}>{sp.leavesIndia}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>4. Fonts, Icons & Software Licensing Inventory</h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
            <thead>
              <tr style={{ textAlign: "left", backgroundColor: "#FAF9F6", borderBottom: "1px solid #E5E7EB" }}>
                <th style={{ padding: 8 }}>Asset / Library</th>
                <th style={{ padding: 8 }}>License</th>
                <th style={{ padding: 8 }}>Commercial Use</th>
              </tr>
            </thead>
            <tbody>
              {VERIFIED_ASSET_LICENSES.map((al) => (
                <tr key={al.asset} style={{ borderBottom: "1px solid #E5E7EB" }}>
                  <td style={{ padding: 8, fontWeight: 700 }}>{al.asset}</td>
                  <td style={{ padding: 8 }}>{al.license}</td>
                  <td style={{ padding: 8 }}>{al.commercialUse}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </LegalPageShell>
  );
}
