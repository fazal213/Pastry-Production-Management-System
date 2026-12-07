# 07 | Installation and deployment

## Local installation — Windows PowerShell
Requirements: Node.js 24 LTS (development used 24.13.0), npm, Git, MySQL 8, Workbench (optional). Use a new database for testing and never reset an existing operational database.

```powershell
cd "$HOME\Pastry-Production-Management-System"
cd frontend
npm ci
cd ../backend
npm ci
Copy-Item .env.example .env # new installation only; do not overwrite existing .env
```

Execute `backend/create-database.example.sql` in Workbench as an authorized DB administrator, replacing the password privately; if the DB/user already exists, inspect and use proper grants instead. Generate JWT secret locally with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Configure `DATABASE_URL` with URL-encoded credentials; set APP_ORIGIN and PORT, keep NODE_ENV=development. Never commit the actual .env. Local sample DB name is rajabojun_pastry_mng_db.

```powershell
npx prisma validate
npm run db:generate
npm run db:deploy
npx prisma migrate status
npm run check
npm test
```

Create initial administrator with a private PowerShell prompt (no default passwords):

```powershell
$p = Read-Host 'Initial administrator password' -AsSecureString
$env:NEW_USER_PASSWORD = [Net.NetworkCredential]::new('', $p).Password
try { npm run user:create -- ADMIN admin@example.com "Office Administrator" }
finally { Remove-Item Env:NEW_USER_PASSWORD -ErrorAction SilentlyContinue }
```

Replace sample email with an authorized real email. Invite clerks via User Management. Start backend with `npm run dev` and frontend with `npm run dev` in separate terminals. Open http://localhost:5173. Verify /api/health, login, migrations, audits and tests. `npm run db:seed` is optional sample data; do not seed a live DB without reviewing it.

## Private environment settings
| Variable | Purpose |
|---|---|
| DATABASE_URL | MySQL connection, percent-encode special characters |
| PORT | backend, default 5000 |
| APP_ORIGIN | exact frontend origin; OAuth callback derived from it |
| JWT_SECRET | random secret ≥48 characters, not placeholder |
| NODE_ENV | development locally; production only behind HTTPS |
| SMTP_HOST/PORT/SECURE/USER/PASS/FROM | authenticated email transport |
| DEV_LOG_RESET_LINK | false for normal use; never true in production |
| GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET | optional web OAuth credentials |

For Gmail development, the previously used configuration was smtp.gmail.com:465 with SMTP_SECURE=true and a dedicated App Password. Use authorized sender/provider; do not expose credentials. Register callback exactly `http://localhost:5173/api/auth/google/callback` for local Google OAuth, scopes openid/email/profile, test users as applicable; link matching verified account explicitly. For production, verify current provider policies and configure HTTPS domain/callback separately.

## Proposed production deployment (not executed)
1. Choose hosting supporting Node, MySQL and HTTPS; separate migration and runtime database privileges, private DB network, backup and restore testing.
2. Use secret storage, unique JWT secret, APP_ORIGIN=https://your-approved-domain, NODE_ENV=production and configured provider credentials. Configure OAuth redirect to `https://your-approved-domain/api/auth/google/callback`.
3. Install locked dependencies with npm ci, generate Prisma client and apply tested migrations under authorized migration credentials after backup. Never use migrate reset/db push on operational data.
4. Build frontend (`npm run build`) and serve dist with SPA fallback. Proxy `/api` to backend on same origin. Prevent public direct backend port access. TLS termination and proxy forwarding must be tested.
5. Backend has no build script. `npm start` invokes tsx, which is a devDependency. A deployment using this existing start command must retain tsx and generated client (install with dev dependencies), or deliberately implement/test a compiled runtime. Do not blindly use npm ci --omit=dev for the backend. Use service supervision and restart policy.
6. Verify health, secure cookies, login, Google callback, SMTP, authorization, notification polling, reports, backup and rollback drill; monitor logs. Configure appropriate trusted proxy behavior and shared rate-limit storage before multi-instance use.

Production release is not demonstrated by the supplied archive. Do not claim deployed status until verified. Provider steps are guidance based on the project configuration, not a fresh provider-policy review.
