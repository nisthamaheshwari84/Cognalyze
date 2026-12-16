/**
 * lib/skills/v2/speech.ts
 *
 * Reliable, Safari WebKit-compatible Text-to-Speech helper.
 * - Reads exact displayed text without summarizing or truncating it
 * - Strips only markdown markup (`###`, `**`, backticks, table dividers)
 * - Primes `window.speechSynthesis` synchronously on user gesture before async calls
 * - Dynamically switches between Hindi (`hi-IN`) for Devanagari text and `en-IN` / `en-US` for Latin text
 * - Splits long replies into bounded sentence chunks so Chrome/Safari never cut off mid-speech
 */

import { LessonLanguage } from "./types";

const DEVANAGARI_RE = /[\u0900-\u097F]/;

let activeSpeechRunToken = 0;

export function sanitizeTextForExactSpeech(raw: string): string {
  return raw
    .replace(/```[a-zA-Z0-9_-]*\n?/g, "\n")
    .replace(/```/g, "")
    .replace(/\|?[-:]{3,}\|?/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s*/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/\|/g, ", ")
    .replace(/\s*\n+\s*/g, ". ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function splitSpeechChunks(text: string, maxChunkLen = 190): string[] {
  const cleaned = sanitizeTextForExactSpeech(text);
  if (!cleaned) return [];

  const sentences = cleaned
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = "";

  const pushWrapped = (piece: string) => {
    if (piece.length <= maxChunkLen) {
      chunks.push(piece);
      return;
    }
    const words = piece.split(/\s+/);
    let line = "";
    for (const w of words) {
      if ((line + " " + w).trim().length > maxChunkLen) {
        if (line.trim()) chunks.push(line.trim());
        line = w;
      } else {
        line = (line + " " + w).trim();
      }
    }
    if (line.trim()) chunks.push(line.trim());
  };

  for (const s of sentences) {
    const crossesScript =
      buffer &&
      DEVANAGARI_RE.test(buffer) !== DEVANAGARI_RE.test(s);
    if (crossesScript || (buffer + " " + s).trim().length > maxChunkLen) {
      if (buffer.trim()) pushWrapped(buffer.trim());
      buffer = s;
    } else {
      buffer = (buffer + " " + s).trim();
    }
  }
  if (buffer.trim()) pushWrapped(buffer.trim());
  return chunks;
}

/**
 * Call synchronously inside user click / keydown BEFORE `await fetch(...)`
 * so Safari / WebKit retains user activation for subsequent `speechSynthesis.speak()`.
 */
export function primeSpeechSynthesis(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const warmup = new SpeechSynthesisUtterance(" ");
    warmup.volume = 0;
    warmup.rate = 10;
    window.speechSynthesis.speak(warmup);
  } catch {
    // Safe no-op in headless/unsupported browsers
  }
}

export function stopExactSpeech(): void {
  activeSpeechRunToken += 1;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
}

export function speakExactText(params: {
  text: string;
  language: LessonLanguage;
  onStart?: () => void;
  onDone?: () => void;
  onNotice?: (notice: string) => void;
}): void {
  const { text, language, onStart, onDone, onNotice } = params;
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onNotice?.("Text-to-speech is not supported in this browser.");
    onDone?.();
    return;
  }

  const chunks = splitSpeechChunks(text);
  if (chunks.length === 0) {
    onDone?.();
    return;
  }

  const runToken = ++activeSpeechRunToken;
  const voices = window.speechSynthesis.getVoices();
  const needsHindiVoice = chunks.some((c) => DEVANAGARI_RE.test(c));
  const hasHindiVoice = voices.some((v) => v.lang.toLowerCase().startsWith("hi"));

  if (needsHindiVoice && voices.length > 0 && !hasHindiVoice) {
    onNotice?.(
      "Your browser has no Hindi (hi-IN) voice installed for Devanagari words; enable Hindi voice in OS settings or switch to Hinglish/English for clear voice playback."
    );
  }

  const pickVoiceForChunk = (chunk: string): { lang: string; voice?: SpeechSynthesisVoice } => {
    const isDevanagari = DEVANAGARI_RE.test(chunk);
    if (isDevanagari) {
      const hiVoice = voices.find((v) => v.lang.toLowerCase().startsWith("hi"));
      return { lang: "hi-IN", voice: hiVoice };
    }
    const targetLang = language === "hinglish" ? "en-IN" : "en-US";
    const matched =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith("en-in")) ||
      voices.find((v) => v.lang.toLowerCase().startsWith("en"));
    return { lang: matched?.lang || targetLang, voice: matched };
  };

  window.speechSynthesis.cancel();
  onStart?.();

  let index = 0;
  const speakNext = () => {
    if (runToken !== activeSpeechRunToken) return;
    if (index >= chunks.length) {
      onDone?.();
      return;
    }

    const chunk = chunks[index];
    index += 1;

    const utt = new SpeechSynthesisUtterance(chunk);
    const { lang, voice } = pickVoiceForChunk(chunk);
    utt.lang = lang;
    if (voice) utt.voice = voice;
    utt.rate = 1.0;

    utt.onend = () => {
      if (runToken !== activeSpeechRunToken) return;
      speakNext();
    };
    utt.onerror = () => {
      if (runToken !== activeSpeechRunToken) return;
      // Continue remaining chunks if one chunk fails cleanly
      speakNext();
    };

    window.speechSynthesis.speak(utt);
  };

  // Tiny 35ms yield after cancel() prevents WebKit/Safari from dropping the first queued utterance
  setTimeout(() => {
    if (runToken === activeSpeechRunToken) speakNext();
  }, 35);
}
