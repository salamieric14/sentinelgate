import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, verifyPassword, writeAuditLog, type UserRow } from "@/lib/db";
import { getClientIp, setSessionCookie } from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter a valid email and password (min 6 characters)." },
        { status: 400 }
      );
    }

    const db = getDb();
    const email = parsed.data.email.toLowerCase().trim();
    const user = db
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(email) as UserRow | undefined;

    if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
      writeAuditLog({
        actorEmail: email,
        actorRole: "UNKNOWN",
        action: "AUTH_LOGIN_FAILED",
        resource: "auth:session",
        severity: "WARN",
        ipAddress: getClientIp(req),
        details: "Invalid credentials supplied during sign-in attempt.",
      });
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    await setSessionCookie(user);

    writeAuditLog({
      actorEmail: user.email,
      actorRole: user.role,
      action: "AUTH_LOGIN_SUCCESS",
      resource: "auth:session",
      severity: "INFO",
      ipAddress: getClientIp(req),
      details: `Authenticated via signed HttpOnly session cookie as ${user.role}.`,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        workspace: user.workspace,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process sign-in request." },
      { status: 500 }
    );
  }
}
