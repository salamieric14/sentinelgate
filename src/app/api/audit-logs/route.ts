import { NextRequest, NextResponse } from "next/server";
import { getDb, type AuditLogRow } from "@/lib/db";
import { requireRoles } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const guard = await requireRoles(
    req,
    ["ADMIN", "MANAGER", "MEMBER"],
    "audit_logs:read"
  );
  if (guard.error) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const severity = req.nextUrl.searchParams.get("severity");
  const db = getDb();

  let logs: AuditLogRow[];
  if (severity && ["INFO", "WARN", "HIGH"].includes(severity)) {
    logs = db
      .prepare(
        "SELECT * FROM audit_logs WHERE severity = ? ORDER BY created_at DESC LIMIT 50"
      )
      .all(severity) as unknown as AuditLogRow[];
  } else {
    logs = db
      .prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 50")
      .all() as unknown as AuditLogRow[];
  }

  return NextResponse.json({ logs });
}
