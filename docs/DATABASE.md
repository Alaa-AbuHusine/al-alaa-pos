# Database Schema & Migrations

The application uses an embedded SQLite engine (`sql.js`, WebAssembly) and persists the database file locally. The location is resolved in `src/main/database/connection.ts`:
1. `DB_PATH` environment variable, if set (see `.env.example`).
2. Otherwise the Electron user-data folder: `<userData>/pos.db` (on Windows, under `%APPDATA%`).
3. Outside Electron (e.g. scripts): `./data/pos.db`.

The full DDL lives in `src/main/database/schema.sql`; `migrator.ts` applies it and adds missing columns on startup.

---

## 1. Schema Tables

### `roles`
Stores role names and descriptions.
- `id` (INTEGER PRIMARY KEY)
- `name` (TEXT UNIQUE) — `ADMIN`, `MANAGER`, `CASHIER`
- `description` (TEXT)
- `created_at` (DATETIME)

### `permissions`
Granular application permissions.
- `id` (INTEGER PRIMARY KEY)
- `code` (TEXT UNIQUE) — e.g., `sales.create`, `sales.void`, `inventory.adjust`
- `name_ar` (TEXT)
- `name_en` (TEXT)
- `category` (TEXT)

### `role_permissions`
Join table mapping roles to permissions.
- `role_id` (INTEGER REFERENCES roles)
- `permission_id` (INTEGER REFERENCES permissions)

### `users`
System user accounts with salted password hashes.
- `id` (INTEGER PRIMARY KEY)
- `username` (TEXT UNIQUE)
- `display_name` (TEXT)
- `password_hash` (TEXT) — format: `salt:derivedKey` (PBKDF2/SHA-512)
- `role_id` (INTEGER REFERENCES roles)
- `active` (INTEGER DEFAULT 1)
- `last_login_at` (DATETIME)
- `created_at`, `updated_at` (DATETIME)

### `categories`
Product classification tree.
- `id` (INTEGER PRIMARY KEY)
- `name_ar` (TEXT)
- `name_en` (TEXT)
- `parent_id` (INTEGER REFERENCES categories)
- `active` (INTEGER DEFAULT 1)
- `created_at`, `updated_at` (DATETIME)

### `products`
Product catalog and pricing records.
- `id` (INTEGER PRIMARY KEY)
- `sku` (TEXT UNIQUE)
- `name_ar` (TEXT)
- `name_en` (TEXT)
- `description` (TEXT)
- `category_id` (INTEGER REFERENCES categories)
- `brand` (TEXT)
- `cost_price` (REAL)
- `selling_price` (REAL)
- `tax_rate` (REAL DEFAULT 15.0)
- `track_inventory` (INTEGER DEFAULT 1)
- `stock_quantity` (INTEGER DEFAULT 0)
- `low_stock_threshold` (INTEGER DEFAULT 5)
- `active` (INTEGER DEFAULT 1)
- `created_at`, `updated_at` (DATETIME)

### `product_barcodes`
Supports multiple barcodes per product (EAN-13, EAN-8, UPC, Code 128).
- `id` (INTEGER PRIMARY KEY)
- `product_id` (INTEGER REFERENCES products ON DELETE CASCADE)
- `barcode` (TEXT UNIQUE)
- `is_primary` (INTEGER DEFAULT 0)
- `created_at` (DATETIME)

### `inventory_transactions`
Complete inventory audit trail.
- `id` (INTEGER PRIMARY KEY)
- `product_id` (INTEGER REFERENCES products)
- `transaction_type` (TEXT) — `SALE`, `SALE_RETURN`, `PURCHASE`, `ADJUSTMENT_IN`, `ADJUSTMENT_OUT`, `INITIAL`
- `quantity` (INTEGER)
- `previous_quantity` (INTEGER)
- `new_quantity` (INTEGER)
- `reference_type` (TEXT)
- `reference_id` (TEXT)
- `user_id` (INTEGER REFERENCES users)
- `note` (TEXT)
- `created_at` (DATETIME)

### `customers`
Customer accounts used for credit (debt) sales.
- `id` (INTEGER PRIMARY KEY)
- `name` (TEXT)
- `phone` (TEXT UNIQUE)
- `current_debt_balance` (REAL DEFAULT 0)
- `notes` (TEXT)
- `created_at`, `updated_at` (DATETIME)

