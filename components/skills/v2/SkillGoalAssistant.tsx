"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  GripVertical,
  Image as ImageIcon,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  RotateCcw,
  Send,
  Sparkles,
  Target,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { LessonLanguage } from "@/lib/skills/v2/types";
import {
  primeSpeechSynthesis,
  speakExactText,
  stopExactSpeech,
} from "@/lib/skills/v2/speech";

export interface SkillGoalAssistantProps {
  skillSlug: string;
  skillTitle: string;
  lessonSlug: string;
  lessonTitle: string;
  language: LessonLanguage;
  candidateId: string;
  codeDraft?: string;
  errorOutput?: string;
  anchorRef?: React.RefObject<HTMLDivElement | null>;
  initialOpen?: boolean;
}

interface AssistantMessage {
  id: string;
  role: "student" | "assistant";
  text: string;
  spokenSummary?: string;
  snapshotPreview?: string;
  screenInspected?: boolean;
  meta?: string;
  timestamp: string;
}

const MAX_SNAPSHOT_DATAURL_BYTES = 480 * 1024;

function compressCanvasToDataUrl(canvas: HTMLCanvasElement): string {
  const maxWidth = 1200;
  let target = canvas;
  if (canvas.width > maxWidth) {
    const scale = maxWidth / canvas.width;
    const scaled = document.createElement("canvas");
    scaled.width = Math.round(canvas.width * scale);
    scaled.height = Math.round(canvas.height * scale);
    const ctx = scaled.getContext("2d");
    if (ctx) ctx.drawImage(canvas, 0, 0, scaled.width, scaled.height);
    target = scaled;
  }

  for (const q of [0.8, 0.65, 0.5, 0.35]) {
    const url = target.toDataURL("image/jpeg", q);
    if (url.length <= MAX_SNAPSHOT_DATAURL_BYTES) return url;
  }
  return target.toDataURL("image/jpeg", 0.28);
}

async function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Invalid image data."));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || 800;
        canvas.height = img.naturalHeight || 600;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result || ""));
          return;
        }
        ctx.drawImage(img, 0, 0);
        resolve(compressCanvasToDataUrl(canvas));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

function FormattedReplyText({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1 leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <p key={i} className="h-1" />;
        // Skip pure markdown table divider rows like |---|---|
        if (/^\|?[\s:-]+(\|[\s:-]+)+\|?$/.test(trimmed)) return null;

        const isHeading = /^#{1,6}\s+/.test(trimmed);
        const formatted = trimmed
          .replace(/^#{1,6}\s+/, "")
          .replace(/^[-*]\s+/, "• ")
          .replace(/^\|\s*|\s*\|$/g, "")
          .replace(/\s*\|\s*/g, " · ");

        const segments = formatted.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
        return (
          <p
            key={i}
            className={
              isHeading ? "font-extrabold text-[#162A43] text-xs pt-1" : ""
            }
          >
            {segments.map((seg, j) => {
              if (seg.startsWith("`") && seg.endsWith("`") && seg.length > 2) {
                return (
                  <code
                    key={j}
                    className="px-1 py-0.5 mx-0.5 rounded bg-white/80 text-[#6D28D9] font-mono text-[11px] font-semibold border border-[#DDD6FE]"
                  >
                    {seg.slice(1, -1)}
                  </code>
                );
              }
              if (seg.startsWith("**") && seg.endsWith("**") && seg.length > 4) {
                return (
                  <strong key={j} className="font-bold text-[#162A43]">
                    {seg.slice(2, -2)}
                  </strong>
                );
              }
              return <React.Fragment key={j}>{seg}</React.Fragment>;
            })}
          </p>
        );
      })}
    </div>
  );
}

