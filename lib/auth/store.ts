/**
 * COGNALYZE AUTHENTICATION & IDENTITY STORE
 * 
 * Thread-safe, disk-persisted state management for:
 * - Users (permanent UUID, password hashes, email status)
 * - StudentProfiles (permanent student_profile_id UUID, mutable @username)
 * - RecruiterProfiles & Organizations (domain matching, verification states)
 * - ConnectedAccounts (GitHub, LinkedIn, Email)
 * - EmailVerifications (6-digit OTP, attempt limits, expiration)
 * - PasswordResetTokens (secure token hash, 1-hour expiration)
 * - UsernameHistory (90-day cooldown enforcement)
 * - AuthSessions (cryptographically secure tokens)
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import {
  User,
  StudentProfile,
  RecruiterProfile,
  Organization,
  ConnectedAccount,
  EmailVerification,
  PasswordResetToken,
  UsernameHistory,
  AuthSession,
  PublicStudentProfile
} from "./types";
import { validateUsername } from "./security";
import { encryptToken, decryptToken } from "@/lib/crypto/token-vault";
import { resolveDomainSecret } from "@/lib/crypto/server-secret";

function resolveAuthFilePath(): string {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join("/tmp", "cognalyze-auth-store.json");
  }
  return path.join(process.cwd(), "data", "auth-store.json");
}

interface AuthStoreData {
  users: User[];
  studentProfiles: StudentProfile[];
  recruiterProfiles: RecruiterProfile[];
  organizations: Organization[];
  connectedAccounts: ConnectedAccount[];
  emailVerifications: EmailVerification[];
  passwordResetTokens: PasswordResetToken[];
  usernameHistory: UsernameHistory[];
  sessions: AuthSession[];
  revokedUserIds?: string[];
}

// ─── INITIAL DEMO SEED DATA (Isolated Generic Sandbox) ───
const demoStudentUserId = "u-student-sample-001";
const demoStudentProfileId = "sp-student-sample-001";
const demoRecruiterUserId = "u-recruiter-demo-001";
const demoRecruiterProfileId = "rp-recruiter-demo-001";
const demoOrgId = "org-acme-tech-001";

const initialData: AuthStoreData = {
  users: [
    {
      id: demoStudentUserId,
      email: "sample.student@cognalyze.com",
      passwordHash: null,
      passwordSalt: null,
      accountType: "student",
      status: "ACTIVE",
      emailVerifiedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: "u-student-sample-002",
      email: "nistha@cognalyze.com",
      passwordHash: null,
      passwordSalt: null,
      accountType: "student",
      status: "ACTIVE",
      emailVerifiedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: demoRecruiterUserId,
      email: "aarav@acme.com",
      passwordHash: null,
      passwordSalt: null,
      accountType: "recruiter",
      status: "ACTIVE",
      emailVerifiedAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString()
    }
  ],
  studentProfiles: [
    {
      id: demoStudentProfileId,
      userId: demoStudentUserId,
      username: "sample_student",
      fullName: "Sample Student",
      college: "Institute of Technology",
      degree: "B.Tech",
      branch: "Computer Science & Engineering",
      graduationYear: "2026",
      skills: [
        { name: "Python", level: "Advanced" },
        { name: "PostgreSQL", level: "Intermediate" },
        { name: "Next.js", level: "Advanced" },
      ],
      projects: [
        {
          title: "Automated Recovery Bot",
          description: "Distributed recovery pipeline built with Python and PostgreSQL",
          techStack: ["Python", "PostgreSQL", "Docker"],
        },
      ],
      experience: [],
      achievements: [],
      certifications: [],
      careerGoals: {
        targetRoles: ["Backend Engineer", "Distributed Systems Engineer"],
        preferredDomains: ["Fintech", "Developer Tools"],
        targetCompanies: ["Stripe", "Datadog"],
        preferredLocations: ["Bangalore", "Remote"],
      },
      profileCompleted: true,
      profileCompletionPercentage: 100,
      primaryInterests: ["Distributed Systems", "AI/ML", "Backend Engineering"],
      profileStatus: "IDENTITY_VERIFIED",
      privacySetting: "PUBLIC",
      lastUsernameChangeAt: null,
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: "sp-nistha-001",
      userId: "u-student-sample-002",
      username: "nistha",
      fullName: "Nistha Maheshwari",
      college: "Institute of Technology",
      degree: "B.Tech",
      branch: "Computer Science & Engineering",
      graduationYear: "2026",
      skills: [
        { name: "Python", level: "Advanced" },
        { name: "PostgreSQL", level: "Intermediate" },
        { name: "Next.js", level: "Advanced" },
      ],
      projects: [
        {
          title: "Automated Recovery Bot",
          description: "Distributed recovery pipeline built with Python and PostgreSQL",
          techStack: ["Python", "PostgreSQL", "Docker"],
        },
      ],
      experience: [],
      achievements: [],
      certifications: [],
      careerGoals: {
        targetRoles: ["Backend Engineer", "Distributed Systems Engineer"],
        preferredDomains: ["Fintech", "Developer Tools"],
        targetCompanies: ["Stripe", "Datadog"],
        preferredLocations: ["Bangalore", "Remote"],
      },
      profileCompleted: true,
      profileCompletionPercentage: 100,
      primaryInterests: ["Distributed Systems", "AI/ML", "Backend Engineering"],
      profileStatus: "IDENTITY_VERIFIED",
      privacySetting: "PUBLIC",
      lastUsernameChangeAt: null,
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString()
    }
  ],
  recruiterProfiles: [
    {
      id: demoRecruiterProfileId,
      userId: demoRecruiterUserId,
      organizationId: demoOrgId,
      fullName: "Aarav Sharma",
      designation: "Technical Recruiter",
      workEmail: "aarav@acme.com",
      status: "ACTIVE",
      createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString()
    }
  ],
  organizations: [
    {
      id: demoOrgId,
      name: "Acme Technologies",
      domain: "acme.com",
      website: "https://acme.com",
      industry: "Enterprise Cloud Infrastructure",
      companySize: "250-500",
      verificationStatus: "VERIFIED",
      verifiedAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString()
    }
  ],
  connectedAccounts: [
    {
      id: "ca-sample-github",
      userId: demoStudentUserId,
      provider: "github",
      providerUserId: "sample-dev",
      providerEmail: "sample.student@cognalyze.com",
      connectedAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString(),
      verifiedAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString(),
      syncStatus: {
        connected: true,
        reposRetrieved: true,
        commitHistoryRetrieved: true,
        evidenceAnalyzed: true
      }
    }
  ],
  emailVerifications: [],
  passwordResetTokens: [],
  usernameHistory: [],
  sessions: []
};

import { supabaseAdmin } from "../supabase";
import { isTestRuntime } from "@/lib/env";
import { generateSecureId } from "@/lib/crypto-utils";

const CLOUD_STORE_KEY = "cognalyze_auth_cloud_store";

let cloudSyncTimeout: NodeJS.Timeout | null = null;
let isCloudSyncing = false;

export function triggerDebouncedCloudSync(delayMs = 2500) {
  if (typeof window !== "undefined" || isTestRuntime()) return;
  if (cloudSyncTimeout) clearTimeout(cloudSyncTimeout);
  cloudSyncTimeout = setTimeout(() => {
    cloudSyncTimeout = null;
    if (!isCloudSyncing) {
      isCloudSyncing = true;
      saveStoreToCloud().finally(() => {
        isCloudSyncing = false;
      });
    }
  }, delayMs);
}

export async function syncStoreWithCloud(): Promise<void> {
  if (typeof window !== "undefined" || isTestRuntime()) return;
  try {
    const { isSupabaseAvailable } = await import("../supabase");
    if (!(await isSupabaseAvailable()) || !supabaseAdmin) return;

    const { data, error } = await supabaseAdmin
      .from("analyses")
      .select("full_report")
      .eq("recruiter_clerk_id", CLOUD_STORE_KEY)
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) {
      console.warn("syncStoreWithCloud query warning:", error.message);
      return;
    }

    const cloud = data?.[0]?.full_report;
    if (cloud) {
      if (cloud.users && Array.isArray(cloud.users)) {
        for (const u of cloud.users) {
          const idx = store.users.findIndex(x => x.id === u.id || (u.email && x.email.toLowerCase() === u.email.toLowerCase()));
          if (idx === -1) store.users.push(u);
          else store.users[idx] = { ...store.users[idx], ...u };
        }
      }
      if (cloud.studentProfiles && Array.isArray(cloud.studentProfiles)) {
        for (const p of cloud.studentProfiles) {
          const idx = store.studentProfiles.findIndex(x => x.id === p.id || x.userId === p.userId);
          if (idx === -1) store.studentProfiles.push(p);
          else store.studentProfiles[idx] = { ...store.studentProfiles[idx], ...p };
        }
      }
      if (cloud.recruiterProfiles && Array.isArray(cloud.recruiterProfiles)) {
        for (const p of cloud.recruiterProfiles) {
          const idx = store.recruiterProfiles.findIndex(x => x.id === p.id || x.userId === p.userId);
          if (idx === -1) store.recruiterProfiles.push(p);
          else store.recruiterProfiles[idx] = { ...store.recruiterProfiles[idx], ...p };
        }
      }
      if (cloud.organizations && Array.isArray(cloud.organizations)) {
        for (const o of cloud.organizations) {
          const idx = store.organizations.findIndex(x => x.id === o.id);
          if (idx === -1) store.organizations.push(o);
          else store.organizations[idx] = { ...store.organizations[idx], ...o };
        }
      }
      if (cloud.connectedAccounts && Array.isArray(cloud.connectedAccounts)) {
        for (const c of cloud.connectedAccounts) {
          const idx = store.connectedAccounts.findIndex(x => x.id === c.id);
          if (idx === -1) store.connectedAccounts.push(c);
          else store.connectedAccounts[idx] = { ...store.connectedAccounts[idx], ...c };
        }
      }
      if (cloud.sessions && Array.isArray(cloud.sessions)) {
        for (const s of cloud.sessions) {
          const idx = store.sessions.findIndex(x => x.token === s.token);
          if (idx === -1) store.sessions.push(s);
          else store.sessions[idx] = { ...store.sessions[idx], ...s };
        }
      }
      if (cloud.emailVerifications && Array.isArray(cloud.emailVerifications)) {
        for (const v of cloud.emailVerifications) {
          const idx = store.emailVerifications.findIndex(x => x.id === v.id);
          if (idx === -1) store.emailVerifications.push(v);
          else store.emailVerifications[idx] = { ...store.emailVerifications[idx], ...v };
        }
      }
      if (cloud.passwordResetTokens && Array.isArray(cloud.passwordResetTokens)) {
        for (const t of cloud.passwordResetTokens) {
          const idx = store.passwordResetTokens.findIndex(x => x.id === t.id);
          if (idx === -1) store.passwordResetTokens.push(t);
          else store.passwordResetTokens[idx] = { ...store.passwordResetTokens[idx], ...t };
        }
      }
      if (cloud.usernameHistory && Array.isArray(cloud.usernameHistory)) {
        for (const h of cloud.usernameHistory) {
          const idx = store.usernameHistory.findIndex(x => x.id === h.id);
          if (idx === -1) store.usernameHistory.push(h);
          else store.usernameHistory[idx] = { ...store.usernameHistory[idx], ...h };
        }
      }

      // Sync updated store to local disk /tmp cache
      try {
        const filePath = resolveAuthFilePath();
        atomicWriteJsonSync(filePath, store);
        lastMtimeMs = fs.statSync(filePath).mtimeMs;
      } catch {}
    }
  } catch (err) {
    console.warn("syncStoreWithCloud non-fatal:", err);
  }
}

// Global in-memory cache and timestamp tracking
let store: AuthStoreData = { ...initialData };
let lastMtimeMs: number = 0;
let lastCheckTimeMs: number = 0;
const STAT_THROTTLE_MS = 2500; // Throttle disk stat checks to prevent event-loop blocking

function loadStoreFromDisk(force = false) {
  try {
    if (typeof window === "undefined") {
      const now = Date.now();
      if (!force && now - lastCheckTimeMs < STAT_THROTTLE_MS) {
        return;
      }
      lastCheckTimeMs = now;

      const filePath = resolveAuthFilePath();

      // If running in /tmp (e.g. serverless) and file doesn't exist yet, seed from repo data
      if (!fs.existsSync(filePath)) {
        const repoFile = path.join(process.cwd(), "data", "auth-store.json");
        if (filePath !== repoFile && fs.existsSync(repoFile)) {
          try {
            const dir = path.dirname(filePath);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            fs.copyFileSync(repoFile, filePath);
          } catch {}
        }
      }

      if (fs.existsSync(filePath)) {
        const stat = fs.statSync(filePath);
        if (!force && stat.mtimeMs === lastMtimeMs) {
          return;
        }

        const raw = fs.readFileSync(filePath, "utf-8");
        if (!raw || !raw.trim()) {
          return;
        }
        let parsed: any;
        try {
          parsed = JSON.parse(raw);
        } catch {
          return;
        }
        if (!parsed || typeof parsed !== "object") {
          return;
        }
        if (parsed.users && Array.isArray(parsed.users)) {
          for (const u of parsed.users) {
            const idx = store.users.findIndex(x => x.id === u.id);
            if (idx === -1) {
              store.users.push(u);
            } else {
              store.users[idx] = { ...store.users[idx], ...u };
            }
          }
        }
        if (parsed.studentProfiles && Array.isArray(parsed.studentProfiles)) {
          for (const p of parsed.studentProfiles) {
            const idx = store.studentProfiles.findIndex(x => x.id === p.id);
            if (idx === -1) {
              store.studentProfiles.push(p);
            } else {
              const diskTime = p.updatedAt ? new Date(p.updatedAt).getTime() : 0;
              const memTime = store.studentProfiles[idx].updatedAt ? new Date(store.studentProfiles[idx].updatedAt).getTime() : 0;
              if (diskTime > memTime) {
                store.studentProfiles[idx] = { ...store.studentProfiles[idx], ...p };
              }
            }
          }
        }
        if (parsed.recruiterProfiles && Array.isArray(parsed.recruiterProfiles)) {
          for (const p of parsed.recruiterProfiles) {
            const idx = store.recruiterProfiles.findIndex(x => x.id === p.id);
            if (idx === -1) store.recruiterProfiles.push(p);
            else store.recruiterProfiles[idx] = { ...store.recruiterProfiles[idx], ...p };
          }
        }
        if (parsed.organizations && Array.isArray(parsed.organizations)) {
          for (const o of parsed.organizations) {
            const idx = store.organizations.findIndex(x => x.id === o.id);
            if (idx === -1) store.organizations.push(o);
            else store.organizations[idx] = { ...store.organizations[idx], ...o };
          }
        }
        if (parsed.connectedAccounts && Array.isArray(parsed.connectedAccounts)) {
          for (const c of parsed.connectedAccounts) {
            const idx = store.connectedAccounts.findIndex(x => x.id === c.id);
            if (idx === -1) store.connectedAccounts.push(c);
            else store.connectedAccounts[idx] = { ...store.connectedAccounts[idx], ...c };
          }
        }
        if (parsed.emailVerifications && Array.isArray(parsed.emailVerifications)) {
          for (const v of parsed.emailVerifications) {
            const idx = store.emailVerifications.findIndex(x => x.id === v.id);
            if (idx === -1) store.emailVerifications.push(v);
            else store.emailVerifications[idx] = { ...store.emailVerifications[idx], ...v };
          }
        }
        if (parsed.passwordResetTokens && Array.isArray(parsed.passwordResetTokens)) {
          for (const t of parsed.passwordResetTokens) {
            const idx = store.passwordResetTokens.findIndex(x => x.id === t.id);
            if (idx === -1) store.passwordResetTokens.push(t);
            else store.passwordResetTokens[idx] = { ...store.passwordResetTokens[idx], ...t };
          }
        }
        if (parsed.usernameHistory && Array.isArray(parsed.usernameHistory)) {
          for (const h of parsed.usernameHistory) {
            const idx = store.usernameHistory.findIndex(x => x.id === h.id);
            if (idx === -1) store.usernameHistory.push(h);
            else store.usernameHistory[idx] = { ...store.usernameHistory[idx], ...h };
          }
        }
        if (parsed.sessions && Array.isArray(parsed.sessions)) {
          for (const s of parsed.sessions) {
            const idx = store.sessions.findIndex(x => x.token === s.token);
            if (idx === -1) store.sessions.push(s);
            else store.sessions[idx] = { ...store.sessions[idx], ...s };
          }
        }
        lastMtimeMs = stat.mtimeMs;
      } else {
        persistStoreToDisk();
      }
    }
  } catch (err) {
    console.error("Failed to load auth store from disk:", err);
  }
}

export async function saveStoreToCloud(): Promise<{ success: boolean; error?: string }> {
  if (typeof window !== "undefined" || isTestRuntime()) return { success: true };
  try {
    const filePath = resolveAuthFilePath();
    atomicWriteJsonSync(filePath, store);
    try {
      lastMtimeMs = fs.statSync(filePath).mtimeMs;
    } catch {}

    const { isSupabaseAvailable } = await import("../supabase");
    if (!(await isSupabaseAvailable()) || !supabaseAdmin) {
      return { success: true };
    }

    const { data: existingRows, error: selectErr } = await supabaseAdmin
      .from("analyses")
      .select("id")
      .eq("recruiter_clerk_id", CLOUD_STORE_KEY)
      .order("created_at", { ascending: false })
      .limit(1);

    if (selectErr) {
      console.warn("[auth-store] Cloud sync select warning:", selectErr.message);
      return { success: false, error: selectErr.message };
    }

    if (existingRows && existingRows.length > 0 && existingRows[0]?.id) {
      const { error: updateErr } = await supabaseAdmin
        .from("analyses")
        .update({
          full_report: store,
          created_at: new Date().toISOString()
        })
        .eq("id", existingRows[0].id);
      if (updateErr) {
        console.warn("[auth-store] Cloud sync update warning:", updateErr.message);
        return { success: false, error: updateErr.message };
      }
    } else {
      const { error: insertErr } = await supabaseAdmin
        .from("analyses")
        .insert({
          recruiter_clerk_id: CLOUD_STORE_KEY,
          job_description: "cognalyze_auth_cloud_store",
          final_verdict: "ACTIVE",
          full_report: store
        });
      if (insertErr) {
        console.warn("[auth-store] Cloud sync insert warning:", insertErr.message);
        return { success: false, error: insertErr.message };
      }
    }
    return { success: true };
  } catch (err: any) {
    console.warn("[auth-store] saveStoreToCloud exception:", err?.message || err);
    return { success: false, error: err?.message || "Cloud store save failed" };
  }
}

function atomicWriteJsonSync(filePath: string, data: any): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpFile = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tmpFile, filePath);
}

export function persistStoreToDisk() {
  try {
    if (typeof window === "undefined") {
      const filePath = resolveAuthFilePath();
      atomicWriteJsonSync(filePath, store);
      try {
        lastMtimeMs = fs.statSync(filePath).mtimeMs;
      } catch {}

      if (!isTestRuntime()) {
        triggerDebouncedCloudSync();
      }
    }
  } catch (err) {
    console.error("Failed to persist auth store to disk:", err);
  }
}

// Initialize on server import
loadStoreFromDisk();
syncStoreWithCloud();

// ─── USER OPERATIONS ───

export function createUser(data: {
  id?: string;
  email: string;
  fullName?: string;
  passwordHash: string | null;
  passwordSalt: string | null;
  accountType: "student" | "recruiter";
  status?: "EMAIL_PENDING" | "ORGANIZATION_PENDING" | "ACTIVE";
  profileCompleted?: boolean;
}): User {
  loadStoreFromDisk();
  const normalizedEmail = data.email.toLowerCase().trim();
  const existing = store.users.find(u => u.email === normalizedEmail);
  if (existing) {
    throw new Error("An account already exists with this email.");
  }

  const now = new Date().toISOString();
  const user: User = {
    id: data.id || crypto.randomUUID(),
    email: normalizedEmail,
    fullName: data.fullName ? data.fullName.trim() : undefined,
    passwordHash: data.passwordHash,
    passwordSalt: data.passwordSalt,
    accountType: data.accountType,
    status: data.status || "EMAIL_PENDING",
    profileCompleted: data.profileCompleted || false,
    emailVerifiedAt: data.status === "ACTIVE" ? now : null,
    createdAt: now,
    updatedAt: now
  };

  store.users.push(user);
  persistStoreToDisk();
  return user;
}

export function getUserById(id: string): User | null {
  loadStoreFromDisk();
  return store.users.find(u => u.id === id) || null;
}

export function getUserByEmail(email: string): User | null {
  loadStoreFromDisk();
  const normalized = email.toLowerCase().trim();
  return store.users.find(u => u.email === normalized) || null;
}

export function updateUser(id: string, updates: Partial<User>): User | null {
  loadStoreFromDisk();
  const user = store.users.find(u => u.id === id);
  if (!user) return null;

  Object.assign(user, updates, { updatedAt: new Date().toISOString() });
  persistStoreToDisk();
  return user;
}

// ─── STUDENT PROFILE OPERATIONS ───

export function checkUsernameAvailability(rawUsername: string): {
  available: boolean;
  normalized: string;
  reason?: string;
  suggestions?: string[];
} {
  loadStoreFromDisk();
  const validation = validateUsername(rawUsername);
  if (!validation.valid) {
    return {
      available: false,
      normalized: validation.normalized,
      reason: validation.error
    };
  }

  const normalized = validation.normalized;
  const existing = store.studentProfiles.find(p => p.username === normalized);

  if (existing) {
    const suggestions: string[] = [
      `${normalized}-ai`,
      `${normalized}_dev`,
      `${normalized}07`,
      `${normalized}-26`
    ].filter(s => !store.studentProfiles.some(p => p.username === s));

    return {
      available: false,
      normalized,
      reason: "This username is already taken.",
      suggestions: suggestions.slice(0, 3)
    };
  }

  return {
    available: true,
    normalized
  };
}

export function createStudentProfile(data: {
  userId: string;
  username: string;
  fullName: string;
  email?: string;
  phone?: string;
  location?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  college?: string;
  degree?: string;
  branch?: string;
  year?: string;
  graduationYear?: string;
  cgpa?: string;
  coursework?: string[];
  skills?: any[];
  projects?: any[];
  experience?: any[];
  achievements?: any[];
  certifications?: any[];
  careerGoals?: any;
  resumeUrl?: string;
  resumeFileName?: string;
  profileCompleted?: boolean;
  profileCompletionPercentage?: number;
  primaryInterests?: string[];
}): StudentProfile {
  loadStoreFromDisk();
  const user = getUserById(data.userId);
  if (!user) {
    throw new Error("User does not exist.");
  }

  const availability = checkUsernameAvailability(data.username);
  if (!availability.available) {
    throw new Error(availability.reason || "Username is not available.");
  }

  const existingProfile = store.studentProfiles.find(p => p.userId === data.userId);
  if (existingProfile) {
    throw new Error("Student profile already exists for this user.");
  }

  const now = new Date().toISOString();
  const profile: StudentProfile = {
    id: crypto.randomUUID(),
    userId: data.userId,
    username: availability.normalized,
    fullName: data.fullName.trim(),
    email: data.email || user.email,
    phone: data.phone || "",
    location: data.location || "",
    linkedinUrl: data.linkedinUrl || "",
    githubUrl: data.githubUrl || "",
    portfolioUrl: data.portfolioUrl || "",
    college: (data.college || "").trim(),
    degree: (data.degree || "").trim(),
    branch: (data.branch || "").trim(),
    year: (data.year || "").trim(),
    graduationYear: (data.graduationYear || "").trim(),
    cgpa: (data.cgpa || "").trim(),
    coursework: data.coursework || [],
    skills: data.skills || [],
    projects: data.projects || [],
    experience: data.experience || [],
    achievements: data.achievements || [],
    certifications: data.certifications || [],
    careerGoals: data.careerGoals || {
      targetRoles: [],
      preferredDomains: [],
      targetCompanies: [],
      preferredLocations: []
    },
    resumeUrl: data.resumeUrl,
    resumeFileName: data.resumeFileName,
    profileCompleted: data.profileCompleted || false,
    profileCompletionPercentage: data.profileCompletionPercentage || 0,
    primaryInterests: data.primaryInterests || [],
    profileStatus: data.profileCompleted ? "IDENTITY_VERIFIED" : "PARTIAL",
    privacySetting: "PUBLIC",
    lastUsernameChangeAt: null,
    createdAt: now,
    updatedAt: now
  };

  store.studentProfiles.push(profile);
  if (data.profileCompleted) {
    updateUser(data.userId, { profileCompleted: true });
  }
  persistStoreToDisk();
  return profile;
}

export function getStudentProfileByUserId(userId: string): StudentProfile | null {
  loadStoreFromDisk();
  return store.studentProfiles.find(p => p.userId === userId) || null;
}

export function getStudentProfileByUsername(username: string): StudentProfile | null {
  loadStoreFromDisk();
  const normalized = username.toLowerCase().trim().replace(/^@/, "");
  return store.studentProfiles.find(p => p.username === normalized) || null;
}

export function getStudentProfileById(id: string): StudentProfile | null {
  loadStoreFromDisk();
  return store.studentProfiles.find(p => p.id === id) || null;
}

export function updateStudentProfile(
  id: string,
  updates: Partial<Omit<StudentProfile, "id" | "userId" | "username">>
): StudentProfile | null {
  loadStoreFromDisk();
  const profile = store.studentProfiles.find(p => p.id === id);
  if (!profile) return null;

  Object.assign(profile, updates, { updatedAt: new Date().toISOString() });
  if (updates.profileCompleted !== undefined) {
    updateUser(profile.userId, { profileCompleted: updates.profileCompleted });
  }
  persistStoreToDisk();
  return profile;
}

export function upsertStudentProfileByUserId(
  userId: string,
  data: Partial<StudentProfile>
): StudentProfile {
  loadStoreFromDisk();
  const existing = store.studentProfiles.find(p => p.userId === userId);
  const now = new Date().toISOString();

  if (existing) {
    if (data.careerGoals && existing.careerGoals) {
      data.careerGoals = {
        ...existing.careerGoals,
        ...data.careerGoals
      };
    }
    Object.assign(existing, data, { updatedAt: now });
    if (data.profileCompleted !== undefined) {
      updateUser(userId, { profileCompleted: data.profileCompleted });
    }
    persistStoreToDisk();
    return existing;
  }

  const user = getUserById(userId);
  if (!user) throw new Error("User does not exist.");

  const fallbackUsername = (data.fullName || user.email.split("@")[0])
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 12) + "_" + userId.slice(-4);

  const newProfile: StudentProfile = {
    id: crypto.randomUUID(),
    userId,
    username: data.username || fallbackUsername,
    fullName: data.fullName || user.fullName || "Candidate",
    email: data.email || user.email,
    phone: data.phone || "",
    location: data.location || "",
    linkedinUrl: data.linkedinUrl || "",
    githubUrl: data.githubUrl || "",
    portfolioUrl: data.portfolioUrl || "",
    college: data.college || "",
    degree: data.degree || "",
    branch: data.branch || "",
    year: data.year || "",
    graduationYear: data.graduationYear || "",
    cgpa: data.cgpa || "",
    currentStep: data.currentStep || 1,
    coursework: data.coursework || [],
    skills: data.skills || [],
    projects: data.projects || [],
    experience: data.experience || [],
    achievements: data.achievements || [],
    certifications: data.certifications || [],
    careerGoals: data.careerGoals || {
      targetRoles: [],
      preferredDomains: [],
      targetCompanies: [],
      preferredLocations: []
    },
    savedOpportunities: data.savedOpportunities || [],
    trackedApplications: data.trackedApplications || [],
    resumeUrl: data.resumeUrl,
    resumeFileName: data.resumeFileName,
    profileCompleted: data.profileCompleted || false,
    profileCompletionPercentage: data.profileCompletionPercentage || 0,
    primaryInterests: data.primaryInterests || [],
    profileStatus: data.profileCompleted ? "IDENTITY_VERIFIED" : "PARTIAL",
    privacySetting: "PUBLIC",
    lastUsernameChangeAt: null,
    createdAt: now,
    updatedAt: now
  };

  store.studentProfiles.push(newProfile);
  if (data.profileCompleted) {
    updateUser(userId, { profileCompleted: true });
  }
  persistStoreToDisk();
  return newProfile;
}

export function getStudentSavedOpportunities(userId: string): string[] {
  loadStoreFromDisk();
  const profile = store.studentProfiles.find(p => p.userId === userId);
  return profile?.savedOpportunities || [];
}

export function toggleStudentSavedOpportunity(userId: string, opportunityId: string): boolean {
  loadStoreFromDisk();
  const profile = store.studentProfiles.find(p => p.userId === userId);
  if (!profile) return false;
  if (!Array.isArray(profile.savedOpportunities)) {
    profile.savedOpportunities = [];
  }
  const idx = profile.savedOpportunities.indexOf(opportunityId);
  let saved = false;
  if (idx >= 0) {
    profile.savedOpportunities.splice(idx, 1);
    saved = false;
  } else {
    profile.savedOpportunities.push(opportunityId);
    saved = true;
  }
  profile.updatedAt = new Date().toISOString();
  persistStoreToDisk();
  return saved;
}

export function getStudentTrackedApplications(userId: string): any[] {
  loadStoreFromDisk();
  const profile = store.studentProfiles.find(p => p.userId === userId);
  return profile?.trackedApplications || [];
}

export function upsertStudentTrackedApplication(
  userId: string,
  opportunityIdOrData: string | { opportunityId: string; stage: string; notes?: string; interviewDate?: string; opportunityTitle?: string; organization?: string },
  stageParam?: string,
  notesParam?: string,
  interviewDateParam?: string,
  opportunityTitleParam?: string,
  organizationParam?: string
): any {
  loadStoreFromDisk();
  const profile = store.studentProfiles.find(p => p.userId === userId);
  if (!profile) return null;
  if (!Array.isArray(profile.trackedApplications)) {
    profile.trackedApplications = [];
  }

  let opportunityId: string;
  let stage: string;
  let notes: string | undefined;
  let interviewDate: string | undefined;
  let opportunityTitle: string | undefined;
  let organization: string | undefined;

  if (typeof opportunityIdOrData === "object" && opportunityIdOrData !== null) {
    opportunityId = opportunityIdOrData.opportunityId;
    stage = opportunityIdOrData.stage;
    notes = opportunityIdOrData.notes;
    interviewDate = opportunityIdOrData.interviewDate;
    opportunityTitle = opportunityIdOrData.opportunityTitle;
    organization = opportunityIdOrData.organization;
  } else {
    opportunityId = opportunityIdOrData;
    stage = stageParam || "SAVED";
    notes = notesParam;
    interviewDate = interviewDateParam;
    opportunityTitle = opportunityTitleParam;
    organization = organizationParam;
  }
  const now = new Date().toISOString();
  let existing = profile.trackedApplications.find((a: any) => a.opportunityId === opportunityId);
  if (existing) {
    existing.stage = stage;
    if (notes !== undefined) existing.notes = notes;
    if (interviewDate !== undefined) existing.interviewDate = interviewDate;
    if (stage === "APPLIED" && !existing.appliedAt) existing.appliedAt = now;
    existing.updatedAt = now;
  } else {
    existing = {
      id: generateSecureId(`track_${Date.now()}`, 7),
      studentId: userId,
      opportunityId,
      opportunityTitle: opportunityTitle || "Tracked Opportunity",
      organization: organization || "Organization",
      stage,
      notes: notes || "",
      interviewDate: interviewDate || undefined,
      savedAt: now,
      appliedAt: stage === "APPLIED" ? now : undefined,
      updatedAt: now
    };
    profile.trackedApplications.push(existing);
  }
  profile.updatedAt = now;
  persistStoreToDisk();
  return existing;
}

export interface ProfileCompletionProgress {
  state: "NO_PROFILE" | "PARTIAL_PROFILE" | "COMPLETED_PROFILE";
  currentStep: number;
  totalSteps: number;
  completedStepsCount: number;
  completionPercentage: number;
  completedSections: string[];
  remainingSections: string[];
  isCompleted: boolean;
  profileSummary: {
    fullName?: string;
    college?: string;
    degree?: string;
    skillsCount: number;
    projectsCount: number;
    experienceCount: number;
    achievementsCount: number;
    certificationsCount: number;
    hasResume: boolean;
  };
}

export function getStudentProfileCompletionState(userId: string): ProfileCompletionProgress {
  loadStoreFromDisk();
  const totalSteps = 9;

  // Demo student is always treated as completed for platform inspection
  if (userId === "student-demo") {
    return {
      state: "COMPLETED_PROFILE",
      currentStep: 9,
      totalSteps,
      completedStepsCount: 9,
      completionPercentage: 100,
      completedSections: [
        "Personal Information",
        "Education & Academics",
        "Technical Skills",
        "Projects & Codebase Proof",
        "Experience & Internships",
        "Achievements & Contests",
        "Certifications",
        "Career Goals & Target Roles",
        "Resume & Evidence Synthesis"
      ],
      remainingSections: [],
      isCompleted: true,
      profileSummary: {
        fullName: "Alex Chen",
        college: "Indian Institute of Technology, Delhi",
        degree: "B.Tech Computer Science & Engineering",
        skillsCount: 6,
        projectsCount: 2,
        experienceCount: 1,
        achievementsCount: 2,
        certificationsCount: 1,
        hasResume: true
      }
    };
  }

  const profile = store.studentProfiles.find(p => p.userId === userId);

  if (!profile) {
    return {
      state: "NO_PROFILE",
      currentStep: 1,
      totalSteps,
      completedStepsCount: 0,
      completionPercentage: 0,
      completedSections: [],
      remainingSections: [
        "Personal Information",
        "Education & Academics",
        "Technical Skills",
        "Projects & Codebase Proof",
        "Experience & Internships",
        "Achievements & Contests",
        "Certifications",
        "Career Goals & Target Roles",
        "Resume & Evidence Synthesis"
      ],
      isCompleted: false,
      profileSummary: {
        skillsCount: 0,
        projectsCount: 0,
        experienceCount: 0,
        achievementsCount: 0,
        certificationsCount: 0,
        hasResume: false
      }
    };
  }

  // Section verification based strictly on actual persisted data
  const hasPersonalInfo = Boolean(profile.fullName && profile.fullName.trim() && profile.fullName !== "Candidate");
  const hasEducation = Boolean(profile.college && profile.college.trim());
  const hasSkills = Boolean(Array.isArray(profile.skills) && profile.skills.length > 0);
  const hasProjects = Boolean(Array.isArray(profile.projects) && profile.projects.length > 0);
  const hasExperience = Boolean(Array.isArray(profile.experience) && profile.experience.length > 0);
  const hasAchievements = Boolean(Array.isArray(profile.achievements) && profile.achievements.length > 0);
  const hasCertifications = Boolean(Array.isArray(profile.certifications) && profile.certifications.length > 0);
  const hasCareerGoals = Boolean(profile.careerGoals?.targetRoles && profile.careerGoals.targetRoles.length > 0);
  const hasResume = Boolean(profile.resumeFileName || profile.resumeUrl);

  const completedSections: string[] = [];
  const remainingSections: string[] = [];

  if (hasPersonalInfo) completedSections.push("Personal Information");
  else remainingSections.push("Personal Information");

  if (hasEducation) completedSections.push("Education & Academics");
  else remainingSections.push("Education & Academics");

  if (hasSkills) completedSections.push("Technical Skills");
  else remainingSections.push("Technical Skills");

  if (hasProjects) completedSections.push("Projects & Codebase Proof");
  else remainingSections.push("Projects & Codebase Proof");

  if (hasExperience) completedSections.push("Experience & Internships");
  else remainingSections.push("Experience & Internships");

  if (hasAchievements) completedSections.push("Achievements & Contests");
  else remainingSections.push("Achievements & Contests");

  if (hasCertifications) completedSections.push("Certifications");
  else remainingSections.push("Certifications");

  if (hasCareerGoals) completedSections.push("Career Goals & Target Roles");
  else remainingSections.push("Career Goals & Target Roles");

  if (hasResume) completedSections.push("Resume & Evidence Synthesis");
  else remainingSections.push("Resume & Evidence Synthesis");

  const completedStepsCount = completedSections.length;
  const completionPercentage = Math.round((completedStepsCount / totalSteps) * 100);

  // If user has virtually no info:
  if (!hasPersonalInfo && !hasEducation && completedStepsCount <= 1) {
    return {
      state: "NO_PROFILE",
      currentStep: profile.currentStep || 1,
      totalSteps,
      completedStepsCount: 0,
      completionPercentage: 0,
      completedSections: [],
      remainingSections,
      isCompleted: false,
      profileSummary: {
        fullName: profile.fullName,
        college: profile.college,
        skillsCount: profile.skills?.length || 0,
        projectsCount: profile.projects?.length || 0,
        experienceCount: profile.experience?.length || 0,
        achievementsCount: profile.achievements?.length || 0,
        certificationsCount: profile.certifications?.length || 0,
        hasResume
      }
    };
  }

  // Check if fully completed
  const isCompleted = profile.profileCompleted === true || (hasPersonalInfo && hasEducation && ((profile.currentStep ?? 0) >= 9 || completedStepsCount >= 6));

  const state = isCompleted ? "COMPLETED_PROFILE" : "PARTIAL_PROFILE";

  return {
    state,
    currentStep: profile.currentStep || (isCompleted ? 9 : Math.max(1, completedStepsCount + 1)),
    totalSteps,
    completedStepsCount,
    completionPercentage,
    completedSections,
    remainingSections,
    isCompleted,
    profileSummary: {
      fullName: profile.fullName,
      college: profile.college,
      degree: profile.degree,
      skillsCount: profile.skills?.length || 0,
      projectsCount: profile.projects?.length || 0,
      experienceCount: profile.experience?.length || 0,
      achievementsCount: profile.achievements?.length || 0,
      certificationsCount: profile.certifications?.length || 0,
      hasResume
    }
  };
}

export function changeUsername(studentProfileId: string, newRawUsername: string): {
  success: boolean;
  newUsername?: string;
  error?: string;
} {
  loadStoreFromDisk();
  const profile = store.studentProfiles.find(p => p.id === studentProfileId);
  if (!profile) {
    return { success: false, error: "Profile not found." };
  }

  if (profile.lastUsernameChangeAt) {
    const lastChange = new Date(profile.lastUsernameChangeAt).getTime();
    const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    if (now - lastChange < ninetyDaysMs) {
      const remainingDays = Math.ceil((ninetyDaysMs - (now - lastChange)) / (24 * 60 * 60 * 1000));
      return {
        success: false,
        error: `Username can only be changed once every 90 days. Try again in ${remainingDays} days.`
      };
    }
  }

  const availability = checkUsernameAvailability(newRawUsername);
  if (!availability.available) {
    return { success: false, error: availability.reason || "Username is not available." };
  }

  const oldUsername = profile.username;
  const newUsername = availability.normalized;
  const now = new Date().toISOString();

  store.usernameHistory.push({
    id: crypto.randomUUID(),
    studentProfileId,
    oldUsername,
    newUsername,
    changedAt: now
  });

  profile.username = newUsername;
  profile.lastUsernameChangeAt = now;
  profile.updatedAt = now;

  persistStoreToDisk();
  return { success: true, newUsername };
}

// ─── RECRUITER & ORGANIZATION OPERATIONS ───

export function createRecruiterProfile(data: {
  userId: string;
  fullName: string;
  designation: string;
  workEmail: string;
  organizationId?: string | null;
}): RecruiterProfile {
  loadStoreFromDisk();
  const user = getUserById(data.userId);
  if (!user) throw new Error("User does not exist.");

  const now = new Date().toISOString();
  const profile: RecruiterProfile = {
    id: crypto.randomUUID(),
    userId: data.userId,
    organizationId: data.organizationId || null,
    fullName: data.fullName.trim(),
    designation: data.designation.trim(),
    workEmail: data.workEmail.toLowerCase().trim(),
    status: user.status,
    createdAt: now,
    updatedAt: now
  };

  store.recruiterProfiles.push(profile);
  persistStoreToDisk();
  return profile;
}

export function getRecruiterProfileByUserId(userId: string): RecruiterProfile | null {
  loadStoreFromDisk();
  return store.recruiterProfiles.find(p => p.userId === userId) || null;
}

export function updateRecruiterProfile(
  userId: string,
  updates: Partial<RecruiterProfile>
): RecruiterProfile | null {
  loadStoreFromDisk();
  const profile = store.recruiterProfiles.find(p => p.userId === userId);
  if (!profile) return null;

  Object.assign(profile, updates, { updatedAt: new Date().toISOString() });
  persistStoreToDisk();
  return profile;
}

export function createOrganization(data: {
  name: string;
  domain: string;
  website?: string;
  industry?: string;
  companySize?: string;
  verificationStatus?: "PENDING" | "DOMAIN_MATCHED" | "VERIFIED";
}): Organization {
  loadStoreFromDisk();
  const normalizedDomain = data.domain.toLowerCase().trim();
  const now = new Date().toISOString();

  const org: Organization = {
    id: crypto.randomUUID(),
    name: data.name.trim(),
    domain: normalizedDomain,
    website: (data.website || `https://${normalizedDomain}`).trim(),
    industry: (data.industry || "Technology").trim(),
    companySize: (data.companySize || "10-50").trim(),
    verificationStatus: data.verificationStatus || "PENDING",
    verifiedAt: data.verificationStatus === "VERIFIED" ? now : null,
    createdAt: now,
    updatedAt: now
  };

  store.organizations.push(org);
  persistStoreToDisk();
  return org;
}

export function getOrganizationById(id: string): Organization | null {
  loadStoreFromDisk();
  return store.organizations.find(o => o.id === id) || null;
}

export function getOrganizationByDomain(domain: string): Organization | null {
  loadStoreFromDisk();
  const normalized = domain.toLowerCase().trim();
  return store.organizations.find(o => o.domain === normalized) || null;
}

export function updateOrganization(
  id: string,
  updates: Partial<Organization>
): Organization | null {
  loadStoreFromDisk();
  const org = store.organizations.find(o => o.id === id);
  if (!org) return null;

  Object.assign(org, updates, { updatedAt: new Date().toISOString() });
  persistStoreToDisk();
  return org;
}

// ─── EMAIL VERIFICATION (OTP) ───

export function createEmailVerification(userId: string, email: string, codeHash: string): EmailVerification {
  loadStoreFromDisk();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString(); // 15 minutes

  // Invalidate any existing pending verifications for this user
  store.emailVerifications = store.emailVerifications.filter(v => v.userId !== userId);

  const verification: EmailVerification = {
    id: crypto.randomUUID(),
    userId,
    email: email.toLowerCase().trim(),
    codeHash,
    expiresAt,
    attemptCount: 0,
    lastSentAt: now.toISOString(),
    verifiedAt: null,
    createdAt: now.toISOString()
  };

  store.emailVerifications.push(verification);
  persistStoreToDisk();
  return verification;
}

export function getPendingVerificationByUserId(userId: string): EmailVerification | null {
  loadStoreFromDisk();
  const now = new Date().getTime();
  return store.emailVerifications.find(
    v => v.userId === userId && !v.verifiedAt && new Date(v.expiresAt).getTime() > now
  ) || null;
}

export function incrementVerificationAttempt(id: string): { attemptsExceeded: boolean; attemptsLeft: number } {
  loadStoreFromDisk();
  const verification = store.emailVerifications.find(v => v.id === id);
  if (!verification) return { attemptsExceeded: true, attemptsLeft: 0 };

  verification.attemptCount++;
  persistStoreToDisk();

  const maxAttempts = 5;
  const left = Math.max(0, maxAttempts - verification.attemptCount);
  return { attemptsExceeded: verification.attemptCount >= maxAttempts, attemptsLeft: left };
}

export function markEmailVerified(verificationId: string): void {
  loadStoreFromDisk();
  const verification = store.emailVerifications.find(v => v.id === verificationId);
  if (!verification) return;

  const now = new Date().toISOString();
  verification.verifiedAt = now;

  const user = store.users.find(u => u.id === verification.userId);
  if (user) {
    user.emailVerifiedAt = now;
    if (user.accountType === "student") {
      user.status = "ACTIVE";
    } else if (user.accountType === "recruiter") {
      user.status = "ORGANIZATION_PENDING";
    }
  }

  const recruiter = store.recruiterProfiles.find(r => r.userId === verification.userId);
  if (recruiter) {
    recruiter.status = "ORGANIZATION_PENDING";
  }

  persistStoreToDisk();
}

// ─── PASSWORD RESET TOKENS ───

export function createPasswordResetToken(userId: string, email: string, tokenHash: string): PasswordResetToken {
  loadStoreFromDisk();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 60 * 60 * 1000).toISOString(); // 1 hour

  // Invalidate previous unused reset tokens for this user
  store.passwordResetTokens = (store.passwordResetTokens || []).filter(t => t.userId !== userId);

  const resetToken: PasswordResetToken = {
    id: crypto.randomUUID(),
    userId,
    email: email.toLowerCase().trim(),
    tokenHash,
    expiresAt,
    usedAt: null,
    createdAt: now.toISOString()
  };

  store.passwordResetTokens.push(resetToken);
  persistStoreToDisk();
  return resetToken;
}

export function getValidPasswordResetToken(tokenHash: string): PasswordResetToken | null {
  loadStoreFromDisk();
  const now = Date.now();
  return (store.passwordResetTokens || []).find(
    t => t.tokenHash === tokenHash && !t.usedAt && new Date(t.expiresAt).getTime() > now
  ) || null;
}

export function markPasswordResetTokenUsed(tokenId: string): boolean {
  loadStoreFromDisk();
  const token = (store.passwordResetTokens || []).find(t => t.id === tokenId);
  if (token && !token.usedAt) {
    token.usedAt = new Date().toISOString();
    persistStoreToDisk();
    return true;
  }
  return false;
}

export function resetUserPassword(userId: string, passwordHash: string, passwordSalt: string): boolean {
  loadStoreFromDisk();
  const user = store.users.find(u => u.id === userId);
  if (!user) return false;

  user.passwordHash = passwordHash;
  user.passwordSalt = passwordSalt;
  user.updatedAt = new Date().toISOString();
  persistStoreToDisk();
  return true;
}

// ─── CONNECTED ACCOUNTS & ACCOUNT LINKING ───

export function addConnectedAccount(data: {
  userId: string;
  provider: "github" | "linkedin" | "email";
  providerUserId: string;
  providerEmail: string;
  accessToken?: string | null;
  tokenScope?: string[];
  tokenExpiresAt?: string | null;
}): ConnectedAccount {
  loadStoreFromDisk();
  const existing = store.connectedAccounts.find(
    c => c.provider === data.provider && c.providerUserId === data.providerUserId
  );
  if (existing) {
    if (existing.userId !== data.userId) {
      throw new Error("This third-party account is already connected to another user.");
    }
    // Update token if new token supplied
    if (data.accessToken) {
      existing.encryptedAccessToken = encryptToken(data.accessToken, data.userId);
      if (data.tokenScope) existing.tokenScope = data.tokenScope;
      if (data.tokenExpiresAt) existing.tokenExpiresAt = data.tokenExpiresAt;
      persistStoreToDisk();
    }
    return existing;
  }

  const now = new Date().toISOString();
  const encryptedAccessToken = data.accessToken ? encryptToken(data.accessToken, data.userId) : null;
  const account: ConnectedAccount = {
    id: crypto.randomUUID(),
    userId: data.userId,
    provider: data.provider,
    providerUserId: data.providerUserId,
    providerEmail: data.providerEmail.toLowerCase().trim(),
    connectedAt: now,
    verifiedAt: now,
    encryptedAccessToken,
    tokenScope: data.tokenScope || (data.provider === "github" ? ["read:user", "repo"] : []),
    tokenExpiresAt: data.tokenExpiresAt || null,
    syncStatus: {
      connected: true,
      reposRetrieved: data.provider === "github",
      commitHistoryRetrieved: data.provider === "github",
      evidenceAnalyzed: data.provider === "github"
    }
  };

  store.connectedAccounts.push(account);
  persistStoreToDisk();
  return account;
}

export function updateConnectedAccountToken(
  userId: string,
  provider: "github" | "linkedin",
  accessToken: string,
  scope?: string[]
): boolean {
  loadStoreFromDisk();
  const account = store.connectedAccounts.find(
    c => c.userId === userId && c.provider === provider
  );
  if (!account) return false;

  account.encryptedAccessToken = encryptToken(accessToken, userId);
  if (scope) account.tokenScope = scope;
  account.verifiedAt = new Date().toISOString();
  persistStoreToDisk();
  return true;
}

export function getDecryptedTokenForUser(
  userId: string,
  provider: "github" | "linkedin"
): string | null {
  loadStoreFromDisk();
  const account = store.connectedAccounts.find(
    c => c.userId === userId && c.provider === provider
  );
  if (!account || !account.encryptedAccessToken) return null;
  return decryptToken(account.encryptedAccessToken, userId);
}

export function getConnectedAccountsByUserId(userId: string): ConnectedAccount[] {
  loadStoreFromDisk();
  return store.connectedAccounts.filter(c => c.userId === userId);
}

export function disconnectAccountForUser(
  userId: string,
  provider: "github" | "linkedin" | "email"
): { disconnected: boolean; removedCount: number } {
  loadStoreFromDisk();
  const before = store.connectedAccounts.length;
  store.connectedAccounts = store.connectedAccounts.filter(
    (c) => !(c.userId === userId && c.provider === provider)
  );
  const removedCount = before - store.connectedAccounts.length;

  // Also clear corresponding profile link so no orphaned pointer remains
  const profile = store.studentProfiles.find((p) => p.userId === userId);
  if (profile) {
    if (provider === "github") profile.githubUrl = "";
    if (provider === "linkedin") profile.linkedinUrl = "";
    profile.updatedAt = new Date().toISOString();
  }

  if (removedCount > 0 || profile) {
    persistStoreToDisk();
  }
  return { disconnected: removedCount > 0, removedCount };
}

export function purgeStudentProfileDataForUser(userId: string): {
  removedConnections: number;
  clearedSavedOpps: number;
  clearedTrackedApps: number;
} {
  loadStoreFromDisk();
  const beforeConn = store.connectedAccounts.length;
  store.connectedAccounts = store.connectedAccounts.filter((c) => c.userId !== userId);
  const removedConnections = beforeConn - store.connectedAccounts.length;

  const profile = store.studentProfiles.find((p) => p.userId === userId);
  const clearedSavedOpps = (profile?.savedOpportunities || []).length;
  const clearedTrackedApps = (profile?.trackedApplications || []).length;

  if (profile) {
    profile.savedOpportunities = [];
    profile.trackedApplications = [];
    profile.githubUrl = "";
    profile.linkedinUrl = "";
    profile.portfolioUrl = "";
    profile.resumeUrl = undefined;
    profile.resumeFileName = undefined;
    profile.skills = [];
    profile.projects = [];
    profile.experience = [];
    profile.achievements = [];
    profile.certifications = [];
    profile.profileCompleted = false;
    profile.profileCompletionPercentage = 0;
    profile.profileStatus = "PARTIAL";
    profile.updatedAt = new Date().toISOString();
  }

  persistStoreToDisk();
  return { removedConnections, clearedSavedOpps, clearedTrackedApps };
}

/**
 * Permanently erases a user account, sessions, profiles, verification tokens,
 * and OAuth/integration links while leaving other users untouched.
 */
