"use client";

import { useState, useEffect, useCallback, type FormEvent } from "react";
import {
  ShieldCheck,
  Lock,
  FolderKanban,
  Receipt,
  Users,
  Activity,
  LogOut,
  Plus,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";

type Role = "ADMIN" | "MANAGER" | "MEMBER";
type Severity = "INFO" | "WARN" | "HIGH";

interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  workspace: string;
}

interface Project {
  id: string;
  name: string;
  client_name: string;
  status: "ACTIVE" | "IN_REVIEW" | "COMPLETED" | "ON_HOLD";
  budget_usd: number;
  owner_email: string;
  updated_at: string;
}

interface Invoice {
  id: string;
  invoice_number: string;
  client_name: string;
  amount_usd: number;
  status: "PAID" | "PENDING" | "OVERDUE";
  due_date: string;
}

interface AuditLog {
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

const DEMO_ACCOUNTS = [
  {
    role: "ADMIN" as Role,
    email: "admin@sentinelgate.app",
    pass: "Admin123!",
    desc: "Full access: projects, invoices, team roles & audit logs",
  },
  {
    role: "MANAGER" as Role,
    email: "manager@sentinelgate.app",
    pass: "Manager123!",
    desc: "Can manage projects & invoices; blocked from team role changes",
  },
  {
    role: "MEMBER" as Role,
    email: "member@sentinelgate.app",
    pass: "Member123!",
    desc: "Read-only access; mutations trigger 403 + HIGH audit alert",
  },
];

export function PortalApp() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"projects" | "invoices" | "team" | "audit">(
    "projects"
  );

