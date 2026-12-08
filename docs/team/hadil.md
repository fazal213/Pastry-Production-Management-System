# Hadil – Raw Materials, Recipes and Costing

## 1. Assigned Responsibilities

- Raw Materials management
- Recipe management
- Recipe costing

## 2. Code Changes

Improvements implemented: To be documented after completing the required improvements.

## 3. Testing Results

| Test ID | Functionality | Actual Result | Status |
|---|---|---|---|
| HM-01 | Add raw material | Material saved successfully | PASS |
| HM-02 | Edit raw material | Updated details saved successfully | PASS |
| HM-03 | Delete raw material | Deletion worked as expected | PASS |
| HM-04 | Create recipe | Recipe created successfully | PASS |
| HM-05 | Duplicate ingredients | Duplicate ingredients rejected | PASS |
| HM-06 | Invalid quantities | Invalid quantities rejected | PASS |
| HM-07 | Recipe deletion confirmation | Recipe deleted immediately without confirmation | FAIL |
| HM-08 | Recipe costing | Flour Rs.10 + Oil Rs.4 = Rs.14 | PASS |
| HM-09 | Unit conversions | KG/G and LITER/ML calculations worked correctly | PASS |
| HM-10 | CSV export | Exported data was correct | PASS |

## 4. Screenshots

Testing screenshots will be stored in:

`docs/team/evidence/hadil/`

## 5. Limitations and Pending Items

- Recipe deletion currently happens without a confirmation prompt.
- Recipe deletion confirmation needs to be implemented and tested.

## 6. Summary

Ten test cases were performed.

- 9 test cases passed.
- 1 test case failed (HM-07).

The recipe deletion confirmation issue remains pending.
