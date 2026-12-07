# Raja Bojun — Pastry Production Management System

Full-stack implementation of the supplied UI references. React + TypeScript + Vite + Tailwind, Express + TypeScript, Prisma 7 and MySQL 8. Includes the supplied vector logo. All charts are drawn from database-backed numbers; no chart screenshots or dummy analytics.

**Status:** Integrated against the supplied current repository snapshot. The existing frontend package manifest and lockfile are retained, and the backend package manifest retains existing dependency versions and adds authentication/validation/email dependencies. The backend lockfile is the original baseline and MUST be refreshed with `npm install` before using `npm ci`. No private credentials, node_modules, or Git metadata are included. A live dependency-installed build, MySQL, SMTP and OAuth still require local verification.

## 1. Collaborator workflow

Use the accompanying patch on your existing clone, or extract the clean integrated source ZIP into a separate folder for testing. Preserve local changes: run `git status`, commit or stash unrelated work, and create a new feature branch from the branch containing your uploaded snapshot (not necessarily main).

```powershell
git status
git switch -c feature/fullstack-rajabojun
git apply --check "C:/path/to/rajabojun-integration.patch"
git apply "C:/path/to/rajabojun-integration.patch"
```

If the check fails, do not force it: compare files with the clean source ZIP and resolve conflicts with your collaborators. This patch was made from the uploaded working tree, not the latest remote main. The original README is preserved in README.original.md.

## 2. Install dependencies

Use your existing Node.js 24 LTS, npm, Git, MySQL and Workbench. From the project root:

```powershell
cd frontend
npm ci
cd ../backend
npm install
```

The frontend lockfile is unchanged. The backend manifest has new dependencies; review the refreshed backend package-lock.json and commit it after verification. Teammates can then use npm ci. Do not use npm ci in backend until the lockfile is refreshed.

## 3. Create the local database

In MySQL Workbench, connect as your existing database administrator. Review and execute `backend/create-database.example.sql`, replacing CHANGE_ME before execution. Prefer a **new empty database** if your existing `rajabojun_pastry_mng_db` already has data. Change the DB name consistently in the SQL and DATABASE_URL. Never run DROP DATABASE or prisma migrate reset against the team's data. If a `pastry_app` user already exists, choose a new local username or have your DBA grant access to the existing account. The supplied grants are for local development; production requires separate migration and runtime users.

In `backend` PowerShell:

