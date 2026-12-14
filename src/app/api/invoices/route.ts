import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, writeAuditLog, type InvoiceRow } from "@/lib/db";
import { getClientIp, requireRoles } from "@/lib/auth";

const patchInvoiceSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["PAID", "PENDING", "OVERDUE"]),
});

export async function GET(req: NextRequest) {
  const guard = await requireRoles(req, ["ADMIN", "MANAGER", "MEMBER"], "invoices:list");
  if (guard.error) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const db = getDb();
  const invoices = db
    .prepare("SELECT * FROM invoices ORDER BY created_at DESC")
    .all() as unknown as InvoiceRow[];
  return NextResponse.json({ invoices });
}

export async function PATCH(req: NextRequest) {
  const guard = await requireRoles(req, ["ADMIN", "MANAGER"], "invoices:update");
  if (guard.error || !guard.user) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = patchInvoiceSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid invoice update." }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM invoices WHERE id = ?")
    .get(parsed.data.id) as unknown as InvoiceRow | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }

  db.prepare("UPDATE invoices SET status = ? WHERE id = ?").run(
    parsed.data.status,
    parsed.data.id
  );

  writeAuditLog({
    actorEmail: guard.user.email,
    actorRole: guard.user.role,
    action: "INVOICE_STATUS_CHANGED",
    resource: `invoice:${existing.invoice_number}`,
    severity: "INFO",
    ipAddress: getClientIp(req),
    details: `Marked ${existing.invoice_number} (${existing.client_name}) as ${parsed.data.status}.`,
  });

  return NextResponse.json({ ok: true });
}