export default function SkillGoalAssistant({
  skillSlug,
  skillTitle,
  lessonSlug,
  lessonTitle,
  language,
  candidateId,
  codeDraft = "",
  errorOutput = "",
  anchorRef,
  initialOpen = false,
}: SkillGoalAssistantProps) {
  const posStorageKey = `cognalyze:skill-goal-pos:${skillSlug}`;
  const shortSkillBadge = useMemo(() => {
    const clean = skillTitle.replace(/\s+(Programming|Engineering|Fundamentals)$/i, "").trim();
    return clean.length > 16 ? `${clean.slice(0, 15)}…` : clean;
  }, [skillTitle]);

  const [isOpen, setIsOpen] = useState(initialOpen);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = () => setIsOpen(true);
    window.addEventListener("cognalyze:open-skill-goal-assistant", handler);
    return () => window.removeEventListener("cognalyze:open-skill-goal-assistant", handler);
  }, []);
  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null);
  const [hasCustomPos, setHasCustomPos] = useState(false);

  // Per-skill conversation threads preserved separately when switching skills in SPA navigation
  const [threadsBySkill, setThreadsBySkill] = useState<Record<string, AssistantMessage[]>>({});
  const messages = threadsBySkill[skillSlug] || [];

  const [question, setQuestion] = useState("");
  const [pendingSnapshot, setPendingSnapshot] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Screen Share State
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);

  // Voice State (STT + TTS)
  const [isListening, setIsListening] = useState(false);
  const [autoSendVoice, setAutoSendVoice] = useState(true);
  const [voiceRepliesEnabled, setVoiceRepliesEnabled] = useState(true);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const recognitionRef = useRef<{
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    onresult: ((ev: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
    onerror: (() => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
  } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const liveTranscriptRef = useRef<string>("");

  // Dragging State
  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
  }>({
    active: false,
    moved: false,
    startClientX: 0,
    startClientY: 0,
    startX: 24,
    startY: 76,
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const clampCoords = useCallback((x: number, y: number) => {
    if (typeof window === "undefined") return { x, y };
    return {
      x: Math.max(10, Math.min(window.innerWidth - 150, Math.round(x))),
      y: Math.max(10, Math.min(window.innerHeight - 54, Math.round(y))),
    };
  }, []);

  const syncToSkillAnchor = useCallback(() => {
    if (typeof window === "undefined") return;
    if (anchorRef?.current) {
      const rect = anchorRef.current.getBoundingClientRect();
      setCoords(clampCoords(rect.left, Math.max(12, rect.top - 4)));
      return;
    }
    setCoords(clampCoords(window.innerWidth - 170, 74));
  }, [anchorRef, clampCoords]);

  // Hydrate per-skill coordinates when skillSlug changes
  useEffect(() => {
    if (typeof window === "undefined") return;
    setPendingSnapshot(null);
    setStatusNotice(null);
    setQuestion("");

    let loadedCustom = false;
    try {
      const saved = window.localStorage.getItem(posStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.x === "number" && typeof parsed?.y === "number") {
          setCoords(clampCoords(parsed.x, parsed.y));
          setHasCustomPos(true);
          loadedCustom = true;
        }
      }
    } catch {
      // Ignore storage read errors cleanly
    }

    if (!loadedCustom) {
      setHasCustomPos(false);
      syncToSkillAnchor();
      requestAnimationFrame(() => syncToSkillAnchor());
    }

    const onResize = () => {
      if (!loadedCustom && !hasCustomPos) {
        syncToSkillAnchor();
      } else {
        setCoords((prev) => (prev ? clampCoords(prev.x, prev.y) : prev));
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [skillSlug, posStorageKey, syncToSkillAnchor, clampCoords, hasCustomPos]);

  // Re-sync anchor gently on scroll ONLY when pinned to the skill anchor
  useEffect(() => {
    if (typeof window === "undefined" || hasCustomPos) return;
    const onScroll = () => syncToSkillAnchor();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [hasCustomPos, syncToSkillAnchor]);

  // Stop active screen share / speech cleanly on skill switch or unmount
  const stopScreenShare = useCallback(() => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (videoPreviewRef.current) {
      videoPreviewRef.current.srcObject = null;
    }
    setIsSharingScreen(false);
  }, []);

  useEffect(() => {
    return () => {
      stopScreenShare();
      stopExactSpeech();
    };
  }, [skillSlug, stopScreenShare]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, loading, isOpen]);

  // Attach MediaStream to <video> whenever sharing starts
  useEffect(() => {
    if (isSharingScreen && videoPreviewRef.current && screenStreamRef.current) {
      videoPreviewRef.current.srcObject = screenStreamRef.current;
      void videoPreviewRef.current.play().catch(() => {});
    }
  }, [isSharingScreen, isOpen]);

  // Pointer drag handlers
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds.active) return;
      const dx = e.clientX - ds.startClientX;
      const dy = e.clientY - ds.startClientY;
      if (!ds.moved && Math.hypot(dx, dy) > 5) {
        ds.moved = true;
      }
      if (ds.moved) {
        setCoords(clampCoords(ds.startX + dx, ds.startY + dy));
      }
    };

    const handlePointerUp = () => {
      const ds = dragStateRef.current;
      if (!ds.active) return;
      ds.active = false;
      if (ds.moved) {
        setHasCustomPos(true);
        setCoords((curr) => {
          if (curr && typeof window !== "undefined") {
            try {
              window.localStorage.setItem(posStorageKey, JSON.stringify(curr));
            } catch {}
          }
          return curr;
        });
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [clampCoords, posStorageKey]);

  const startDrag = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const base = coords || { x: 24, y: 76 };
    dragStateRef.current = {
      active: true,
      moved: false,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: base.x,
      startY: base.y,
    };
  };

  const resetPositionToSkill = () => {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(posStorageKey);
      } catch {}
    }
    setHasCustomPos(false);
    syncToSkillAnchor();
  };

  const speakText = useCallback(
    (msgId: string, text: string) => {
      if (speakingMsgId === msgId) {
        stopExactSpeech();
        setSpeakingMsgId(null);
        return;
      }
      speakExactText({
        text,
        language,
        onStart: () => setSpeakingMsgId(msgId),
        onDone: () => setSpeakingMsgId(null),
        onNotice: (notice) => setStatusNotice(notice),
      });
    },
    [language, speakingMsgId]
  );

  const handleReadWrittenOrSelectedText = useCallback(() => {
    const selectedText =
      typeof window !== "undefined" ? window.getSelection()?.toString().trim() || "" : "";
    const typedText = question.trim();
    const lastReply =
      messages.length > 0 ? messages[messages.length - 1]?.text || "" : "";
    const targetText = selectedText || typedText || lastReply || codeDraft.trim();

    if (!targetText) {
      setStatusNotice("Type text here or highlight any text on screen, then click Read.");
      return;
    }
    setStatusNotice(
      selectedText
        ? "Reading selected screen text aloud word-for-word…"
        : typedText
        ? "Reading your typed text aloud word-for-word…"
        : "Reading exact displayed text aloud…"
    );
    speakText("exact-read", targetText);
  }, [codeDraft, messages, question, speakText]);

  const appendMessage = useCallback(
    (msg: AssistantMessage) => {
      setThreadsBySkill((prev) => ({
        ...prev,
        [skillSlug]: [...(prev[skillSlug] || []), msg],
      }));
    },
    [skillSlug]
  );

  const captureFrameFromVideo = (videoEl: HTMLVideoElement): string | null => {
    const w = videoEl.videoWidth;
    const h = videoEl.videoHeight;
    if (!w || !h) return null;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(videoEl, 0, 0, w, h);
    return compressCanvasToDataUrl(canvas);
  };

  const handleStartScreenShare = async (): Promise<MediaStream | null> => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getDisplayMedia) {
      setStatusNotice(
        "Screen capture API is unavailable in this browser. Upload or paste (Ctrl/Cmd+V) a screenshot instead."
      );
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      stream.getVideoTracks().forEach((track) => {
        track.onended = () => stopScreenShare();
      });
      screenStreamRef.current = stream;
      setIsSharingScreen(true);
      setStatusNotice("Live screen shared for " + skillTitle + ".");
      return stream;
    } catch {
      setStatusNotice("Screen share was cancelled or blocked by browser permissions.");
      return null;
    }
  };

  const captureInstantScreenSnapshot = async (): Promise<string | null> => {
    // 1. If already sharing screen, grab current live video frame immediately
    if (isSharingScreen && videoPreviewRef.current && videoPreviewRef.current.videoWidth > 0) {
      const shot = captureFrameFromVideo(videoPreviewRef.current);
      if (shot) {
        setPendingSnapshot(shot);
        setStatusNotice("Snapshot captured from your shared screen.");
        return shot;
      }
    }

    // 2. Otherwise start a quick one-shot screen capture cleanly
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getDisplayMedia) {
      setStatusNotice(
        "Instant screen capture unavailable here — upload or paste (Ctrl/Cmd+V) any screenshot."
      );
      return null;
    }

    let oneShotStream: MediaStream | null = null;
    try {
      oneShotStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const tempVideo = document.createElement("video");
      tempVideo.muted = true;
      tempVideo.playsInline = true;
      tempVideo.srcObject = oneShotStream;

      await new Promise<void>((resolve) => {
        const done = () => resolve();
        tempVideo.onloadeddata = done;
        setTimeout(done, 700);
      });
      await tempVideo.play().catch(() => {});
      await new Promise((r) => setTimeout(r, 120));

      const shot = captureFrameFromVideo(tempVideo);
      oneShotStream.getTracks().forEach((t) => t.stop());
      if (shot) {
        setPendingSnapshot(shot);
        setStatusNotice("Screen snapshot captured! Ready to explain.");
        return shot;
      }
      return null;
    } catch {
      oneShotStream?.getTracks().forEach((t) => t.stop());
      setStatusNotice("Snapshot cancelled. You can also paste (Ctrl/Cmd+V) or upload any image.");
      return null;
    }
  };

  const sendToGoalAssistant = useCallback(
    async (opts?: {
      customQuestion?: string;
      mode?: "freeform" | "explain_snapshot" | "simplify" | "debug_attempt" | "hint";
      overrideSnapshot?: string | null;
      fromVoice?: boolean;
    }) => {
      if (!candidateId || loading) return;
      const snapshotToSend =
        opts?.overrideSnapshot !== undefined ? opts.overrideSnapshot : pendingSnapshot;
      const rawText = (opts?.customQuestion ?? question).trim();
      const finalQuestion =
        rawText || (snapshotToSend ? "Explain this to me." : "");

      if (!finalQuestion && !snapshotToSend) return;

      // Prime speech synthesis inside active user gesture so Safari allows voice playback after async fetch
      if (voiceRepliesEnabled || opts?.fromVoice) {
        primeSpeechSynthesis();
      }

      const userMsg: AssistantMessage = {
        id: `stu-${Date.now()}`,
        role: "student",
        text: finalQuestion,
        snapshotPreview: snapshotToSend || undefined,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      appendMessage(userMsg);
      if (opts?.customQuestion === undefined) setQuestion("");
      if (opts?.overrideSnapshot === undefined) setPendingSnapshot(null);
      setLoading(true);
      setStatusNotice(null);

      try {
        const res = await fetch("/api/skills/v2/tutor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            candidateId,
            skillSlug,
            lessonSlug,
            language,
            mode: opts?.mode || (snapshotToSend ? "explain_snapshot" : "freeform"),
            question: finalQuestion,
            codeDraft,
            errorOutput,
            imageDataUrl: snapshotToSend || undefined,
            voiceRequested: Boolean(opts?.fromVoice || voiceRepliesEnabled),
            history: messages.slice(-6).map((m) => ({
              role: m.role,
              text: m.text,
            })),
          }),
        });
        const json = await res.json();
        const replyText =
          json.reply || json.error || `Could not reach ${skillTitle} Goal Assistant.`;
        const replyId = `ai-${Date.now()}`;
        appendMessage({
          id: replyId,
          role: "assistant",
          text: replyText,
          spokenSummary: json.spokenSummary || replyText,
          screenInspected: Boolean(json.screenInspected),
          meta: json.screenInspected
            ? `${skillTitle} · Screen Inspected`
            : `${skillTitle} Goal Assistant`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        });

        if (voiceRepliesEnabled || opts?.fromVoice) {
          speakText(replyId, replyText);
        }
      } catch {
        appendMessage({
          id: `err-${Date.now()}`,
          role: "assistant",
          text: "Network error reaching Cognalyze Goal Assistant.",
          meta: `${skillTitle} Goal Assistant`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        });
      } finally {
        setLoading(false);
      }
    },
    [
      appendMessage,
      candidateId,
      codeDraft,
      errorOutput,
      language,
      lessonSlug,
      loading,
      messages,
      pendingSnapshot,
      question,
      skillSlug,
      skillTitle,
      speakText,
      voiceRepliesEnabled,
    ]
  );

  const handleExplainScreenNow = async () => {
    setIsOpen(true);
    if (voiceRepliesEnabled) {
      primeSpeechSynthesis();
    }
    let shot = pendingSnapshot;
    if (!shot && isSharingScreen && videoPreviewRef.current) {
      shot = captureFrameFromVideo(videoPreviewRef.current);
    } else if (!shot) {
      shot = await captureInstantScreenSnapshot();
    }
    await sendToGoalAssistant({
      customQuestion:
        question.trim() ||
        (shot
          ? `Explain what is on my ${skillTitle} screen to me clearly.`
          : `Explain ${lessonTitle} to me simply.`),
      mode: shot ? "explain_snapshot" : "freeform",
      overrideSnapshot: shot,
    });
  };

  // Voice Input handler: Web Speech API primary + Whisper Audio Fallback
  const toggleVoiceInput = async () => {
    if (isListening) {
      recognitionRef.current?.stop();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      setIsListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => typeof recognitionRef.current;
      webkitSpeechRecognition?: new () => typeof recognitionRef.current;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (SpeechRec) {
      const rec = new SpeechRec();
      if (!rec) return;
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = language === "hinglish" ? "en-IN" : "en-US";
      liveTranscriptRef.current = "";

      rec.onresult = (event) => {
        let full = "";
        for (let i = 0; i < event.results.length; i += 1) {
          full += event.results[i][0]?.transcript || "";
        }
        liveTranscriptRef.current = full.trim();
        setQuestion(full.trim());
      };

      rec.onerror = () => {
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
        const spoken = liveTranscriptRef.current.trim();
        if (spoken && autoSendVoice && candidateId) {
          let liveShot = pendingSnapshot;
          if (!liveShot && isSharingScreen && videoPreviewRef.current) {
            liveShot = captureFrameFromVideo(videoPreviewRef.current);
          }
          void sendToGoalAssistant({
            customQuestion: spoken,
            overrideSnapshot: liveShot,
            fromVoice: true,
          });
          setQuestion("");
        }
      };

      try {
        rec.start();
        recognitionRef.current = rec;
        setIsListening(true);
        setStatusNotice("Listening… speak your question now.");
      } catch {
        setIsListening(false);
      }
      return;
    }

    // Fallback: MediaRecorder -> Whisper transcription
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setStatusNotice("Voice input is not supported in this browser. Please type or paste a screenshot.");
      return;
    }

    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(micStream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        micStream.getTracks().forEach((t) => t.stop());
        setIsListening(false);
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (blob.size === 0) return;

        const form = new FormData();
        form.append("candidateId", candidateId);
        form.append("language", language);
        form.append("audio", blob, "doubt.webm");
        setStatusNotice("Transcribing voice note…");
        try {
          const res = await fetch("/api/skills/v2/tutor/transcribe", {
            method: "POST",
            body: form,
          });
          const json = await res.json();
          if (json?.success && json.transcript) {
            setStatusNotice(null);
            if (autoSendVoice) {
              void sendToGoalAssistant({
                customQuestion: json.transcript,
                fromVoice: true,
              });
            } else {
              setQuestion(json.transcript);
            }
          } else {
            setStatusNotice(json?.error || "Voice transcription unavailable; please type your question.");
          }
        } catch {
          setStatusNotice("Voice transcription failed; please type your question.");
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsListening(true);
      setStatusNotice("Recording voice… click Mic again to send.");
    } catch {
      setStatusNotice("Microphone access denied. Please type your doubt cleanly.");
    }
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i += 1) {
      if (items[i].type.startsWith("image/")) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          const dataUrl = await compressImageFileToDataUrl(file);
          setPendingSnapshot(dataUrl);
          setStatusNotice("Pasted screenshot ready to send.");
          break;
        }
      }
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setPendingSnapshot(dataUrl);
      setStatusNotice("Screenshot attached cleanly.");
    } catch {
      setStatusNotice("Could not process that image file.");
    } finally {
      e.target.value = "";
    }
  };

  const safeCoords = coords || { x: 24, y: 76 };
  const panelAlignRight =
    typeof window !== "undefined" && safeCoords.x > window.innerWidth * 0.52;
  const panelOpenUp =
    typeof window !== "undefined" && safeCoords.y > window.innerHeight * 0.56;

  return (
    <div
      style={{
        position: "fixed",
        left: `${safeCoords.x}px`,
        top: `${safeCoords.y}px`,
        zIndex: 60,
      }}
      className="select-none"
      data-skill-goal-widget={skillSlug}
    >
      {/* Compact Draggable Goal Button scoped strictly to this Skill */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onPointerDown={startDrag}
          onClick={() => {
            if (!dragStateRef.current.moved) {
              setIsOpen((prev) => !prev);
            }
          }}
          title={`Drag anywhere or open ${skillTitle} Goal Assistant (Snap, Screen Share, Voice & Text)`}
          aria-label={`Goal Assistant for ${skillTitle}`}
          className={`group flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border shadow-md transition-shadow cursor-grab active:cursor-grabbing ${
            isOpen || isSharingScreen || isListening
              ? "bg-[#7C3AED] text-white border-[#6D28D9] ring-2 ring-[#DDD6FE]"
              : "bg-white text-[#6D28D9] border-[#C4B5FD] hover:border-[#7C3AED] hover:bg-[#F5F3FF]"
          }`}
        >
          <Target className="w-4 h-4 shrink-0" />
          <span className="text-[11px] font-extrabold tracking-tight whitespace-nowrap">
            {shortSkillBadge}
          </span>
          {isSharingScreen && (
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          )}
        </button>

        {/* Hidden file input for manual image attachment */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />
      </div>

      {/* Expandable Skill-Dependent Screen Share + Voice + Snapshot Assistant */}
      {isOpen && (
        <div
          onPaste={(e) => void handlePaste(e)}
          style={{
            position: "absolute",
            ...(panelAlignRight ? { right: 0 } : { left: 0 }),
            ...(panelOpenUp ? { bottom: "44px" } : { top: "44px" }),
          }}
          className="w-[min(92vw,390px)] bg-white border border-[#C4B5FD] rounded-2xl shadow-2xl overflow-hidden text-xs select-text"
        >
          {/* Draggable Assistant Header */}
          <div
            onPointerDown={startDrag}
            className="bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing select-none"
          >
            <div className="min-w-0 flex items-center gap-2">
              <GripVertical className="w-3.5 h-3.5 text-white/75 shrink-0" />
              <Target className="w-4 h-4 shrink-0" />
              <div className="min-w-0">
                <div className="font-extrabold text-xs truncate">
                  {skillTitle} · Goal Assistant
                </div>
                <div className="text-[10px] text-white/80 truncate">
                  {lessonTitle} ({language === "hinglish" ? "Hinglish" : "English"})
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  const next = !voiceRepliesEnabled;
                  setVoiceRepliesEnabled(next);
                  if (!next) {
                    stopExactSpeech();
                    setSpeakingMsgId(null);
                  } else {
                    primeSpeechSynthesis();
                  }
                }}
                title={voiceRepliesEnabled ? "Mute voice replies" : "Enable voice replies"}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition-colors"
              >
                {voiceRepliesEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
              </button>

              {hasCustomPos && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={resetPositionToSkill}
                  title={`Snap Goal symbol back above ${shortSkillBadge}`}
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setIsOpen(false)}
                aria-label="Minimize Goal Assistant"
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Live Screen Share Preview (if active) */}
          {isSharingScreen && (
            <div className="bg-[#0F172A] px-3 py-2 flex items-center justify-between gap-2.5 border-b border-[#1E293B]">
              <div className="flex items-center gap-2 min-w-0">
                <video
                  ref={videoPreviewRef}
                  muted
                  playsInline
                  autoPlay
                  className="w-16 h-10 object-cover rounded border border-emerald-400/60 bg-black shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold text-emerald-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Screen Live ({shortSkillBadge})
                  </div>
                  <div className="text-[10px] text-slate-300 truncate">
                    Click Explain or ask by voice
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={stopScreenShare}
                className="px-2 py-1 rounded-md bg-rose-600/90 text-white text-[10px] font-bold hover:bg-rose-500 inline-flex items-center gap-1 shrink-0"
              >
                <MonitorOff className="w-3 h-3" /> Stop
              </button>
            </div>
          )}

          {/* Action Toolbar: Screen Share + Instant Snapshot + Upload + Explain This */}
          <div className="px-3 py-2 bg-[#FAF9F6] border-b border-[#E4E1DA] flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                isSharingScreen ? stopScreenShare() : void handleStartScreenShare()
              }
              className={`px-2 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                isSharingScreen
                  ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                  : "bg-white text-[#162A43] border-[#E4E1DA] hover:border-[#7C3AED]"
              }`}
            >
              <Monitor className="w-3 h-3 text-[#7C3AED]" />
              {isSharingScreen ? "Sharing" : "Share Screen"}
            </button>

            <button
              type="button"
              onClick={() => void captureInstantScreenSnapshot()}
              className="px-2 py-1 rounded-lg bg-white border border-[#E4E1DA] text-[11px] font-bold text-[#162A43] hover:border-[#7C3AED] inline-flex items-center gap-1"
            >
              <Camera className="w-3 h-3 text-[#7C3AED]" /> Snapshot
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2 py-1 rounded-lg bg-white border border-[#E4E1DA] text-[11px] font-bold text-[#162A43] hover:border-[#7C3AED] inline-flex items-center gap-1"
              title="Attach screenshot image or paste directly (Ctrl/Cmd + V)"
            >
              <ImageIcon className="w-3 h-3 text-[#7C3AED]" /> Image
            </button>

            <button
              type="button"
              disabled={!candidateId || loading}
              onClick={() => void handleExplainScreenNow()}
              className="ml-auto px-2.5 py-1 rounded-lg bg-[#7C3AED] text-white text-[11px] font-extrabold hover:bg-[#6D28D9] inline-flex items-center gap-1 disabled:opacity-50"
            >
              <Sparkles className="w-3 h-3" /> Explain this to me
            </button>
          </div>

          {/* Pending Snapshot Preview */}
          {pendingSnapshot && (
            <div className="px-3 py-2 bg-[#F5F3FF] border-b border-[#DDD6FE] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={pendingSnapshot}
                  alt="Attached screen snapshot"
                  className="w-14 h-10 object-cover rounded-lg border border-[#C4B5FD] shrink-0"
                />
                <span className="text-[11px] font-bold text-[#6D28D9] truncate">
                  Snapshot ready — type or speak your doubt
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPendingSnapshot(null)}
                className="p-1 rounded hover:bg-white text-[#6D28D9]"
                aria-label="Remove snapshot"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Chat Thread (Strictly Scoped Per Skill) */}
          <div className="h-60 overflow-y-auto p-3 space-y-2.5 bg-white">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col justify-center items-center text-center px-3 space-y-2 text-[#64748B]">
                <Target className="w-7 h-7 text-[#7C3AED]" />
                <div className="font-bold text-[#162A43] text-xs">
                  Stuck in {skillTitle}?
                </div>
                <p className="text-[11px] leading-relaxed">
                  Take a <strong>Snapshot</strong>, click <strong>Share Screen</strong>, use the{" "}
                  <strong>Mic</strong> to ask by voice, or type any doubt about{" "}
                  <strong className="text-[#6D28D9]">{lessonTitle}</strong>.
                </p>
                <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                  {[
                    { label: "Explain this simply", mode: "simplify" as const },
                    { label: "Debug my draft", mode: "debug_attempt" as const },
                    { label: "Give a hint", mode: "hint" as const },
                  ].map((q) => (
                    <button
                      key={q.mode}
                      type="button"
                      disabled={!candidateId || loading}
                      onClick={() =>
                        void sendToGoalAssistant({
                          customQuestion: q.label,
                          mode: q.mode,
                        })
                      }
                      className="px-2 py-1 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] text-[10px] font-bold text-[#162A43] hover:border-[#7C3AED] disabled:opacity-50"
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-2.5 rounded-xl text-[11px] ${
                    m.role === "student"
                      ? "bg-[#FAF9F6] border border-[#E4E1DA] text-[#162A43] ml-5"
                      : "bg-[#F5F3FF]/80 border border-[#DDD6FE] text-[#1E293B] mr-3"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#6D28D9]">
                      {m.role === "student" ? "You" : m.meta || skillTitle}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {m.role === "assistant" && (
                        <button
                          type="button"
                          onClick={() => speakText(m.id, m.text)}
                          title={speakingMsgId === m.id ? "Stop reading" : "Read exact text aloud"}
                          className="text-[#6D28D9] hover:text-[#4C1D95]"
                        >
                          {speakingMsgId === m.id ? (
                            <VolumeX className="w-3 h-3" />
                          ) : (
                            <Volume2 className="w-3 h-3" />
                          )}
                        </button>
                      )}
                      <span className="text-[9px] text-[#94A3B8]">{m.timestamp}</span>
                    </div>
                  </div>

                  {m.snapshotPreview && (
                    <img
                      src={m.snapshotPreview}
                      alt="Sent snapshot"
                      className="w-full max-h-28 object-cover rounded-lg border border-[#E4E1DA] mb-1.5"
                    />
                  )}

                  <FormattedReplyText text={m.text} />
                </div>
              ))
            )}
            {loading && (
              <div className="p-2.5 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] text-[11px] text-[#6D28D9] font-semibold animate-pulse">
                Analyzing {skillTitle} context…
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {statusNotice && (
            <div className="px-3 py-1 bg-[#FFFDF5] border-t border-[#FDE68A] text-[10px] font-semibold text-[#92400E]">
              {statusNotice}
            </div>
          )}

          {/* Voice + Text Composer */}
          <div className="p-2.5 bg-[#FAF9F6] border-t border-[#E4E1DA] space-y-1.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!candidateId || loading}
                onClick={() => void toggleVoiceInput()}
                title={isListening ? "Stop voice input" : "Ask by voice (Mic)"}
                aria-label={isListening ? "Stop voice input" : "Ask by voice"}
                className={`p-2 rounded-xl border transition-colors shrink-0 ${
                  isListening
                    ? "bg-rose-600 text-white border-rose-700 animate-pulse"
                    : "bg-white text-[#6D28D9] border-[#E4E1DA] hover:border-[#7C3AED]"
                } disabled:opacity-50`}
              >
                {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>

              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendToGoalAssistant();
                  }
                }}
                disabled={!candidateId || loading}
                placeholder={
                  candidateId
                    ? `Ask ${skillTitle} doubt or paste screenshot…`
                    : "Sign in to ask your Goal Assistant…"
                }
                className="flex-1 px-2.5 py-1.5 rounded-xl border border-[#E4E1DA] bg-white text-xs text-[#162A43] focus:outline-none focus:border-[#7C3AED]"
              />

              <button
                type="button"
                onClick={handleReadWrittenOrSelectedText}
                title="Read your typed text (or highlighted screen text) aloud word-for-word"
                aria-label="Read text aloud"
                className={`p-2 rounded-xl border transition-colors shrink-0 ${
                  speakingMsgId === "exact-read"
                    ? "bg-[#7C3AED] text-white border-[#6D28D9]"
                    : "bg-white text-[#6D28D9] border-[#E4E1DA] hover:border-[#7C3AED]"
                }`}
              >
                {speakingMsgId === "exact-read" ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                disabled={!candidateId || loading || (!question.trim() && !pendingSnapshot)}
                onClick={() => void sendToGoalAssistant()}
                aria-label="Send question"
                className="px-3 py-2 rounded-xl bg-[#7C3AED] text-white font-bold inline-flex items-center gap-1 hover:bg-[#6D28D9] disabled:opacity-50 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between text-[10px] text-[#64748B] px-0.5">
              <label className="inline-flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSendVoice}
                  onChange={(e) => setAutoSendVoice(e.target.checked)}
                  className="rounded border-[#CBD5E1] text-[#7C3AED]"
                />
                Auto-send after speaking
              </label>
              <span>Drag {shortSkillBadge} goal button anytime · Ctrl/Cmd+V image</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
