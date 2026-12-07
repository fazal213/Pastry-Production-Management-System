# Persistent order notifications

This update adds one `Notification` row per intended active recipient and order event. Admins receive new orders; clerks assigned to the relevant outlet receive confirmation, delivery and cancellation updates. Read status is per account, not per browser. A notification and the associated order mutation and audit entry are committed together. There is no backfill: previous events cannot be reconstructed reliably, and previous localStorage read states are not imported. Existing order history remains available. New/reassigned/reactivated users receive future events, not a retroactive copy of everyone else's notices. Reassigned clerks cannot access notices for their old outlet. Deactivated accounts cannot use the authenticated API.

## Installation

1. Back up MySQL and commit reviewed changes. Stop both servers. The main patch intentionally excludes `server.ts` to avoid quote/formatting conflicts. Run `git apply --check --whitespace=nowarn` on `pastry-persistent-notifications.patch`; if successful apply it with `git apply --whitespace=nowarn`.
2. In `backend/src/server.ts` add `import { notifyOrder, registerNotificationRoutes } from "./notifications";` alongside the imports.
3. In the POST `/api/orders` transaction, immediately after the successful CREATE audit and before `return created;`, insert `await notifyOrder(tx, created);`.
4. In PATCH `/api/orders/:id/status`, immediately after the successful STATUS audit (not in the noop or error branch) and before the final `return tx.order.findUniqueOrThrow(...)`, insert `await notifyOrder(tx, { id: key, outlet: old.outlet, status });`.
5. Replace the entire existing GET `/api/notifications` route with `registerNotificationRoutes(app, user);`. Keep it after authenticated `/api` middleware and before the 404 handler. Do not register both routes. An optional server-only patch is included if the local formatting matches; use either manual edits OR the optional patch, not both.
6. From backend run individually: `npx prisma validate`, `npm run db:generate`, `npm run check`, `npm test`. From frontend run `npm run build`. Stop if any fails. From backend run `npm run db:deploy` and `npx prisma migrate status`. Restart both servers only after migration succeeds. Do not reset or push the schema.

## API

- GET `/api/notifications?before=<optional positive ID>` returns `{rows, unread, next}`. Each page contains up to 30 events; `unread` counts all accessible unread events; `next` is the older-page cursor or null. Requires authentication.
- POST `/api/notifications/read` with `{ "ids": [1, 2] }` (1–30 positive integer IDs) marks only the authenticated user's eligible notifications as read, idempotently. Existing Origin protection applies. Unknown/other-recipient IDs are ignored and no private information is returned.

## Test checklist

- Submit a new order (one order per outlet/day; use a disposable DB if required). All active administrators get separate unread notifications. Confirm then deliver; the original admin event remains and the relevant active clerks get both separate updates, even if they were offline. Test cancellation using another order.
- Read with one account and check another device signed into the same account (poll interval 10 seconds or focus). Other accounts' unread state must not change. Close the bell; subsequent events increment the badge. Open it to mark the visible page read. Try Older/Newer with more than 30 events.
- Check other-outlet clerk cannot see or mark notification IDs. Unauthenticated GET/POST fails; invalid body fails. Read repeats are harmless. Reassign/deactivate a temporary clerk; check former outlet notices unavailable. No extra notification for repeated status or rejected stale/invalid requests. Failed duplicate daily submission creates no notification. Confirm historical order recipes, audits, production restore, reports, dashboards, password and Google login still work.
- MySQL: `SELECT id, recipientId, orderId, outlet, status, createdAt, readAt FROM notification ORDER BY id DESC;`.

## Verification limits

Patch tested against the earlier uploaded archive plus the four earlier integration patches, not the latest local manually edited server. Frontend static TypeScript check uses archived dependency declarations and TypeScript 5.8.3. Backend syntax check is not dependency-aware compilation; migration and live multi-account tests must be run locally. No new npm packages or secrets. Notification rows are retained indefinitely; define a retention policy before a large production rollout. Polling is not push notification delivery.
