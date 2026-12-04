# Application Architecture

## 1. Clean Layered Architecture Overview

The application strictly separates user interface concerns, application services, domain logic, and infrastructure persistence:

```text
React Renderer (UI)
       ↓
Preload Bridge (Typed window.api)
       ↓
IPC Handlers (Electron Main Process)
       ↓
Application Services / Use Cases
       ↓
Domain Logic & Calculation Engine
       ↓
Repositories
       ↓
SQLite Database Engine
```

### Layer Responsibilities

1. **Renderer Layer (`src/renderer/`)**:
   - Built with React 18 and styled using Tailwind CSS with native RTL support.
   - Utilizes Zustand for client-side state (cart items, current user session, settings, UI modals).
   - Never executes raw SQL or accesses filesystem directly.

2. **Preload Layer (`src/main/preload.ts`)**:
   - Exposes a typed, secure API through `contextBridge.exposeInMainWorld('api', ...)` with `contextIsolation: true` and `nodeIntegration: false`.

3. **IPC & Main Process (`src/main/ipc/`)**:
   - Maps renderer requests to backend application services.
   - Every mutating handler is wrapped in `guard(permission, ...)`, which calls `AuthService.authorize()`: the caller must be logged in and hold the permission (re-read from the database, so role edits apply immediately; `ADMIN` is always allowed). Denied calls return `{ success: false, error }`. The acting user (cashier on a sale, voiding user, stock adjuster) always comes from the session, never from renderer input.
   - The window runs with `sandbox: true`, blocks `window.open`, and blocks navigation outside the app.
   - Handles operating system native events, printer discovery, and file dialogs.

4. **Application Services (`src/application/services/`)**:
   - Coordinates business workflows: `AuthService`, `ProductService`, `SalesService`, `CustomerService`, `InventoryService`, `UserService`, `ReportService`, `SettingsService`, `AuditLogService`.

5. **Domain Layer (`src/domain/`)**:
   - Pure, deterministic calculation functions:
     - `calculationEngine.ts`: High-precision financial arithmetic, item-level discounts, invoice discounts, configurable VAT (default 15%), cash change calculations.
     - `invoiceNumberGenerator.ts`: Sequence-safe invoice formatting (`INV-YYYY-XXXXXX`).

6. **Infrastructure & Repositories (`src/infrastructure/`)**:
   - `ProductRepository`, `CategoryRepository`, `SaleRepository`, `CustomerRepository`, `InventoryRepository`, `UserRepository`, `SettingsRepository`, `AuditLogRepository`.
   - `PasswordHasher`: PBKDF2 with SHA-512 cryptographic hashing.
   - `PrinterService`: ESC/POS binary command buffer generation.
   - `BackupService`: SQLite database copy, integrity checks, and restoration.

---

## 2. Atomic Checkout Transaction Workflow

Every sale is executed inside a single SQLite transaction (`db.transaction(...)`). If any validation fails or an error occurs at any point, the entire operation is automatically rolled back:

```text
[BEGIN TRANSACTION]
   │
   ├─► 1. Validate Cart (non-empty, products active)
   ├─► 2. Validate Stock Availability (unless allow_negative_stock is enabled)
   ├─► 3. Calculate Financial Totals (Subtotal, Discounts, Tax, Grand Total)
   ├─► 4. Validate Tendered Cash Payment (Paid >= Total)
   ├─► 5. Generate Next Unique Invoice Sequence (INV-2026-XXXXXX)
   ├─► 6. Insert Record into 'sales'
   ├─► 7. Insert Item Snapshots into 'sale_items'
   ├─► 8. Insert Record into 'payments'
   ├─► 9. Deduct Quantities from 'products'
   ├─► 10. Insert Audit Record into 'inventory_transactions' (type = 'SALE')
   ├─► 11. Record Sensitive Action in 'audit_logs'
   │
[COMMIT] -> Returns complete Sale and printable ReceiptData
```

---

## 3. Hardware Barcode Scanner & HID Keyboard Handling

Barcode scanners operate as high-speed keyboard input devices. The application incorporates `useBarcodeScanner.ts`:
- Tracks keystroke time intervals (`< 50ms`).
- Buffers characters and detects the terminating `Enter` key.
- Immediately executes a fast database lookup.
- If found, increments cart quantity or appends item and plays visual feedback.
- Focus is automatically returned to the search input for uninterrupted scanning.
