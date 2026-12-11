import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import {
  BrainNoteType,
  deleteStudentBrainNote,
  listStudentBrainNotes,
  saveBrainNote,
  updateStudentBrainNote,
} from "@/lib/question-bank/brain-notes-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Authentication required for Brain Notes." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const domain = searchParams.get("domain") || undefined;
    const topic = searchParams.get("topic") || undefined;
    const companyTag = searchParams.get("company") || undefined;
    const needsRevision = searchParams.get("needsRevision") === "1";
    const pinnedOnly = searchParams.get("pinnedOnly") === "1";
    const search = searchParams.get("search") || undefined;

    const { notes, patterns } = listStudentBrainNotes(auth.user.id, {
      domain,
      topic,
      companyTag,
      needsRevision,
      pinnedOnly,
      search,
    });

    return NextResponse.json({
      success: true,
      totalNotes: notes.length,
      notes,
      recurringPatterns: patterns,
    });
  } catch (error: any) {
    console.error("[api/question-bank/brain-notes] GET error:", error);
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to load Brain Notes." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Authentication required to create Brain Notes." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const title = String(body.title || "").trim();
    const keyInsight = String(body.keyInsight || "").trim();
    if (!title || !keyInsight) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "Title and keyInsight are required." },
        { status: 400 }
      );
    }

    const note = await saveBrainNote({
      studentId: auth.user.id,
      questionId: body.questionId || undefined,
      noteType: (body.noteType || "manual_takeaway") as BrainNoteType,
      title,
      domain: String(body.domain || "DSA"),
      topic: String(body.topic || "General"),
      subtopic: body.subtopic || undefined,
      companyTag: body.companyTag || undefined,
      patternName: body.patternName || undefined,
      mistakeSummary: body.mistakeSummary || undefined,
      keyInsight,
      codeSnippet: body.codeSnippet || undefined,
      language: body.language || undefined,
      markdownContent: String(body.markdownContent || `## ${title}\n\n${keyInsight}`),
      tags: Array.isArray(body.tags) ? body.tags.map(String) : [],
      isPinned: Boolean(body.isPinned),
      needsRevision: body.needsRevision !== undefined ? Boolean(body.needsRevision) : true,
    });

    return NextResponse.json({ success: true, note }, { status: 201 });
  } catch (error: any) {
    console.error("[api/question-bank/brain-notes] POST error:", error);
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to save Brain Note." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Authentication required." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const noteId = String(body.noteId || "");
    if (!noteId) {
      return NextResponse.json({ success: false, error: "MISSING_NOTE_ID" }, { status: 400 });
    }

    const updated = updateStudentBrainNote(auth.user.id, noteId, {
      title: typeof body.title === "string" ? body.title : undefined,
      keyInsight: typeof body.keyInsight === "string" ? body.keyInsight : undefined,
      markdownContent: typeof body.markdownContent === "string" ? body.markdownContent : undefined,
      isPinned: typeof body.isPinned === "boolean" ? body.isPinned : undefined,
      needsRevision: typeof body.needsRevision === "boolean" ? body.needsRevision : undefined,
      tags: Array.isArray(body.tags) ? body.tags.map(String) : undefined,
      incrementReview: Boolean(body.incrementReview),
    });

    if (!updated) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND_OR_FORBIDDEN", message: "Brain note not found or owned by another student." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, note: updated });
  } catch (error: any) {
    console.error("[api/question-bank/brain-notes] PATCH error:", error);
    return NextResponse.json({ success: false, error: "INTERNAL_ERROR", message: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json({ success: false, error: "UNAUTHORIZED" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const noteId = searchParams.get("noteId") || "";
    if (!noteId) {
      return NextResponse.json({ success: false, error: "MISSING_NOTE_ID" }, { status: 400 });
    }

    const deleted = deleteStudentBrainNote(auth.user.id, noteId);
    if (!deleted) {
      return NextResponse.json({ success: false, error: "NOT_FOUND_OR_FORBIDDEN" }, { status: 404 });
    }

    return NextResponse.json({ success: true, deleted: true });
  } catch (error: any) {
    console.error("[api/question-bank/brain-notes] DELETE error:", error);
    return NextResponse.json({ success: false, error: "INTERNAL_ERROR", message: error.message }, { status: 500 });
  }
}
