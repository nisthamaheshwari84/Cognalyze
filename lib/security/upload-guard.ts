import crypto from "crypto";

export type AllowedUploadKind = "pdf" | "docx" | "txt" | "image" | "audio";

export interface UploadValidationOptions {
  maxBytes: number;
  allowedKinds: AllowedUploadKind[];
}

export interface ValidatedUploadResult {
  ok: boolean;
  error?: string;
  status?: number;
  detectedKind?: AllowedUploadKind;
  safeFilename?: string;
  storageKey?: string;
  buffer?: Buffer;
}

export function sanitizeFilename(rawName: string): string {
  const base = (rawName || "upload")
    .split(/[/\\]/)
    .pop() || "upload";
  return base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "upload";
}

function matchesMagicBytes(buf: Buffer, ext: string, mime: string, allowed: AllowedUploadKind[]): AllowedUploadKind | null {
  // PDF: %PDF-
  if (
    allowed.includes("pdf") &&
    buf.length >= 5 &&
    buf.subarray(0, 5).toString("ascii") === "%PDF-"
  ) {
    return "pdf";
  }

  // DOCX / ZIP container: PK\x03\x04
  if (
    allowed.includes("docx") &&
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    buf[2] === 0x03 &&
    buf[3] === 0x04 &&
    (ext.endsWith(".docx") || mime.includes("wordprocessingml") || mime.includes("zip"))
  ) {
    return "docx";
  }

  // Images: PNG, JPEG, WEBP
  if (allowed.includes("image")) {
    const isPng =
      buf.length >= 4 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47;
    const isJpg =
      buf.length >= 3 &&
      buf[0] === 0xff &&
      buf[1] === 0xd8 &&
      buf[2] === 0xff;
    const isWebp =
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP";
    if (isPng || isJpg || isWebp) {
      return "image";
    }
  }

  // Audio containers: WAV (RIFF+WAVE), OGG (OggS), WebM/MKV (1A 45 DF A3), MP3 (ID3 / FFFB / FFF3), MP4/M4A (ftyp)
  if (allowed.includes("audio")) {
    const isWav =
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WAVE";
    const isOgg = buf.length >= 4 && buf.subarray(0, 4).toString("ascii") === "OggS";
    const isWebm =
      buf.length >= 4 &&
      buf[0] === 0x1a &&
      buf[1] === 0x45 &&
      buf[2] === 0xdf &&
      buf[3] === 0xa3;
    const isMp3 =
      buf.length >= 3 &&
      (buf.subarray(0, 3).toString("ascii") === "ID3" ||
        (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0));
    const isM4a = buf.length >= 8 && buf.subarray(4, 8).toString("ascii") === "ftyp";
    if (isWav || isOgg || isWebm || isMp3 || isM4a) {
      return "audio";
    }
  }

  // Plain text / markdown / code excerpts: reject NUL binary blobs
  if (
    allowed.includes("txt") &&
    (ext.endsWith(".txt") || ext.endsWith(".md") || mime.startsWith("text/"))
  ) {
    const sample = buf.subarray(0, Math.min(buf.length, 4096));
    if (!sample.includes(0x00)) {
      return "txt";
    }
  }

  return null;
}

export async function validateUploadedFile(
  file: File,
  options: UploadValidationOptions
): Promise<ValidatedUploadResult> {
  if (!file || typeof file.size !== "number") {
    return { ok: false, error: "Invalid file upload.", status: 400 };
  }
  if (file.size <= 0) {
    return { ok: false, error: "Uploaded file is empty.", status: 400 };
  }
  if (file.size > options.maxBytes) {
    const maxMb = (options.maxBytes / (1024 * 1024)).toFixed(1);
    return { ok: false, error: `Uploaded file exceeds maximum allowed size (${maxMb} MB).`, status: 413 };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length > options.maxBytes) {
    return { ok: false, error: "Uploaded payload exceeds size limit.", status: 413 };
  }

  const safeFilename = sanitizeFilename(file.name);
  const ext = safeFilename.toLowerCase();
  const mime = (file.type || "").toLowerCase();

  const detectedKind = matchesMagicBytes(buffer, ext, mime, options.allowedKinds);
  if (!detectedKind) {
    return {
      ok: false,
      error: `Unsupported or mismatched file content. Allowed types: ${options.allowedKinds.join(", ")}.`,
      status: 400,
    };
  }

  return {
    ok: true,
    detectedKind,
    safeFilename,
    storageKey: `${crypto.randomUUID()}_${safeFilename}`,
    buffer,
  };
}

export function validateBase64Payload(
  base64Data: string,
  maxBytes: number,
  allowedKinds: AllowedUploadKind[]
): ValidatedUploadResult {
  const clean = (base64Data || "").replace(/^data:[a-zA-Z0-9/+.-]+;base64,/, "").trim();
  if (!clean) {
    return { ok: false, error: "Empty base64 payload.", status: 400 };
  }
  // Rough pre-check before Buffer allocation
  if (clean.length > Math.ceil((maxBytes * 4) / 3) + 64) {
    return { ok: false, error: "Uploaded payload exceeds maximum size limit.", status: 413 };
  }
  const buffer = Buffer.from(clean, "base64");
  if (buffer.length === 0 || buffer.length > maxBytes) {
    return { ok: false, error: "Decoded payload size is invalid or exceeds limit.", status: 413 };
  }

  const detectedKind = matchesMagicBytes(buffer, "", "", allowedKinds);
  if (!detectedKind) {
    return { ok: false, error: "Invalid file signature in base64 payload.", status: 400 };
  }

  return {
    ok: true,
    detectedKind,
    storageKey: crypto.randomUUID(),
    buffer,
  };
}
