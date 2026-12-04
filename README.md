<div align="center">

<img src="src/renderer/assets/logo.png" alt="Al-Alaa POS logo" width="120" />

# Al-Alaa POS

**An offline-first, bilingual (Arabic RTL / English) desktop Point-of-Sale system for retail stores.**

Built with Electron · React · TypeScript · SQLite

[![CI](https://github.com/Alaa-AbuHusine/al-alaa-pos/actions/workflows/ci.yml/badge.svg)](https://github.com/Alaa-AbuHusine/al-alaa-pos/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
![Electron](https://img.shields.io/badge/Electron-34-47848F?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-sql.js-003B57?logo=sqlite&logoColor=white)
![Tests](https://img.shields.io/badge/tests-48%20passing-brightgreen)

<!-- Add docs/screenshots/pos.png, then uncomment:
<img src="docs/screenshots/pos.png" alt="Cashier screen" width="900" />
-->

</div>

---

## Overview

Al-Alaa POS is a complete cashier and store-management application designed for small and medium retail stores in Jordan and the wider Middle East. It runs fully offline on Windows, stores data in an embedded SQLite database, and is optimised for keyboard and barcode-scanner workflows so a cashier can complete a sale in seconds.

Currency, tax rate, store details and receipt text are configurable from the Settings page (defaults: JOD, Amman).

## Features

**Cashier (POS)**
- Barcode, SKU and Arabic/English name search with instant add-to-cart
- USB/HID barcode-scanner support plus camera scanning (webcam)
- Quantity shortcuts (e.g. `5*` + barcode), quantity calculator, line and invoice discounts (percentage or fixed)
- Cash payment with denomination keypad and live change calculation; card payments
- Hold and recall sales (F8 / F9) and full keyboard shortcuts (F1–F10)

**Returns & exchanges**
- Return items against a previous invoice
- Exchange items, with the net difference calculated automatically

**Customers & credit**
- Customer accounts with a debt ledger (credit sales, debt payments, adjustments)
- Full transaction history per customer

**Products & inventory**
- Multiple barcodes per product, categories, cost and selling prices
- Real-time stock tracking with low-stock alerts
- Stock adjustments (purchase, manual in/out) with a complete audit trail

**Shifts, reports & receipts**
- Shift closing with a cash reconciliation summary
- Daily sales, cash vs. card breakdown, VAT, top-selling products, inventory valuation
- 58 mm / 80 mm thermal receipts with on-screen preview, barcode and QR code, ESC/POS command generation

**Security & administration**
- Role-based access control (Admin / Cashier) with granular, editable permissions, enforced in the main process (not only in the UI)
- Hardened Electron window: context isolation, sandboxed renderer, no external navigation or pop-ups
- PBKDF2 / SHA-512 password hashing with a per-user salt
- Audit log for sensitive actions (voids, price changes, stock adjustments)
- One-click database backup and safe restore with schema verification

<!-- Screenshots: add the images listed in docs/screenshots/README.md, then uncomment this section.

## Screenshots

| Login | Cashier | Payment |
| :---: | :---: | :---: |
| ![Login](docs/screenshots/login.png) | ![POS](docs/screenshots/pos.png) | ![Payment](docs/screenshots/payment.png) |
| **Products** | **Customers** | **Reports** |
| ![Products](docs/screenshots/products.png) | ![Customers](docs/screenshots/customers.png) | ![Reports](docs/screenshots/reports.png) |

-->

## Tech stack

| Layer | Technology |
| :--- | :--- |
| Desktop shell | Electron 34 |
| UI | React 18, Vite 6, Tailwind CSS, Lucide icons |
| State | Zustand |
| Forms & validation | React Hook Form, Zod |
| Database | SQLite via `sql.js` (WebAssembly), persisted to disk |
| Testing | Vitest |
| Packaging | electron-builder (NSIS installer + portable `.exe`) |

## Architecture

The code follows a layered architecture. The UI never touches the database directly: every operation goes through a typed IPC bridge to application services in the Electron main process.

```mermaid
flowchart LR
    UI["React renderer<br/>(pages, components, Zustand)"] -->|window.api| Preload["Preload bridge<br/>(contextBridge)"]
    Preload -->|IPC| Handlers["IPC handlers<br/>(main process)"]
    Handlers --> Services["Application services"]
    Services --> Domain["Domain logic<br/>(calculations, invoice numbers)"]
    Services --> Repos["Repositories"]
    Repos --> DB[("SQLite")]
```

Each checkout runs inside **a single database transaction**: stock validation, invoice creation, item snapshots, payment, stock deduction and the inventory audit entry either all succeed or are all rolled back.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for details.

## Getting started

**Requirements:** Node.js 18+ and npm. The desktop build targets Windows 10/11.

```bash
git clone https://github.com/Alaa-AbuHusine/al-alaa-pos.git
cd al-alaa-pos
npm install
```

| Command | What it does |
| :--- | :--- |
| `npm run dev:ui` | Runs the UI in a web browser at `http://localhost:5173` with a built-in demo backend (data kept in `localStorage`). Quickest way to try the app. |
| `npm run build && npm start` | Builds and runs the full Electron desktop app with the SQLite database. |
| `npm test` | Runs the 48 unit and integration tests. |
| `npm run typecheck` / `npm run lint` | Type checking and ESLint. |
| `npm run package` | Builds the Windows installer and portable executable into `release/`. |

### Demo login

| Employee ID | Password | Role |
| :---: | :---: | :---: |
| `72102` | `2005` | Admin |

> These are demo credentials created by the database seed. Change them before using the app in a real store.

## Project structure

```text
src/
├── main/            # Electron main process: window, IPC handlers, database, printer & backup services
├── application/     # Application services (sales, products, customers, inventory, users, reports…)
├── domain/          # Pure business logic: calculation engine, invoice numbering
├── infrastructure/  # Repositories (SQL) and password hashing
├── shared/          # Types, IPC contracts, permissions, Zod schemas
└── renderer/        # React UI: pages, components, stores, hooks, i18n (ar / en)
tests/               # Vitest unit & integration tests (in-memory SQLite)
docs/                # Architecture, database, development, testing and build guides
```

## Testing

The test suite covers the calculation engine, invoice numbering, authentication, products, customers' debt ledger, database migrations, and the full checkout flow (stock deduction, rollback on failure, voiding, cash change). Tests run against a real in-memory SQLite database.

```bash
npm test   # 7 test files, 48 tests
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database schema](docs/DATABASE.md)
- [Development guide](docs/DEVELOPMENT.md)
- [Testing](docs/TESTING.md)
- [Build & packaging](docs/BUILD.md)

## Roadmap

- PDF/Excel export for reports
- Supplier and purchase-order management
- Optional cloud sync for multi-branch stores

## License

Released under the [MIT License](LICENSE).

## Author

**Ala'a Hakim**: [GitHub](https://github.com/Alaa-AbuHusine)

---

<div dir="rtl">

## نبذة بالعربي

**نظام العلاء لنقاط البيع** هو نظام كاشير وإدارة متجر متكامل يعمل على سطح المكتب (Windows) **بدون إنترنت**، بواجهة عربية كاملة (RTL) مع دعم اللغة الإنجليزية. صُمّم للمحلات التجارية في الأردن والمنطقة العربية.

**أهم الميزات:**
- بيع سريع بقارئ الباركود أو كاميرا الجهاز، والبحث بالاسم العربي أو الإنجليزي.
- الدفع نقداً أو بالبطاقة مع حساب الباقي تلقائياً، وتعليق الفواتير واستدعاؤها.
- إرجاع واستبدال الأصناف بناءً على فاتورة سابقة.
- حسابات الزبائن وسجل الديون (البيع بالآجل وتسديد الدفعات).
- إدارة المنتجات والمخزون مع تنبيهات انخفاض الكمية وسجل كامل لحركات المخزون.
- إغلاق الوردية، وتقارير المبيعات اليومية والأصناف الأكثر مبيعاً وقيمة المخزون.
- طباعة إيصالات حرارية بمقاس 58 و80 ملم مع باركود ورمز QR.
- صلاحيات حسب الدور (مدير نظام / مدير / كاشير)، وتشفير كلمات المرور، وسجل تدقيق للعمليات الحساسة.
- نسخ احتياطي واستعادة لقاعدة البيانات بضغطة زر.

</div>
