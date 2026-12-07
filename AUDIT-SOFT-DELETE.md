# Audit logs and recoverable production deletion

Base: uploaded pastry-current-source.zip plus the previously supplied pastry-user-management.patch. Apply only after successful installation of User Management. If you changed source locally, use git apply --check first; do not force a conflict. Backup your database and commit reviewed source first. Keep .env and any SQL backups outside Git.

## Install

Stop both servers. From repo root in PowerShell:

```powershell
git status
git apply --check --whitespace=nowarn "$HOME\Downloads\pastry-audit-soft-delete.patch"
git apply --whitespace=nowarn "$HOME\Downloads\pastry-audit-soft-delete.patch"
cd backend
npx prisma validate
npm run db:generate
npm run check
npm test
```

If these checks pass, with a private verified backup, run `npm run db:deploy` then `npx prisma migrate status`. Do not run migrate reset or db push. MySQL DDL may commit separately; if migration fails, stop and inspect rather than rerunning blindly. Next `cd ../frontend` and `npm run build`. Start both servers normally.

## Changes

Production history Delete now archives the record, requires a reason, preserves cost and recipe references, and excludes it from active production reads, dashboards and reports. Deleted Records provides restore. The database retains one active entry per recipe/date/outlet; a nullable activeSlot (1 for active, NULL for archived) permits replacements and multiple archived versions. Restoring a row with an active replacement is blocked; review and archive the replacement first only if appropriate. Never change activeSlot or deletedAt manually. Deleted records still prevent recipe deletion, intentionally. Records permanently deleted before this migration cannot be recovered without a backup. Active and archive lists each show up to 500 records, matching prior history limit. Reports must be regenerated after changes; already saved PDFs are snapshots.

Audit Logs at /admin/audit-logs shows actor, action, record ID, time (Sri Lanka), and explicit safe details. Logs include production create/update/archive/restore, order creation/status change, material creation/update/delete, recipe creation/update/delete, employee edits/deactivation/reactivation, invitation issuance/revocation. Successful logged operations and their audit entries share transactions. Not a complete security audit: login/logout, password reset delivery, Google linking, invitation redemption, CLI/direct DB writes and failed requests are not logged. Recipe edits store the new ingredients, not a complete before/after version. No backfill or audit editing/deleting endpoints; DB administrators still have access and can modify data. Do not put credentials or personal secrets in deletion reasons. Existing order transition behavior is unchanged; snapshots and persistent notifications are next stages.

## Local acceptance checks

- Verify migrations and existing records are intact. Confirm new AuditLog table and Production columns. Existing rows should have activeSlot=1 and deletedAt=NULL.
- Create a temporary production entry and confirm totals, then edit it and verify historical unit cost is preserved.
- Cancel deletion, verify row remains; submit a blank reason and verify rejection. Archive with a meaningful reason.
- Verify it disappears from active/history view, dashboard, and newly generated reports; check Deleted Records for reason, actor ID and time. Restore and verify exact quantities/cost and totals return.
- Archive again, create a replacement for the same recipe/date/outlet, confirm duplicate active insertion is blocked and restoring the old row is rejected. Archive the replacement then restore the original. Verify only one active row, both archived history and audit entries are preserved.
- Verify a saved archived entry cannot be updated by a direct PUT. Test unauthorized clerk requests to GET /api/audit-logs, GET /api/production/deleted, DELETE /api/production/:id and POST /api/production/:id/restore (expect 403). Confirm no credentials in logs. API mutations require configured Origin and session cookie.
- Test audit entries for material, recipe, orders, user updates, invitations. Verify failed changes do not create success logs; filtering and pagination work. Retest regular password and Google login and reports.

Read-only SQL:

```sql
SELECT id, recipeId, date, outlet, produced, wasted, unitCost, activeSlot, deletedAt, deletedBy, deletionReason FROM production ORDER BY id DESC;
SELECT id, actorId, actorName, action, entity, entityId, createdAt FROM auditlog ORDER BY id DESC LIMIT 50;
SELECT SUM(produced) AS produced, SUM(wasted) AS wasted, SUM(wasted * unitCost) AS wastage_cost FROM production WHERE deletedAt IS NULL AND activeSlot = 1;
```

## Verification limits

Patch tested against the reconstructed source (uploaded commit plus supplied User Management patch). Frontend static typecheck using archived dependency declarations and TypeScript 5.8.3; modified TypeScript syntax checks. Live MySQL migration, generated Prisma types, backend dependency-aware compilation, concurrency/transaction behavior, and browser/API integration must be verified locally. No new dependencies or secrets needed.
