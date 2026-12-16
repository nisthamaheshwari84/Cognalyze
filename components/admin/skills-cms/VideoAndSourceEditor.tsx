"use client";

import React, { useState } from "react";
import { Play, Plus, ShieldCheck, Trash2 } from "lucide-react";
import {
  SkillLessonPackage,
  SkillSourceRecord,
  TopicVideoKind,
  TopicVideoResource,
} from "@/lib/skills/v2/types";

interface Props {
  skillSlug: string;
  lesson: SkillLessonPackage;
  sources: SkillSourceRecord[];
  trustedPublishers: string[];
  onUpdateLesson: (updated: SkillLessonPackage) => void;
  onSaveSource: (source: {
    skillSlug: string;
    title: string;
    publisher: string;
    url: string;
    sourceType: SkillSourceRecord["sourceType"];
    licenseOrPermission: string;
    summary: string;
  }) => Promise<void>;
}

export default function VideoAndSourceEditor({
  skillSlug,
  lesson,
  sources,
  trustedPublishers,
  onUpdateLesson,
  onSaveSource,
}: Props) {
  const [newSrcTitle, setNewSrcTitle] = useState("");
  const [newSrcPublisher, setNewSrcPublisher] = useState(
    trustedPublishers[0] || "Python Software Foundation"
  );
  const [newSrcUrl, setNewSrcUrl] = useState("");
  const [newSrcSummary, setNewSrcSummary] = useState("");
  const [savingSource, setSavingSource] = useState(false);

  const videos = lesson.videos || [];

  const handleAddVideo = () => {
    const nextVid: TopicVideoResource = {
      id: `vid-${Date.now()}`,
      title: `${lesson.title} Walkthrough`,
      creator: "Cognalyze Instructor",
      url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      durationMinutes: 5,
      topicRelevance: lesson.title,
      verificationStatus: "verified",
      videoKind: "original_instructor",
      language: "en",
      learningObjective: `Visually demonstrate ${lesson.title}`,
      chapters: [{ timestampSec: 0, title: "Core Concept" }],
      transcript: "",
    };
    onUpdateLesson({ ...lesson, videos: [...videos, nextVid] });
  };

  const updateVideo = (idx: number, patch: Partial<TopicVideoResource>) => {
    const next = [...videos];
    next[idx] = { ...next[idx], ...patch };
    onUpdateLesson({ ...lesson, videos: next });
  };

  const handleCreateSource = async () => {
    if (!newSrcTitle.trim() || !newSrcUrl.trim()) return;
    setSavingSource(true);
    try {
      await onSaveSource({
        skillSlug,
        title: newSrcTitle.trim(),
        publisher: newSrcPublisher,
        url: newSrcUrl.trim(),
        sourceType: "official_docs",
        licenseOrPermission: "Official Reference Link",
        summary: newSrcSummary.trim() || `Reference documentation for ${skillSlug}`,
      });
      setNewSrcTitle("");
      setNewSrcUrl("");
      setNewSrcSummary("");
    } finally {
      setSavingSource(false);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Hybrid Video Authoring Section */}
      <div className="p-4 rounded-xl bg-white border border-[#E4E1DA] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-extrabold text-[#162A43] flex items-center gap-1.5">
              <Play className="w-3.5 h-3.5 text-[#7C3AED]" /> Hybrid Video Lessons for {lesson.title}
            </h3>
            <p className="text-[11px] text-[#64748B]">
              Supports Original Instructor clips, Animated Explainers, and Curated Educational Videos with verified HTTPS URLs and chapters.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddVideo}
            className="px-3 py-1.5 rounded-lg bg-[#7C3AED] text-white font-bold inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Video Resource
          </button>
        </div>

        {videos.length === 0 ? (
          <div className="p-4 rounded-lg bg-[#FAF9F6] border border-dashed border-[#CBD5E1] text-center text-[#64748B]">
            No videos attached to this lesson yet. Click &ldquo;Add Video Resource&rdquo; to attach an instructor, animated, or curated clip.
          </div>
        ) : (
          <div className="space-y-3">
            {videos.map((v, idx) => (
              <div
                key={v.id}
                className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-[#6D28D9]">Video #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLesson({
                        ...lesson,
                        videos: videos.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-rose-600 inline-flex items-center gap-1 font-bold"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Video title"
                    value={v.title}
                    onChange={(e) => updateVideo(idx, { title: e.target.value })}
                    className="px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-white font-semibold"
                  />
                  <input
                    type="text"
                    placeholder="Creator / Attribution"
                    value={v.creator}
                    onChange={(e) => updateVideo(idx, { creator: e.target.value })}
                    className="px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-white"
                  />
                  <input
                    type="url"
                    placeholder="https://www.youtube.com/..."
                    value={v.url}
                    onChange={(e) => updateVideo(idx, { url: e.target.value })}
                    className="px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-white font-mono"
                  />
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  <select
                    value={v.videoKind || "curated_external"}
                    onChange={(e) =>
                      updateVideo(idx, { videoKind: e.target.value as TopicVideoKind })
                    }
                    className="px-2 py-1.5 rounded-lg border border-[#E4E1DA] bg-white"
                  >
                    <option value="original_instructor">Original Instructor</option>
                    <option value="animated_explainer">Animated Explainer</option>
                    <option value="curated_external">Curated External</option>
                  </select>
                  <select
                    value={v.language || "en"}
                    onChange={(e) =>
                      updateVideo(idx, {
                        language: e.target.value as "en" | "hinglish" | "both",
                      })
                    }
                    className="px-2 py-1.5 rounded-lg border border-[#E4E1DA] bg-white"
                  >
                    <option value="en">English</option>
                    <option value="hinglish">Hinglish</option>
                    <option value="both">Bilingual</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={v.durationMinutes}
                    onChange={(e) =>
                      updateVideo(idx, { durationMinutes: Number(e.target.value) || 4 })
                    }
                    placeholder="Minutes"
                    className="px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-white"
                  />
                  <select
                    value={v.verificationStatus}
                    onChange={(e) =>
                      updateVideo(idx, {
                        verificationStatus: e.target.value as "verified" | "pending_review",
                      })
                    }
                    className="px-2 py-1.5 rounded-lg border border-[#E4E1DA] bg-white font-bold"
                  >
                    <option value="verified">verified</option>
                    <option value="pending_review">pending_review</option>
                  </select>
                </div>

                <input
                  type="text"
                  placeholder="Learning objective covered by clip"
                  value={v.learningObjective || ""}
                  onChange={(e) => updateVideo(idx, { learningObjective: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-white"
                />
                <textarea
                  rows={2}
                  placeholder="Optional transcript summary or key timestamps"
                  value={v.transcript || ""}
                  onChange={(e) => updateVideo(idx, { transcript: e.target.value })}
                  className="w-full p-2 rounded-lg border border-[#E4E1DA] bg-white"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Verified Source Citations Section */}
      <div className="p-4 rounded-xl bg-white border border-[#E4E1DA] space-y-3">
        <div className="font-extrabold text-[#162A43] flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Approved Source Citations for {skillSlug}
        </div>

        <div className="flex flex-wrap gap-2">
          {sources.map((src) => {
            const attached = lesson.sourceIds.includes(src.id);
            return (
              <button
                key={src.id}
                type="button"
                onClick={() => {
                  const nextIds = attached
                    ? lesson.sourceIds.filter((id) => id !== src.id)
                    : [...lesson.sourceIds, src.id];
                  onUpdateLesson({ ...lesson, sourceIds: nextIds });
                }}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                  attached
                    ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                    : "bg-[#FAF9F6] text-[#526074] border-[#E4E1DA]"
                }`}
              >
                {attached ? "✓ " : "+ "} {src.title} ({src.publisher})
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2 pt-2 border-t border-[#F0EDE6]">
          <input
            type="text"
            placeholder="New source title"
            value={newSrcTitle}
            onChange={(e) => setNewSrcTitle(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6]"
          />
          <select
            value={newSrcPublisher}
            onChange={(e) => setNewSrcPublisher(e.target.value)}
            className="px-2 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6]"
          >
            {trustedPublishers.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <input
            type="url"
            placeholder="https://official-docs-url..."
            value={newSrcUrl}
            onChange={(e) => setNewSrcUrl(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6]"
          />
          <button
            type="button"
            disabled={savingSource || !newSrcTitle.trim() || !newSrcUrl.trim()}
            onClick={() => void handleCreateSource()}
            className="px-3 py-1.5 rounded-lg bg-[#162A43] text-white font-bold disabled:opacity-50"
          >
            {savingSource ? "Verifying..." : "Register Source"}
          </button>
        </div>
      </div>
    </div>
  );
}
