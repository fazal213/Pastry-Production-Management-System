# 05 | Administrator user manual

## Get started
Open the application URL. Enter authorized administrator credentials; use the eye icon to show/hide the password if needed, or sign in with a previously linked Google account. Forgot password sends a 30-minute reset link. Do not share passwords or reset links. Open Settings to link the same verified Google email while signed in. Log Out when finished.

## Daily operating procedure
1. Dashboard: review today's net production, orders, material count, wastage and order-status counts. Historical production charts support 7/30 days; hover for values. Auto-refresh runs about every 10 seconds in foreground and on focus. Check the last successful refresh time; use Refresh now if necessary.
2. Raw Materials: add or edit names, prices in LKR and base units. Select unused rows for removal; save changes. Do not change a referenced material's base unit. Existing price changes affect live recipe estimates, not saved historical orders or production unit costs.
3. Recipes: add a product name and select materials and positive quantities per finished item. Use g/kg, ml/liter or units as appropriate. Review calculated ingredient cost. Modify recipes as needed; deletion is prevented when referenced by orders or production (including archives). Export CSV if required.
4. Orders: select outlet, review order/date/quantity/status. Confirm or cancel pending orders. Mark confirmed orders delivered when actually handed over; confirmed orders may be cancelled. Delivered/cancelled are final. Refresh and review if a status conflict occurs.
5. Adjusted recipe: open order product or combined download. Verify required quantities and snapshot provenance. SUBMITTED indicates captured at submission; MIGRATION is reconstructed from the catalogue at installation, not necessarily original. Costs are estimates. Download CSV for production planning.
6. Production Details: add/select recipe, production date, outlet, produced/wasted quantities, and reason. Submit to save. Gross includes waste, net = gross − waste. Existing historical cost is retained on editing the same recipe. History displays prior saved entries.
7. Correct erroneous production: use History > Delete, enter reason, confirm. Record remains in Deleted Records and leaves dashboard/reports. Restore only if the corresponding active slot is empty. If a replacement exists, investigate before archiving it. Do not delete data directly in MySQL.
8. Reports: choose weekly/monthly and date range, Generate Report. Verify totals, net, waste % and highest wastage amount. Print Report > Save as PDF; choose A4 landscape if needed. Regenerate after corrections; prior PDFs are unchanged.
9. User Management: invite an authorized employee with email/outlet, email code or share privately once if delivery failed. Code valid 24h, one use. Edit clerk name/outlet or deactivate/reactivate; access changes invalidate sessions. Send reset for an active clerk. Administrator accounts are protected in this UI. Revoke pending invitations if necessary.
10. Audit Logs: filter by module and page through records. Inspect actor, action, entity and details. Audit is read-only in app; do not interpret it as a complete login or security activity log.
11. Topbar: search order IDs/product names/materials/recipes; open bell to mark displayed events read; browse Older/Newer. Counts synchronize across sessions on polling. Log out at end of shift.

## Common issues
- Cannot delete material/recipe: review referenced records; preserve history rather than bypassing database restrictions.
- Cannot restore: active product/date/outlet entry exists; review duplicate or replacement.
- Stale order status: another administrator changed it; reload, do not retry blindly.
- No report records: verify inclusive dates and archived status.
- Email not sent: check sender configuration and spam folder; never share secrets.

This guide describes actual implemented modules from `frontend/src` and `backend/src`. No live screenshots of every current screen were captured for this package.
