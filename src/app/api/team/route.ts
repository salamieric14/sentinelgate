import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, writeAuditLog, type UserRow } from "@/lib/db";
import { getClientIp, requireRoles } from "@/lib/auth";

const roleSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(["ADMIN", "MANAGER", "MEMBER"]),
});

export async function GET(req: NextRequest) {
  const guard = await requireRoles(req, ["ADMIN", "MANAGER", "MEMBER"], "team:list");
  if (guard.error) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const db = getDb();
  const members = db
    .prepare(
      "SELECT id, name, email, role, workspace, created_at FROM users ORDER BY created_at ASC"
    )
    .all() as unknown as Omit<UserRow, "password_hash">[];
  return NextResponse.json({ members });
}

export async function PATCH(req: NextRequest) {
  const guard = await requireRoles(req, ["ADMIN"], "team:role_update");
  if (guard.error || !guard.user) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = roleSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid role update." }, { status: 400 });
  }

  const db = getDb();
  const target = db
    .prepare("SELECT id, email, role FROM users WHERE id = ?")
    .get(parsed.data.userId) as
    | { id: string; email: string; role: string }
    | undefined;

  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  db.prepare("UPDATE users SET role = ? WHERE id = ?").run(
    parsed.data.role,
    parsed.data.userId
  );

  writeAuditLog({
    actorEmail: guard.user.email,
    actorRole: guard.user.role,
    action: "TEAM_ROLE_UPDATED",
    resource: `user:${target.email}`,
    severity: "WARN",
    ipAddress: getClientIp(req),
    details: `Updated ${target.email} role from ${target.role} to ${parsed.data.role}.`,
  });

  return NextResponse.json({ ok: true });
}
