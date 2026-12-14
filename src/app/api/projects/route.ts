import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, writeAuditLog, type ProjectRow } from "@/lib/db";
import { getClientIp, requireRoles } from "@/lib/auth";

const createProjectSchema = z.object({
  name: z.string().min(3).max(80),
  clientName: z.string().min(2).max(80),
  budgetUsd: z.number().int().min(100).max(5000000),
  status: z
    .enum(["ACTIVE", "IN_REVIEW", "COMPLETED", "ON_HOLD"])
    .default("ACTIVE"),
});

const patchProjectSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["ACTIVE", "IN_REVIEW", "COMPLETED", "ON_HOLD"]),
});

export async function GET(req: NextRequest) {
  const guard = await requireRoles(req, ["ADMIN", "MANAGER", "MEMBER"], "projects:list");
  if (guard.error) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const db = getDb();
  const projects = db
    .prepare("SELECT * FROM projects ORDER BY updated_at DESC")
    .all() as unknown as ProjectRow[];
  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const guard = await requireRoles(req, ["ADMIN", "MANAGER"], "projects:create");
  if (guard.error || !guard.user) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = createProjectSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid project payload.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const db = getDb();
  const id = `prj_${crypto.randomBytes(4).toString("hex")}`;
  const now = new Date().toISOString();

  db.prepare(
    "INSERT INTO projects (id, name, client_name, status, budget_usd, owner_email, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(
    id,
    parsed.data.name.trim(),
    parsed.data.clientName.trim(),
    parsed.data.status,
    parsed.data.budgetUsd,
    guard.user.email,
    now
  );

  writeAuditLog({
    actorEmail: guard.user.email,
    actorRole: guard.user.role,
    action: "PROJECT_CREATED",
    resource: `project:${id}`,
    severity: "INFO",
    ipAddress: getClientIp(req),
    details: `Created project "${parsed.data.name}" for ${parsed.data.clientName} ($${parsed.data.budgetUsd.toLocaleString()}).`,
  });

  const project = db
    .prepare("SELECT * FROM projects WHERE id = ?")
    .get(id) as unknown as ProjectRow;
  return NextResponse.json({ project }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const guard = await requireRoles(req, ["ADMIN", "MANAGER"], "projects:update");
  if (guard.error || !guard.user) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = patchProjectSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid status update payload." },
      { status: 400 }
    );
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM projects WHERE id = ?")
    .get(parsed.data.id) as unknown as ProjectRow | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  db.prepare("UPDATE projects SET status = ?, updated_at = ? WHERE id = ?").run(
    parsed.data.status,
    new Date().toISOString(),
    parsed.data.id
  );

  writeAuditLog({
    actorEmail: guard.user.email,
    actorRole: guard.user.role,
    action: "PROJECT_STATUS_CHANGED",
    resource: `project:${parsed.data.id}`,
    severity: "INFO",
    ipAddress: getClientIp(req),
    details: `Changed "${existing.name}" from ${existing.status} to ${parsed.data.status}.`,
  });

  return NextResponse.json({ ok: true });
}
