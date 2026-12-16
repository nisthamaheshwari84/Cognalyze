"use client";

import React from "react";
import Link from "next/link";
import CognalyzeLogo from "@/components/CognalyzeLogo";

interface LegalPageShellProps {
  title: string;
  subtitle: string;
  lastUpdated: string;
  activePath: "/privacy" | "/terms" | "/cookies" | "/refund" | "/trust";
  children: React.ReactNode;
}

const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/cookies", label: "Cookie Policy" },
  { href: "/refund", label: "Refund & Cancellation" },
  { href: "/trust", label: "Trust, Processors & Data Rights" },
] as const;

export default function LegalPageShell({
  title,
  subtitle,
  lastUpdated,
  activePath,
  children,
}: LegalPageShellProps) {
  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#FAF9F6",
        color: "#17191C",
        fontFamily: "var(--font-inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif)",
      }}
    >
      <header
        style={{
          backgroundColor: "#FFFFFF",
          borderBottom: "1px solid #E5E7EB",
          padding: "14px 24px",
        }}
      >
        <div
          style={{
            maxWidth: 1040,
            margin: "0 auto",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <CognalyzeLogo variant="horizontal" size="sm" href="/" />
          <nav aria-label="Legal and trust policies" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {LEGAL_LINKS.map((item) => {
              const active = item.href === activePath;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  style={{
                    padding: "6px 11px",
                    borderRadius: 7,
                    fontSize: 12.5,
                    fontWeight: active ? 700 : 500,
                    backgroundColor: active ? "#F5F3FF" : "transparent",
                    color: active ? "#6D28D9" : "#4B5563",
                    border: active ? "1px solid #DDD6FE" : "1px solid transparent",
                    textDecoration: "none",
                  }}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main id="main-content" style={{ maxWidth: 920, margin: "0 auto", padding: "36px 20px 72px" }}>
        <div
          style={{
            backgroundColor: "#FFFFFF",
            border: "1px solid #E5E7EB",
            borderRadius: 14,
            padding: "32px 30px",
            boxShadow: "0 2px 10px rgba(17, 24, 39, 0.04)",
          }}
        >
          <div style={{ marginBottom: 24, paddingBottom: 18, borderBottom: "1px solid #E5E7EB" }}>
            <span
              style={{
                display: "inline-block",
                fontSize: 11,
                fontWeight: 700,
                padding: "3px 9px",
                borderRadius: 999,
                backgroundColor: "#F5F3FF",
                color: "#6D28D9",
                border: "1px solid #DDD6FE",
                marginBottom: 8,
              }}
            >
              Last Updated: {lastUpdated}
            </span>
            <h1 style={{ margin: "0 0 8px", fontSize: 28, fontWeight: 800, color: "#111827" }}>
              {title}
            </h1>
            <p style={{ margin: 0, fontSize: 14, color: "#6B7280", lineHeight: 1.55 }}>{subtitle}</p>
          </div>

          <div style={{ fontSize: 14, lineHeight: 1.75, color: "#374151", display: "flex", flexDirection: "column", gap: 20 }}>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