```powershell
Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Open `.env` and replace DATABASE_URL with your own credentials; paste the generated string into JWT_SECRET. Example format (not an actual secret):

```dotenv
DATABASE_URL="mysql://pastry_app:URL_ENCODED_PASSWORD@localhost:3306/rajabojun_pastry_mng_db"
PORT=5000
APP_ORIGIN=http://localhost:5173
NODE_ENV=development
JWT_SECRET=YOUR_RANDOM_STRING
```

If your password includes @, #, %, /, : or other special characters, URL-encode it first. PowerShell example using a hidden prompt: `$p=Read-Host 'Database password' -AsSecureString; [uri]::EscapeDataString([Net.NetworkCredential]::new('', $p).Password)`; copy the result privately. Do not share screenshots of .env or put passwords into Git. A secret in Git history remains exposed even after deleting the file: rotate it.

With the new empty database and `.env` set:

```powershell
npx prisma validate
npm run db:deploy
npm run db:generate
npm run check
```

`db:deploy` applies the included initial migration and creates the eight tables. `db:generate` generates the Prisma Client. Verify in Workbench with `SHOW TABLES;` after selecting the database. If Prisma reports a non-empty schema, stop and coordinate migration baselining with the team; do not force reset. Prisma 7 config lives in `backend/prisma.config.ts`; the old `prisma7.config.ts` forwards to it for compatibility. Generated client stays in `backend/generated/prisma` as in the original repository.

Optional sample catalogue (illustrative ingredients, not real commercial recipes):

```powershell
npm run db:seed
```

Alternatively, add raw materials and recipes through the administrator UI. Charts and reports start empty until orders and production are recorded.

## 4. Create actual accounts

Administrator accounts cannot be created from the public signup page. Create the first administrator locally using the script. In `backend`, enter the real email, name and a unique strong password. No default credentials are provided.

```powershell
$secret = Read-Host 'New user password' -AsSecureString
$env:NEW_USER_PASSWORD = [Net.NetworkCredential]::new('', $secret).Password
npm run user:create -- ADMIN admin@example.com "Office Administrator"
Remove-Item Env:NEW_USER_PASSWORD
```

Repeat the hidden password prompt before each clerk creation; use separate real emails:

```powershell
$secret = Read-Host 'Outlet 1 password' -AsSecureString
$env:NEW_USER_PASSWORD = [Net.NetworkCredential]::new('', $secret).Password
npm run user:create -- CLERK clerk1@example.com "Office Clerk 1" 1
Remove-Item Env:NEW_USER_PASSWORD
$secret = Read-Host 'Outlet 2 password' -AsSecureString
$env:NEW_USER_PASSWORD = [Net.NetworkCredential]::new('', $secret).Password
npm run user:create -- CLERK clerk2@example.com "Office Clerk 2" 2
Remove-Item Env:NEW_USER_PASSWORD
```

Clerks can also register using **User Management → Invite New User** as an administrator. Assign an email and outlet, then send the 24-hour single-use code via SMTP or share it privately. The employee signs up with that email and code, using a password or a matching verified Google account. Reissuing or revoking an invitation invalidates the old code. The former reusable `CLERK1_SIGNUP_CODE` and `CLERK2_SIGNUP_CODE` variables are no longer accepted and may be removed from local `.env`. Existing user accounts and Google links are preserved.

## 5. Run and check the system

Terminal 1 (backend):

```powershell
cd backend
npm run dev
```

Terminal 2 (frontend):

```powershell
cd frontend
npm run dev
```

Open http://localhost:5173. Health endpoint: http://localhost:5000/api/health. `npm run build` in frontend performs typecheck and production build. `npm run check` in backend performs typecheck after generation. Fix any errors before pushing. No backend-wide CORS allowance is needed because Vite proxies `/api`; use localhost consistently (not 127.0.0.1) with APP_ORIGIN. Browser mutation requests require the exact configured Origin. For Postman use `Origin: http://localhost:5173`, JSON body and the cookie jar. See TESTING.md.

## 6. Forgot password / reset password

Development-only test without creating an email provider: set `DEV_LOG_RESET_LINK=true` and leave `SMTP_HOST` blank. Restart backend. Click Forgot password, enter the email of a local account, and copy the link printed in the backend terminal. Open it and choose a new password. Tokens expire after 30 minutes, are stored as hashes, are single-use, and reset invalidates existing JWT sessions. Disable logging after testing; never use console reset links in production.

For actual reset email, create or use a verified SMTP account (e.g. a transactional email provider, or an organization-managed Google Workspace SMTP setup). Obtain the SMTP host, port, username, password/API key and an authorized sender address. Put them only in `backend/.env`:

```dotenv
SMTP_HOST=your_provider_host
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_smtp_username
SMTP_PASS=your_smtp_password
SMTP_FROM=Raja Bojun <verified-sender@example.com>
DEV_LOG_RESET_LINK=false
```

Port 587 usually uses STARTTLS, port 465 implicit TLS (`SMTP_SECURE=true`); follow the provider's settings. Require TLS for non-local SMTP deployments; verify sender/domain as instructed by your provider. If using Gmail, use an app password where supported (not your normal password), with two-step verification; organization policy may disallow app passwords. Test email delivery, spam folder, and the exact link URL. The UI returns the same response for unknown emails to avoid account enumeration. SMTP delivery failures appear only in server logs.

## 7. Optional Google sign in/sign up

Password login works without Google. The Google buttons stay disabled until configured. The code implements authorization-code OAuth with state + PKCE, verified Google profile, and an explicit account linking flow. Google signup can only create invited clerk accounts. An existing password account must link Google from its Account settings while signed in; matching email alone never auto-links. An administrator uses the CLI-created account first.