### `customer_transactions`
Debt ledger: every change to a customer's balance.
- `id` (INTEGER PRIMARY KEY)
- `customer_id` (INTEGER REFERENCES customers ON DELETE CASCADE)
- `transaction_type` (TEXT) — `CREDIT_SALE`, `DEBT_PAYMENT`, `ADJUSTMENT`
- `amount` (REAL)
- `previous_balance`, `new_balance` (REAL)
- `payment_method` (TEXT DEFAULT `CASH`)
- `reference_id` (TEXT)
- `user_id` (INTEGER REFERENCES users ON DELETE SET NULL)
- `user_display_name` (TEXT)
- `notes` (TEXT)
- `created_at` (DATETIME)

### `sales`
Master invoice sales records.
- `id` (INTEGER PRIMARY KEY)
- `invoice_number` (TEXT UNIQUE) — `INV-YYYY-XXXXXX`
- `user_id` (INTEGER REFERENCES users)
- `subtotal` (REAL)
- `discount_amount` (REAL)
- `invoice_discount_type` (TEXT)
- `invoice_discount_value` (REAL)
- `tax_amount` (REAL)
- `total_amount` (REAL)
- `paid_amount` (REAL)
- `change_amount` (REAL)
- `payment_method` (TEXT) — `CASH`, `CARD`, `SPLIT`
- `status` (TEXT) — `COMPLETED`, `VOIDED`, `REFUNDED`
- `notes` (TEXT)
- `created_at`, `updated_at` (DATETIME)

### `sale_items`
Snapshot of products at the time of sale.
- `id` (INTEGER PRIMARY KEY)
- `sale_id` (INTEGER REFERENCES sales ON DELETE CASCADE)
- `product_id` (INTEGER REFERENCES products)
- `product_name_snapshot` (TEXT)
- `barcode_snapshot` (TEXT)
- `unit_price` (REAL)
- `cost_price_snapshot` (REAL)
- `quantity` (INTEGER)
- `discount_type` (TEXT)
- `discount_value` (REAL)
- `discount_amount` (REAL)
- `tax_rate` (REAL)
- `tax_amount` (REAL)
- `subtotal` (REAL)
- `total` (REAL)

### `payments`
Detailed payment tender records.
- `id` (INTEGER PRIMARY KEY)
- `sale_id` (INTEGER REFERENCES sales ON DELETE CASCADE)
- `payment_method` (TEXT)
- `amount` (REAL)
- `reference` (TEXT)
- `created_at` (DATETIME)

### `settings`
Key-value store for store configurations and hardware preferences.
- `key` (TEXT PRIMARY KEY)
- `value` (TEXT)
- `type` (TEXT) — `string`, `number`, `boolean`, `json`
- `description` (TEXT)
- `updated_at` (DATETIME)

### `audit_logs`
Structured audit log for sensitive administrative and cashier actions.
- `id` (INTEGER PRIMARY KEY)
- `user_id` (INTEGER REFERENCES users)
- `action` (TEXT) — `USER_LOGIN`, `PRODUCT_CREATED`, `STOCK_ADJUSTED`, `SALE_VOIDED`, etc.
- `entity_type` (TEXT)
- `entity_id` (TEXT)
- `old_value` (TEXT)
- `new_value` (TEXT)
- `created_at` (DATETIME)

---

## 2. Performance Indexes

```sql
CREATE INDEX idx_products_sku ON products(sku);
CREATE INDEX idx_products_name_ar ON products(name_ar);
CREATE INDEX idx_products_name_en ON products(name_en);
CREATE INDEX idx_products_active ON products(active);
CREATE INDEX idx_product_barcodes_barcode ON product_barcodes(barcode);
CREATE INDEX idx_product_barcodes_product_id ON product_barcodes(product_id);
CREATE INDEX idx_sales_invoice_number ON sales(invoice_number);
CREATE INDEX idx_sales_created_at ON sales(created_at);
CREATE INDEX idx_sales_user_id ON sales(user_id);
CREATE INDEX idx_sale_items_sale_id ON sale_items(sale_id);
CREATE INDEX idx_inventory_tx_product_id ON inventory_transactions(product_id);
CREATE INDEX idx_inventory_tx_created_at ON inventory_transactions(created_at);
CREATE INDEX idx_payments_sale_id ON payments(sale_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);
```