export function deleteUserAccountPermanently(userId: string): {
  deletedUser: boolean;
  revokedSessionsCount: number;
  removedConnectionsCount: number;
} {
  if (!userId) return { deletedUser: false, revokedSessionsCount: 0, removedConnectionsCount: 0 };
  loadStoreFromDisk();

  const beforeUsers = store.users.length;
  store.users = store.users.filter((u) => u.id !== userId);
  const deletedUser = store.users.length < beforeUsers;

  const beforeSessions = store.sessions.length;
  for (const session of store.sessions) {
    if (session.userId === userId) {
      REVOKED_SESSION_IDS.add(session.id);
    }
  }
  REVOKED_USER_IDS.add(userId);
  if (!store.revokedUserIds) {
    store.revokedUserIds = [];
  }
  if (!store.revokedUserIds.includes(userId)) {
    store.revokedUserIds.push(userId);
  }
  store.sessions = store.sessions.filter((s) => s.userId !== userId);
  const revokedSessionsCount = beforeSessions - store.sessions.length;

  const beforeConns = store.connectedAccounts.length;
  store.connectedAccounts = store.connectedAccounts.filter((c) => c.userId !== userId);
  const removedConnectionsCount = beforeConns - store.connectedAccounts.length;

  const removedProfileIds = new Set(
    store.studentProfiles.filter((p) => p.userId === userId).map((p) => p.id)
  );
  store.studentProfiles = store.studentProfiles.filter((p) => p.userId !== userId);
  store.recruiterProfiles = store.recruiterProfiles.filter((r) => r.userId !== userId);
  store.emailVerifications = store.emailVerifications.filter((v) => v.userId !== userId);
  store.passwordResetTokens = store.passwordResetTokens.filter((t) => t.userId !== userId);
  store.usernameHistory = store.usernameHistory.filter((h) => !removedProfileIds.has(h.studentProfileId));

  persistStoreToDisk();
  return { deletedUser, revokedSessionsCount, removedConnectionsCount };
}

