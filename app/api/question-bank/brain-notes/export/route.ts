import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import {
  exportBrainNotesToMarkdown,
  exportBrainNotesToPdfBuffer,
  exportBrainNotesToText,
  filterNotesForExport,
} from "@/lib/question-bank/brain-notes-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Sign in required to export Brain Notes." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const format = (searchParams.get("format") || "pdf").toLowerCase() as "pdf" | "md" | "txt";
    const scope = (searchParams.get("scope") || "all") as "single" | "topic" | "company" | "weak_areas" | "all";
    const noteId = searchParams.get("noteId") || undefined;
    const topic = searchParams.get("topic") || undefined;
    const company = searchParams.get("company") || undefined;

    const notes = filterNotesForExport(auth.user.id, scope, { noteId, topic, company });
    const titleLabel = `Cognalyze Brain Notes (${scope}${topic ? ` - ${topic}` : company ? ` - ${company}` : ""})`;
    const slugName = `cognalyze-brain-notes-${scope}`;

    if (format === "md") {
      const md = exportBrainNotesToMarkdown(notes, titleLabel);
      return new NextResponse(md, {
        status: 200,
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="${slugName}.md"`,
        },
      });
    }

    if (format === "txt") {
      const txt = exportBrainNotesToText(notes, titleLabel);
      return new NextResponse(txt, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": `attachment; filename="${slugName}.txt"`,
        },
      });
    }

    const pdfBuf = exportBrainNotesToPdfBuffer(notes, titleLabel);
    return new NextResponse(new Uint8Array(pdfBuf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${slugName}.pdf"`,
        "Content-Length": String(pdfBuf.length),
      },
    });
  } catch (error: any) {
    console.error("[api/question-bank/brain-notes/export] GET error:", error);
    return NextResponse.json(
      { success: false, error: "EXPORT_FAILED", message: error.message || "Failed to export Brain Notes." },
      { status: 500 }
    );
  }
}
