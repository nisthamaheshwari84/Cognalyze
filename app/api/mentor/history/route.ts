import { NextResponse } from "next/server";
import {
  getMentorSessionHistory,
  deleteMentorSession
} from "@/lib/mentor/store";
import { requireStudentOwnership } from "@/lib/auth/server";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const access = await requireStudentOwnership(req, searchParams.get("candidateId"));
    if (!access.ok) return access.response;
    const candidateId = access.studentId;

    const sessions = getMentorSessionHistory(candidateId);
    return NextResponse.json({
      success: true,
      sessions
    }, { headers: DNA_NO_STORE_HEADERS });
  } catch (err: any) {
    console.error("[GET /api/mentor/history] Error:", err?.message || err);
    return NextResponse.json({ error: "Failed to load history" }, { status: 500, headers: DNA_NO_STORE_HEADERS });
  }
}

export async function DELETE(req: Request) {
  try {
    const body = await req.json();
    const { candidateId: requestedCandidateId, sessionId } = body;

    const access = await requireStudentOwnership(req, requestedCandidateId);
    if (!access.ok) return access.response;
    const candidateId = access.studentId;

    if (!sessionId) {
      return NextResponse.json({ error: "Missing sessionId" }, { status: 400, headers: DNA_NO_STORE_HEADERS });
    }

    const deleted = deleteMentorSession(candidateId, sessionId);
    return NextResponse.json({ success: deleted }, { headers: DNA_NO_STORE_HEADERS });
  } catch (err: any) {
    console.error("[DELETE /api/mentor/history] Error:", err?.message || err);
    return NextResponse.json({ error: "Failed to delete session" }, { status: 500, headers: DNA_NO_STORE_HEADERS });
  }
}
