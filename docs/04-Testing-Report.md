# 04 | System testing report

## Scope and evidence
Final Git archive: `2ec833dfac386c770120d47d97c394da1b7aec43`. Local Windows development environment; reported Node 24.13.0, MySQL and Workbench, Vite and Express. Evidence supplied in chat: frontend terminal screenshot after lint patch; backend unit test/check screenshot; backend npm audit/Prisma migration screenshot; Postman Runner and health screenshots. These are developer-provided results, not an independent rerun. Manual completion messages establish reported functional completion, not individual test execution logs. No claim of independent penetration, load, or mobile testing.

| Check | Expected | Recorded actual | Result |
|---|---|---|---|
| Frontend npm audit | 0 vulnerabilities | 0 (previously 10) | Pass |
| Frontend audit --omit=dev | 0 | 0 | Pass |
| Frontend ESLint | 0 errors/warnings | No findings | Pass |
| Frontend build | tsc + Vite | 107 modules; 120 ms | Pass |
| Backend audit / --omit=dev | 0 | 0 / 0 | Pass |
| Backend tsc --noEmit | no errors | no errors | Pass |
| Prisma validate | valid | valid | Pass |
| Prisma migrate status | current | 5 migrations; up to date | Pass |
| Backend unit test | 13 pass | 13 pass, 0 fail | Pass |
| Postman assertions | all pass | 194 pass, 0 fail, 0 skipped | Pass |
| API health | HTTP 200 | 200, 10 ms, readiness JSON | Pass |
| Backend build | not applicable | no build script; npm start uses tsx | N/A |
| Desktop UI | usable | reported completed | Reported pass |
| SMTP / Google flows | successful | reported completed | Reported pass |
| Mobile/tablet | responsive | not checked | Not tested |
| Production hosting / security | verified | not deployed in evidence | Pending |

## Automated unit tests (13)
- `security.test.ts` (2): salted password hashes and verification; unique hashed reset tokens.
- `order-snapshots.test.ts` (5): unit conversions and historical prices; immutable inputs; legacy provenance; exact fractional arithmetic and final rounding; reject invalid/empty snapshots.
- `order-status.test.ts` (6): matrix for each of four statuses; all stale statuses rejected; stale cancellation cannot overwrite confirmation.

## API testing
86 requests in main QA collection, 30 additional manual workflow requests (116 definitions in archive). Runner evidence: one iteration at 00:02 on 7 Dec 2026, duration 2.808 s; 194 assertions pass, none failed/skipped. This is not a claim that all 116 requests or every manual workflow ran. Health response `{ "message": "Pastry API and database are ready" }`. Unit tests plus recorded API assertions total 207 passing checks of different types, not 207 unique test cases.

Coverage of main collection: connectivity, unauthenticated requests, login, origin validation, admin reads/invalid input, clerk permissions, two outlet isolation, safe response fields, search and notifications. Optional workflow collection contains successful writes and should run on disposable test data with allowTestWrites=YES only when authorized. Export runner details if per-request evidence is required.

## Regression acceptance matrix
| Workflow | Expected |
|---|---|
| Invite → signup → login | Email and outlet enforced, code expires/single use |
| Deactivate → reactivate | Existing session rejected; new login after activation |
| Material → recipe → order | Correct units and quantities; reference checks |
| Rename or reprice catalogue | Existing adjusted recipe stable; new order uses new catalogue |
| Submit → confirm → deliver | Valid transitions; separate audit/notification events |
| Pending/confirmed → cancel | Terminal; daily slot remains occupied |
| Archive production → regenerate report | Archived excluded, totals change; restore reverses |
| Restore conflicting replacement | 409; no double count |
| Notification read across devices | readAt persisted and scoped |
| Password reset and Google | Email delivery, token lifecycle and linked identity |

Record actual results separately if required by the assessment rubric; these scenarios were discussed and reported complete during implementation, but detailed run logs are not in the final archive.

## Remaining release checks
No independent live rerun performed. Verify real concurrent requests using separate sessions, full manual write collection, production HTTPS and reverse proxy, provider configuration, load behavior, backup/restore drill, accessibility and mobile/tablet if required. In-memory rate limiting and cookie-only logout are known hardening topics; passing npm audit is a point-in-time result, not a proof of security.

## Evidence attachments
See [evidence index](evidence/README.md) for the five supplied terminal and Postman screenshots. Review for any local identifiers before public distribution.
