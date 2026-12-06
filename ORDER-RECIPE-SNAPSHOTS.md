# Historical order recipes

## Installation

Baseline: uploaded pastry-current-source.zip + User Management patch + Audit Logs/Soft Deletion patch. Local changes not in those artifacts are not known. Commit reviewed existing changes and back up MySQL structure/data before deploying. Stop both servers and any other database writers. Test migration on a restored copy first; MySQL DDL is not transactional, so a failed migration may require recovery from the backup. Never reset the database.

From repository root in PowerShell:

```powershell
git apply --check --whitespace=nowarn "$HOME\Downloads\pastry-order-recipe-snapshots.patch"
git apply --whitespace=nowarn "$HOME\Downloads\pastry-order-recipe-snapshots.patch"
cd backend
npx prisma validate
npm run db:generate
npm run check
npm test
npm run db:deploy
npx prisma migrate status
cd ../frontend
npm run build
```

Execute individually; stop on failure. After migration, only start the updated backend; older backend code cannot create orders with the required snapshot fields. No new dependencies or environment variables. Do not run `prisma migrate reset` or `prisma db push`.

## Design

New order items capture product name, ingredient identities/names, quantity per product, measuring units, raw material base unit and price, and capture timestamp at clerk submission (not at confirmation). This pins the recipe even if the catalogue changes while an order is pending. Order creation, nested snapshots, and audit write share a transaction with RepeatableRead. No live catalogue fallback in either adjusted-recipe endpoint. Existing order records are backfilled using the catalogue at migration time, with `MIGRATION` provenance. These are NOT the original historical recipes or costs; use old exports/backups for original evidence if available. An older recipe with no ingredients or invalid amounts will produce a clear error instead of silently substituting today's data. No snapshot edit endpoint is provided. DBA changes can still alter the database.

Both individual and combined CSVs include source, capture date, estimated ingredient costs and product estimated costs. Product totals appear only on the first line per item to prevent double-counting. Money uses integer arithmetic, final totals rounded to cents, and exact unrounded inputs; rounded displayed line/unit costs may not sum/multiply exactly to totals. These costs are estimates, not actual production costs. Production and wastage reports keep their existing historical unit-cost behavior. Order histories use the saved product name. Dashboard groups ordered products by recipe ID to avoid splitting renamed products. Clerks see order summaries, not ingredient snapshot costs; download endpoints remain administrator-only. Recipe deletion restrictions remain. Removed raw materials can still appear in old snapshot data (historical material IDs are not live foreign keys).

## Local checks

Use a test database and a day/outlet without an existing order (one order per outlet per day). Do not delete existing orders just to make room for tests. Create a temporary product with a unique test name and material, e.g. 50 g flour at Rs. 200/kg. Submit 100 units; adjusted recipe should show 5,000 g and Rs. 1,000 total estimated ingredient cost. Save both CSVs. Change the recipe to 75 g and price to Rs. 250/kg; rename the product and material. Old order, modal and CSV data must stay unchanged after re-login. Place a new order for a different outlet/day with 100 units; expected 7,500 g and Rs. 1,875. Confirm/deliver/cancel an order using allowed operations; snapshots must not change. Verify migrated orders are labelled reconstructed in modal/CSV, not original. Verify all existing records and source counts, audit entry and no duplicate order after rejected submission. Test both clerk accounts; adjusted endpoints return 403 for clerk, no ingredient costs in orders/dashboard. Test existing production archive/restore, reports, dashboard, notifications, user management, login. Restore test catalogue inputs or use a disposable test database.

```sql
SELECT snapshotSource, COUNT(*) AS items FROM OrderItem GROUP BY snapshotSource;
SELECT oi.id, oi.orderId, oi.snapshotName, oi.snapshotSource, oi.snapshotCapturedAt,
       s.materialId, s.materialName, s.quantityPerUnit, s.ingredientUnit,
       s.materialUnit, s.materialPrice
FROM OrderItem oi LEFT JOIN OrderIngredientSnapshot s ON s.orderItemId = oi.id
ORDER BY oi.id, s.materialId;
SELECT oi.id FROM OrderItem oi LEFT JOIN OrderIngredientSnapshot s ON s.orderItemId = oi.id
GROUP BY oi.id HAVING COUNT(s.id) = 0;
```

On Windows MySQL use lowercase table names if necessary. Any results from the last query indicate an incomplete recipe snapshot; investigate rather than rewriting history. No historical production records were modified by the migration.

## Verification scope

Patch compatibility checked against reconstructed baseline; frontend TypeScript 5.8.3 static check with archived declarations; server TypeScript syntax check; 5 snapshot tests + 2 existing security tests compiled and run with Node 22.16.0. Full dependency-aware backend check with your generated Prisma client, real migration, MySQL transaction behavior and browser/CSV verification require local tests. Order status transition validation and persistent notifications are deliberately not changed in this patch.