  // Auth form
  const [email, setEmail] = useState("admin@sentinelgate.app");
  const [password, setPassword] = useState("Admin123!");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  // Workspace data
  const [projects, setProjects] = useState<Project[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [members, setMembers] = useState<User[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [severityFilter, setSeverityFilter] = useState<"ALL" | Severity>("ALL");
  const [banner, setBanner] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  // New project form
  const [newName, setNewName] = useState("");
  const [newClient, setNewClient] = useState("");
  const [newBudget, setNewBudget] = useState("8500");

  const loadWorkspace = useCallback(async () => {
    const [pRes, iRes, tRes, aRes] = await Promise.all([
      fetch("/api/projects"),
      fetch("/api/invoices"),
      fetch("/api/team"),
      fetch(
        severityFilter === "ALL"
          ? "/api/audit-logs"
          : `/api/audit-logs?severity=${severityFilter}`
      ),
    ]);
    if (pRes.ok) setProjects((await pRes.json()).projects);
    if (iRes.ok) setInvoices((await iRes.json()).invoices);
    if (tRes.ok) setMembers((await tRes.json()).members);
    if (aRes.ok) setLogs((await aRes.json()).logs);
  }, [severityFilter]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (user) {
      loadWorkspace();
    }
  }, [user, loadWorkspace]);

  async function signIn(loginEmail: string, loginPass: string) {
    setAuthError("");
    setAuthBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPass }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Sign-in failed.");
        return;
      }
      setUser(data.user);
      setBanner({
        type: "ok",
        text: `Signed in as ${data.user.name} (${data.user.role}). Signed HttpOnly session active.`,
      });
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    await signIn(email, password);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setBanner(null);
  }

  async function handleCreateProject(e: FormEvent) {
    e.preventDefault();
    setBanner(null);
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        clientName: newClient,
        budgetUsd: Number(newBudget),
        status: "ACTIVE",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: "error", text: data.error });
      await loadWorkspace();
      return;
    }
    setNewName("");
    setNewClient("");
    setNewBudget("8500");
    setBanner({
      type: "ok",
      text: `Project "${data.project.name}" created and recorded in Audit Trail.`,
    });
    await loadWorkspace();
  }

  async function handleProjectStatus(
    id: string,
    status: Project["status"]
  ) {
    setBanner(null);
    const res = await fetch("/api/projects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: "error", text: data.error });
      await loadWorkspace();
      return;
    }
    setBanner({ type: "ok", text: `Project status updated to ${status}.` });
    await loadWorkspace();
  }

  async function handleInvoiceStatus(
    id: string,
    status: Invoice["status"]
  ) {
    setBanner(null);
    const res = await fetch("/api/invoices", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: "error", text: data.error });
      await loadWorkspace();
      return;
    }
    setBanner({ type: "ok", text: `Invoice marked ${status} and audited.` });
    await loadWorkspace();
  }

  async function handleRoleChange(userId: string, role: Role) {
    setBanner(null);
    const res = await fetch("/api/team", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: "error", text: data.error });
      await loadWorkspace();
      return;
    }
    setBanner({
      type: "ok",
      text: `Role updated to ${role}. Security warning logged.`,
    });
    await loadWorkspace();
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-[#6e6e73]">
        Loading SentinelGate...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-12">
        <div className="w-full max-w-4xl overflow-hidden rounded-[28px] border border-black/[0.08] bg-white shadow-[0_20px_50px_-20px_rgba(0,0,0,0.12)]">
          <div className="grid md:grid-cols-5">
            <div className="bg-[#1d1d1f] p-8 text-white md:col-span-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                RBAC + Audit Trail
              </div>
              <h1 className="mt-5 text-2xl font-semibold tracking-tight">
                SentinelGate
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#a1a1a6]">
                Multi-tenant SaaS client portal demonstrating real server-side
                Role-Based Access Control, scrypt password hashing, HMAC-signed
                HttpOnly sessions, and immutable security audit logs.
              </p>

              <div className="mt-6 space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868b]">
                  Quick-Test Demo Roles
                </p>
                {DEMO_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.role}
                    type="button"
                    disabled={authBusy}
                    onClick={() => signIn(acct.email, acct.pass)}
                    className="w-full rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-left transition-colors hover:bg-white/[0.12]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">
                        Sign in as {acct.role}
                      </span>
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                        1-click
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#a1a1a6]">
                      {acct.desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="p-8 md:col-span-3">
              <h2 className="text-xl font-semibold text-[#1d1d1f]">
                Workspace Sign In
              </h2>
              <p className="mt-1 text-sm text-[#6e6e73]">
                Use any demo role on the left or sign in with credentials below.
              </p>

              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#424245]">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-black/[0.1] bg-[#f5f5f7] px-4 py-3 text-sm focus:border-[#0071e3] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#424245]">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-black/[0.1] bg-[#f5f5f7] px-4 py-3 text-sm focus:border-[#0071e3] focus:bg-white focus:outline-none"
                  />
                </div>

                {authError && (
                  <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full rounded-full bg-[#0071e3] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0077ed] disabled:opacity-60"
                >
                  {authBusy ? "Authenticating..." : "Sign In Securely"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const totalBudget = projects.reduce((sum, p) => sum + p.budget_usd, 0);
  const highAlerts = logs.filter((l) => l.severity === "HIGH").length;
  const openInvoices = invoices.filter((i) => i.status !== "PAID").length;

  return (
    <div className="min-h-screen bg-[#f5f5f7]">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-black/[0.07] bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1d1d1f] text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            </span>
            <div>
              <span className="block text-sm font-semibold text-[#1d1d1f]">
                SentinelGate
              </span>
              <span className="block text-[11px] text-[#6e6e73]">
                {user.workspace}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <span className="block text-xs font-semibold text-[#1d1d1f]">
                {user.name}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
                <Lock className="h-2.5 w-2.5" />
                {user.role}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] bg-white px-3.5 py-2 text-xs font-semibold text-[#1d1d1f] hover:bg-[#f5f5f7]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Switch Role
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Feedback banner */}
        {banner && (
          <div
            className={`mb-6 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium ${
              banner.type === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === "error" ? (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs underline opacity-75 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* KPI cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-sm">
            <span className="text-xs font-medium text-[#6e6e73]">
              Active Portfolio Value
            </span>
            <p className="mt-2 text-2xl font-semibold text-[#1d1d1f]">
              ${totalBudget.toLocaleString()}
            </p>
            <span className="text-xs text-emerald-700">
              {projects.length} tracked engagements
            </span>
          </div>
          <div className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-sm">
            <span className="text-xs font-medium text-[#6e6e73]">
              Open Invoices
            </span>
            <p className="mt-2 text-2xl font-semibold text-[#1d1d1f]">
              {openInvoices}
            </p>
            <span className="text-xs text-[#6e6e73]">
              {invoices.length} total invoices
            </span>
          </div>
          <div className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-sm">
            <span className="text-xs font-medium text-[#6e6e73]">
              Current RBAC Role
            </span>
            <p className="mt-2 font-mono text-2xl font-semibold text-[#0071e3]">
              {user.role}
            </p>
            <span className="text-xs text-[#6e6e73]">
              Server-enforced permissions
            </span>
          </div>
          <div className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-sm">
            <span className="text-xs font-medium text-[#6e6e73]">
              High-Severity Security Events
            </span>
            <p className="mt-2 text-2xl font-semibold text-red-600">
              {highAlerts}
            </p>
            <span className="text-xs text-[#6e6e73]">
              {logs.length} total audit entries
            </span>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-full bg-[#e8e8ed] p-1">
            {[
              { id: "projects", label: "Projects", icon: FolderKanban },
              { id: "invoices", label: "Invoices", icon: Receipt },
              { id: "team", label: "Team & RBAC", icon: Users },
              { id: "audit", label: "Security Audit Trail", icon: Activity },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                    active
                      ? "bg-white text-[#1d1d1f] shadow-sm"
                      : "text-[#6e6e73] hover:text-[#1d1d1f]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={loadWorkspace}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3.5 py-2 text-xs font-medium text-[#424245] hover:bg-[#fbfbfd]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>

        {/* Projects Tab */}
        {tab === "projects" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <div className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-sm lg:col-span-2">
              <h2 className="text-base font-semibold text-[#1d1d1f]">
                Client Projects
              </h2>
              <div className="mt-4 space-y-3">
                {projects.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.06] bg-[#fafafb] p-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1d1d1f]">
                        {p.name}
                      </p>
                      <p className="text-xs text-[#6e6e73]">
                        {p.client_name} · ${p.budget_usd.toLocaleString()}
                      </p>
                    </div>
                    <select
                      aria-label={`Status for ${p.name}`}
                      value={p.status}
                      onChange={(e) =>
                        handleProjectStatus(
                          p.id,
                          e.target.value as Project["status"]
                        )
                      }
                      className="rounded-full border border-black/[0.1] bg-white px-3 py-1.5 text-xs font-semibold text-[#1d1d1f]"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="IN_REVIEW">IN_REVIEW</option>
                      <option value="COMPLETED">COMPLETED</option>
                      <option value="ON_HOLD">ON_HOLD</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <Plus className="h-4 w-4 text-[#0071e3]" />
                <h2 className="text-base font-semibold text-[#1d1d1f]">
                  New Project
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#6e6e73]">
                Requires ADMIN or MANAGER role. Try as MEMBER to test live RBAC
                blocking.
              </p>
              <form onSubmit={handleCreateProject} className="mt-4 space-y-3">
                <input
                  required
                  placeholder="Project name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-2xl border border-black/[0.1] bg-[#f5f5f7] px-3.5 py-2.5 text-sm"
                />
                <input
                  required
                  placeholder="Client company"
                  value={newClient}
                  onChange={(e) => setNewClient(e.target.value)}
                  className="w-full rounded-2xl border border-black/[0.1] bg-[#f5f5f7] px-3.5 py-2.5 text-sm"
                />
                <input
                  required
                  type="number"
                  min={100}
                  placeholder="Budget (USD)"
                  value={newBudget}
                  onChange={(e) => setNewBudget(e.target.value)}
                  className="w-full rounded-2xl border border-black/[0.1] bg-[#f5f5f7] px-3.5 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  className="w-full rounded-full bg-[#0071e3] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0077ed]"
                >
                  Create Project
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Invoices Tab */}
        {tab === "invoices" && (
          <div className="mt-6 rounded-3xl border border-black/[0.06] bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-[#1d1d1f]">
              Client Invoices
            </h2>
            <div className="mt-4 space-y-3">
              {invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.06] bg-[#fafafb] p-4"
                >
                  <div>
                    <p className="font-mono text-sm font-semibold text-[#1d1d1f]">
                      {inv.invoice_number} · ${inv.amount_usd.toLocaleString()}
                    </p>
                    <p className="text-xs text-[#6e6e73]">
                      {inv.client_name} · Due {inv.due_date}
                    </p>
                  </div>
                  <select
                    aria-label={`Invoice status for ${inv.invoice_number}`}
                    value={inv.status}
                    onChange={(e) =>
                      handleInvoiceStatus(
                        inv.id,
                        e.target.value as Invoice["status"]
                      )
                    }
                    className="rounded-full border border-black/[0.1] bg-white px-3 py-1.5 text-xs font-semibold text-[#1d1d1f]"
                  >
                    <option value="PAID">PAID</option>
                    <option value="PENDING">PENDING</option>
                    <option value="OVERDUE">OVERDUE</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Team Tab */}
        {tab === "team" && (
          <div className="mt-6 rounded-3xl border border-black/[0.06] bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-[#1d1d1f]">
              Workspace Team &amp; RBAC Policies
            </h2>
            <p className="mt-1 text-xs text-[#6e6e73]">
              Only ADMIN users may modify team roles. MANAGER or MEMBER attempts
              return HTTP 403 and log a HIGH-severity security alert.
            </p>
            <div className="mt-4 space-y-3">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.06] bg-[#fafafb] p-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#1d1d1f]">
                      {m.name}
                    </p>
                    <p className="font-mono text-xs text-[#6e6e73]">
                      {m.email}
                    </p>
                  </div>
                  <select
                    aria-label={`Role for ${m.email}`}
                    value={m.role}
                    onChange={(e) =>
                      handleRoleChange(m.id, e.target.value as Role)
                    }
                    className="rounded-full border border-black/[0.1] bg-white px-3 py-1.5 font-mono text-xs font-semibold text-[#1d1d1f]"
                  >
                    <option value="ADMIN">ADMIN</option>
                    <option value="MANAGER">MANAGER</option>
                    <option value="MEMBER">MEMBER</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Security Audit Trail Tab */}
        {tab === "audit" && (
          <div className="mt-6 rounded-3xl border border-black/[0.06] bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#1d1d1f]">
                  Immutable Security Audit Trail
                </h2>
                <p className="text-xs text-[#6e6e73]">
                  Every authentication event, mutation, and RBAC denial is
                  logged server-side.
                </p>
              </div>
              <div className="inline-flex rounded-full bg-[#e8e8ed] p-1">
                {(["ALL", "INFO", "WARN", "HIGH"] as const).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverityFilter(sev)}
                    className={`rounded-full px-3 py-1 font-mono text-[11px] font-semibold ${
                      severityFilter === sev
                        ? "bg-white text-[#1d1d1f] shadow-sm"
                        : "text-[#6e6e73]"
                    }`}
                  >
                    {sev}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-2xl border border-black/[0.06] bg-[#fafafb] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                          log.severity === "HIGH"
                            ? "bg-red-100 text-red-700"
                            : log.severity === "WARN"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {log.severity}
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#1d1d1f]">
                        {log.action}
                      </span>
                      <span className="font-mono text-[11px] text-[#6e6e73]">
                        ({log.resource})
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[#86868b]">
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#424245]">{log.details}</p>
                  <p className="mt-1 font-mono text-[11px] text-[#86868b]">
                    Actor: {log.actor_email} [{log.actor_role}] · IP:{" "}
                    {log.ip_address}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
