import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";

export type Role = "ADMIN" | "MANAGER" | "MEMBER";
export type Severity = "INFO" | "WARN" | "HIGH";

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  workspace: string;
  created_at: string;
}

export interface ProjectRow {
  id: string;
  name: string;
  client_name: string;
  status: "ACTIVE" | "IN_REVIEW" | "COMPLETED" | "ON_HOLD";
  budget_usd: number;
  owner_email: string;
  updated_at: string;
}

export interface InvoiceRow {
  id: string;
  invoice_number: string;
  client_name: string;
  amount_usd: number;
  status: "PAID" | "PENDING" | "OVERDUE";
  due_date: string;
  created_at: string;
}

export interface AuditLogRow {
  id: string;
  actor_email: string;
  actor_role: string;
  action: string;
  resource: string;
  severity: Severity;
  ip_address: string;
  details: string;
  created_at: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

let dbInstance: DatabaseSync | null = null;

function resolveDbPath(): string {
  const localDir = path.join(process.cwd(), "data");
  try {
    fs.mkdirSync(localDir, { recursive: true });
    return path.join(localDir, "sentinelgate.db");
  } catch {
    return "/tmp/sentinelgate.db";
  }
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dbPath = resolveDbPath();
  const db = new DatabaseSync(dbPath);

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('ADMIN', 'MANAGER', 'MEMBER')),
      workspace TEXT NOT NULL DEFAULT 'Acme Security Corp',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      client_name TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'IN_REVIEW', 'COMPLETED', 'ON_HOLD')),
      budget_usd INTEGER NOT NULL,
      owner_email TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      invoice_number TEXT NOT NULL UNIQUE,
      client_name TEXT NOT NULL,
      amount_usd INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('PAID', 'PENDING', 'OVERDUE')),
      due_date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      resource TEXT NOT NULL,
      severity TEXT NOT NULL CHECK (severity IN ('INFO', 'WARN', 'HIGH')),
      ip_address TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const countRow = db
    .prepare("SELECT COUNT(*) as count FROM users")
    .get() as { count: number };

  if (countRow.count === 0) {
    seedDatabase(db);
  }

  dbInstance = db;
  return db;
}

function seedDatabase(db: DatabaseSync) {
  const now = new Date().toISOString();

  const insertUser = db.prepare(
    "INSERT INTO users (id, name, email, password_hash, role, workspace, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  );
  insertUser.run(
    "usr_admin_01",
    "Eric Admin",
    "admin@sentinelgate.app",
    hashPassword("Admin123!"),
    "ADMIN",
    "SentinelGate HQ",
    now
  );
  insertUser.run(
    "usr_mgr_02",
    "Maya Manager",
    "manager@sentinelgate.app",
    hashPassword("Manager123!"),
    "MANAGER",
    "SentinelGate HQ",
    now
  );
  insertUser.run(
    "usr_mem_03",
    "Alex Member",
    "member@sentinelgate.app",
    hashPassword("Member123!"),
    "MEMBER",
    "SentinelGate HQ",
    now
  );

  const insertProject = db.prepare(
    "INSERT INTO projects (id, name, client_name, status, budget_usd, owner_email, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  );
  insertProject.run(
    "prj_01",
    "Zero-Trust Customer Portal",
    "FinEdge Capital",
    "ACTIVE",
    18500,
    "admin@sentinelgate.app",
    now
  );
  insertProject.run(
    "prj_02",
    "HIPAA-Ready Telehealth API",
    "CarePulse Health",
    "IN_REVIEW",
    24000,
    "manager@sentinelgate.app",
    now
  );
  insertProject.run(
    "prj_03",
    "Multi-Region Billing Dashboard",
    "CloudLedger SaaS",
    "COMPLETED",
    12000,
    "admin@sentinelgate.app",
    now
  );

  const insertInvoice = db.prepare(
    "INSERT INTO invoices (id, invoice_number, client_name, amount_usd, status, due_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  );
  insertInvoice.run(
    "inv_01",
    "INV-2026-014",
    "FinEdge Capital",
    9250,
    "PAID",
    "2026-12-01",
    now
  );
  insertInvoice.run(
    "inv_02",
    "INV-2026-015",
    "CarePulse Health",
    12000,
    "PENDING",
    "2026-12-28",
    now
  );
  insertInvoice.run(
    "inv_03",
    "INV-2026-016",
    "CloudLedger SaaS",
    4800,
    "OVERDUE",
    "2026-12-05",
    now
  );

  const insertAudit = db.prepare(
    "INSERT INTO audit_logs (id, actor_email, actor_role, action, resource, severity, ip_address, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  insertAudit.run(
    "aud_01",
    "admin@sentinelgate.app",
    "ADMIN",
    "WORKSPACE_INITIALIZED",
    "workspace:sentinelgate-hq",
    "INFO",
    "127.0.0.1",
    "Initialized RBAC policies and immutable audit logging.",
    now
  );
  insertAudit.run(
    "aud_02",
    "manager@sentinelgate.app",
    "MANAGER",
    "PROJECT_UPDATED",
    "project:prj_02",
    "INFO",
    "10.0.14.22",
    "Moved HIPAA-Ready Telehealth API to IN_REVIEW.",
    now
  );
  insertAudit.run(
    "aud_03",
    "member@sentinelgate.app",
    "MEMBER",
    "RBAC_ACCESS_DENIED",
    "team:role_update",
    "HIGH",
    "10.0.14.89",
    "Blocked unauthorized attempt to modify team roles (requires ADMIN).",
    now
  );
}

export function writeAuditLog(entry: {
  actorEmail: string;
  actorRole: string;
  action: string;
  resource: string;
  severity: Severity;
  ipAddress: string;
  details: string;
}) {
  const db = getDb();
  const id = `aud_${crypto.randomBytes(6).toString("hex")}`;
  db.prepare(
    "INSERT INTO audit_logs (id, actor_email, actor_role, action, resource, severity, ip_address, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    id,
    entry.actorEmail,
    entry.actorRole,
    entry.action,
    entry.resource,
    entry.severity,
    entry.ipAddress,
    entry.details,
    new Date().toISOString()
  );
}