1. Create a Google Cloud project (prefer an organization-controlled account). Configure the OAuth consent screen/Google Auth Platform: Branding, Audience (test users for testing), and Data Access for openid/email/profile.
2. Create an OAuth client ID of type Web application. Add authorized redirect URI exactly `http://localhost:5173/api/auth/google/callback`. Add authorized JavaScript origin `http://localhost:5173` if requested. For deployment register the HTTPS domain and callback URI separately.
3. Copy client ID and client secret privately to `.env` as GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Restart backend. Add your testing Google accounts to the provider's test user list where required.
4. Test Google signup with a single-use employee invitation code, or sign in with password then click your account name in the top bar and select Link Google account. The Google profile must use the same verified email. Then sign out and test Google sign-in.
5. Do not commit the Google client secret. Publish/verify the consent screen according to Google's current requirements before enabling for real employees. Production use needs an approved privacy policy and organizational access decisions.

## 8. Functional design decisions / limitations

- Roles: ADMIN manages raw materials, recipes, orders, production, reports. CLERK can view/create only orders for their assigned outlet and read product names. Two clerks (outlets 1 and 2) are distinguished by outlet, not editable role input. All checks enforced on server.
- One order per outlet per Sri Lanka calendar day; database uniqueness protects against duplicate submits. Cancellation still counts as that day's order. Clerks cannot modify a submitted order. Confirm if your requirements differ.
- Production quantity is gross; net = produced minus wasted. An outlet and optional wastage reason were added to the production UI so the requested dashboard can aggregate them. One record per recipe/date/outlet; multiple batches are represented by a combined quantity. Wasted <= produced.
- Ingredient recipe is per unit of finished product. kg/g and liter/ml conversions are applied. Per-unit cost is sum of adjusted raw material prices. Cost is snapshotted when a production record is created and retained when editing the same recipe. Orders use the *current* recipe for adjusted recipes; recipe versioning/order-time ingredient snapshots are not implemented. No inventory stock decrement or requisition workflow was specified in the new screens.
- Weekly/monthly reports use selected inclusive date range, computed row values and weighted totals; no copied inconsistent screenshot totals. Browser printing supports Save as PDF. CSV downloads for materials/recipes/adjusted recipes. Historical order/production pages currently fetch up to 500 recent records; dashboard aggregates all records. For large deployments use server-side pagination/aggregation.
- Charts show daily values for selectable recent 7/30-day periods. They refresh on page opening and dashboard every 30 seconds. Clerk confirmation is derived from actual status. The dashboard header search queries authorized orders, recipes and materials; the bell opens current pending orders (administrator) or confirmed/delivered updates (clerk). It does not maintain read/unread state or deliver push notifications. Sidebar routes and page layouts follow references; some responsive behavior and additional fields differ intentionally. Exact pixel matching was not visually tested.
- Signup is for authorized internal employees, so the screenshot's "30-day free trial" message is replaced by invitation instructions. Forgot/reset screens use the same branding. Settings provides account and Google linking; the administrator-only User Management page manages clerks and invitations. No default admin passwords, no copied business data.
- Not production-hardened/tested. Before deployment: review security, audit logging, account deactivation, backup/restore, accessibility, database transaction/concurrency tests, dependency audit, rate-limit store and reverse proxy trust settings, HTTPS, secrets management, email and OAuth provider verification. Build a same-origin hosting/reverse-proxy setup serving frontend `dist` and routing `/api` to backend; SPA routes must fallback to index.html. NODE_ENV=production enables Secure cookies; don't enable until HTTPS is configured.

## 9. Commit only reviewed changes

From your cloned Git repository (on the feature branch):

```powershell
git status
git diff
git check-ignore backend/.env
git add frontend backend .gitignore README.md README.original.md FILE-MAP.md TESTING.md
git status
git commit -m "Implement Raja Bojun production and order management"
git push -u origin feature/fullstack-rajabojun-ui
```

Ensure `.env`, generated client, node_modules, dist and any real passwords or private customer data are not staged. Open a GitHub pull request. Review schema and code with collaborators before merging; do not overwrite main. Commit the real generated package-lock.json files after npm install and review.

## User Management upgrade

See `USER-MANAGEMENT.md` for the additive migration, installation and regression tests.


## Project Documentation

The complete system documentation is available in
[docs/README.md](docs/README.md).

It includes system requirements, architecture,
database design, UML diagrams, API documentation,
testing results, user manuals and deployment guidance.
