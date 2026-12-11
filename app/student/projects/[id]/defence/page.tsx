"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppNav from "@/components/AppNav";
import { analyzeVoiceDelivery } from "@/lib/camera/voice-intelligence";
import type {
  DifficultyLevel,
  EvaluatorPersona,
  PitchStage,
  ProjectDefenceSession,
  ProjectSnapshot,
  ProjectWorkspace,
} from "@/lib/projects/types";
import {
  ArrowLeft,
  Camera,
  CameraOff,
  FileUp,
  HelpCircle,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";

const PERSONA_OPTIONS: Array<{ value: EvaluatorPersona; label: string; desc: string }> = [
  { value: "college_faculty", label: "College Faculty Evaluation", desc: "Problem statement, methodology, implementation, contribution & future scope." },
  { value: "college_viva", label: "Technical Project Viva", desc: "Line-level code checks, request tracing & individual work verification." },
  { value: "senior_engineer", label: "Senior Software Engineer", desc: "Architecture decisions, DB schema, API contracts, testing & maintainability." },
  { value: "technical_interviewer", label: "Technical Interview Defence", desc: "Engineering trade-offs, bottlenecks, debugging & system scaling." },
  { value: "hackathon_judge", label: "Hackathon Judging Panel", desc: "Urgency, working live demo prototype & technical execution." },
  { value: "startup_founder", label: "Startup Founder Pitch", desc: "User pain urgency, iteration clarity & core product loop." },
  { value: "startup_investor", label: "Investor Evaluation", desc: "Customer pain, validation plan (zero invented traction) & moat." },
  { value: "research_reviewer", label: "Research & ML Reviewer", desc: "Hypothesis, baseline comparisons, leakage hygiene & reproducibility." },
  { value: "product_manager", label: "Product Manager Review", desc: "User journey clarity, error states, edge cases & scope cuts." },
  { value: "client_stakeholder", label: "Client Presentation", desc: "Reliability, operating cost & dependency failure recovery." },
  { value: "security_reviewer", label: "Security Reviewer", desc: "Auth trust boundaries, secrets, SSRF/IDOR & threat model." },
  { value: "system_architect", label: "System Architect", desc: "Write paths, concurrency locks, queues & bottleneck isolation." },
  { value: "supportive_mentor", label: "Supportive Learning Mentor", desc: "Concept intuition & constructive diagnostic guidance." },
  { value: "open_custom", label: "Custom Evaluator Mode", desc: "Define your own evaluator role & domain rubric." },
];

const STAGE_LABELS: Array<{ id: PitchStage; label: string }> = [
  { id: "INTRO", label: "Intro" },
  { id: "PRESENTATION", label: "Pitch & Slides" },
  { id: "PROBLEM_SCREENING", label: "Problem" },
  { id: "TECHNICAL_SCREENING", label: "Tech Deep Dive" },
  { id: "LIVE_DEMO", label: "Live Demo" },
  { id: "CROSS_QUESTIONING", label: "Cross-Questions" },
  { id: "REAL_WORLD_SCENARIOS", label: "Failure Scenarios" },
  { id: "INDIVIDUAL_CONTRIBUTION", label: "Ownership" },
  { id: "FINAL_EVALUATION", label: "Evaluation" },
];

interface MinimalSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((evt: {
    resultIndex?: number;
    results: ArrayLike<{ isFinal?: boolean; 0?: { transcript?: string } }>;
  }) => void) | null;
  onerror: ((evt: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function ProjectDefenceSimulatorPage() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id || "";

  const [project, setProject] = useState<ProjectWorkspace | null>(null);
  const [snapshot, setSnapshot] = useState<ProjectSnapshot | null>(null);
  const [session, setSession] = useState<ProjectDefenceSession | null>(null);
  const [pastSessions, setPastSessions] = useState<ProjectDefenceSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Configuration + Consent state
  const [persona, setPersona] = useState<EvaluatorPersona>("senior_engineer");
  const [customPersonaLabel, setCustomPersonaLabel] = useState("");
  const [adversarialMode, setAdversarialMode] = useState(true);
  const [simulationFocus, setSimulationFocus] = useState<ProjectDefenceSession["simulationFocus"]>("mixed");
  const [difficultyLevel, setDifficultyLevel] = useState<DifficultyLevel>("intermediate");
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [languagePref, setLanguagePref] = useState<"en" | "hinglish">("en");
  const [demoUrlInput, setDemoUrlInput] = useState("");
  const [consentMediaAck, setConsentMediaAck] = useState(true);
  const [enableVoiceSetup, setEnableVoiceSetup] = useState(true);
  const [enableCameraSetup, setEnableCameraSetup] = useState(false);
  const [enableScreenSetup, setEnableScreenSetup] = useState(false);
  const [starting, setStarting] = useState(false);

  // Live Conversation & Turn controls
  const [answer, setAnswer] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [sending, setSending] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [dnaSyncNote, setDnaSyncNote] = useState<string | null>(null);

  // Voice two-way state (Continuous SpeechRecognition + Barge-In TTS + Whisper Audio Fallback)
  const [autoVoiceLoop, setAutoVoiceLoop] = useState(true);
  const [micActive, setMicActive] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [recordingFallbackAudio, setRecordingFallbackAudio] = useState(false);
  const [voiceUsedThisTurn, setVoiceUsedThisTurn] = useState(false);
  const speechRecRef = useRef<MinimalSpeechRecognition | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speakStartTimeRef = useRef<number>(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Live Camera & Screen Share state (Strictly opt-in, privacy-preserving)
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStatusNote, setCameraStatusNote] = useState("Camera off (optional framing check)");
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  const [screenActive, setScreenActive] = useState(false);
  const [inspectScreenOnTurn, setInspectScreenOnTurn] = useState(true);
  const [lastScreenStatus, setLastScreenStatus] = useState<string | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  // Presentation Slides state (PDF upload + active slide switcher)
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [uploadingSlides, setUploadingSlides] = useState(false);
  const [activeRepoFileIdx, setActiveRepoFileIdx] = useState(0);

  // Session Timer
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Cleanup all streams, TTS & timers cleanly on unmount
  const stopAllMedia = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    try {
      speechRecRef.current?.stop();
    } catch {}
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    setCameraActive(false);
    setScreenActive(false);
    setMicActive(false);
  }, []);

  useEffect(() => stopAllMedia, [stopAllMedia]);

  useEffect(() => {
    if (!projectId) return;
    const controller = new AbortController();
    let active = true;
    (async () => {
      try {
        const [projRes, defRes] = await Promise.all([
          fetch(`/api/projects/${projectId}`, { cache: "no-store", signal: controller.signal }),
          fetch(`/api/projects/${projectId}/defence`, { cache: "no-store", signal: controller.signal }),
        ]);
        if (!active) return;
        const projData = await projRes.json();
        const defData = await defRes.json();
        if (!projRes.ok) throw new Error(projData.error || "Unable to load project.");
        setProject(projData.project);
        setSnapshot(projData.snapshot || null);
        const sessionsList = Array.isArray(defData.sessions) ? (defData.sessions as ProjectDefenceSession[]) : [];
        setPastSessions(sessionsList);
        const running = sessionsList.find((s) => s.status === "ACTIVE");
        if (running) setSession(running);
      } catch (e: unknown) {
        if (e instanceof Error && e.name === "AbortError") return;
        if (active) setError(e instanceof Error ? e.message : "Failed to initialize Evaluation Studio.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
      controller.abort();
    };
  }, [projectId]);

  const isActiveSession = session?.status === "ACTIVE";
  useEffect(() => {
    if (!isActiveSession) return;
    const id = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isActiveSession]);

  const speakEvaluatorText = useCallback(
    (text: string) => {
      if (!ttsEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const clean = text.replace(/[`*_#]/g, "").slice(0, 600);
        const utt = new SpeechSynthesisUtterance(clean);
        utt.lang = languagePref === "hinglish" ? "en-IN" : "en-US";
        utt.rate = 1.03;
        utt.onstart = () => setAiSpeaking(true);
        utt.onend = () => setAiSpeaking(false);
        utt.onerror = () => setAiSpeaking(false);
        window.speechSynthesis.speak(utt);
      } catch {
        setAiSpeaking(false);
      }
    },
    [ttsEnabled, languagePref]
  );

  const captureScreenFrameDataUrl = useCallback((): string | undefined => {
    const video = screenVideoRef.current;
    if (!screenActive || !inspectScreenOnTurn || !video || video.readyState < 2) return undefined;
    try {
      const w = Math.min(960, video.videoWidth || 960);
      const h = Math.max(240, Math.round((w * (video.videoHeight || 540)) / (video.videoWidth || 960)));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return undefined;
      ctx.drawImage(video, 0, 0, w, h);
      return canvas.toDataURL("image/jpeg", 0.65);
    } catch {
      return undefined;
    }
  }, [screenActive, inspectScreenOnTurn]);

  const submitTurnPayload = useCallback(
    async (textToSend: string, requestHint = false, spokenUsed = false) => {
      if (!session || sending || (!textToSend.trim() && !requestHint)) return;
      setSending(true);
      setError(null);
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

      const durationSec =
        spokenUsed && speakStartTimeRef.current > 0
          ? Math.max(2, Math.round((Date.now() - speakStartTimeRef.current) / 1000))
          : 0;
      const delivery =
        spokenUsed && durationSec > 0 ? analyzeVoiceDelivery(textToSend, durationSec) : undefined;

      const screenFrameDataUrl = captureScreenFrameDataUrl();
      const lastEval = [...session.turns].reverse().find((t) => t.role === "evaluator");
      const slideNum = session.slideDeck?.slides?.[activeSlideIndex]?.slideNumber;
      const idempotencyKey = `turn_${session.id}_${session.turns.length}_${Date.now()}`;

      try {
        const res = await fetch(`/api/projects/${projectId}/defence/${session.id}/turn`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": idempotencyKey,
          },
          body: JSON.stringify({
            answer: textToSend.trim(),
            requestHint,
            modality: spokenUsed ? "voice_transcript" : "text",
            screenFrameDataUrl,
            currentQuestion: lastEval?.content,
            activeSlideNumber: slideNum,
            voiceMetrics: delivery
              ? {
                  wordsPerMinute: delivery.wordsPerMinute,
                  fillerWordCount: delivery.fillerWordCount,
                  speakingDurationSec: delivery.speakingDurationSec,
                }
              : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Turn evaluation failed.");
        setSession(data.session);
        setAnswer("");
        setInterimTranscript("");
        setVoiceUsedThisTurn(false);
        speakStartTimeRef.current = 0;

        if (screenFrameDataUrl) {
          setLastScreenStatus(
            data.screenInspected
              ? `Screen pixels inspected: ${String(data.screenObservation || "").slice(0, 140)}`
              : String(data.screenObservation || "Screen vision unavailable; text/slides used.")
          );
        }

        const replyVoice = data.feedback ? `${data.feedback} Next question: ${data.nextQuestion}` : data.nextQuestion;
        if (replyVoice) speakEvaluatorText(replyVoice);
      } catch (e: unknown) {
        // Preserves student's typed/transcribed answer cleanly so nothing is lost on network failure
        setError(e instanceof Error ? e.message : "Turn failed; your answer text is preserved below to retry.");
      } finally {
        setSending(false);
      }
    },
    [session, sending, captureScreenFrameDataUrl, activeSlideIndex, projectId, speakEvaluatorText]
  );

  // Continuous Two-Way Voice Loop w/ Barge-In Speech Interruption & Silence Auto-Submit
  const startVoiceListening = useCallback(() => {
    if (typeof window === "undefined") return;
    const speechWindow = window as unknown as {
      SpeechRecognition?: new () => MinimalSpeechRecognition;
      webkitSpeechRecognition?: new () => MinimalSpeechRecognition;
    };
    const SpeechRec = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (!SpeechRec) {
      // Browser lacks SpeechRecognition -> trigger MediaRecorder Whisper Fallback toggle
      setError("Live browser speech recognition unavailable here; use 'Record Clip (Whisper)' or type cleanly.");
      return;
    }

    if (micActive) {
      try {
        speechRecRef.current?.stop();
      } catch {}
      setMicActive(false);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = languagePref === "hinglish" ? "en-IN" : "en-US";
      speakStartTimeRef.current = Date.now();

      rec.onresult = (evt) => {
        // Barge-In: Immediately interrupt AI evaluator speech as soon as student speaks
        if ("speechSynthesis" in window && window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
          setAiSpeaking(false);
        }

        let finals = "";
        let interims = "";
        for (let i = evt.resultIndex || 0; i < evt.results.length; i++) {
          const chunk = evt.results[i]?.[0]?.transcript || "";
          if (evt.results[i]?.isFinal) finals += `${chunk} `;
          else interims += chunk;
        }
        setVoiceUsedThisTurn(true);
        setInterimTranscript(interims);

        if (finals.trim()) {
          setAnswer((prev) => {
            const combined = `${prev ? `${prev} ` : ""}${finals.trim()}`;
            if (autoVoiceLoop) {
              if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
              silenceTimerRef.current = setTimeout(() => {
                if (combined.trim().length > 8) {
                  void submitTurnPayload(combined, false, true);
                }
              }, 1650);
            }
            return combined;
          });
        }
      };

      rec.onerror = (evt) => {
        if (evt.error !== "no-speech" && evt.error !== "aborted") {
          setMicActive(false);
        }
      };
      rec.onend = () => setMicActive(false);
      speechRecRef.current = rec;
      rec.start();
      setMicActive(true);
      setError(null);
    } catch {
      setMicActive(false);
    }
  }, [micActive, languagePref, autoVoiceLoop, submitTurnPayload]);

  const toggleWhisperFallbackClip = async () => {
    if (!session || typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
    if (recordingFallbackAudio && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecordingFallbackAudio(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      audioChunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mr.mimeType || "audio/webm" });
        const form = new FormData();
        form.append("audio", blob, "clip.webm");
        form.append("language", languagePref);
        try {
          const res = await fetch(`/api/projects/${projectId}/defence/${session.id}/transcribe`, {
            method: "POST",
            body: form,
          });
          const data = await res.json();
          if (res.ok && data.transcript) {
            setAnswer((prev) => `${prev ? `${prev} ` : ""}${data.transcript}`);
            setVoiceUsedThisTurn(true);
          } else {
            setError(data.error || "Audio transcription unavailable; type your answer cleanly.");
          }
        } catch {
          setError("Audio upload failed; answer text preserved.");
        }
      };
      mediaRecorderRef.current = mr;
      speakStartTimeRef.current = Date.now();
      mr.start();
      setRecordingFallbackAudio(true);
    } catch {
      setError("Microphone permission denied; type your response below.");
    }
  };

  const toggleCamera = async () => {
    if (cameraActive) {
      if (cameraStreamRef.current) cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
      if (videoPreviewRef.current) videoPreviewRef.current.srcObject = null;
      setCameraActive(false);
      setCameraStatusNote("Camera turned off (audio/text active)");
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraStatusNote("Browser camera API unavailable; continuing without video.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false,
      });
      cameraStreamRef.current = stream;
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
      }
      setCameraActive(true);
      setCameraStatusNote("Webcam preview active locally (no raw video uploaded/saved)");
    } catch {
      setCameraActive(false);
      setCameraStatusNote("Camera permission declined — evaluation continues cleanly without penalty.");
    }
  };

  const toggleScreenShare = async () => {
    if (screenActive) {
      if (screenStreamRef.current) screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
      setScreenActive(false);
      setLastScreenStatus("Screen sharing stopped.");
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getDisplayMedia) {
      setError("Browser screen sharing API unavailable here; upload PDF slides or use code explorer.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = stream;
      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = stream;
      }
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        setScreenActive(false);
        screenStreamRef.current = null;
      });
      setScreenActive(true);
      setLastScreenStatus("Live screen shared — click 'Send' or speak to let evaluator inspect visible frames.");
    } catch {
      setScreenActive(false);
      setLastScreenStatus("Screen sharing cancelled.");
    }
  };

  const handleUploadSlides = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !session) return;
    setUploadingSlides(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/projects/${projectId}/defence/${session.id}/slides`, {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Slide extraction failed.");
      setSession(data.session);
      setActiveSlideIndex(0);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to load slides.");
    } finally {
      setUploadingSlides(false);
    }
  };

  const handleStartSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentMediaAck) {
      setError("Confirm the privacy/consent disclosure before starting.");
      return;
    }
    setStarting(true);
    setError(null);
    setDnaSyncNote(null);
    setElapsedSeconds(0);
    try {
      const res = await fetch(`/api/projects/${projectId}/defence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          persona,
          customPersonaLabel: persona === "open_custom" ? customPersonaLabel : undefined,
          adversarialMode,
          simulationFocus,
          difficultyLevel,
          durationMinutes,
          languagePreference: languagePref,
          demoUrl: demoUrlInput.trim() || undefined,
          consentSnapshot: {
            voiceEnabled: enableVoiceSetup,
            cameraEnabled: enableCameraSetup,
            screenShareEnabled: enableScreenSetup,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start session.");
      setSession(data.session);
      if (data.session?.turns?.[0]?.content) {
        speakEvaluatorText(data.session.turns[0].content);
      }
      if (enableCameraSetup) void toggleCamera();
      if (enableVoiceSetup) startVoiceListening();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Start failed.");
    } finally {
      setStarting(false);
    }
  };

  const handleCompleteSession = async () => {
    if (!session || completing) return;
    setCompleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/defence/${session.id}/complete`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Completion failed.");
      setSession(data.session);
      stopAllMedia();
      if (data.dnaSync?.reason) setDnaSyncNote(data.dnaSync.reason);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to complete evaluation.");
    } finally {
      setCompleting(false);
    }
  };

  const handleDeleteSession = async (sessionIdToDelete: string) => {
    const res = await fetch(`/api/projects/${projectId}/defence?sessionId=${encodeURIComponent(sessionIdToDelete)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setPastSessions((prev) => prev.filter((s) => s.id !== sessionIdToDelete));
      if (session?.id === sessionIdToDelete) {
        setSession(null);
        stopAllMedia();
      }
    }
  };

  const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
  const secs = String(elapsedSeconds % 60).padStart(2, "0");

  return (
    <div style={{ minHeight: "100vh", background: "#F6F5F1", color: "#17191C" }}>
      <AppNav role="student" />

      <main style={{ maxWidth: 1220, margin: "0 auto", padding: "22px 20px 64px", display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <Link href={`/student/projects/${projectId}`} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, color: "#667085", textDecoration: "none", fontWeight: 600 }}>
              <ArrowLeft size={13} /> Back to Workspace
            </Link>
            <h1 style={{ fontSize: 21, fontWeight: 800, color: "#162A43", margin: "4px 0 0" }}>
              Live Evaluation Studio 2.0{project ? ` · ${project.title}` : ""}
            </h1>
          </div>

          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {session && (
              <span style={{ padding: "5px 10px", borderRadius: 6, background: "#FFFFFF", border: "1px solid #E4E1DA", fontSize: 12, fontWeight: 700, fontFamily: "monospace" }}>
                Timer {mins}:{secs} / {session.durationMinutes}m
              </span>
            )}
            {session?.status === "COMPLETED" && (
              <button
                type="button"
                onClick={() => setSession(null)}
                style={{ padding: "8px 14px", borderRadius: 7, border: "1px solid #DCD4FA", background: "#F4F1FD", color: "#5B3CC4", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}
              >
                New Defence / Re-Test Session
              </button>
            )}
          </div>
        </div>

        {error && (
          <div style={{ padding: "10px 14px", borderRadius: 8, background: "#FDF0F0", border: "1px solid #F6CACA", color: "#C24141", fontSize: 13, fontWeight: 600 }}>
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 24, fontSize: 13 }}>
            Loading Live Evaluation Studio...
          </div>
        ) : !session ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <form onSubmit={handleStartSession} style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 12, padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 800, color: "#162A43", margin: 0 }}>1. Select Evaluator Mode &amp; Rubric Strategy</h2>
                <p style={{ fontSize: 12.5, color: "#667085", margin: "4px 0 0" }}>
                  AI-simulated live project defence (never claims a human examiner is present). Every persona uses a distinct evaluation rubric &amp; questioning strategy.
                </p>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(215px, 1fr))", gap: 9 }}>
                {PERSONA_OPTIONS.map((p) => {
                  const selected = persona === p.value;
                  return (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setPersona(p.value)}
                      style={{
                        textAlign: "left",
                        padding: 11,
                        borderRadius: 8,
                        border: selected ? "2px solid #5B3CC4" : "1px solid #E4E1DA",
                        background: selected ? "#F4F1FD" : "#FFFFFF",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 800, color: "#162A43" }}>{p.label}</div>
                      <div style={{ fontSize: 11, color: "#667085", marginTop: 3 }}>{p.desc}</div>
                    </button>
                  );
                })}
              </div>

              {persona === "open_custom" && (
                <input
                  value={customPersonaLabel}
                  onChange={(e) => setCustomPersonaLabel(e.target.value)}
                  placeholder="Describe custom evaluator (e.g. Healthcare Compliance Architect)..."
                  style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13 }}
                />
              )}

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 12 }}>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Evaluation Focus</label>
                  <select value={simulationFocus} onChange={(e) => setSimulationFocus(e.target.value as ProjectDefenceSession["simulationFocus"])} style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13, background: "#FFFFFF" }}>
                    <option value="mixed">Full 9-Stage Pitch + Code + Failure Defence</option>
                    <option value="full_pitch">Startup/Hackathon Pitch &amp; Objections</option>
                    <option value="code_comprehension">Deep Code Comprehension &amp; Demo</option>
                    <option value="incident_scenario">Live Production Incident Simulation</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Starting Depth</label>
                  <select value={difficultyLevel} onChange={(e) => setDifficultyLevel(e.target.value as DifficultyLevel)} style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13, background: "#FFFFFF" }}>
                    <option value="foundational">Foundational</option>
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                    <option value="expert">Expert</option>
                    <option value="research">Research-Oriented</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Speech Language</label>
                  <select value={languagePref} onChange={(e) => setLanguagePref(e.target.value as "en" | "hinglish")} style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13, background: "#FFFFFF" }}>
                    <option value="en">English (en-US)</option>
                    <option value="hinglish">English + Hinglish (en-IN)</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Duration (Minutes)</label>
                  <input type="number" min={5} max={45} value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value) || 15)} style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13 }} />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Optional Live App Demo URL (HTTPS)</label>
                <input
                  value={demoUrlInput}
                  onChange={(e) => setDemoUrlInput(e.target.value)}
                  placeholder="https://your-live-demo.vercel.app (optional)"
                  style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13 }}
                />
              </div>

              {/* Consent & Privacy Controls */}
              <div style={{ padding: 14, borderRadius: 9, background: "#FAF9F6", border: "1px solid #E4E1DA", display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: "#162A43" }}>Live Studio Controls &amp; Privacy Disclosure</div>
                <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 12.5 }}>
                  <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                    <input type="checkbox" checked={enableVoiceSetup} onChange={(e) => setEnableVoiceSetup(e.target.checked)} />
                    Start with Live Two-Way Voice Mic
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                    <input type="checkbox" checked={enableCameraSetup} onChange={(e) => setEnableCameraSetup(e.target.checked)} />
                    Enable Webcam Preview
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                    <input type="checkbox" checked={enableScreenSetup} onChange={(e) => setEnableScreenSetup(e.target.checked)} />
                    Allow Screen Demo Inspection
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                    <input type="checkbox" checked={adversarialMode} onChange={(e) => setAdversarialMode(e.target.checked)} />
                    Adversarial Cross-Questioning Mode
                  </label>
                </div>
                <label style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12, color: "#475467", cursor: "pointer" }}>
                  <input type="checkbox" checked={consentMediaAck} onChange={(e) => setConsentMediaAck(e.target.checked)} style={{ marginTop: 2 }} />
                  <span>
                    I understand: voice transcripts stay in my private session and can be deleted anytime; camera preview runs locally in-browser with zero raw video saved; screen frames are inspected only when Screen Share is active. Accents, Hinglish, and camera quality are never penalized.
                  </span>
                </label>
              </div>

              <div>
                <button
                  type="submit"
                  disabled={starting}
                  style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "10px 22px", borderRadius: 8, border: "none", background: "#5B3CC4", color: "#FFFFFF", fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}
                >
                  <Sparkles size={15} /> {starting ? "Launching Studio..." : "Enter Live Evaluation Studio"}
                </button>
              </div>
            </form>

            {pastSessions.length > 0 && (
              <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 12, padding: 18 }}>
                <h3 style={{ fontSize: 14, fontWeight: 800, color: "#162A43", margin: "0 0 10px" }}>Previous Evaluation Sessions ({pastSessions.length})</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {pastSessions.slice(0, 6).map((ps) => (
                    <div key={ps.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: 10, borderRadius: 8, border: "1px solid #E4E1DA", fontSize: 12.5 }}>
                      <div>
                        <strong>{ps.persona.replace(/_/g, " ")}</strong> · {ps.status} ·{" "}
                        {ps.evaluationReport ? `${ps.evaluationReport.overallVerdict.replace(/_/g, " ")} (${ps.evaluationReport.weightedOverallScore ?? ps.evaluationReport.rubricScores.technicalUnderstanding}/100)` : `${ps.turns.length} turns`}
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button type="button" onClick={() => setSession(ps)} style={{ padding: "4px 10px", borderRadius: 5, border: "1px solid #D1CDC4", background: "#FFFFFF", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                          Open
                        </button>
                        <button type="button" onClick={() => void handleDeleteSession(ps.id)} aria-label="Delete session" style={{ padding: "4px 8px", borderRadius: 5, border: "1px solid #F6CACA", background: "#FDF0F0", color: "#C24141", cursor: "pointer" }}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {/* 9-Stage Live Pitch Progress Bar */}
            <div style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: "10px 14px", display: "flex", gap: 6, overflowX: "auto", alignItems: "center" }}>
              {STAGE_LABELS.map((st, idx) => {
                const curIdx = STAGE_LABELS.findIndex((x) => x.id === (session.currentStage || "PRESENTATION"));
                const active = st.id === (session.currentStage || "PRESENTATION");
                const passed = idx < curIdx;
                return (
                  <span
                    key={st.id}
                    style={{
                      padding: "4px 10px",
                      borderRadius: 99,
                      fontSize: 11,
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                      background: active ? "#5B3CC4" : passed ? "#EAF4EE" : "#F6F5F1",
                      color: active ? "#FFFFFF" : passed ? "#2E7D5B" : "#667085",
                      border: active ? "1px solid #5B3CC4" : "1px solid #E4E1DA",
                    }}
                  >
                    {idx + 1}. {st.label}
                  </span>
                );
              })}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.35fr) minmax(300px, 1fr)", gap: 16 }}>
              {/* LEFT: Conversational Evaluation & Voice Studio */}
              <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 12, padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, borderBottom: "1px solid #F0EFEA", paddingBottom: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 800, color: "#162A43" }}>
                      {session.persona.replace(/_/g, " ").toUpperCase()} · {session.difficultyLevel}
                    </span>
                    {aiSpeaking && (
                      <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 99, background: "#F4F1FD", color: "#5B3CC4" }}>
                        Evaluator Speaking (speak to interrupt)
                      </span>
                    )}
                    {micActive && (
                      <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 99, background: "#EAF4EE", color: "#2E7D5B" }}>
                        Mic Listening ({autoVoiceLoop ? "Auto-Turn VAD" : "Manual"})
                      </span>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof window !== "undefined" && "speechSynthesis" in window) {
                          window.speechSynthesis.cancel();
                          setAiSpeaking(false);
                        }
                        setTtsEnabled((v) => !v);
                      }}
                      style={{ padding: "5px 9px", borderRadius: 6, border: "1px solid #D1CDC4", background: "#FFFFFF", fontSize: 11.5, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}
                    >
                      {ttsEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
                      {ttsEnabled ? "Voice On" : "Muted"}
                    </button>
                    {session.status === "ACTIVE" && (
                      <button
                        type="button"
                        disabled={completing}
                        onClick={() => void handleCompleteSession()}
                        style={{ padding: "6px 12px", borderRadius: 6, border: "none", background: "#162A43", color: "#FFFFFF", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                      >
                        {completing ? "Grading..." : "Finish & Grade"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Transcript Window */}
                <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 420, overflowY: "auto", paddingRight: 4 }}>
                  {session.turns.map((turn) => (
                    <div
                      key={turn.id}
                      style={{
                        alignSelf: turn.role === "student" ? "flex-end" : "flex-start",
                        maxWidth: "90%",
                        padding: "11px 13px",
                        borderRadius: 10,
                        background: turn.role === "student" ? "#EEF4FD" : "#FAF9F6",
                        border: turn.role === "student" ? "1px solid #D2E0FB" : "1px solid #E4E1DA",
                      }}
                    >
                      <div style={{ fontSize: 11, fontWeight: 700, color: turn.role === "student" ? "#356AE6" : "#5B3CC4", marginBottom: 4 }}>
                        {turn.role === "student"
                          ? `You (${turn.modality === "voice_transcript" ? "Voice" : "Text"}${turn.screenInspected ? " + Screen Frame" : ""})`
                          : `Evaluator · ${turn.stageAtTurn || session.currentStage || "PROBE"} (${turn.questionType?.replace(/_/g, " ") || "probe"})`}
                      </div>
                      <div style={{ fontSize: 13, lineHeight: 1.55 }}>{turn.content}</div>
                      {turn.verdict && (
                        <div style={{ marginTop: 7, paddingTop: 6, borderTop: "1px solid rgba(0,0,0,0.06)", fontSize: 12, color: "#475467" }}>
                          <strong>{turn.verdict.replace(/_/g, " ")}:</strong> {turn.feedback}
                        </div>
                      )}
                      {turn.referencedFiles && turn.referencedFiles.length > 0 && (
                        <div style={{ marginTop: 5, fontSize: 11, color: "#667085" }}>
                          Cited code: <code>{turn.referencedFiles.join(", ")}</code>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Input / Two-Way Voice Controls */}
                {session.status === "ACTIVE" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, borderTop: "1px solid #F0EFEA", paddingTop: 10 }}>
                    {interimTranscript && (
                      <div style={{ fontSize: 12, color: "#5B3CC4", fontStyle: "italic", padding: "4px 8px", background: "#F4F1FD", borderRadius: 6 }}>
                        Live transcript: {interimTranscript}
                      </div>
                    )}
                    <textarea
                      rows={3}
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      placeholder="Speak naturally into your mic (auto-turns after pause) or type/correct your explanation here..."
                      style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #D1CDC4", fontSize: 13 }}
                    />
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                        <button
                          type="button"
                          onClick={startVoiceListening}
                          style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "7px 11px", borderRadius: 6, border: "1px solid #D1CDC4", background: micActive ? "#EAF4EE" : "#FFFFFF", color: micActive ? "#2E7D5B" : "#17191C", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                        >
                          {micActive ? <MicOff size={13} /> : <Mic size={13} />}
                          {micActive ? "Pause Mic" : "Live Mic"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleWhisperFallbackClip()}
                          style={{ padding: "7px 10px", borderRadius: 6, border: "1px solid #D1CDC4", background: recordingFallbackAudio ? "#FDF0F0" : "#FFFFFF", color: recordingFallbackAudio ? "#C24141" : "#475467", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
                        >
                          {recordingFallbackAudio ? "Stop & Transcribe" : "Whisper Clip"}
                        </button>
                        <label style={{ fontSize: 11.5, color: "#475467", display: "inline-flex", alignItems: "center", gap: 4, cursor: "pointer" }}>
                          <input type="checkbox" checked={autoVoiceLoop} onChange={(e) => setAutoVoiceLoop(e.target.checked)} />
                          Auto-Turn
                        </label>
                        <button
                          type="button"
                          disabled={sending}
                          onClick={() => void submitTurnPayload(answer || "Need hint", true, false)}
                          style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "7px 10px", borderRadius: 6, border: "1px solid #F4DFBA", background: "#FDF6E9", color: "#B7791F", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
                        >
                          <HelpCircle size={13} /> Hint
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={sending || !answer.trim()}
                        onClick={() => void submitTurnPayload(answer, false, voiceUsedThisTurn)}
                        style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: 7, border: "none", background: "#356AE6", color: "#FFFFFF", fontSize: 13, fontWeight: 700, cursor: "pointer" }}
                      >
                        <Send size={13} /> {sending ? "Evaluating..." : "Send"}
                      </button>
                    </div>
                  </div>
                )}
              </section>

              {/* RIGHT: Camera, Screen Demo, Slides & Claim Ledger */}
              <aside style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {/* Camera & Screen Controls */}
                <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 12, padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 800, color: "#162A43" }}>Live Camera &amp; Demo Stage</span>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => void toggleCamera()}
                        style={{ padding: "5px 9px", borderRadius: 6, border: "1px solid #D1CDC4", background: cameraActive ? "#EAF4EE" : "#FFFFFF", fontSize: 11.5, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}
                      >
                        {cameraActive ? <CameraOff size={13} /> : <Camera size={13} />}
                        {cameraActive ? "Cam Off" : "Camera"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleScreenShare()}
                        style={{ padding: "5px 9px", borderRadius: 6, border: "1px solid #D1CDC4", background: screenActive ? "#EEF4FD" : "#FFFFFF", fontSize: 11.5, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}
                      >
                        {screenActive ? <MonitorOff size={13} /> : <Monitor size={13} />}
                        {screenActive ? "Stop Share" : "Share Screen"}
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: screenActive && cameraActive ? "1fr 1fr" : "1fr", gap: 8 }}>
                    {cameraActive && (
                      <video ref={videoPreviewRef} autoPlay muted playsInline style={{ width: "100%", maxHeight: 150, borderRadius: 8, background: "#111827", objectFit: "cover" }} />
                    )}
                    {screenActive && (
                      <video ref={screenVideoRef} autoPlay muted playsInline style={{ width: "100%", maxHeight: 170, borderRadius: 8, background: "#111827", objectFit: "contain" }} />
                    )}
                  </div>

                  <div style={{ fontSize: 11, color: "#667085" }}>{cameraStatusNote}</div>
                  {screenActive && (
                    <label style={{ fontSize: 11.5, color: "#162A43", display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                      <input type="checkbox" checked={inspectScreenOnTurn} onChange={(e) => setInspectScreenOnTurn(e.target.checked)} />
                      Send compressed snapshot on each turn so evaluator inspects visible UI/logs
                    </label>
                  )}
                  {lastScreenStatus && <div style={{ fontSize: 11.5, color: "#356AE6" }}>{lastScreenStatus}</div>}

                  {session.demoUrl && (
                    <div style={{ fontSize: 12 }}>
                      Demo URL: <a href={session.demoUrl} target="_blank" rel="noreferrer" style={{ color: "#356AE6", fontWeight: 600 }}>{session.demoUrl}</a>
                    </div>
                  )}

                  {/* Slide Deck Upload & Stepper */}
                  <div style={{ borderTop: "1px solid #F0EFEA", paddingTop: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "#162A43" }}>Presentation Slides (PDF)</span>
                      <label style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 9px", borderRadius: 5, border: "1px solid #D1CDC4", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
                        <FileUp size={12} /> {uploadingSlides ? "Parsing..." : "Upload PDF"}
                        <input type="file" accept="application/pdf" onChange={(e) => void handleUploadSlides(e)} style={{ display: "none" }} />
                      </label>
                    </div>
                    {session.slideDeck?.slides && session.slideDeck.slides.length > 0 ? (
                      <div style={{ padding: 10, borderRadius: 7, background: "#FAF9F6", border: "1px solid #E4E1DA" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11.5, fontWeight: 700, marginBottom: 4 }}>
                          <span>Slide {activeSlideIndex + 1} / {session.slideDeck.slides.length}</span>
                          <div style={{ display: "flex", gap: 6 }}>
                            <button type="button" disabled={activeSlideIndex === 0} onClick={() => setActiveSlideIndex((i) => Math.max(0, i - 1))} style={{ fontSize: 11, padding: "2px 6px" }}>Prev</button>
                            <button type="button" disabled={activeSlideIndex >= session.slideDeck.slides.length - 1} onClick={() => setActiveSlideIndex((i) => Math.min(session.slideDeck!.slides.length - 1, i + 1))} style={{ fontSize: 11, padding: "2px 6px" }}>Next</button>
                          </div>
                        </div>
                        <div style={{ fontSize: 12, fontWeight: 700 }}>{session.slideDeck.slides[activeSlideIndex]?.title}</div>
                        <div style={{ fontSize: 11, color: "#475467", maxHeight: 75, overflowY: "auto", marginTop: 3 }}>
                          {session.slideDeck.slides[activeSlideIndex]?.textExcerpt}
                        </div>
                      </div>
                    ) : (
                      <div style={{ fontSize: 11.5, color: "#667085" }}>Upload PDF slides or browse synced code excerpts below during demo.</div>
                    )}
                  </div>

                  {/* Quick Synced Code Excerpt Switcher */}
                  {snapshot?.fileExcerpts && snapshot.fileExcerpts.length > 0 && (
                    <div style={{ borderTop: "1px solid #F0EFEA", paddingTop: 8 }}>
                      <select
                        value={activeRepoFileIdx}
                        onChange={(e) => setActiveRepoFileIdx(Number(e.target.value))}
                        style={{ width: "100%", padding: "5px 8px", borderRadius: 6, border: "1px solid #D1CDC4", fontSize: 11.5, marginBottom: 6 }}
                      >
                        {snapshot.fileExcerpts.slice(0, 12).map((fe, i) => (
                          <option key={fe.path} value={i}>{fe.path}</option>
                        ))}
                      </select>
                      <pre style={{ margin: 0, padding: 8, borderRadius: 6, background: "#162A43", color: "#F6F5F1", fontSize: 10.5, maxHeight: 110, overflow: "auto" }}>
                        {snapshot.fileExcerpts[activeRepoFileIdx]?.content.slice(0, 800)}
                      </pre>
                    </div>
                  )}
                </section>

                {/* Live Pitch Claim Tracker */}
                <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 12, padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
                  <h3 style={{ fontSize: 13.5, fontWeight: 800, color: "#162A43", margin: 0 }}>Live Claim vs Code Tracker</h3>
                  {session.claimsLedger.length === 0 ? (
                    <p style={{ fontSize: 12, color: "#667085", margin: 0 }}>
                      Claims about auth, databases, concurrency, AI, or tests are cross-checked against parsed AST symbols here.
                    </p>
                  ) : (
                    session.claimsLedger.map((c) => (
                      <div key={c.id} style={{ padding: 9, borderRadius: 7, background: "#FAF9F6", border: "1px solid #E4E1DA", fontSize: 11.5 }}>
                        <div style={{ fontWeight: 800, color: c.verificationStatus === "VERIFIED_IN_REPO" ? "#2E7D5B" : c.verificationStatus === "CONTRADICTED" ? "#C24141" : "#B7791F" }}>
                          {c.verificationStatus.replace(/_/g, " ")}
                        </div>
                        <div style={{ fontWeight: 700, marginTop: 2 }}>{c.claim}</div>
                        <div style={{ color: "#667085", marginTop: 2 }}>{c.evidenceNote}</div>
                      </div>
                    ))
                  )}
                </section>
              </aside>
            </div>

            {/* COMPREHENSIVE FINAL EVALUATION REPORT (Part 5) */}
            {session.evaluationReport && (
              <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 12, padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                  <div>
                    <h2 style={{ fontSize: 17, fontWeight: 800, color: "#162A43", margin: 0 }}>
                      Final Evidence-Backed Evaluation Report · {session.evaluationReport.overallVerdict.replace(/_/g, " ")}
                    </h2>
                    <div style={{ fontSize: 12.5, color: "#667085", marginTop: 3 }}>
                      Weighted Score: <strong>{session.evaluationReport.weightedOverallScore ?? "-"}/100</strong> · {session.evaluationReport.confidenceLabel.replace(/_/g, " ")}
                    </div>
                  </div>
                  {dnaSyncNote && (
                    <div style={{ padding: "7px 12px", borderRadius: 7, background: "#EAF4EE", color: "#2E7D5B", fontSize: 12, fontWeight: 700 }}>
                      <ShieldCheck size={14} style={{ display: "inline", marginRight: 5 }} />
                      {dnaSyncNote}
                    </div>
                  )}
                </div>

                {/* Separated 5-Axis Rubric Breakdown */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
                  {Object.entries(session.evaluationReport.rubricScores).map(([k, v]) => (
                    <div key={k} style={{ padding: 11, borderRadius: 8, background: "#F6F5F1", border: "1px solid #E4E1DA" }}>
                      <div style={{ fontSize: 11.5, color: "#667085", textTransform: "capitalize" }}>{k.replace(/([A-Z])/g, " $1")}</div>
                      <div style={{ fontSize: 18, fontWeight: 800, color: "#162A43" }}>{v}/100</div>
                      {session.evaluationReport?.rubricWeights && (
                        <div style={{ fontSize: 11, color: "#5B3CC4" }}>Weight: {session.evaluationReport.rubricWeights[k] || 20}%</div>
                      )}
                    </div>
                  ))}
                </div>

                <div style={{ fontSize: 12.5, color: "#475467", background: "#FAF9F6", padding: 12, borderRadius: 8 }}>
                  <div><strong>Methodology &amp; Limitations:</strong> {session.evaluationReport.limitationsNote}</div>
                  {session.evaluationReport.demoInspectionSummary && (
                    <div style={{ marginTop: 4 }}><strong>Demo / Screen Scope:</strong> {session.evaluationReport.demoInspectionSummary}</div>
                  )}
                  {session.evaluationReport.voiceDeliverySummary && (
                    <div style={{ marginTop: 4 }}><strong>Spoken Delivery (Separate from Tech Score):</strong> {session.evaluationReport.voiceDeliverySummary.clarityNote}</div>
                  )}
                </div>

                {session.evaluationReport.unsupportedClaims.length > 0 && (
                  <div style={{ padding: 12, borderRadius: 8, background: "#FDF6E9", border: "1px solid #F4DFBA", fontSize: 12.5 }}>
                    <strong>Unsupported / Unverified Claims:</strong>
                    <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                      {session.evaluationReport.unsupportedClaims.map((uc, idx) => <li key={idx}>{uc}</li>)}
                    </ul>
                  </div>
                )}

                {session.evaluationReport.turnByTurnBreakdown && session.evaluationReport.turnByTurnBreakdown.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <h3 style={{ fontSize: 14.5, fontWeight: 800, color: "#162A43", margin: 0 }}>Question-by-Question Diagnostic Breakdown</h3>
                    {session.evaluationReport.turnByTurnBreakdown.map((tb) => (
                      <div key={tb.turnIndex} style={{ border: "1px solid #E4E1DA", borderRadius: 8, padding: 12, fontSize: 12.5, background: "#FAF9F6", display: "flex", flexDirection: "column", gap: 4 }}>
                        <div><strong>Q:</strong> {tb.questionAsked}</div>
                        <div><strong>Your Answer:</strong> {tb.studentResponse}</div>
                        <div><strong>Assessment:</strong> {tb.evaluatorAssessment}</div>
                        <div style={{ color: "#2E7D5B" }}><strong>What Worked:</strong> {tb.whatWasCorrect}</div>
                        <div style={{ color: "#B7791F" }}><strong>Missing / To Improve:</strong> {tb.missingOrIncorrect}</div>
                        <div style={{ color: "#356AE6" }}><strong>Stronger Technical Reasoning:</strong> {tb.suggestedBetterReasoning}</div>
                        <div style={{ color: "#475467" }}><strong>Follow-Up Practice Exercise:</strong> {tb.followUpExercise} · <em>Evidence: {tb.supportingEvidence}</em></div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
