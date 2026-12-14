import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SentinelGate — Multi-Tenant SaaS Client Portal & Security Audit Trail",
  description:
    "Full-stack B2B SaaS portal with Role-Based Access Control (RBAC), signed HttpOnly sessions, and an immutable security audit log. Built by Eric.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
        {children}
      </body>
    </html>
  );
}
