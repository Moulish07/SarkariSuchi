# SarkariSuchi Deployment Guide

## Production Checklist

1. **Managed PostgreSQL (`>= 15`)**: Provision PostgreSQL with automated backups and TLS (`DATABASE_SSL=true`).
2. **Environment Variables** (never commit `.env` to Git):
   - `NODE_ENV=production`
   - `PORT=5000`
   - `DATABASE_URL=postgresql://...`
   - `DATABASE_SSL=true`
   - `SESSION_SECRET=<64+ random hex characters>` (generate via `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`)
   - `SESSION_COOKIE_NAME=ss_session`
   - `CLIENT_ORIGIN=https://your-domain.com`
   - `PUBLIC_SITE_URL=https://your-domain.com`
   - `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` / `ADMIN_SEED_NAME` (used **only** once when running `npm run db:seed` to bootstrap taxonomy + initial super admin; `seed.ts` automatically skips all sample records when `NODE_ENV=production`).
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (enables live password-reset email delivery via `nodemailer`; otherwise non-production falls back to `devResetUrl`).
   - Build-time public frontend variables (optional): `VITE_SITE_URL`, `VITE_CONTACT_EMAIL`, `VITE_CONTACT_CORRECTIONS_EMAIL`, `VITE_CONTACT_HOURS` (passed as Docker `--build-arg` or Render env vars before build).
3. **One-Click Blueprint Option (Render)**:
   - Push this repository to GitHub and connect it via **Render Dashboard → Blueprints**. [render.yaml](./render.yaml) provisions PostgreSQL 17 (`sarkarisuchi-db`) and the Docker web service (`sarkarisuchi-web`) with `/api/health` checks and auto-generated `SESSION_SECRET`.
4. **Run Migrations & Bootstrap Taxonomy/Admin**:
   ```bash
   npm run db:migrate
   NODE_ENV=production npm run db:seed
   ```
   *(Double-check that `server/dist/db/migrations` is copied if running outside `tsx`, which the included `Dockerfile` handles automatically.)*
4. **Build & Run Container**:
   ```bash
   docker build -t sarkarisuchi:latest .
   docker run -p 5000:5000 --env-file server/.env sarkarisuchi:latest
   ```
5. **Reverse Proxy & TLS**: Terminate HTTPS in front of Express (Cloudflare, Nginx, Caddy, or platform ingress) so `Secure` cookies and HSTS headers operate correctly.
6. **Before Launch**:
   - Update `ContactPage` in `client/src/pages/public/InfoPages.tsx` with your live editorial contact address.
   - Configure SMTP email transport inside `server/src/modules/auth/auth.routes.ts` for production password reset delivery.
   - Verify all published notifications carry verified official source URLs.
   - Submit `https://your-domain.com/sitemap.xml` in Google Search Console.
