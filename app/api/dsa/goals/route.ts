import { NextResponse } from "next/server";
import { getStudentDsaGoal, setStudentDsaGoal } from "@/lib/dsa-store";
import { requireStudentOwnership } from "@/lib/auth/server";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const access = await requireStudentOwnership(req, searchParams.get("studentId"));
    if (!access.ok) return access.response;
    const studentId = access.studentId;

    const goalData = await getStudentDsaGoal(studentId);
    return NextResponse.json({
      student_id: studentId,
      ...goalData
    }, { headers: DNA_NO_STORE_HEADERS });
  } catch (error: any) {
    console.error("GET /api/dsa/goals error:", error?.message || error);
    return NextResponse.json({ error: "Failed to fetch goal" }, { status: 500, headers: DNA_NO_STORE_HEADERS });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { studentId: reqId, dailyTarget } = body;

    const access = await requireStudentOwnership(req, reqId);
    if (!access.ok) return access.response;
    const studentId = access.studentId;

    if (!dailyTarget || isNaN(Number(dailyTarget)) || Number(dailyTarget) <= 0) {
      return NextResponse.json({ error: "Daily target must be a positive number" }, { status: 400, headers: DNA_NO_STORE_HEADERS });
    }

    await setStudentDsaGoal(studentId, Number(dailyTarget));
    const goalMetrics = await getStudentDsaGoal(studentId);

    return NextResponse.json({
      success: true,
      ...goalMetrics
    }, { headers: DNA_NO_STORE_HEADERS });
  } catch (error: any) {
    console.error("POST /api/dsa/goals error:", error?.message || error);
    return NextResponse.json({ error: "Failed to update daily goal" }, { status: 500, headers: DNA_NO_STORE_HEADERS });
  }
}