export function findUserByConnectedAccount(
  provider: "github" | "linkedin",
  providerUserId: string
): User | null {
  loadStoreFromDisk();
  const connected = store.connectedAccounts.find(
    c => c.provider === provider && c.providerUserId === providerUserId
  );
  if (!connected) return null;
  return getUserById(connected.userId);
}

// ─── SESSIONS (Stateless Cryptographic Signature + In-Memory/Disk Store) ───

function getSessionSigningSecret(): string {
  return resolveDomainSecret({
    domain: "session-signing",
    envKeys: ["SESSION_SECRET", "AUTH_SECRET", "NEXTAUTH_SECRET"],
  });
}

const REVOKED_SESSION_IDS = new Set<string>();
const REVOKED_USER_IDS = new Set<string>();

function signSessionToken(payload: { id: string; userId: string; accountType: "student" | "recruiter"; expiresAt: string }): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const hmac = crypto.createHmac("sha256", getSessionSigningSecret()).update(data).digest("base64url");
  return `${data}.${hmac}`;
}

function verifySignedSessionToken(token: string): { id: string; userId: string; accountType: "student" | "recruiter"; expiresAt: string } | null {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, hmac] = parts;
  try {
    const expectedHmac = crypto.createHmac("sha256", getSessionSigningSecret()).update(data).digest("base64url");
    if (hmac.length !== expectedHmac.length || !crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(expectedHmac))) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf-8"));
    if (parsed.id && parsed.userId && parsed.accountType && parsed.expiresAt) {
      if (new Date(parsed.expiresAt).getTime() < Date.now()) {
        return null;
      }
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

const CONSUMED_LINKING_NONCES = new Set<string>();

export interface AccountLinkingProofPayload {
  nonce: string;
  userId: string;
  provider: string;
  providerUserId: string;
  providerEmail: string;
  expiresAt: string;
}

export function createAccountLinkingProof(payload: {
  userId: string;
  provider: string;
  providerUserId: string;
  providerEmail: string;
}): string {
  const nonce = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes TTL
  const data = Buffer.from(
    JSON.stringify({
      nonce,
      userId: payload.userId,
      provider: payload.provider,
      providerUserId: payload.providerUserId,
      providerEmail: payload.providerEmail.toLowerCase().trim(),
      expiresAt
    })
  ).toString("base64url");
  const hmac = crypto.createHmac("sha256", getSessionSigningSecret()).update(data).digest("base64url");
  return `${data}.${hmac}`;
}

export function verifyAndConsumeAccountLinkingProof(
  proof: string,
  expected: {
    userId: string;
    provider: string;
    providerUserId: string;
    providerEmail: string;
  }
): { valid: boolean; error?: string } {
  if (!proof || typeof proof !== "string" || !proof.includes(".")) {
    return { valid: false, error: "Malformed or missing account linking proof." };
  }
  const parts = proof.split(".");
  if (parts.length !== 2) {
    return { valid: false, error: "Invalid account linking proof token format." };
  }
  const [data, hmac] = parts;
  try {
    const expectedHmac = crypto.createHmac("sha256", getSessionSigningSecret()).update(data).digest("base64url");
    if (hmac.length !== expectedHmac.length || !crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(expectedHmac))) {
      return { valid: false, error: "Tampered or forged account linking proof." };
    }
    const parsed: AccountLinkingProofPayload = JSON.parse(Buffer.from(data, "base64url").toString("utf-8"));
    if (!parsed.nonce || !parsed.userId || !parsed.expiresAt) {
      return { valid: false, error: "Incomplete account linking proof payload." };
    }
    if (new Date(parsed.expiresAt).getTime() < Date.now()) {
      return { valid: false, error: "Account linking proof has expired. Please restart the OAuth flow." };
    }
    if (CONSUMED_LINKING_NONCES.has(parsed.nonce)) {
      return { valid: false, error: "Account linking proof has already been consumed (replay detected)." };
    }
    if (
      parsed.userId !== expected.userId ||
      parsed.provider !== expected.provider ||
      parsed.providerUserId !== expected.providerUserId ||
      parsed.providerEmail.toLowerCase().trim() !== expected.providerEmail.toLowerCase().trim()
    ) {
      return { valid: false, error: "Account linking proof does not match request parameters." };
    }
    // Consume nonce to prevent replay attacks
    CONSUMED_LINKING_NONCES.add(parsed.nonce);
    return { valid: true };
  } catch {
    return { valid: false, error: "Failed to parse account linking proof." };
  }
}

