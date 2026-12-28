# SarkariSuchi

**SarkariSuchi** is a full-stack Indian government examination and recruitment information platform built with React, Vite, TypeScript, Tailwind CSS, Express.js, and PostgreSQL.

## Implemented Phases (1–6)

- **Phase 1 — Foundation & Homepage**: PostgreSQL relational schema & transactional migrations, IST date helpers, editorial design system (Deep Navy `#172B4D`, Muted Saffron `#D69A35`, Warm Off-white `#F7F7F4`), and Homepage.
- **Phase 2 — Listings & Detail Views**: Multi-facet Latest Jobs search/filters/sorting/pagination, full 17-section Job Details page with source URL & verification timestamp, Admit Cards, Results, Answer Keys, and Categories directory.
- **Phase 3 — Auth & User Dashboard**: `scrypt` password hashing, PostgreSQL-backed `httpOnly` sessions, registration, login, logout, forgot/reset password, Saved Jobs & Saved Exams, deadline reminders, and Profile Settings.
- **Phase 4 — Admin Dashboard**: Separate `/admin/login` authenticating strictly against `admin_users`, Overview metrics, full CRUD for Jobs, Admit Cards, Results, Answer Keys, Exam Calendar Events, Announcements, User Management (with immediate session revocation on suspension), verification publishing guardrail, duplicate notification detection, and confirmation dialogs.
- **Phase 5 — Exam Calendar, SEO & Security**: Interactive monthly Exam Calendar with bookmarking, dynamic `/sitemap.xml` and `/robots.txt`, Open Graph + JSON-LD (`WebSite` & `JobPosting`), production CSP via `helmet`, CSRF Origin validation, `Cache-Control: no-store` on authenticated APIs, and informational/legal pages.
- **Phase 6 — QA & Deployment**: Calendar milestone deduplication, `Dockerfile`, `.dockerignore`, production static SPA serving in Express, `DEPLOYMENT.md`, and end-to-end visual/responsive QA.

## Local Development

- **Start local portable PostgreSQL 17** (after reboot):
  ```powershell
  & "$env:LOCALAPPDATA\Programs\PostgreSQL\17\bin\pg_ctl.exe" -D "$env:LOCALAPPDATA\Programs\PostgreSQL\17-data" -l "$env:LOCALAPPDATA\Programs\PostgreSQL\pg17.log" start
  ```
- **Run migrations & seed verified official schedules**:
  ```bash
  npm run db:migrate
  npm run db:seed
  ```
- **Start frontend (`:5173`) & API (`:5000`)**:
  ```bash
  npm run dev
  ```

See [DEPLOYMENT.md](./DEPLOYMENT.md) for production hosting instructions.
