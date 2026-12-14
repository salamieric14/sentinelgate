"use client";

import { useState, useEffect, useCallback, type FormEvent } from "react";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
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
  Sun,
  Moon,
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

const APPLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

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

function ThemeToggle({
  dark,
  onToggle,
}: {
  dark: boolean;
  onToggle: () => void;
}) {
  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.94 }}
      onClick={onToggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="relative inline-flex h-9 items-center gap-1.5 rounded-full border border-black/[0.1] bg-white/85 px-3 text-xs font-semibold text-[#1d1d1f] shadow-sm backdrop-blur-md transition-colors hover:bg-white dark:border-white/[0.12] dark:bg-white/[0.08] dark:text-white dark:hover:bg-white/[0.14]"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={dark ? "sun" : "moon"}
          initial={{ opacity: 0, rotate: -60, scale: 0.6 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={{ opacity: 0, rotate: 60, scale: 0.6 }}
          transition={{ duration: 0.22, ease: APPLE_EASE }}
          className="inline-flex items-center gap-1.5"
        >
          {dark ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-400" />
              <span>Light</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-[#0071e3]" />
              <span>Dark</span>
            </>
          )}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

export function PortalApp() {
  const [dark, setDark] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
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

  // Sync theme with localStorage & html.dark class
  useEffect(() => {
    const saved = window.localStorage.getItem("sg-theme");
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches;
    const initialDark = saved ? saved === "dark" : prefersDark;
    setDark(initialDark);
    document.documentElement.classList.toggle("dark", initialDark);
  }, []);

  function toggleTheme() {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      window.localStorage.setItem("sg-theme", next ? "dark" : "light");
      return next;
    });
  }

  const loadWorkspace = useCallback(async () => {
    setRefreshing(true);
    try {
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
    } finally {
      setTimeout(() => setRefreshing(false), 300);
    }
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

  async function handleProjectStatus(id: string, status: Project["status"]) {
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

  async function handleInvoiceStatus(id: string, status: Invoice["status"]) {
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
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f7] text-sm text-[#6e6e73] transition-colors duration-300 dark:bg-[#0b0d12] dark:text-[#a1a1a6]">
        <motion.div
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="flex items-center gap-2 font-medium"
        >
          <ShieldCheck className="h-5 w-5 text-emerald-500" />
          Loading SentinelGate...
        </motion.div>
      </div>
    );
  }

  if (!user) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f5f5f7] px-4 py-12 transition-colors duration-300 dark:bg-[#0b0d12]">
          <div
            aria-hidden="true"
            className="animate-glow pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-[#0071e3]/20 via-emerald-400/15 to-indigo-500/20 blur-3xl"
          />

          <div className="absolute right-5 top-5 z-20">
            <ThemeToggle dark={dark} onToggle={toggleTheme} />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, ease: APPLE_EASE }}
            className="relative z-10 w-full max-w-4xl overflow-hidden rounded-[30px] border border-black/[0.08] bg-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.16)] transition-colors duration-300 dark:border-white/[0.1] dark:bg-[#141720]"
          >
            <div className="grid md:grid-cols-5">
              <div className="relative overflow-hidden bg-[#1d1d1f] p-8 text-white md:col-span-2 dark:bg-[#0f1118]">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1 text-xs font-medium text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  RBAC + Audit Trail
                </div>
                <h1 className="mt-5 text-2xl font-semibold tracking-tight">
                  SentinelGate
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#a1a1a6]">
                  Multi-tenant SaaS client portal with server-side RBAC, scrypt
                  password hashing, signed HttpOnly sessions, and live security
                  audit logs.
                </p>

                <div className="mt-6 space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868b]">
                    Quick-Test Demo Roles
                  </p>
                  {DEMO_ACCOUNTS.map((acct, idx) => (
                    <motion.button
                      key={acct.role}
                      type="button"
                      disabled={authBusy}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        delay: 0.12 + idx * 0.07,
                        duration: 0.45,
                        ease: APPLE_EASE,
                      }}
                      whileHover={{ x: 4, scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => signIn(acct.email, acct.pass)}
                      className="w-full rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-left transition-colors hover:bg-white/[0.13]"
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
                    </motion.button>
                  ))}
                </div>
              </div>

              <div className="p-8 md:col-span-3">
                <h2 className="text-xl font-semibold text-[#1d1d1f] dark:text-white">
                  Workspace Sign In
                </h2>
                <p className="mt-1 text-sm text-[#6e6e73] dark:text-[#a1a1a6]">
                  Use any demo role on the left or sign in with credentials
                  below.
                </p>

                <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#424245] dark:text-[#d1d1d6]">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1.5 w-full rounded-2xl border border-black/[0.1] bg-[#f5f5f7] px-4 py-3 text-sm text-[#1d1d1f] transition-colors focus:border-[#0071e3] focus:bg-white focus:outline-none dark:border-white/[0.12] dark:bg-[#1c202c] dark:text-white dark:focus:bg-[#222736]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#424245] dark:text-[#d1d1d6]">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="mt-1.5 w-full rounded-2xl border border-black/[0.1] bg-[#f5f5f7] px-4 py-3 text-sm text-[#1d1d1f] transition-colors focus:border-[#0071e3] focus:bg-white focus:outline-none dark:border-white/[0.12] dark:bg-[#1c202c] dark:text-white dark:focus:bg-[#222736]"
                    />
                  </div>

                  <AnimatePresence>
                    {authError && (
                      <motion.div
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                      >
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        {authError}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <motion.button
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={authBusy}
                    className="w-full rounded-full bg-[#0071e3] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0077ed] disabled:opacity-60"
                  >
                    {authBusy ? "Authenticating..." : "Sign In Securely"}
                  </motion.button>
                </form>
              </div>
            </div>
          </motion.div>
        </div>
      </MotionConfig>
    );
  }

  const totalBudget = projects.reduce((sum, p) => sum + p.budget_usd, 0);
  const highAlerts = logs.filter((l) => l.severity === "HIGH").length;
  const openInvoices = invoices.filter((i) => i.status !== "PAID").length;

  const kpis = [
    {
      label: "Active Portfolio Value",
      value: `$${totalBudget.toLocaleString()}`,
      sub: `${projects.length} tracked engagements`,
      tone: "text-[#1d1d1f] dark:text-white",
      subTone: "text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Open Invoices",
      value: String(openInvoices),
      sub: `${invoices.length} total invoices`,
      tone: "text-[#1d1d1f] dark:text-white",
      subTone: "text-[#6e6e73] dark:text-[#a1a1a6]",
    },
    {
      label: "Current RBAC Role",
      value: user.role,
      sub: "Server-enforced permissions",
      tone: "font-mono text-[#0071e3] dark:text-[#409cff]",
      subTone: "text-[#6e6e73] dark:text-[#a1a1a6]",
    },
    {
      label: "High-Severity Security Events",
      value: String(highAlerts),
      sub: `${logs.length} total audit entries`,
      tone: "text-red-600 dark:text-red-400",
      subTone: "text-[#6e6e73] dark:text-[#a1a1a6]",
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f] transition-colors duration-300 dark:bg-[#0b0d12] dark:text-white">
        {/* Frosted Glass Header */}
        <header className="sticky top-0 z-40 border-b border-black/[0.07] bg-white/75 backdrop-blur-2xl transition-colors duration-300 dark:border-white/[0.08] dark:bg-[#11141d]/80">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-3">
              <motion.span
                whileHover={{ rotate: 8, scale: 1.06 }}
                transition={{ type: "spring", stiffness: 360, damping: 20 }}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1d1d1f] text-white shadow-sm dark:bg-white/10"
              >
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
              </motion.span>
              <div>
                <span className="block text-sm font-semibold text-[#1d1d1f] dark:text-white">
                  SentinelGate
                </span>
                <span className="block text-[11px] text-[#6e6e73] dark:text-[#a1a1a6]">
                  {user.workspace}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="hidden text-right sm:block">
                <span className="block text-xs font-semibold text-[#1d1d1f] dark:text-white">
                  {user.name}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                  <Lock className="h-2.5 w-2.5" />
                  {user.role}
                </span>
              </div>

              <ThemeToggle dark={dark} onToggle={toggleTheme} />

              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] bg-white px-3.5 py-2 text-xs font-semibold text-[#1d1d1f] transition-colors hover:bg-[#f5f5f7] dark:border-white/[0.12] dark:bg-white/[0.08] dark:text-white dark:hover:bg-white/[0.14]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Switch Role
              </motion.button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          {/* Animated Feedback Banner */}
          <AnimatePresence>
            {banner && (
              <motion.div
                key={banner.text}
                initial={{ opacity: 0, y: -12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.98 }}
                transition={{ duration: 0.28, ease: APPLE_EASE }}
                className={`mb-6 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-sm ${
                  banner.type === "error"
                    ? "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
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
              </motion.div>
            )}
          </AnimatePresence>

          {/* Animated KPI Bento Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpis.map((kpi, idx) => (
              <motion.div
                key={kpi.label}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: idx * 0.06,
                  duration: 0.45,
                  ease: APPLE_EASE,
                }}
                whileHover={{
                  y: -4,
                  transition: { type: "spring", stiffness: 360, damping: 24 },
                }}
                className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_-4px_rgba(0,0,0,0.06)] transition-colors duration-300 dark:border-white/[0.08] dark:bg-[#141720]"
              >
                <span className="text-xs font-medium text-[#6e6e73] dark:text-[#a1a1a6]">
                  {kpi.label}
                </span>
                <p className={`mt-2 text-2xl font-semibold ${kpi.tone}`}>
                  {kpi.value}
                </p>
                <span className={`text-xs ${kpi.subTone}`}>{kpi.sub}</span>
              </motion.div>
            ))}
          </div>

          {/* Native iOS Sliding Segmented Navigation */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <div className="relative inline-flex flex-wrap rounded-full bg-[#e8e8ed] p-1 dark:bg-[#1a1e2a]">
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
                    className={`relative z-10 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? "text-[#1d1d1f] dark:text-white"
                        : "text-[#6e6e73] hover:text-[#1d1d1f] dark:text-[#a1a1a6] dark:hover:text-white"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="sg-active-tab"
                        transition={{
                          type: "spring",
                          stiffness: 420,
                          damping: 32,
                        }}
                        className="absolute inset-0 -z-10 rounded-full bg-white shadow-sm dark:bg-[#2a3042]"
                      />
                    )}
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={loadWorkspace}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3.5 py-2 text-xs font-medium text-[#424245] shadow-sm transition-colors hover:bg-[#fbfbfd] dark:border-white/[0.1] dark:bg-[#141720] dark:text-[#d1d1d6] dark:hover:bg-[#1c202c]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-[#0071e3]" : ""}`}
              />
              Refresh
            </motion.button>
          </div>

          {/* Animated Tab Panels */}
          <AnimatePresence mode="wait">
            {tab === "projects" && (
              <motion.div
                key="tab-projects"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: APPLE_EASE }}
                className="mt-6 grid gap-6 lg:grid-cols-3"
              >
                <div className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-sm transition-colors duration-300 dark:border-white/[0.08] dark:bg-[#141720] lg:col-span-2">
                  <h2 className="text-base font-semibold text-[#1d1d1f] dark:text-white">
                    Client Projects
                  </h2>
                  <div className="mt-4 space-y-3">
                    {projects.map((p, idx) => (
                      <motion.div
                        key={p.id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          delay: idx * 0.04,
                          duration: 0.35,
                          ease: APPLE_EASE,
                        }}
                        whileHover={{ x: 3 }}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.06] bg-[#fafafb] p-4 transition-colors dark:border-white/[0.07] dark:bg-[#1b1f2b]"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#1d1d1f] dark:text-white">
                            {p.name}
                          </p>
                          <p className="text-xs text-[#6e6e73] dark:text-[#a1a1a6]">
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
                          className="rounded-full border border-black/[0.1] bg-white px-3 py-1.5 text-xs font-semibold text-[#1d1d1f] dark:border-white/[0.12] dark:bg-[#141720] dark:text-white"
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="IN_REVIEW">IN_REVIEW</option>
                          <option value="COMPLETED">COMPLETED</option>
                          <option value="ON_HOLD">ON_HOLD</option>
                        </select>
                      </motion.div>
                    ))}
                  </div>
                </div>

                <div className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-sm transition-colors duration-300 dark:border-white/[0.08] dark:bg-[#141720]">
                  <div className="flex items-center gap-2">
                    <Plus className="h-4 w-4 text-[#0071e3]" />
                    <h2 className="text-base font-semibold text-[#1d1d1f] dark:text-white">
                      New Project
                    </h2>
                  </div>
                  <p className="mt-1 text-xs text-[#6e6e73] dark:text-[#a1a1a6]">
                    Requires ADMIN or MANAGER role. Try as MEMBER to test live
                    RBAC blocking.
                  </p>
                  <form
                    onSubmit={handleCreateProject}
                    className="mt-4 space-y-3"
                  >
                    <input
                      required
                      placeholder="Project name"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="w-full rounded-2xl border border-black/[0.1] bg-[#f5f5f7] px-3.5 py-2.5 text-sm text-[#1d1d1f] focus:border-[#0071e3] focus:bg-white focus:outline-none dark:border-white/[0.12] dark:bg-[#1c202c] dark:text-white dark:placeholder:text-[#86868b]"
                    />
                    <input
                      required
                      placeholder="Client company"
                      value={newClient}
                      onChange={(e) => setNewClient(e.target.value)}
                      className="w-full rounded-2xl border border-black/[0.1] bg-[#f5f5f7] px-3.5 py-2.5 text-sm text-[#1d1d1f] focus:border-[#0071e3] focus:bg-white focus:outline-none dark:border-white/[0.12] dark:bg-[#1c202c] dark:text-white dark:placeholder:text-[#86868b]"
                    />
                    <input
                      required
                      type="number"
                      min={100}
                      placeholder="Budget (USD)"
                      value={newBudget}
                      onChange={(e) => setNewBudget(e.target.value)}
                      className="w-full rounded-2xl border border-black/[0.1] bg-[#f5f5f7] px-3.5 py-2.5 text-sm text-[#1d1d1f] focus:border-[#0071e3] focus:bg-white focus:outline-none dark:border-white/[0.12] dark:bg-[#1c202c] dark:text-white"
                    />
                    <motion.button
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.97 }}
                      type="submit"
                      className="w-full rounded-full bg-[#0071e3] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0077ed]"
                    >
                      Create Project
                    </motion.button>
                  </form>
                </div>
              </motion.div>
            )}

            {tab === "invoices" && (
              <motion.div
                key="tab-invoices"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: APPLE_EASE }}
                className="mt-6 rounded-3xl border border-black/[0.06] bg-white p-6 shadow-sm transition-colors duration-300 dark:border-white/[0.08] dark:bg-[#141720]"
              >
                <h2 className="text-base font-semibold text-[#1d1d1f] dark:text-white">
                  Client Invoices
                </h2>
                <div className="mt-4 space-y-3">
                  {invoices.map((inv, idx) => (
                    <motion.div
                      key={inv.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        delay: idx * 0.04,
                        duration: 0.35,
                        ease: APPLE_EASE,
                      }}
                      whileHover={{ x: 3 }}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.06] bg-[#fafafb] p-4 dark:border-white/[0.07] dark:bg-[#1b1f2b]"
                    >
                      <div>
                        <p className="font-mono text-sm font-semibold text-[#1d1d1f] dark:text-white">
                          {inv.invoice_number} · $
                          {inv.amount_usd.toLocaleString()}
                        </p>
                        <p className="text-xs text-[#6e6e73] dark:text-[#a1a1a6]">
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
                        className="rounded-full border border-black/[0.1] bg-white px-3 py-1.5 text-xs font-semibold text-[#1d1d1f] dark:border-white/[0.12] dark:bg-[#141720] dark:text-white"
                      >
                        <option value="PAID">PAID</option>
                        <option value="PENDING">PENDING</option>
                        <option value="OVERDUE">OVERDUE</option>
                      </select>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}

            {tab === "team" && (
              <motion.div
                key="tab-team"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: APPLE_EASE }}
                className="mt-6 rounded-3xl border border-black/[0.06] bg-white p-6 shadow-sm transition-colors duration-300 dark:border-white/[0.08] dark:bg-[#141720]"
              >
                <h2 className="text-base font-semibold text-[#1d1d1f] dark:text-white">
                  Workspace Team &amp; RBAC Policies
                </h2>
                <p className="mt-1 text-xs text-[#6e6e73] dark:text-[#a1a1a6]">
                  Only ADMIN users may modify team roles. MANAGER or MEMBER
                  attempts return HTTP 403 and log a HIGH-severity security
                  alert.
                </p>
                <div className="mt-4 space-y-3">
                  {members.map((m, idx) => (
                    <motion.div
                      key={m.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        delay: idx * 0.04,
                        duration: 0.35,
                        ease: APPLE_EASE,
                      }}
                      whileHover={{ x: 3 }}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.06] bg-[#fafafb] p-4 dark:border-white/[0.07] dark:bg-[#1b1f2b]"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#1d1d1f] dark:text-white">
                          {m.name}
                        </p>
                        <p className="font-mono text-xs text-[#6e6e73] dark:text-[#a1a1a6]">
                          {m.email}
                        </p>
                      </div>
                      <select
                        aria-label={`Role for ${m.email}`}
                        value={m.role}
                        onChange={(e) =>
                          handleRoleChange(m.id, e.target.value as Role)
                        }
                        className="rounded-full border border-black/[0.1] bg-white px-3 py-1.5 font-mono text-xs font-semibold text-[#1d1d1f] dark:border-white/[0.12] dark:bg-[#141720] dark:text-white"
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="MANAGER">MANAGER</option>
                        <option value="MEMBER">MEMBER</option>
                      </select>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}

            {tab === "audit" && (
              <motion.div
                key="tab-audit"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: APPLE_EASE }}
                className="mt-6 rounded-3xl border border-black/[0.06] bg-white p-6 shadow-sm transition-colors duration-300 dark:border-white/[0.08] dark:bg-[#141720]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#1d1d1f] dark:text-white">
                      Immutable Security Audit Trail
                    </h2>
                    <p className="text-xs text-[#6e6e73] dark:text-[#a1a1a6]">
                      Every authentication event, mutation, and RBAC denial is
                      logged server-side.
                    </p>
                  </div>
                  <div className="relative inline-flex rounded-full bg-[#e8e8ed] p-1 dark:bg-[#1a1e2a]">
                    {(["ALL", "INFO", "WARN", "HIGH"] as const).map((sev) => {
                      const active = severityFilter === sev;
                      return (
                        <button
                          key={sev}
                          type="button"
                          onClick={() => setSeverityFilter(sev)}
                          className={`relative z-10 rounded-full px-3 py-1 font-mono text-[11px] font-semibold transition-colors ${
                            active
                              ? "text-[#1d1d1f] dark:text-white"
                              : "text-[#6e6e73] dark:text-[#a1a1a6]"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="sg-severity-pill"
                              transition={{
                                type: "spring",
                                stiffness: 420,
                                damping: 30,
                              }}
                              className="absolute inset-0 -z-10 rounded-full bg-white shadow-sm dark:bg-[#2a3042]"
                            />
                          )}
                          {sev}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-5 space-y-2.5">
                  {logs.map((log, idx) => (
                    <motion.div
                      key={log.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        delay: Math.min(idx * 0.03, 0.25),
                        duration: 0.3,
                        ease: APPLE_EASE,
                      }}
                      className="rounded-2xl border border-black/[0.06] bg-[#fafafb] p-4 dark:border-white/[0.07] dark:bg-[#1b1f2b]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                              log.severity === "HIGH"
                                ? "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300"
                                : log.severity === "WARN"
                                ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                                : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                            }`}
                          >
                            {log.severity}
                          </span>
                          <span className="font-mono text-xs font-semibold text-[#1d1d1f] dark:text-white">
                            {log.action}
                          </span>
                          <span className="font-mono text-[11px] text-[#6e6e73] dark:text-[#a1a1a6]">
                            ({log.resource})
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-[#86868b]">
                          {new Date(log.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-[#424245] dark:text-[#d1d1d6]">
                        {log.details}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-[#86868b]">
                        Actor: {log.actor_email} [{log.actor_role}] · IP:{" "}
                        {log.ip_address}
                      </p>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  );
}
