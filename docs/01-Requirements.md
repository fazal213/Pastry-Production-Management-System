# 01 | As-built system requirements specification

## Purpose and scope
Centralize the pastry catalogue, daily outlet demand, ingredient calculations, production and wastage reporting. This is an as-built specification derived from the implemented source, not an assertion that a formal stakeholder sign-off occurred. Desktop office use is the verified target. Inventory stock balances, automatic ingredient consumption, purchasing, payroll and delivery logistics are outside scope.

## Actors
- Administrator: cross-outlet operational management and employee administration; administrator creation remains CLI-only.
- Clerk: assigned outlet 1 or 2; product names, daily order submission, own outlet history, dashboard and notifications.
- External providers: Google identity and SMTP; neither grants business permissions.

## Functional requirements and acceptance criteria
| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR01 | Password login, logout and recovery | Active accounts authenticate; reset links expire after 30 min and are single-use. |
| FR02 | Google login, signup and linking | Configured provider validates verified email; linking explicit; signup requires invitation. |
| FR03 | Role and outlet access | Clerk cannot use admin endpoints or access another outlet's orders. |
| FR04 | Employee administration | Admin can invite, edit clerk name/outlet, deactivate/reactivate and send reset. Existing admin accounts protected. |
| FR05 | Invitation lifecycle | Code bound to email and outlet, valid 24 h, single-use; revoked/reissued code rejected. |
| FR06 | Material management | Unique name, nonnegative price, KG/LITER/UNIT; referenced material cannot be removed or change base unit. |
| FR07 | Recipes | Unique name, positive ingredient quantities and compatible units; referenced recipe cannot be deleted. |
| FR08 | Daily orders | Clerk submits positive whole quantities, distinct products; one per outlet per Sri Lanka day. |
| FR09 | Historical recipes | Submission snapshots retain name, quantities, units and prices; migrated snapshots labelled reconstructed. |
| FR10 | Adjusted recipes | Administrator obtains scaled ingredient quantities and estimated costs; individual/combined CSV. |
| FR11 | Order lifecycle | Pending→confirmed/cancelled; confirmed→delivered/cancelled; terminal statuses locked; stale update rejected. |
| FR12 | Production | Record per recipe, date and outlet; gross and waste nonnegative integers, waste ≤ gross; saved unit cost retained if recipe unchanged. |
| FR13 | Archive/restore | Required reason; preserve record and costs; exclude from active reports; reject conflicting restore. |
| FR14 | Reports | Inclusive range, grouped quantities and historical costs; net and weighted waste percentage; branded print/PDF. |
| FR15 | Dashboard | Role-scoped data, daily cards, 7/30-day production chart, auto-refresh, recent clerk history. |
| FR16 | Notifications | Per-recipient order events, readAt persisted, pagination, current role/outlet checks. |
| FR17 | Audit history | Successful catalogue, order, production, employee and invitation changes logged in transaction. |
| FR18 | Search | Scoped header search for orders, plus catalogue for admins. |

## Non-functional requirements
| ID | Requirement / target | Evidence or boundary |
|---|---|---|
| NFR01 | Authorization enforced server-side | JWT, database account/version check and admin middleware; Postman checks. |
| NFR02 | Credential protection | scrypt salted hashes, SHA-256 token hashes, HttpOnly cookies; production HTTPS required. |
| NFR03 | Data integrity | Unique constraints, foreign keys, validation, transactions and conditional status updates. |
| NFR04 | Maintainability | TypeScript, ESLint, Prisma migration history, module-specific source and tests. |
| NFR05 | Availability / recovery | Proposed backups and restore drills; no measured SLA or disaster recovery exercise. |
| NFR06 | Usability | Desktop review; keyboard/password visibility; mobile/tablet not verified. |
| NFR07 | Performance | Local timings recorded, not a load-test SLA; dashboard currently reads all scoped history. |
| NFR08 | Privacy | Safe user response fields, no public admin creation; access to audit and notification data restricted. |

## Business calculations
Net = gross produced − wasted. Wastage % = 100 × sum(wasted) / sum(produced), zero if denominator zero. Production cost = sum(produced × stored unitCost), wastage cost = sum(wasted × stored unitCost). Report unit cost is weighted by produced quantity. Adjusted ingredient quantity = quantity per product × ordered quantity. Convert g to kg and ml to liter for cost, not necessarily display. Snapshot costs use integer arithmetic and round final totals to cents; production reporting uses JS numeric sums. Cost means ingredient estimate, not complete manufacturing expenditure.

Source: `backend/src/server.ts`, `order-status.ts`, `order-snapshots.ts`, `notifications.ts`, `frontend/src` and `backend/prisma/schema.prisma`.
