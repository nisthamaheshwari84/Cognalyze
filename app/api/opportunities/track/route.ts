import { NextRequest, NextResponse } from "next/server";
import { opportunityService } from "@/lib/opportunities/opportunity-service";
import { studentApplicationService, normalizeTrackerStage } from "@/lib/opportunities/student-application-service";
import { ApplicationStage } from "@/lib/opportunities/types";
import { resolveOpportunityStudentId } from "@/lib/opportunities/request-auth";

/**
 * GET /api/opportunities/track
 * Retrieves all tracked applications and saved opportunities for the authenticated student.
 */
export async function GET(request: NextRequest) {
  try {
    const { userId: effectiveStudentId } = await resolveOpportunityStudentId(request);

    if (!effectiveStudentId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Authentication is required." },
        { status: 401 }
      );
    }

    const persistentApps = await studentApplicationService.getApplications(effectiveStudentId);
    const inMemApps = opportunityService.getStudentApplications(effectiveStudentId);
    const savedMatches = await opportunityService.getSavedOpportunities(effectiveStudentId);

    return NextResponse.json({
      success: true,
      applications: persistentApps.length > 0 ? persistentApps : inMemApps.map((a) => ({
        ...a.record,
        userId: a.record.candidateId,
        opportunity: a.opportunity || null,
      })),
      saved: savedMatches,
    });
  } catch (error: any) {
    console.error("[GET /api/opportunities/track] Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch application tracking data" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/opportunities/track
 * Updates or creates an application tracking entry or toggles save status.
 * Strictly uses authenticated server-side user identity.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const { userId: effectiveStudentId } = await resolveOpportunityStudentId(request);

    if (!effectiveStudentId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Tracking opportunities requires authentication." },
        { status: 401 }
      );
    }

    const { opportunityId, action, stage, notes, outcomeReason, feedbackNotes, followUpDate, resumeVersion } = body;

    if (!opportunityId) {
      return NextResponse.json(
        { success: false, error: "Opportunity ID is required" },
        { status: 400 }
      );
    }

    // Action: Save / Unsave
    if (action === "save") {
      await studentApplicationService.saveOpportunity(effectiveStudentId, opportunityId);
      opportunityService.saveOpportunity(effectiveStudentId, opportunityId);
      return NextResponse.json({ success: true, isSaved: true, message: "Opportunity saved to watchlist" });
    }

    if (action === "unsave") {
      await studentApplicationService.unsaveOpportunity(effectiveStudentId, opportunityId);
      opportunityService.unsaveOpportunity(effectiveStudentId, opportunityId);
      return NextResponse.json({ success: true, isSaved: false, message: "Opportunity removed from saved" });
    }

    // Action: Remove from tracker
    if (action === "remove" || action === "delete") {
      const existingApp = await studentApplicationService.getApplicationByOpportunityId(effectiveStudentId, opportunityId);
      if (existingApp) {
        await studentApplicationService.deleteApplication(effectiveStudentId, existingApp.id);
      }
      return NextResponse.json({ success: true, removed: true, message: "Removed from application tracker" });
    }

    // Action: Canonical 9-Stage Update
    const validStages: ApplicationStage[] = [
      "Saved",
      "Interested",
      "Preparing",
      "Considering",
      "Applied",
      "Assessment",
      "Interview",
      "Offer",
      "Selected",
      "Accepted",
      "Rejected",
      "Withdrawn",
    ];

    const normalizedStage = normalizeTrackerStage(stage);
    const targetStage: ApplicationStage = validStages.includes(stage) ? stage : (normalizedStage as ApplicationStage);

    const updatedRecord = opportunityService.trackApplicationStage({
      studentId: effectiveStudentId,
      opportunityId,
      stage: targetStage,
      notes,
      outcomeReason,
      feedbackNotes,
    });

    const oppMatch = await opportunityService.getOpportunityById(opportunityId, effectiveStudentId);
    const opp = oppMatch?.opportunity;
    const persisted = await studentApplicationService.upsertApplication(effectiveStudentId, {
      opportunityId,
      stage: normalizedStage,
      organizationName: body.organizationName || opp?.companyName || opp?.organizer || "Organization",
      positionTitle: body.positionTitle || opp?.title || "Position",
      applyUrl: body.applyUrl || opp?.applicationUrl || opp?.sourceUrl || "https://cognalyze-gules.vercel.app/opportunities",
      deadline: opp?.deadline || null,
      notes,
      followUpDate,
      resumeVersion,
    });

    return NextResponse.json({
      success: true,
      record: updatedRecord,
      application: persisted,
      stage: normalizedStage,
      message: `Application stage updated to ${normalizedStage}`,
    });
  } catch (error: any) {
    console.error("[POST /api/opportunities/track] Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update tracking stage" },
      { status: 500 }
    );
  }
}
