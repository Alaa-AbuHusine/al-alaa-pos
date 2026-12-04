# Testing & Quality Assurance

The test suite runs with **Vitest**. Application and database tests run against a real in-memory SQLite database (`sql.js`), so migrations, seeding and transactions are exercised exactly as in production.

---

## Running tests

```bash
npm test            # run once
npm run test:watch  # watch mode
npm run typecheck   # TypeScript (renderer + main process)
npm run lint        # ESLint
```

The same checks run on every push and pull request through GitHub Actions (`.github/workflows/ci.yml`).

---

## Test files

| File | Tests | Covers |
| :--- | :---: | :--- |
| `tests/domain/calculationEngine.test.ts` | 14 | Rounding, line and invoice discounts, VAT, grand total, cash change |
| `tests/domain/invoiceNumberGenerator.test.ts` | 3 | Invoice number format and sequencing |
| `tests/application/salesService.test.ts` | 12 | Checkout, stock deduction, insufficient stock and cash, rollback, voiding, receipts |
| `tests/application/authService.test.ts` | 10 | Login, role permissions, server-side authorization, seed safety on restart |
| `tests/application/customerService.test.ts` | 4 | Customer accounts and debt ledger |
| `tests/application/productService.test.ts` | 4 | Product creation, barcode lookup |
| `tests/database/migration.test.ts` | 1 | Schema migration and synchronisation |
| **Total** | **48** | |

---

## Critical scenarios

| Scenario | Expected result |
| :--- | :--- |
| Stock deduction | Stock 10, sold 2 → stock becomes 8 and an inventory transaction is recorded |
| Insufficient stock | Stock 2, requested 3 → sale rejected, stock unchanged |
| Cash change | Total 10, paid 15 → change 5 |
| Insufficient cash | Total 10, paid 5 → payment rejected |
| Duplicate barcode scan | Scanning the same product again increases its quantity |
| Transaction rollback | If any item fails, no sale, payment or stock change is written |
| Sale voiding | Voiding an invoice restores stock and marks it `VOIDED` |
| High-volume quantity | 50 units in a single line are processed correctly |

---

## Latest run

```text
 Test Files  7 passed (7)
      Tests  48 passed (48)
```
