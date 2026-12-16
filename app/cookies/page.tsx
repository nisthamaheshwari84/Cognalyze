"use client";

import React, { useEffect, useState } from "react";
import LegalPageShell from "@/components/legal/LegalPageShell";

export default function CookiePolicyPage() {
  const [functional, setFunctional] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/privacy/preferences")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.cookiePreferences) {
          setFunctional(Boolean(d.cookiePreferences.functional));
          setAnalytics(Boolean(d.cookiePreferences.analytics));
        }
      })
      .catch(() => {});
  }, []);

  const savePrefs = async (action: "accepted_all" | "rejected_non_essential" | "customized") => {
    const res = await fetch("/api/privacy/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cookieAction: action,
        functional: action === "accepted_all" ? true : action === "rejected_non_essential" ? false : functional,
        analytics: action === "accepted_all" ? true : action === "rejected_non_essential" ? false : analytics,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setFunctional(Boolean(data.cookiePreferences.functional));
      setAnalytics(Boolean(data.cookiePreferences.analytics));
      setStatusMsg(`Saved cookie preferences (${data.cookiePreferences.decisionAction}) at ${new Date().toLocaleTimeString()}.`);
    }
  };

  return (
    <LegalPageShell
      title="Cookie Policy & Preferences"
      subtitle="Transparent breakdown of cookies actually used by Cognalyze and instant preference controls."
      lastUpdated="December 11, 2026"
      activePath="/cookies"
    >
      <section>
        <h2>1. Categories Used by Cognalyze</h2>
        <ul>
          <li><strong>Essential Security & Session Cookies (`cognalyze_session`, `sb-access-token`, `cognalyze_cookie_consent`):</strong> Required for signed authentication, student-to-student isolation, and storing your consent choice. Cannot be disabled when signed in.</li>
          <li><strong>Functional Storage (Optional):</strong> Theme mode (`cognalyze-theme`) and workspace UI convenience states.</li>
          <li><strong>Analytics Telemetry (Optional — Disabled by Default):</strong> Aggregated performance timing diagnostics. Third-party advertising cookies are NOT used on Cognalyze.</li>
        </ul>
      </section>

      <section>
        <h2>2. Manage Your Cookie Preferences Anytime</h2>
        <div
          style={{
            padding: 18,
            borderRadius: 12,
            border: "1px solid #DDD6FE",
            backgroundColor: "#FAF9F6",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
            <input type="checkbox" checked={functional} onChange={(e) => setFunctional(e.target.checked)} />
            <span><strong>Functional Preferences</strong> (UI state & layout memory)</span>
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
            <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
            <span><strong>Diagnostic Analytics</strong> (disabled by default; never shared for ads)</span>
          </label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => savePrefs("customized")}
              style={{ padding: "8px 14px", borderRadius: 8, border: "none", backgroundColor: "#6D28D9", color: "#FFF", fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}
            >
              Save Custom Preferences
            </button>
            <button
              type="button"
              onClick={() => savePrefs("rejected_non_essential")}
              style={{ padding: "8px 14px", borderRadius: 8, border: "1.5px solid #6D28D9", backgroundColor: "#FFF", color: "#6D28D9", fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}
            >
              Reject Non-Essential
            </button>
            <button
              type="button"
              onClick={() => savePrefs("accepted_all")}
              style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #D1D5DB", backgroundColor: "#FFF", color: "#374151", fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}
            >
              Accept All
            </button>
          </div>
          {statusMsg && <div role="status" style={{ fontSize: 12.5, color: "#059669", fontWeight: 600 }}>{statusMsg}</div>}
        </div>
      </section>
    </LegalPageShell>
  );
}
