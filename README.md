# SentinelGate — Multi-Tenant SaaS Client Portal & Security Audit Trail

Built by **Eric (Salami Muami)** — Security-First Full-Stack Web Developer.

## Features
- **Real Server-Side Authentication:** Salted `scrypt` password hashing with `timingSafeEqual` verification and HMAC-SHA256 signed `HttpOnly` session cookies.
- **Role-Based Access Control (RBAC):** `ADMIN`, `MANAGER`, and `MEMBER` permissions enforced server-side across all REST API endpoints.
- **Immutable Security Audit Trail:** Captures sign-ins, failed logins, project/invoice mutations, role updates, and `403 Forbidden` RBAC access denials with severity levels (`INFO`, `WARN`, `HIGH`) and IP metadata.
- **Hardened HTTP Security Headers:** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- **PostgreSQL / Supabase RLS Ready:** Includes [supabase/schema.sql](./supabase/schema.sql) with production Row-Level Security policies alongside zero-setup local SQLite persistence.

## Demo Accounts
| Role | Email | Password |
| :--- | :--- | :--- |
| `ADMIN` | `admin@sentinelgate.app` | `Admin123!` |
| `MANAGER` | `manager@sentinelgate.app` | `Manager123!` |
| `MEMBER` | `member@sentinelgate.app` | `Member123!` |

## Run Locally
```bash
npm install
npm run dev
```
