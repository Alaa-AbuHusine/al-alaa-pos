# Development Guide

## Prerequisites

- Node.js 18+ (tested on Node.js 24)
- npm 9+
- Windows 10 / 11

---

## Getting Started

```bash
# 1. Clone the repository
git clone <repo_url> POS-System
cd POS-System

# 2. Install dependencies
npm install
```

### Option A: browser demo mode (fastest UI iteration)

```bash
npm run dev:ui
```

Opens the UI at `http://localhost:5173` with hot reload. When the Electron preload bridge is missing, `src/renderer/main.tsx` installs `src/renderer/api/browserApiFallback.ts`, an in-browser mock of `window.api` that stores demo data in `localStorage`. Use it for UI work and demos; business logic changes must also be made in the real services.

### Option B: full desktop app

```bash
npm run build   # renderer -> dist/, main process -> dist-electron/
npm start       # launch Electron
```

To run Electron against the Vite dev server with hot reload, start `npm run dev` in one terminal, then in a second terminal set `VITE_DEV_SERVER_URL=http://localhost:5173` and run `npm start`.

### Code quality

```bash
npm run typecheck
npm run lint
npm run format   # Prettier
```

---

## Directory Structure

```text
src/
├── main/                       # Electron Main Process & Native Layer
│   ├── main.ts                 # Window creation, native handlers, app lifecycle
│   ├── preload.ts              # Secure contextBridge API for window.api
│   ├── database/
│   │   ├── connection.ts       # Database connection manager with WAL mode
│   │   ├── migrator.ts         # Schema creation and migration runner
│   │   ├── seed.ts             # Default roles, permissions, users, products, settings
│   │   └── schema.sql          # SQLite DDL schema with indexes
│   ├── ipc/                    # IPC Handlers mapped to application services
│   └── services/               # Main-process helper services (Printer, Backup)
├── domain/                     # Pure domain logic
│   ├── calculationEngine.ts    # Subtotal, Item/Invoice discount, Tax, Grand Total, Change
│   └── invoiceNumberGenerator.ts # Transaction-safe sequence generator (INV-YYYY-XXXXXX)
├── application/                # Business logic / Use Cases
│   └── services/               # AuthService, ProductService, SalesService, etc.
├── infrastructure/             # Persistence & Data Access
│   ├── repositories/           # ProductRepo, SaleRepo, InventoryRepo, UserRepo, etc.
│   └── security/               # PasswordHasher (PBKDF2/SHA-512)
├── shared/                     # Types, constants, IPC contracts, validation
│   ├── types/                  # Models, IPC interfaces, Printer models
│   ├── constants/              # Granular permissions, default system settings
│   └── validation/             # Zod validation schemas
└── renderer/                   # React Frontend (Vite + Tailwind CSS + Zustand)
    ├── i18n/                   # Arabic (ar.ts) & English (en.ts) translations
    ├── stores/                 # Zustand state stores (auth, cart, settings, ui)
    ├── hooks/                  # useBarcodeScanner, useKeyboardShortcuts
    ├── layouts/                # MainLayout top bar
    ├── components/             # Common, POS, Products, Inventory, Receipt modals
    └── pages/                  # PosPage, ProductsPage, InventoryPage, SalesHistoryPage, ReportsPage, UsersPage, SettingsPage
```

---

## Running Automated Tests

```bash
# Run all tests once
npm test

# Run tests in watch mode during development
npm run test:watch
```

---

## Adding New Features

1. **Domain Model**: Update or add types in `src/shared/types/models.types.ts`.
2. **Database Schema**: Add table or columns to `src/main/database/schema.sql`.
3. **Repository**: Implement database queries in `src/infrastructure/repositories/`.
4. **Service**: Implement use cases in `src/application/services/`.
5. **IPC Bridge**: Expose typed methods in `src/main/ipc/` and `src/main/preload.ts`.
6. **UI Component**: Build React component in `src/renderer/components/` and page in `src/renderer/pages/`.
7. **Tests**: Add unit and integration tests in `tests/`.
