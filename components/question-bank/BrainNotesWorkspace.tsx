"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Brain,
  Pin,
  Download,
  RefreshCw,
  Trash2,
  AlertCircle,
  Plus,
  Search,
  CheckCircle2,
} from "lucide-react";

interface BrainNotesWorkspaceProps {
  isDark: boolean;
  refreshTrigger?: number;
}

export default function BrainNotesWorkspace({ isDark, refreshTrigger = 0 }: BrainNotesWorkspaceProps) {
  const [notes, setNotes] = useState<any[]>([]);
  const [patterns, setPatterns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);

  const [search, setSearch] = useState("");
  const [needsRevisionOnly, setNeedsRevisionOnly] = useState(false);
  const [exportScope, setExportScope] = useState<"all" | "weak_areas">("all");

  // Manual Creation State
  const [showNewForm, setShowNewForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDomain, setNewDomain] = useState("DSA");
  const [newTopic, setNewTopic] = useState("Sliding Window");
  const [newInsight, setNewInsight] = useState("");

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (needsRevisionOnly) params.set("needsRevision", "1");
      const res = await fetch(`/api/question-bank/brain-notes?${params.toString()}`);
      if (res.status === 401) {
        setAuthRequired(true);
        setNotes([]);
        return;
      }
      const data = await res.json();
      if (data.success) {
        setAuthRequired(false);
        setNotes(data.notes || []);
        setPatterns(data.recurringPatterns || []);
      }
    } finally {
      setLoading(false);
    }
  }, [search, needsRevisionOnly]);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes, refreshTrigger]);

  const handleTogglePin = async (note: any) => {
    await fetch("/api/question-bank/brain-notes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ noteId: note.id, isPinned: !note.isPinned }),
    });
    fetchNotes();
  };

  const handleMarkReviewed = async (note: any) => {
    await fetch("/api/question-bank/brain-notes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        noteId: note.id,
        needsRevision: !note.needsRevision,
        incrementReview: true,
      }),
    });
    fetchNotes();
  };

  const handleDelete = async (noteId: string) => {
    await fetch(`/api/question-bank/brain-notes?noteId=${encodeURIComponent(noteId)}`, {
      method: "DELETE",
    });
    fetchNotes();
  };

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newInsight.trim()) return;
    const res = await fetch("/api/question-bank/brain-notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle.trim(),
        domain: newDomain,
        topic: newTopic,
        keyInsight: newInsight.trim(),
        noteType: "manual_takeaway",
      }),
    });
    if (res.ok) {
      setNewTitle("");
      setNewInsight("");
      setShowNewForm(false);
      fetchNotes();
    }
  };

  const cardBg = isDark ? "#0F172A" : "#FFFFFF";
  const subBg = isDark ? "#131F36" : "#FAF9F6";
  const borderCol = isDark ? "#1E2D4A" : "#E5E7EB";
  const textMain = isDark ? "#F3F6FC" : "#111827";
  const textMuted = isDark ? "#9CA3AF" : "#6B7280";

  if (authRequired) {
    return (
      <div style={{ padding: 28, borderRadius: 12, backgroundColor: cardBg, border: `1px solid ${borderCol}`, textAlign: "center" }}>
        <Brain size={28} color="#6D28D9" style={{ margin: "0 auto 10px" }} />
        <h3 style={{ margin: "0 0 6px", color: textMain }}>Sign In to Unlock My Technical Brain Notes</h3>
        <p style={{ margin: 0, fontSize: 13, color: textMuted }}>
          Cognalyze isolates your automatically captured mistakes, recurring weakness patterns, and PDF/Markdown revision notes strictly per student account.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Header + Scoped Export Toolbar */}
      <div
        style={{
          padding: 18,
          borderRadius: 12,
          backgroundColor: cardBg,
          border: `1px solid ${borderCol}`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <h2 style={{ margin: "0 0 4px", fontSize: 18, fontWeight: 800, color: textMain, display: "flex", alignItems: "center", gap: 8 }}>
            <Brain size={20} color="#6D28D9" />
            My Technical Brain Notes
          </h2>
          <p style={{ margin: 0, fontSize: 12, color: textMuted }}>
            Auto-captured learning memory from mistakes, hidden edge-case misses, suboptimal complexity, and key takeaways.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <select
            value={exportScope}
            onChange={(e) => setExportScope(e.target.value as any)}
            style={{
              padding: "7px 10px",
              borderRadius: 8,
              border: `1px solid ${borderCol}`,
              backgroundColor: subBg,
              color: textMain,
              fontSize: 12,
            }}
          >
            <option value="all">Scope: All Notes</option>
            <option value="weak_areas">Scope: Needs Revision / Weak Areas</option>
          </select>

          {["pdf", "md", "txt"].map((fmt) => (
            <a
              key={fmt}
              href={`/api/question-bank/brain-notes/export?format=${fmt}&scope=${exportScope}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "7px 12px",
                borderRadius: 8,
                backgroundColor: fmt === "pdf" ? "#6D28D9" : "#F5F3FF",
                color: fmt === "pdf" ? "#FFFFFF" : "#6D28D9",
                border: fmt === "pdf" ? "none" : "1px solid #DDD6FE",
                fontSize: 12,
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              <Download size={13} />
              {fmt.toUpperCase()}
            </a>
          ))}

          <button
            type="button"
            onClick={() => setShowNewForm(!showNewForm)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "7px 12px",
              borderRadius: 8,
              border: `1px solid ${borderCol}`,
              backgroundColor: subBg,
              color: textMain,
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <Plus size={14} /> New Note
          </button>
        </div>
      </div>

      {/* Recurring Mistake Pattern Detector */}
      {patterns.length > 0 && (
        <div
          style={{
            padding: 14,
            borderRadius: 12,
            backgroundColor: "#FFFBEB",
            border: "1px solid #FDE68A",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, color: "#92400E", display: "flex", alignItems: "center", gap: 6 }}>
            <AlertCircle size={16} />
            Detected Recurring Mistake Patterns
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 8 }}>
            {patterns.map((p) => (
              <div
                key={p.id}
                style={{
                  padding: 10,
                  borderRadius: 8,
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #FDE68A",
                  fontSize: 12,
                }}
              >
                <div style={{ fontWeight: 700, color: "#78350F" }}>
                  {p.patternLabel} ({p.occurrenceCount}x)
                </div>
                <div style={{ color: "#92400E", marginTop: 4 }}>{p.remediationTip}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Manual Note Form */}
      {showNewForm && (
        <form
          onSubmit={handleCreateNote}
          style={{
            padding: 16,
            borderRadius: 12,
            backgroundColor: cardBg,
            border: "1px solid #C4B5FD",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 8 }}>
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Note Title (e.g. Monotonic Stack Decreasing Invariant)"
              required
              style={{ padding: "8px 10px", borderRadius: 7, border: `1px solid ${borderCol}`, fontSize: 13 }}
            />
            <input
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="Domain"
              style={{ padding: "8px 10px", borderRadius: 7, border: `1px solid ${borderCol}`, fontSize: 13 }}
            />
            <input
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              placeholder="Topic"
              style={{ padding: "8px 10px", borderRadius: 7, border: `1px solid ${borderCol}`, fontSize: 13 }}
            />
          </div>
          <textarea
            value={newInsight}
            onChange={(e) => setNewInsight(e.target.value)}
            rows={3}
            placeholder="Write the exact mistake trigger, bug fix, or reusable engineering pattern..."
            required
            style={{ padding: "8px 10px", borderRadius: 7, border: `1px solid ${borderCol}`, fontSize: 13 }}
          />
          <div>
            <button
              type="submit"
              style={{
                padding: "8px 16px",
                borderRadius: 8,
                border: "none",
                backgroundColor: "#6D28D9",
                color: "#FFFFFF",
                fontWeight: 700,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              Save Brain Note
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 240, position: "relative" }}>
          <Search size={14} color={textMuted} style={{ position: "absolute", left: 10, top: 10 }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Brain Notes by pattern, company, mistake, or insight..."
            style={{
              width: "100%",
              padding: "8px 10px 8px 32px",
              borderRadius: 8,
              border: `1px solid ${borderCol}`,
              backgroundColor: cardBg,
              color: textMain,
              fontSize: 13,
            }}
          />
        </div>

        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, color: textMain, cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={needsRevisionOnly}
            onChange={(e) => setNeedsRevisionOnly(e.target.checked)}
          />
          Needs Revision Only
        </label>

        <button
          type="button"
          onClick={fetchNotes}
          style={{
            padding: "7px 10px",
            borderRadius: 8,
            border: `1px solid ${borderCol}`,
            backgroundColor: cardBg,
            color: textMuted,
            cursor: "pointer",
          }}
        >
          <RefreshCw size={14} />
        </button>
      </div>

      {/* Notes Grid */}
      {loading ? (
        <div style={{ padding: 20, fontSize: 13, color: textMuted }}>Loading your persistent Brain Notes...</div>
      ) : notes.length === 0 ? (
        <div style={{ padding: 28, borderRadius: 12, backgroundColor: cardBg, border: `1px solid ${borderCol}`, textAlign: "center", color: textMuted, fontSize: 13 }}>
          No Brain Notes match yet. Solve any question in the Question Bank — wrong attempts, hidden edge-case misses, or suboptimal complexities automatically capture notes here.
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 14 }}>
          {notes.map((n) => (
            <div
              key={n.id}
              style={{
                padding: 16,
                borderRadius: 12,
                backgroundColor: cardBg,
                border: n.isPinned ? "1.5px solid #6D28D9" : `1px solid ${borderCol}`,
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 999, backgroundColor: "#F5F3FF", color: "#6D28D9" }}>
                    {n.domain} · {n.topic}
                  </span>
                  {n.companyTag && (
                    <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 999, backgroundColor: subBg, color: textMain }}>
                      {n.companyTag}
                    </span>
                  )}
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button type="button" onClick={() => handleTogglePin(n)} title="Pin note" style={{ background: "none", border: "none", cursor: "pointer", color: n.isPinned ? "#6D28D9" : textMuted }}>
                    <Pin size={14} />
                  </button>
                  <button type="button" onClick={() => handleMarkReviewed(n)} title="Toggle revision status" style={{ background: "none", border: "none", cursor: "pointer", color: n.needsRevision ? "#D97706" : "#059669" }}>
                    <CheckCircle2 size={14} />
                  </button>
                  <button type="button" onClick={() => handleDelete(n.id)} title="Delete note" style={{ background: "none", border: "none", cursor: "pointer", color: "#EF4444" }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div style={{ fontSize: 14, fontWeight: 700, color: textMain }}>{n.title}</div>
              {n.mistakeSummary && (
                <div style={{ fontSize: 12, color: "#B91C1C", backgroundColor: "#FEF2F2", padding: "6px 8px", borderRadius: 6 }}>
                  <strong>Trigger:</strong> {n.mistakeSummary}
                </div>
              )}
              <div style={{ fontSize: 12, color: textMain, lineHeight: 1.5 }}>{n.keyInsight}</div>
              <div style={{ fontSize: 11, color: textMuted, marginTop: "auto", display: "flex", justifyContent: "space-between" }}>
                <span>{n.needsRevision ? "Needs Revision" : "Reviewed"} ({n.reviewCount}x)</span>
                <span>{new Date(n.updatedAt).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
