# School Brain 🧠 — Backend API

**AI-Assisted, Offline-First School Management Platform — NestJS REST API**

[![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs)](https://nestjs.com)
[![Prisma](https://img.shields.io/badge/Prisma-7.10-2D3748?logo=prisma)](https://www.prisma.io)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-3ECF8E?logo=postgresql)](https://supabase.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript)](https://www.typescriptlang.org)

Related repositories: [Main Project](https://github.com/bonsaabilu/school-brain) · [Frontend](https://github.com/bonsaabilu/school-brain-frontend)

---

## Table of Contents

1. [Architecture & Responsibilities](#architecture--responsibilities)
2. [PostgreSQL & Prisma Integration](#postgresql--prisma-integration)
3. [Authentication & Security Controls](#authentication--security-controls)
4. [API Modules & Endpoints](#api-modules--endpoints)
5. [AI Service Integration](#ai-service-integration)
6. [Environment Variables](#environment-variables)
7. [Installation & Database Migrations](#installation--database-migrations)
8. [Running the Application](#running-the-application)
9. [Testing](#testing)
10. [Deployment (Render & Supabase)](#deployment-render--supabase)

---

## Architecture & Responsibilities

The backend is a modular **NestJS 11** REST API responsible for:

- Authentication, password hashing (`bcrypt`), temporary credential emails (`nodemailer`), and JWT session management.
- Role-based (`RolesGuard`) and permission-based (`PermissionGuard`) access control backed by PostgreSQL `RolePermission` records.
- Resource-level ownership & relationship authorization (`AccessControlService`) preventing IDOR across students, parents, teachers, classes, attendance, grades, enrollments, and AI evaluations.
- Input validation via global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`).
- Interactive OpenAPI/Swagger documentation at `/api/docs`.

---

## PostgreSQL & Prisma Integration

- **ORM**: Prisma 7 (`@prisma/client` + `@prisma/adapter-pg` + `pg` connection pool in `src/prisma/prisma.service.ts`).
- **Configuration**: `prisma7.config.ts` points `datasource.url` to `DIRECT_URL` for migrations and configures `prisma/seed.ts`.
- **Core Models** (`prisma/schema.prisma`):
  `User`, `Student`, `Parent`, `ParentStudent`, `Teacher`, `Class`, `Subject`, `ClassSubject`, `Enrollment`, `Attendance`, `Grade`, `Note`, `RolePermission`.

---

## Authentication & Security Controls

| Control | Implementation |
| :--- | :--- |
| **JWT Strategy** | `JwtStrategy` (`src/auth/strategies/jwt.strategy.ts`) verifies signature & `exp`, rejects revoked `jti` tokens, loads the user via `SAFE_USER_SELECT`, and rejects inactive (`isActive: false`) accounts. |
| **Token Revocation** | `TokenBlacklistService` (`src/auth/token-blacklist.service.ts`) revokes JWT `jti` claims in memory on `POST /auth/logout` until natural expiration (`15m`). |
| **RBAC & Permissions** | `RolesGuard` (`@Roles(...)`) + `PermissionGuard` (`@RequirePermissions(...)`) enforce both role membership and database-backed `RolePermission` grants. |
| **IDOR / Scope Protection** | `AccessControlService` (`src/auth/access-control.service.ts`) restricts `STUDENT` to own records, `PARENT` to linked children (`ParentStudent`), `TEACHER` to assigned classes/class-subjects, and prevents `ADMIN` from modifying `SUPER_ADMIN` accounts. |
| **Response Sanitization** | `SAFE_USER_SELECT` and `sanitizeUser` (`src/auth/constants/user-select.ts`) strip `passwordHash` from all API responses. |
| **Rate Limiting** | `AuthRateLimitGuard` (`src/auth/guards/auth-rate-limit.guard.ts`) throttles `POST /auth/login`, `POST /auth/register`, and `POST /auth/change-password` (`HTTP 429`). |
| **CORS** | `src/main.ts` restricts origins to `CORS_ORIGINS` (defaulting to the Vercel frontend domains and `http://localhost:3000`). |

---

## API Modules & Endpoints

> Swagger UI is available at `GET /api/docs` with Bearer JWT authentication support.

| Module | Base Route | Key Endpoints |
| :--- | :--- | :--- |
| **Auth** | `/auth` | `POST /register`, `POST /login`, `GET /me`, `POST /logout`, `POST /users`, `POST /change-password` |
| **Users** | `/users` | `POST /`, `GET /`, `GET /:id`, `PATCH /:id/approve`, `PATCH /:id`, `DELETE /:id` |
| **Students** | `/students` | `POST /`, `GET /`, `GET /:id`, `GET /:id/subjects`, `GET /user/:userId`, `PATCH /:id`, `DELETE /:id` |
| **Teachers** | `/teachers` | `POST /`, `GET /`, `GET /user/:userId`, `GET /:id`, `PATCH /:id`, `DELETE /:id` |
| **Parents** | `/parents` | `POST /`, `GET /`, `GET /:id`, `PATCH /:id`, `DELETE /:id` |
| **Classes** | `/classes` | `POST /`, `GET /`, `GET /:id`, `PATCH /:id`, `DELETE /:id` |
| **Subjects** | `/subjects` | `POST /`, `GET /`, `GET /:id`, `PATCH /:id`, `DELETE /:id` |
| **Class Subjects** | `/class-subjects` | `POST /`, `GET /`, `GET /:id`, `PATCH /:id`, `DELETE /:id` |
| **Enrollments** | `/enrollments` | `POST /`, `GET /`, `GET /class/:classId`, `GET /student/:studentId`, `GET /:id`, `DELETE /:id` |
| **Attendance** | `/attendance` | `POST /`, `GET /`, `GET /student/:studentId`, `GET /class-subject/:classSubjectId`, `GET /:id`, `PATCH /:id`, `DELETE /:id` |
| **Grades** | `/grades` | `POST /`, `GET /`, `GET /student/:studentId`, `GET /class-subject/:classSubjectId`, `GET /:id`, `PATCH /:id`, `DELETE /:id` |
| **AI** | `/ai` | `GET /status`, `POST /evaluate-all`, `POST /evaluate-student/:id` |

---

## AI Service Integration

`AiService` (`src/ai/ai.service.ts`) communicates with the Python FastAPI service (`AI_SERVICE_URL`) over HTTP:

- `GET /ai/status`: Checks `/docs` on the AI service (`5000ms` timeout).
- `POST /ai/evaluate-student/:id`: Evaluates a single student (with `AccessControlService` verification).
- `POST /ai/evaluate-all`: Batch-evaluates all students (`SUPER_ADMIN` / `ADMIN` only).
- Automatically triggers background risk re-evaluation when attendance or grades are recorded/updated, falling back to heuristic scoring if the external AI service is offline.

---

## Environment Variables

Configure `.env` based on `.env.example`:

| Variable | Required | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | Yes | PostgreSQL connection string (Supabase transaction pooler, port `6543`, `?pgbouncer=true`) |
| `DIRECT_URL` | Yes | Direct/session PostgreSQL URL for Prisma migrations (port `5432`) |
| `JWT_SECRET` | Yes | Secret key used to sign and verify JWT access tokens |
| `AI_SERVICE_URL` | Yes | Base URL of the FastAPI AI service (e.g. `https://school-brain-ai.onrender.com`) |
| `MAIL_HOST` | No | SMTP host (e.g. `smtp.gmail.com`) |
| `MAIL_PORT` | No | SMTP port (e.g. `587`) |
| `MAIL_USER` | No | SMTP username |
| `MAIL_PASSWORD` | No | SMTP password / app password |
| `MAIL_FROM` | No | Sender display address |
| `CORS_ORIGINS` | No | Comma-separated allowed frontend origins |
| `AUTH_RATE_LIMIT_MAX` | No | Max auth requests per window (default: `15`) |
| `AUTH_RATE_LIMIT_WINDOW_MS` | No | Auth rate-limit window in ms (default: `60000`) |
| `PORT` | No | HTTP server port (default: `5000`) |

---

## Installation & Database Migrations

```bash
npm install
cp .env.example .env
# Edit .env with your Supabase/PostgreSQL credentials and JWT_SECRET

# Apply Prisma migrations
npx prisma migrate deploy --config prisma7.config.ts

# Seed initial Super Admin and RolePermission matrix
npx prisma db seed --config prisma7.config.ts
```

---

## Running the Application

```bash
# Development (watch mode)
npm run start:dev

# Production build
npm run build

# Start production server (runs node dist/main)
npm run start:prod
```

---

## Testing

```bash
# Run the security audit test suite (ESM mode required for @nestjs/jwt & @nestjs/passport v12)
NODE_OPTIONS="--experimental-vm-modules" npx jest src/security/security.spec.ts --verbose

# Run all Jest unit tests
npm run test

# Run E2E tests
npm run test:e2e
```

---

## Deployment (Render & Supabase)

- **Live Backend URL**: `https://school-brain-backend.onrender.com/`
- **Render Build Command**: `npm install && npm run build`
- **Render Start Command**: `npm run start:prod`
- **Supabase**: Ensure the database project is active (free-tier projects pause after inactivity) and configure `DATABASE_URL` and `DIRECT_URL` in Render Environment Variables.
