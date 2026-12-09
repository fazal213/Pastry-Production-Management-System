# Farha – Production and Reports Verification

## Scope
Verification of the Production, Wastage, Dashboard and Reports functionality assigned to Farha.

Testing was performed locally using the independent development database. No production deployment or mobile/tablet testing was performed.

## Test results

| Test ID | Test area | Result |
|---|---|---|
| F01 | Production totals and cost calculations | PASS |
| F02 | Validation of negative quantities and wastage greater than production | PASS |
| F03 | Weekly and monthly reports | PASS |
| F04 | Printing reports to PDF in A4 landscape format | PASS |
| F05 | Archive production record and exclude it from reports | PASS |
| F06 | Restore archived production record | PASS |
| F07 | Dashboard refresh across browser sessions and graph hover values | PASS |
| F08 | Historical production cost after material price change | PASS |

## QA test data and calculations

A QA material named `QA Report Flour` was created at Rs. 200 per KG.

A QA recipe named `QA Report Bun` used 100 g of that material. The expected historical unit cost was Rs. 20 per bun.

Initial production entries:

| Outlet | Produced | Wasted | Net |
|---|---:|---:|---:|
| Outlet 01 | 100 | 10 | 90 |
| Outlet 02 | 80 | 4 | 76 |
| Total | 180 | 14 | 166 |

Expected initial production cost: Rs. 3,600.
Expected initial wastage cost: Rs. 280.
Expected wastage rate: 7.8%.

An additional dashboard-refresh test entry was recorded:
- Outlet 01: 10 produced and 2 wasted.

Expected totals after this additional entry:
- Produced: 190
- Wasted: 16
- Net: 174
- Production cost: Rs. 3,800
- Wastage cost: Rs. 320

## Verification notes

- Invalid negative quantities and wastage quantities greater than production were rejected.
- Weekly and monthly report results were checked.
- Report printing was checked in A4 landscape PDF format.
- The archive and restore workflow was tested.
- Dashboard updates across browser sessions and graph hover values were checked.
- The QA material price was changed after production was recorded. Historical production costs were checked and remained based on the original stored cost.

## Technical checks

The following local checks were completed successfully:

- Prisma schema validation.
- Prisma migration status: database schema up to date.
- Prisma Client generation.
- Backend TypeScript check.
- Backend tests: 13 passed.
- Frontend lint.
- Frontend production build.

## Evidence

The evidence folder is:
`docs/team/evidence/Farha/`

Screenshots should be added to this folder if available. No screenshot files are included with this report at the time of writing.

## Limitations

- Verification was performed locally.
- No production deployment verification was performed.
- No mobile or tablet compatibility verification was performed.
