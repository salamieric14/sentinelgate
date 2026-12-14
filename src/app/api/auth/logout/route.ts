import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, getClientIp, getSessionUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/db";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (user) {
    writeAuditLog({
      actorEmail: user.email,
      actorRole: user.role,
      action: "AUTH_LOGOUT",
      resource: "auth:session",
      severity: "INFO",
      ipAddress: getClientIp(req),
      details: "Session terminated and HttpOnly cookie cleared.",
    });
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