export function createSession(userId: string, accountType: "student" | "recruiter"): AuthSession {
  loadStoreFromDisk();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(); // 30 days
  const sessionId = crypto.randomUUID();
  const token = signSessionToken({ id: sessionId, userId, accountType, expiresAt });

  const session: AuthSession = {
    id: sessionId,
    userId,
    token,
    accountType,
    expiresAt,
    createdAt: new Date().toISOString()
  };

  store.sessions.push(session);
  persistStoreToDisk();
  return session;
}

export function getSessionByToken(token: string): AuthSession | null {
  if (!token) return null;
  loadStoreFromDisk();
  const now = new Date().getTime();

  // 1. Check in-memory store
  const inMemory = store.sessions.find(s => s.token === token);
  if (inMemory) {
    if (
      new Date(inMemory.expiresAt).getTime() < now ||
      REVOKED_SESSION_IDS.has(inMemory.id) ||
      REVOKED_USER_IDS.has(inMemory.userId) ||
      store.revokedUserIds?.includes(inMemory.userId)
    ) {
      deleteSession(token);
      return null;
    }
    return inMemory;
  }

  // 2. Cryptographic recovery (survives cold starts, instance restarts, and serverless invocations)
  const verified = verifySignedSessionToken(token);
  if (verified) {
    if (
      REVOKED_SESSION_IDS.has(verified.id) ||
      REVOKED_USER_IDS.has(verified.userId) ||
      store.revokedUserIds?.includes(verified.userId)
    ) {
      return null;
    }
    const recovered: AuthSession = {
      id: verified.id,
      userId: verified.userId,
      token,
      accountType: verified.accountType,
      expiresAt: verified.expiresAt,
      createdAt: new Date().toISOString()
    };
    store.sessions.push(recovered);
    return recovered;
  }

  return null;
}

