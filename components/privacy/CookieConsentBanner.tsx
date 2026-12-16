"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Shield, SlidersHorizontal, X } from "lucide-react";

interface CookieState {
  essential: true;
  functional: boolean;
  analytics: boolean;
  decisionMade: boolean;
}

export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [functional, setFunctional] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // Check existing explicit cookie choice (never treat continued browsing as consent)
    let hasDecision = false;
    try {
      const cookieMatch = document.cookie.match(/cognalyze_cookie_consent=([^;]+)/);
      if (cookieMatch) {
        const parsed = JSON.parse(decodeURIComponent(cookieMatch[1])) as CookieState;
        if (parsed?.decisionMade) {
          hasDecision = true;
          setFunctional(Boolean(parsed.functional));
          setAnalytics(Boolean(parsed.analytics));
        }
      }
    } catch {
      // Unset / malformed
    }

    if (!hasDecision) {
      setVisible(true);
    }

    const openListener = () => {
      setCustomizing(true);
      setVisible(true);
    };
    window.addEventListener("cognalyze:open-cookie-preferences", openListener);
    return () => window.removeEventListener("cognalyze:open-cookie-preferences", openListener);
  }, []);

  const submitChoice = async (
    action: "accepted_all" | "rejected_non_essential" | "customized",
    nextFunc = functional,
    nextAnalytics = analytics
  ) => {
    setSaving(true);
    try {
      const res = await fetch("/api/privacy/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cookieAction: action,
          functional: nextFunc,
          analytics: nextAnalytics,
        }),
      });
      if (res.ok) {
        setVisible(false);
        setCustomizing(false);
      }
    } finally {
      setSaving(false);
    }
  };

  if (!visible) return null;

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-consent-title"
      style={{
        position: "fixed",
        bottom: "max(12px, env(safe-area-inset-bottom))",
        left: 12,
        right: 12,
        maxWidth: 680,
        maxHeight: "calc(100dvh - 24px)",
        overflowY: "auto",
        margin: "0 auto",
        zIndex: 80,
        backgroundColor: "#FFFFFF",
        border: "1px solid #DDD6FE",
        borderRadius: 14,
        boxShadow: "0 18px 48px rgba(17, 24, 39, 0.16)",
        padding: "16px 18px",
        color: "#111827",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Shield size={18} color="#6D28D9" aria-hidden="true" />
          <h2 id="cookie-consent-title" style={{ margin: 0, fontSize: 15, fontWeight: 800, color: "#111827" }}>
            Privacy & Cookie Preferences
          </h2>
        </div>
        {customizing && (
          <button
            type="button"
            onClick={() => setVisible(false)}
            aria-label="Close cookie preferences dialog"
            style={{ background: "none", border: "none", cursor: "pointer", color: "#6B7280", padding: 4 }}
          >
            <X size={16} />
          </button>
        )}
      </div>

      <p style={{ margin: "8px 0 14px", fontSize: 13, lineHeight: 1.55, color: "#4B5563" }}>
        Cognalyze uses strictly essential authentication cookies (`cognalyze_session`) required for sign-in security. Non-essential functional and analytics cookies remain disabled unless you opt in. Read our{" "}
        <Link href="/cookies" style={{ color: "#6D28D9", fontWeight: 600, textDecoration: "underline" }}>
          Cookie Policy
        </Link>{" "}
        and{" "}
        <Link href="/privacy" style={{ color: "#6D28D9", fontWeight: 600, textDecoration: "underline" }}>
          Privacy Policy
        </Link>
        .
      </p>

      {customizing && (
        <div
          style={{
            marginBottom: 14,
            padding: 12,
            borderRadius: 10,
            backgroundColor: "#FAF9F6",
            border: "1px solid #E5E7EB",
            display: "flex",
            flexDirection: "column",
            gap: 10,
            fontSize: 12.5,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <strong>Essential Security & Auth Cookies</strong>
              <div style={{ color: "#6B7280", fontSize: 11.5 }}>Required for login sessions, CSRF safety, and consent state.</div>
            </div>
            <span style={{ fontSize: 11, fontWeight: 700, color: "#059669" }}>Always Active</span>
          </div>

          <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}>
            <span>
              <strong>Functional Preferences</strong>
              <span style={{ display: "block", color: "#6B7280", fontSize: 11.5 }}>Theme selection and workspace layout memory.</span>
            </span>
            <input
              type="checkbox"
              checked={functional}
              onChange={(e) => setFunctional(e.target.checked)}
              aria-label="Enable optional functional cookies"
            />
          </label>

          <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}>
            <span>
              <strong>Diagnostic Analytics Cookies</strong>
              <span style={{ display: "block", color: "#6B7280", fontSize: 11.5 }}>Aggregated feature performance telemetry (never sold).</span>
            </span>
            <input
              type="checkbox"
              checked={analytics}
              onChange={(e) => setAnalytics(e.target.checked)}
              aria-label="Enable optional analytics cookies"
            />
          </label>
        </div>
      )}

      {/* Equal Accessibility Weight for Accept All & Reject Non-Essential */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "flex-end" }}>
        <button
          type="button"
          onClick={() => setCustomizing((v) => !v)}
          disabled={saving}
          style={{
            padding: "8px 13px",
            borderRadius: 8,
            border: "1px solid #D1D5DB",
            backgroundColor: "#FFFFFF",
            color: "#374151",
            fontSize: 12.5,
            fontWeight: 600,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
          }}
        >
          <SlidersHorizontal size={13} aria-hidden="true" />
          <span>{customizing ? "Hide Custom" : "Customize Preferences"}</span>
        </button>

        {customizing ? (
          <button
            type="button"
            disabled={saving}
            onClick={() => submitChoice("customized")}
            style={{
              padding: "8px 16px",
              borderRadius: 8,
              border: "none",
              backgroundColor: "#6D28D9",
              color: "#FFFFFF",
              fontSize: 12.5,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Save Preferences
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={saving}
              onClick={() => submitChoice("rejected_non_essential", false, false)}
              style={{
                padding: "8px 16px",
                borderRadius: 8,
                border: "1.5px solid #6D28D9",
                backgroundColor: "#FFFFFF",
                color: "#6D28D9",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Reject Non-Essential
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => submitChoice("accepted_all", true, true)}
              style={{
                padding: "8px 16px",
                borderRadius: 8,
                border: "1.5px solid #6D28D9",
                backgroundColor: "#6D28D9",
                color: "#FFFFFF",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Accept All
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
