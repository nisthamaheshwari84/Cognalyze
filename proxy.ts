import { NextRequest, NextResponse } from "next/server";

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ─── 1. PUBLIC ROUTE & GUEST STUDENT WHITELIST ─────────────────────────────
  // These routes allow guest/unauthenticated exploration without credentials.
  const isGuestStudentPath =
    pathname === "/student" ||
    pathname === "/student/dashboard" ||
    pathname === "/opportunities" ||
    pathname.startsWith("/opportunities/") ||
    pathname === "/student/opportunities" ||
    pathname.startsWith("/student/opportunities/") ||
    pathname === "/student/resources" ||
    pathname === "/student/question-bank" ||
    pathname === "/question-bank" ||
    pathname === "/student/skills" ||
    pathname.startsWith("/student/skills/") ||
    pathname === "/skill-practice" ||
    pathname.startsWith("/skill-practice") ||
    pathname === "/student/assessment-arena" ||
    pathname === "/student/dsa-tracker" ||
    pathname === "/student/gd-practice" ||
    pathname === "/group-discussion" ||
    pathname === "/student/simulation" ||
    pathname.startsWith("/student/simulation/") ||
    pathname === "/recruitment-simulation" ||
    pathname.startsWith("/recruitment-simulation/") ||
    pathname === "/student/practice-interview" ||
    pathname === "/student/resume" ||
    pathname.startsWith("/student/resume") ||
    pathname === "/resume" ||
    pathname.startsWith("/resume") ||
    pathname === "/candidate" ||
    pathname.startsWith("/candidate") ||
    pathname === "/interview" ||
    pathname.startsWith("/interview") ||
    pathname === "/secure-interview" ||
    pathname.startsWith("/secure-interview") ||
    pathname === "/student/ai-mentor" ||
    pathname.startsWith("/student/ai-mentor/");

  const isPublicGeneralPath =
    pathname === "/" ||
    pathname === "/about" ||
    pathname === "/terms" ||
    pathname === "/privacy" ||
    pathname === "/cookies" ||
    pathname === "/refund" ||
    pathname === "/trust" ||
    pathname === "/sitemap.xml" ||
    pathname === "/robots.txt" ||
    pathname.startsWith("/o/") ||
    pathname.startsWith("/api/privacy/") ||
    pathname.startsWith("/api/email/unsubscribe") ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname.startsWith("/signup/") ||
    pathname === "/verify-email" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname === "/post" ||
    pathname.startsWith("/post/") ||
    pathname.startsWith("/api/posts") ||
    pathname.startsWith("/api/feed") ||
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/api/skills") ||
    pathname.startsWith("/api/recruitment") ||
    pathname.startsWith("/api/parse-resume") ||
    pathname.startsWith("/api/build-resume") ||
    pathname.startsWith("/api/rewrite-resume") ||
    pathname.startsWith("/api/resume-intelligence") ||
    pathname.startsWith("/api/resume") ||
    pathname.startsWith("/api/candidate") ||
    pathname.startsWith("/api/split-resumes") ||
    pathname.startsWith("/api/student/ai-mentor") ||
    pathname.startsWith("/api/opportunities") ||
    pathname.startsWith("/api/recommendations") ||
    pathname.startsWith("/api/interviews") ||
    pathname.startsWith("/api/reports") ||
    pathname.startsWith("/api/speech") ||
    pathname.startsWith("/api/code") ||
    pathname.startsWith("/api/qa") ||
    pathname === "/api/health" ||
    pathname.startsWith("/personalized-arena") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/images/") ||
    pathname.startsWith("/icons/") ||
    pathname.startsWith("/models/") ||
    pathname.startsWith("/wasm/") ||
    pathname.startsWith("/cognalyze-") ||
    pathname.endsWith(".png") ||
    pathname.endsWith(".ico") ||
    pathname.endsWith(".svg") ||
    pathname.endsWith(".jpg") ||
    pathname.endsWith(".jpeg") ||
    pathname.endsWith(".webp") ||
    pathname === "/manifest.json" ||
    pathname === "/offline.html" ||
    pathname === "/sw.js" ||
    pathname === "/favicon.ico" ||
    pathname === "/favicon.svg";

  // ─── 2. RECRUITER ROUTES: NEVER ALLOW GUEST ACCESS ─────────────────────────
  const isRecruiterPath = pathname === "/recruiter" || pathname.startsWith("/recruiter/");
  const isRecruiterApiPath = pathname.startsWith("/api/recruiter");

  // ─── 3. STRICTLY PROTECTED STUDENT PRIVATE ROUTES ──────────────────────────
  // These routes contain or modify personal identity, Student DNA, applications, or profile.
  const isPrivateStudentPath =
    pathname === "/student/dna" ||
    pathname === "/student-dna" ||
    pathname === "/student/onboarding" ||
    pathname === "/student/profile" ||
    pathname === "/student/applications" ||
    pathname === "/student/journey" ||
    pathname === "/student/passport" ||
    pathname === "/student/growth" ||
    pathname === "/student/interview-prep/history";

  const isPrivateStudentApiPath =
    pathname === "/api/student/dna" ||
    pathname.startsWith("/api/student-dna") ||
    pathname === "/api/student/profile" ||
    pathname === "/api/student/onboarding";

  // Session & Role Token Extraction
  const sessionToken = req.cookies.get("cognalyze_session")?.value;
  const sbAccessToken = req.cookies.get("sb-access-token")?.value;
  const roleCookie = req.cookies.get("cognalyze_role")?.value;
  const hasValidSession = Boolean(
    (sessionToken &&
      ((sessionToken.includes(".") && sessionToken.length >= 32) || /^[a-f0-9]{64}$/i.test(sessionToken))) ||
      (sbAccessToken && sbAccessToken.split(".").length === 3 && sbAccessToken.length >= 32)
  );

  const shouldNoIndex =
    pathname.startsWith("/api/") ||
    pathname.startsWith("/student") ||
    pathname.startsWith("/recruiter") ||
    pathname.startsWith("/admin") ||
    pathname === "/login" ||
    pathname.startsWith("/signup") ||
    pathname === "/verify-email" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname.startsWith("/secure-interview");

  const applyRobotsHeader = (res: NextResponse) => {
    if (shouldNoIndex) {
      res.headers.set("X-Robots-Tag", "noindex, nofollow");
    }
    return res;
  };

  // If attempting to access strictly private student data without authentication
  if ((isPrivateStudentPath || isPrivateStudentApiPath) && !hasValidSession) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({
        success: false,
        error: "Unauthorized. Student DNA and personalized profiles require authentication.",
        requiresAuth: true
      }, { status: 401 });
    }
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // If attempting to access recruiter features without authentication
  if ((isRecruiterPath || isRecruiterApiPath) && !hasValidSession) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({
        success: false,
        error: "Unauthorized. Recruiter access requires a verified corporate account.",
        requiresAuth: true
      }, { status: 401 });
    }
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("role", "recruiter");
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // If public or allowed guest student route, proceed
  if (isPublicGeneralPath || isGuestStudentPath) {
    // Normalization for /student -> /student/dashboard
    if (pathname === "/student") {
      const url = req.nextUrl.clone();
      url.pathname = "/student/dashboard";
      return applyRobotsHeader(NextResponse.redirect(url));
    }
    return applyRobotsHeader(NextResponse.next());
  }

  // ─── 4. ROLE-BASED ACCESS CONTROL (RBAC) FOR AUTHENTICATED USERS ──────────
  if (hasValidSession) {
    // A. Recruiter Route Protection: Authenticated Students CANNOT access /recruiter/*
    if (isRecruiterPath && roleCookie === "student") {
      const url = req.nextUrl.clone();
      url.pathname = "/student/dashboard";
      url.searchParams.set("unauthorized", "recruiter_restricted");
      return NextResponse.redirect(url);
    }

    // B. Student Route Protection: Authenticated Recruiters CANNOT access private student tools
    if (isPrivateStudentPath && roleCookie === "recruiter") {
      const url = req.nextUrl.clone();
      url.pathname = "/recruiter/dashboard";
      url.searchParams.set("unauthorized", "student_restricted");
      return NextResponse.redirect(url);
    }

    // Normalization for /recruiter -> /recruiter/dashboard
    if (pathname === "/recruiter" && roleCookie !== "student") {
      const url = req.nextUrl.clone();
      url.pathname = "/recruiter/dashboard";
      return NextResponse.redirect(url);
    }

    // Normalization for /admin -> /admin/dashboard
    if (pathname === "/admin") {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/dashboard";
      return NextResponse.redirect(url);
    }
  } else {
    // Unauthenticated user hitting unlisted API or explicitly protected private workspace
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    const isProtectedWorkspace =
      pathname.startsWith("/student") ||
      pathname === "/student-dna" ||
      pathname.startsWith("/recruiter") ||
      pathname.startsWith("/admin");

    if (isProtectedWorkspace) {
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
    // Unmatched public routes fall through cleanly to app/not-found.tsx (actual HTTP 404)
    return NextResponse.next();
  }

  return applyRobotsHeader(NextResponse.next());
}

export const config = {
  matcher: [
    "/student",
    "/student/:path*",
    "/student-dna",
    "/recruiter",
    "/recruiter/:path*",
    "/admin",
    "/admin/:path*",
    "/resume",
    "/candidate",
    "/interview",
    "/secure-interview",
    "/((?!_next/static|_next/image|favicon.ico|favicon.svg).*)"
  ]
};