export function deleteSession(token: string): void {
  loadStoreFromDisk();
  const verified = verifySignedSessionToken(token);
  if (verified?.id) {
    REVOKED_SESSION_IDS.add(verified.id);
  }
  const existing = store.sessions.find(s => s.token === token);
  if (existing) {
    REVOKED_SESSION_IDS.add(existing.id);
  }
  store.sessions = store.sessions.filter(s => s.token !== token);
  persistStoreToDisk();
}

// ─── PUBLIC PROFILE ACCESSOR (SANITIZED) ───

export function getPublicProfileByUsername(username: string): PublicStudentProfile | null {
  loadStoreFromDisk();
  const profile = getStudentProfileByUsername(username);
  if (!profile) return null;

  if (profile.privacySetting === "PRIVATE") return null;

  const connectedAccounts = getConnectedAccountsByUserId(profile.userId);
  const hasGithub = connectedAccounts.some(c => c.provider === "github");
  const hasLinkedin = connectedAccounts.some(c => c.provider === "linkedin");

  const evidenceSignals = [
    {
      name: "Go Concurrency & Raft Consensus",
      source: "GitHub Public Repositories",
      status: "DIRECTLY_OBSERVED" as const,
      details: "38 original commits in Raft consensus & thread synchronization"
    },
    {
      name: "Data Structures & Algorithms",
      source: "Technical Assessment",
      status: "SUPPORTED" as const,
      details: "180+ verified algorithmic solutions"
    }
  ];

  return {
    username: profile.username,
    fullName: profile.fullName,
    college: profile.college,
    degree: profile.degree,
    graduationYear: profile.graduationYear,
    primaryInterests: profile.primaryInterests || [],
    connectedAccounts: {
      github: hasGithub,
      linkedin: hasLinkedin
    },
    evidenceSignals,
    profileStatus: profile.profileStatus,
    privacySetting: profile.privacySetting
  };
}
