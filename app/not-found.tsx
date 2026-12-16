"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Home, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "var(--bg-canvas, #F6F5F1)",
        color: "var(--text-primary, #17191C)",
        fontFamily: "var(--font-inter, -apple-system, BlinkMacSystemFont, sans-serif)",
        padding: "24px"
      }}
    >
      <title>404 — Page Not Found | Cognalyze</title>
      <meta name="robots" content="noindex, nofollow" />
      <div
        style={{
          maxWidth: 500,
          width: "100%",
          background: "var(--bg-card, #FFFFFF)",
          border: "1px solid var(--border-subtle, #E4E1DA)",
          borderRadius: 16,
          padding: "40px 32px",
          textAlign: "center",
          boxShadow: "0 10px 30px rgba(0, 0, 0, 0.04)"
        }}
      >
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: "50%",
            background: "rgba(53, 106, 230, 0.1)",
            border: "1px solid rgba(53, 106, 230, 0.2)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 28,
            margin: "0 auto 16px"
          }}
        >
          🔍
        </div>

        <span
          style={{
            fontSize: 11,
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "1px",
            color: "#356AE6",
            display: "inline-block",
            marginBottom: 6
          }}
        >
          404 • Page Not Found
        </span>

        <h1
          style={{
            fontSize: 22,
            fontWeight: 800,
            margin: "0 0 10px",
            color: "var(--text-primary, #162A43)",
            letterSpacing: "-0.4px"
          }}
        >
          Destination Unavailable
        </h1>

        <p
          style={{
            fontSize: 13,
            color: "#667085",
            lineHeight: 1.6,
            margin: "0 0 24px"
          }}
        >
          The page or workspace segment you requested does not exist or has been relocated within the intelligence platform.
        </p>

        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <Link href="/" style={{ textDecoration: "none" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 20px",
                borderRadius: 8,
                background: "#6D28D9",
                color: "#FFFFFF",
                fontSize: 13,
                fontWeight: 600,
                boxShadow: "0 2px 4px rgba(109, 40, 217, 0.2)"
              }}
            >
              <Home size={15} />
              <span>Return Home</span>
            </span>
          </Link>

          <Link href="/opportunities" style={{ textDecoration: "none" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 20px",
                borderRadius: 8,
                background: "var(--bg-canvas, #F6F5F1)",
                border: "1px solid var(--border-subtle, #E4E1DA)",
                color: "var(--text-primary, #162A43)",
                fontSize: 13,
                fontWeight: 600
              }}
            >
              <Compass size={15} />
              <span>Explore Opportunities</span>
            </span>
          </Link>

          <Link href="/question-bank" style={{ textDecoration: "none" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 20px",
                borderRadius: 8,
                background: "#FFFFFF",
                border: "1px solid #E4E1DA",
                color: "#162A43",
                fontSize: 13,
                fontWeight: 600
              }}
            >
              <span>Question Bank</span>
            </span>
          </Link>

          <Link href="/about" style={{ textDecoration: "none" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 20px",
                borderRadius: 8,
                background: "#FFFFFF",
                border: "1px solid #E4E1DA",
                color: "#162A43",
                fontSize: 13,
                fontWeight: 600
              }}
            >
              <span>About Cognalyze</span>
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
