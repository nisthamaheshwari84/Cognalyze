/**
 * lib/projects/multimodal.ts
 * Honest, Bounded Multimodal Services for Project Intelligence Lab 2.0:
 * 1. Live Screen Frame Inspection (Groq Vision / Gemini Vision when configured)
 * 2. Audio Transcription Fallback (Groq Whisper `whisper-large-v3-turbo`)
 * 3. PDF Presentation Slide Extractor (reusing `pdf-parse`)
 *
 * CRITICAL HONESTY CONTRACT:
 * Never fabricate visual observations or transcripts when providers/frames are unavailable.
 */

import { PDFParse } from "pdf-parse";
import { sanitizeUntrustedCodeText } from "./sanitizer";
import { SlidePageItem } from "./types";

const MAX_FRAME_BYTES = 550 * 1024;
const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
const MAX_PDF_BYTES = 8 * 1024 * 1024;

function getFirstAvailableKey(prefix: string): string | null {
  const keys = Object.keys(process.env)
    .filter((k) => k.startsWith(prefix))
    .sort((a, b) => (a.length !== b.length ? a.length - b.length : a.localeCompare(b)));
  for (const k of keys) {
    const raw = process.env[k];
    if (!raw) continue;
    for (const part of raw.split(",")) {
      const trimmed = part.trim();
      if (trimmed) return trimmed;
    }
  }
  return null;
}

export async function analyzeSharedScreenFrame(params: {
  imageDataUrl: string;
  projectTitle: string;
  currentQuestion?: string;
  contextMode?: "project_defence" | "skill_learning";
}): Promise<{
  inspected: boolean;
  observation: string;
  providerUsed: string;
}> {
  const { imageDataUrl, projectTitle, currentQuestion, contextMode = "project_defence" } = params;
  if (!imageDataUrl || !imageDataUrl.startsWith("data:image/")) {
    return {
      inspected: false,
      observation: "Invalid or missing image data URL; evaluator did not view screen pixels.",
      providerUsed: "none",
    };
  }

  if (Buffer.byteLength(imageDataUrl, "utf8") > MAX_FRAME_BYTES) {
    return {
      inspected: false,
      observation: "Screen snapshot exceeded 550KB limit; resize or re-share window to inspect pixels.",
      providerUsed: "none",
    };
  }

  const groqKey = getFirstAvailableKey("GROQ_API_KEY");
  const geminiKey = getFirstAvailableKey("GEMINI_API_KEY");
  const promptText =
    contextMode === "skill_learning"
      ? `You are inspecting a student's live screen snapshot or code screenshot while learning "${projectTitle}".
${currentQuestion ? `Student question: "${currentQuestion.slice(0, 350)}"` : ""}
Describe clearly what code, UI output, error message, concept diagram, or exercise is literally visible on screen, and identify the exact part relevant to their question.
CRITICAL RULE: Describe ONLY literally visible content on the image. Do NOT guess unseen lines or fabricate output. Keep it crisp (2-5 factual sentences).`
      : `You are inspecting a student's live shared screen during a technical project demonstration for "${projectTitle}".
${currentQuestion ? `Evaluator context/question: "${currentQuestion.slice(0, 300)}"` : ""}
Describe ONLY literally visible UI components, code, terminal logs, diagrams, errors, API responses, or architecture state shown on screen.
CRITICAL RULE: Do NOT guess hidden backend code or fabricate unseen test results. Be concise (2-4 factual sentences).`;

  if (groqKey) {
    const visionModels = [
      "meta-llama/llama-4-scout-17b-16e-instruct",
      "llama-3.2-11b-vision-preview",
      "llama-3.2-90b-vision-preview",
    ];
    for (const model of visionModels) {
      try {
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${groqKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: "user",
                content: [
                  { type: "text", text: promptText },
                  { type: "image_url", image_url: { url: imageDataUrl } },
                ],
              },
            ],
            temperature: 0.15,
            max_tokens: 360,
          }),
          signal: AbortSignal.timeout(9000),
        });

        if (res.ok) {
          const data = await res.json();
          const text = String(data?.choices?.[0]?.message?.content || "").trim();
          if (text) {
            return {
              inspected: true,
              observation: sanitizeUntrustedCodeText(text, 1400),
              providerUsed: `groq:${model}`,
            };
          }
        }
        if (res.status === 404 || res.status === 400) continue;
        if (res.status === 429) break;
      } catch {
        // Try next available vision model / fallback cleanly
      }
    }
  }

  if (geminiKey) {
    try {
      const res = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${geminiKey}`,
        },
        body: JSON.stringify({
          model: "gemini-1.5-flash",
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: promptText },
                { type: "image_url", image_url: { url: imageDataUrl } },
              ],
            },
          ],
          temperature: 0.15,
          max_tokens: 360,
        }),
        signal: AbortSignal.timeout(10000),
      });

      if (res.ok) {
        const data = await res.json();
        const text = String(data?.choices?.[0]?.message?.content || "").trim();
        if (text) {
          return {
            inspected: true,
            observation: sanitizeUntrustedCodeText(text, 1400),
            providerUsed: "gemini:gemini-1.5-flash",
          };
        }
      }
    } catch {
      // Fallback cleanly to unavailable notice below
    }
  }

  return {
    inspected: false,
    observation:
      "Live multimodal screen vision is unavailable in this environment right now; evaluation continues using spoken explanation, slides, and inspected code.",
    providerUsed: "unavailable",
  };
}

export async function transcribeAudioBuffer(params: {
  audioBuffer: Buffer;
  mimeType?: string;
  language?: "en" | "hinglish";
}): Promise<{
  ok: boolean;
  transcript: string;
  providerUsed: string;
  error?: string;
}> {
  if (params.audioBuffer.byteLength === 0) {
    return { ok: false, transcript: "", providerUsed: "none", error: "Audio payload is empty." };
  }
  if (params.audioBuffer.byteLength > MAX_AUDIO_BYTES) {
    return { ok: false, transcript: "", providerUsed: "none", error: "Audio clip exceeds 8MB limit." };
  }

  const groqKey = getFirstAvailableKey("GROQ_API_KEY");
  if (!groqKey) {
    return {
      ok: false,
      transcript: "",
      providerUsed: "none",
      error: "Server audio transcription provider unavailable; use browser SpeechRecognition or text input.",
    };
  }

  try {
    const ext = params.mimeType?.includes("mp4") ? "mp4" : params.mimeType?.includes("wav") ? "wav" : "webm";
    const form = new FormData();
    const blob = new Blob([new Uint8Array(params.audioBuffer)], {
      type: params.mimeType || "audio/webm",
    });
    form.append("file", blob, `pitch_audio.${ext}`);
    form.append("model", "whisper-large-v3-turbo");
    if (params.language === "hinglish") {
      form.append(
        "prompt",
        "Technical engineering project presentation in English and Hinglish with terms like API, PostgreSQL, React, Docker, accuracy, latency."
      );
    } else {
      form.append("language", "en");
    }

    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${groqKey}` },
      body: form,
      signal: AbortSignal.timeout(12_000),
    });

    if (!res.ok) {
      return {
        ok: false,
        transcript: "",
        providerUsed: "groq:whisper-large-v3-turbo",
        error: `Speech transcription HTTP ${res.status}.`,
      };
    }

    const data = await res.json();
    const transcript = sanitizeUntrustedCodeText(String(data?.text || "").trim(), 4000);
    return {
      ok: true,
      transcript,
      providerUsed: "groq:whisper-large-v3-turbo",
    };
  } catch (err: unknown) {
    return {
      ok: false,
      transcript: "",
      providerUsed: "groq:whisper-large-v3-turbo",
      error: err instanceof Error ? err.message : "Audio transcription failed.",
    };
  }
}

