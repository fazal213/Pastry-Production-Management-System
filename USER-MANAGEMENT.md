# User Management upgrade

Target: uploaded source archive, commit `2a36026b97655198d6d484bbab8e4b75af8ca233`.

## Scope

- Administrator-only User Management page: search, counts, employee name/outlet edits, activation/deactivation, Google linkage indicator, creation/last-login timestamps and password recovery emails.
- Email-bound employee invitations, valid for 24 hours, one-time use, stored as SHA-256 hashes. Administrator can send using configured SMTP or copy a one-time code privately. A new invitation for the same email replaces the previous one; revoke invalidates it. Signup creates CLERK accounts only. Administrator creation remains a separate CLI operation.
- Existing User.tokenVersion is incremented when access changes. All protected API requests reject disabled users and stale sessions. Password reset links are invalidated on access changes; inactive accounts cannot request or redeem reset links. The frontend checks session validity every 15 seconds and on window focus. Already running requests may finish before deactivation; no real-time revocation of previously loaded browser data is possible.
- New user accounts start active. Existing users, passwords, Google account links, outlet orders, production records, reports and business data are preserved. Last-login time is blank until the next successful login. No dependency changes.
- Old reusable CLERK1_SIGNUP_CODE / CLERK2_SIGNUP_CODE environment variables are no longer used. Remove those two variables from your local .env if present; keep all other credentials unchanged. Google OAuth and SMTP configuration remain the same.
- This is not a full audit-log implementation. Invitations maintain only the latest invitation record per email; there is no permanent history or employee deletion. Account management intentionally cannot edit, deactivate or create administrator accounts. Historical orders retain their original outlet after employee reassignment.

## Installation (Windows PowerShell)

1. Stop frontend/backend servers, back up the MySQL database using Workbench Server > Data Export. Use a local development DB first. Review `git status`, `git branch`, and `git log -1 --oneline`. Expected baseline: `2a36026` (or unchanged relevant files). Keep the working branch and avoid forcing a patch onto conflicting local edits.
2. From the repository root, save the standalone `pastry-user-management.patch` in Downloads and run:

```powershell
git apply --check --whitespace=nowarn "$HOME\Downloads\pastry-user-management.patch"
```

If this passes:

```powershell
git apply --whitespace=nowarn "$HOME\Downloads\pastry-user-management.patch"
git status
```

The archive includes the changed files as a fallback. Do not overwrite newer local edits; compare with the supplied copies if the patch check fails. CRLF line endings are preserved in existing tracked files.

3. Confirm the `.env` DATABASE_URL is pointing to the intended database, without printing its contents. Keep `.env` untracked. Run in backend:

```powershell
cd backend
npx prisma validate
npm run db:generate
npm run check
npm test
npm run db:deploy
npx prisma migrate status
```

Stop at any error. This new additive migration creates three User columns and an Invitation table. It does not modify the initial migration. Never use `prisma migrate reset` or delete your existing database. If a migration fails, inspect the actual schema and migration status before retrying; MySQL DDL may be partially applied.

4. Verify frontend:

```powershell
cd ../frontend
npm run build
```

5. Start both development servers in separate terminals with `npm run dev`. Sign in with your existing admin, select User Management. No account recreation or sample seed is necessary.

## Acceptance and regression tests (use a disposable test clerk)

| Test | Expected outcome |
|---|---|
| Existing administrator and both clerks sign in using passwords and linked Google accounts | Roles and outlets unchanged; last-login populated |
| List users, search by name/email/outlet | Correct active/inactive totals; no password hashes, reset tokens or Google subject identifiers in JSON |
| Create an invitation for a new email and select outlet | Code created and email accepted by SMTP when configured; invitation pending; no user until signup |
| Signup with invited email and correct code | One active clerk, correct outlet, invitation used |
| Signup with wrong email or invalid/expired/revoked code | Rejected; no account created; code not consumed for wrong email |
| Reissue invitation for same unused email | Prior code fails; newest works |
| Use same invitation a second time or submit two simultaneous signups | At most one account created |
| Google signup with matching verified invited email | Clerk created, Google linked, assigned outlet enforced |
| Google signup with a different Google email | Rejected; invitation remains usable by correct email |
| Signup with previous shared outlet code | Rejected |
| Invite an existing user's email | Rejected, existing user unchanged |
| Edit clerk name, then reassign outlet | Existing orders retain their outlet; prior session invalidated; new login sees assigned outlet |
| Deactivate clerk while signed in on another browser profile | Next protected API request returns 401; UI returns to login at next session check |
| Disabled user tries password and Google sign-in, forgot/reset | Login rejected; public forgot response generic; no usable reset link; previously issued link rejected |
| Reactivate clerk | Fresh login allowed; old sessions and reset links remain invalid |
| Administrator clicks Send reset for active test clerk | Email received; reset works; old password and sessions invalidated |
| Clerk calls GET /api/users, PATCH /api/users/:id, GET/POST /api/invitations, POST /api/invitations/:id/revoke or POST /api/users/:id/reset | 403 (signed in) or 401 (not signed in); use configured Origin for mutations |
| Administrator attempts to edit own or another ADMIN account via API | 403; no administrator lockout through this screen |
| Try to set role/email/passwordHash or invalid outlet via PATCH | Validation rejects unexpected fields; no role escalation |
| Revisit production, recipe, report, order, dashboard and notification features | Existing behaviors unchanged |

For expiry testing, on a disposable local invitation only, update its expiresAt in MySQL Workbench to an earlier date, then attempt registration. Do not modify real employee invitations for this test. The local email contains localhost links, so open them on the development computer. Provider-side acceptance of mail is not proof of delivery; check the inbox/spam folder.

## Verification performed in the packaged environment

- Frontend application TypeScript check with available TypeScript 5.8.3 and older archived dependency declarations, not the current locked dependency tree.
- Syntax transpilation of modified backend and frontend TypeScript files; no backend generated-client typecheck or live database/SMTP/OAuth execution.
- Existing isolated password and reset-token tests run via transpilation on Node 22 (not the project's normal npm test command).
- Patch application checked against the exact uploaded ZIP, no change to package manifests/lockfiles or unrelated business code.

## Security/deployment notes

The invitation code is displayed once to an authorized administrator as a delivery fallback. Keep it private and do not put it in screenshots, chat, commits or shared logs. Only its hash is stored in the database. In production use HTTPS, an organization-controlled SMTP service, provider OAuth settings for the deployed domain, protected database credentials, and rate limiting appropriate to multiple servers. No real secrets are included in this upgrade. Add persistent audit records and production backup/recovery procedures in the next development stage.
