import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { getDb, writeAuditLog, type Role, type UserRow } from "@/lib/db";

const COOKIE_NAME = "sg_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    "sentinelgate-dev-secret-change-in-production-32bytes"
  );
}

export interface SessionPayload {
  userId: string;
  email: string;
  role: Role;
  exp: number;
}

export function signSession(payload: Omit<SessionPayload, "exp">): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySession(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function setSessionCookie(user: UserRow) {
  const token = signSession({
    userId: user.id,
    email: user.email,
    role: user.role,
  });
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<Omit<UserRow, "password_hash"> | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = verifySession(token);
  if (!payload) return null;

  const db = getDb();
  const row = db
    .prepare(
      "SELECT id, name, email, role, workspace, created_at FROM users WHERE id = ?"
    )
    .get(payload.userId) as Omit<UserRow, "password_hash"> | undefined;

  return row ?? null;
}

export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "127.0.0.1"
  );
}

export async function requireRoles(
  req: NextRequest,
  allowedRoles: Role[],
  resource: string
) {
  const user = await getSessionUser();
  if (!user) {
    return {
      error: "Authentication required",
      status: 401 as const,
      user: null,
    };
  }

  if (!allowedRoles.includes(user.role)) {
    writeAuditLog({
      actorEmail: user.email,
      actorRole: user.role,
      action: "RBAC_ACCESS_DENIED",
      resource,
      severity: "HIGH",
      ipAddress: getClientIp(req),
      details: `Blocked ${req.method} on ${resource}. Required role: ${allowedRoles.join(" or ")}.`,
    });
    return {
      error: `Forbidden: requires ${allowedRoles.join(" or ")} role. This attempt has been logged.`,
      status: 403 as const,
      user: null,
    };
  }

  return { error: null, status: 200 as const, user };
}