export async function extractSlidesFromPdf(
  buffer: Buffer,
  fileName: string
): Promise<{
  ok: boolean;
  fileName: string;
  totalSlides: number;
  slides: SlidePageItem[];
  error?: string;
}> {
  if (buffer.byteLength === 0) {
    return { ok: false, fileName, totalSlides: 0, slides: [], error: "Empty PDF file." };
  }
  if (buffer.byteLength > MAX_PDF_BYTES) {
    return { ok: false, fileName, totalSlides: 0, slides: [], error: "PDF slide deck exceeds 8MB limit." };
  }

  let parser: PDFParse | null = null;
  try {
    parser = new PDFParse({ data: new Uint8Array(buffer) });
    const parsed = await parser.getText();
    const pages = Array.isArray(parsed.pages) ? parsed.pages : [];

    const slides: SlidePageItem[] =
      pages.length > 0
        ? pages.slice(0, 20).map((pg, idx) => {
            const clean = sanitizeUntrustedCodeText(String(pg.text || "").trim(), 1200);
            const firstLine = clean.split("\n").find((l) => l.trim().length > 2) || `Slide ${idx + 1}`;
            return {
              slideNumber: pg.num || idx + 1,
              title: firstLine.slice(0, 90),
              textExcerpt: clean,
            };
          })
        : [
            {
              slideNumber: 1,
              title: fileName,
              textExcerpt: sanitizeUntrustedCodeText(String(parsed.text || "").trim(), 2400),
            },
          ];

    return {
      ok: true,
      fileName: fileName.slice(0, 120),
      totalSlides: parsed.total || slides.length,
      slides: slides.filter((s) => s.textExcerpt.length > 0),
    };
  } catch (err: unknown) {
    return {
      ok: false,
      fileName,
      totalSlides: 0,
      slides: [],
      error: err instanceof Error ? err.message : "Unable to extract slides from PDF.",
    };
  } finally {
    await parser?.destroy().catch(() => {});
  }
}
