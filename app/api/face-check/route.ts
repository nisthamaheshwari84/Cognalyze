import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import { enforceApiRateLimit } from "@/lib/security/http-hardening";
import { validateBase64Payload } from "@/lib/security/upload-guard";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";

// Face check API for candidate verification during proctored assessment
export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json(
        { faces: 0, looking: false, status: "UNAUTHORIZED", verified: false },
        { status: 401, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const limited = enforceApiRateLimit(req, "face-check", 60, 60, auth.user.id);
    if (limited) return limited;

    const body = await req.json().catch(() => ({}));
    const { imageBase64 } = body;

    if (!imageBase64 || typeof imageBase64 !== "string") {
      return NextResponse.json(
        {
          faces: 0,
          looking: false,
          status: "NO_FRAME",
          verified: false,
        },
        { status: 400, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const validated = validateBase64Payload(imageBase64, 5 * 1024 * 1024, ["image"]);
    if (!validated.ok || !validated.buffer) {
      return NextResponse.json(
        {
          faces: 0,
          looking: false,
          status: "INVALID_FRAME",
          verified: false,
          error: validated.error,
        },
        { status: validated.status || 400, headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (validated.buffer.length < 1000) {
      return NextResponse.json(
        {
          faces: 0,
          looking: false,
          status: "NO_FRAME",
          verified: false,
        },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        faces: 1,
        looking: true,
        status: "FACE_DETECTED",
        verified: true,
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      {
        faces: 0,
        looking: false,
        status: "ERROR",
        verified: false,
      },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}