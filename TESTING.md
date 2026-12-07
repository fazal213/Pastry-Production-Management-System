# Acceptance tests to run locally before merging

These are **planned tests**, not claims that a live MySQL or SMTP environment was tested here.

## Environment
- `npm install`, `npx prisma validate`, `npm run db:deploy`, `npm run db:generate`, `npm run check` all succeed in backend.
- `npm install`, `npm run build` succeed in frontend. Verify browser console and network tab. GET /api/health succeeds with connected DB.

## Auth
- Create an admin and two clerks using README. Incorrect password returns 401. Correct password routes according to server role and assigned outlet. Signup rejects wrong code, missing invitation and duplicate email. Login returns no password hash. Refresh maintains login; logout clears session. Direct admin URLs for clerk redirect to clerk dashboard and admin API calls return 403. A clerk cannot read another outlet's orders.
- Reset link unknown email response identical to existing email; check delivery via console dev mode or actual SMTP. Use link, confirm old password fails, new password works, reused/expired link fails, old sessions fail. Verify no secrets in browser console or Git.
- Optional Google: use configured test client and accounts; signup requires valid invitation, existing email cannot be auto-linked, linking requires authenticated account and matching verified email. Tampered state rejected. Confirm password login still works.

## End-to-end business workflow
1. Admin adds Flour at Rs. 200/kg and Ghee at Rs. 800/kg. Save, reload and confirm stored. Select/edit prices, download CSV; remove an unused item, ensure referenced item cannot be removed.
2. Create Fish Bun recipe containing 100 g Flour and 10 g Ghee. Expected unit cost: 20 + 8 = Rs. 28.00. Both ingredient dropdowns synchronize. Incompatible units, duplicate ingredients, zero quantities rejected. Modify recipe and recheck cost.
3. Clerk 1 submits order of 7 Fish Buns, Clerk 2 submits another order. Duplicate daily order for same outlet must be rejected. Confirm outlet filtering, order history and discard behavior.
4. Admin confirms outlet 1 order. Adjusted recipe must contain 700 g Flour and 70 g Ghee. Download CSV. Clerk 1 reloads dashboard; status confirmed. Clerk 2 unaffected.
5. Admin enters production of 100 Fish Buns and 4 wasted for outlet 1 with reason Burnt Products. Net 96. Reject wastage > production, negative or noninteger quantities. Add outlet 2 record. Check graphs and cards reflect values; change date filter (7/30 days). Verify browser refresh retains persisted data.
6. Generate a report covering that date. For only the sample record, total production 100, waste 4, 4.0%, production cost Rs. 2,800, wastage cost Rs. 112. Print report and check layout. For other dates, empty data should be zero not mock data. Edit current material price, historical production cost should stay at recorded value.
7. Verify mobile layouts, keyboard navigation, modal closing, error feedback and CSV exports. Test parallel clerk duplicate submissions (unique constraint), parallel admin edits, database outage, auth rate limiting and browser expiry.

## Postman quick tests
Use base URL `http://localhost:5000/api`. Set Origin header `http://localhost:5173` for POST/PUT/PATCH/DELETE. Keep cookie jar enabled; no Bearer token required. Set Content-Type application/json for JSON bodies. Enter real credentials privately, not in committed collection files.

| Method | Path | Expected |
|---|---|---|
| GET | /health | API and database ready |
| POST | /auth/login | `{ "email": "your-email", "password": "your-password", "remember": false }` — session cookie |
| GET | /auth/me | role/outlet, no secret fields |
| GET | /recipes | recipe list |
| GET | /materials | admin only |
| PUT | /materials | admin: `{ "rows": [{ "name": "Flour", "price": 200, "unit": "KG" }], "remove": [] }` on empty DB |
| POST | /recipes | admin: `{ "name": "Fish Bun", "ingredients": [{ "materialId": 1, "quantity": 100, "unit": "G" }] }` — use actual IDs |
| POST | /orders | clerk: `{ "items": [{ "recipeId": 1, "quantity": 7 }] }` — use actual recipe ID |
| PATCH | /orders/1/status | admin: `{ "status": "CONFIRMED", "expectedStatus": "PENDING" }` — use actual order ID |
| GET | /orders/1/adjusted/1 | admin, actual IDs |
| PUT | /production | admin: `[{ "recipeId": 1, "date": "2026-12-05", "outlet": 1, "produced": 100, "wasted": 4, "reason": "Burnt Products" }]` |
| GET | /reports?from=2026-12-01&to=2026-12-31 | admin, computed aggregates |
| POST | /auth/logout | clear cookie |

## Integration verification

- Patch applies cleanly to the exact uploaded repository source snapshot.
- Frontend app and Vite config static type checks passed using the supplied dependency declarations and the available TypeScript 5.8.3 compiler (not the project-locked compiler).
- Two isolated password/token security tests passed on Node 22.16.0.
- The full frontend build and backend dependency-aware typecheck, Prisma migration, MySQL, SMTP and OAuth integration have not been run here. Run the local setup and tests using your own Node.js version and credentials.
