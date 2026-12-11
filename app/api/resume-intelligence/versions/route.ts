import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import { getResumeVersionsForCandidate, saveImmutableResumeVersion } from "@/lib/resume/intelligence/store";

export async function GET(req: NextRequest) {
  const auth = await getAuthenticatedContext(req).catch(() => null);
  if (!auth?.user?.id) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  const versions = getResumeVersionsForCandidate(auth.user.id);
  return NextResponse.json({ success: true, versions });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedContext(req).catch(() => null);
  if (!auth?.user?.id) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const parsedText = String(body.parsedText || body.resumeText || "").trim();
  if (parsedText.length < 25) {
    return NextResponse.json({ success: false, error: "Resume text must be at least 25 characters." }, { status: 400 });
  }

  const version = await saveImmutableResumeVersion({
    candidate_id: auth.user.id,
    parsed_text: parsedText,
    label: typeof body.label === "string" && body.label.trim() ? body.label.trim() : undefined,
    target_role: typeof body.targetRole === "string" ? body.targetRole.trim() : undefined,
    is_original: body.isOriginal === true,
    source_origin: body.sourceOrigin || "editor",
    structured_json: body.structuredJson && typeof body.structuredJson === "object" ? body.structuredJson : undefined,
  });

  return NextResponse.json({ success: true, version });
}
