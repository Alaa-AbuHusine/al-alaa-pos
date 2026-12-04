import { IDatabase } from './connection';

/**
 * Returns a Set of lowercase column names present in a table.
 */
function getTableColumns(db: IDatabase, tableName: string): Set<string> {
  try {
    const rows = db.prepare(`PRAGMA table_info(${tableName});`).all() as { name: string }[];
    return new Set((rows || []).map((r) => String(r.name).toLowerCase()));
  } catch {
    return new Set();
  }
}

/**
 * Ensures a column exists on a table, adding it with ALTER TABLE if missing.
 */
function ensureColumn(db: IDatabase, tableName: string, columnName: string, columnDef: string): void {
  try {
    const cols = getTableColumns(db, tableName);
    if (!cols.has(columnName.toLowerCase())) {
      db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef};`);
      console.log(`[Migrator] Added missing column ${tableName}.${columnName}`);
    }
  } catch (err) {
    // If column already exists or table doesn't exist yet, continue safely
    console.warn(`[Migrator] Note for ${tableName}.${columnName}:`, err);
  }
}

/**
 * Safely executes a single SQL statement.
 */
function safeExec(db: IDatabase, sql: string): void {
  try {
    db.exec(sql);
  } catch (err) {
    console.warn('[Migrator] safeExec warning:', err);
  }
}

export function runMigrations(db: IDatabase): void {
  console.log('[Migrator] Starting automatic database schema migration and synchronization...');

  // 1. Enable foreign keys
  safeExec(db, 'PRAGMA foreign_keys = ON;');

  // 2. Create Base Tables if they do not exist
  safeExec(
    db,
    `
    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `
  );

  safeExec(
    db,
    `
    CREATE TABLE IF NOT EXISTS permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      category TEXT NOT NULL
    );
  `
  );

  safeExec(
    db,
    `
    CREATE TABLE IF NOT EXISTS role_permissions (
      role_id INTEGER NOT NULL,
      permission_id INTEGER NOT NULL,
      PRIMARY KEY (role_id, permission_id),
      FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
      FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
    );
  `
  );

  safeExec(
    db,
    `
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role_id INTEGER NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      last_login_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (role_id) REFERENCES roles(id)
    );
  `
  );

  safeExec(
    db,
    `
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name_ar TEXT NOT NULL,
      name_en TEXT,
      parent_id INTEGER,
      active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE SET NULL
    );
  `
  );

  safeExec(
    db,
    `
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT UNIQUE NOT NULL,
      name_ar TEXT NOT NULL,
      name_en TEXT,
      description TEXT,
      category_id INTEGER,
      brand TEXT,
      cost_price REAL NOT NULL DEFAULT 0.0,
      selling_price REAL NOT NULL,
      tax_rate REAL NOT NULL DEFAULT 15.0,
      track_inventory INTEGER NOT NULL DEFAULT 1,
      stock_quantity INTEGER NOT NULL DEFAULT 0,
      low_stock_threshold INTEGER NOT NULL DEFAULT 5,
      active INTEGER NOT NULL DEFAULT 1,
      promo_qty INTEGER DEFAULT NULL,
      promo_price REAL DEFAULT NULL,
      is_promo_active INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
    );
  `
  );

  safeExec(
    db,
    `
    CREATE TABLE IF NOT EXISTS product_barcodes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      barcode TEXT UNIQUE NOT NULL,
      is_primary INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );
  `
  );

  safeExec(
    db,
    `
    CREATE TABLE IF NOT EXISTS inventory_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      transaction_type TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      previous_quantity INTEGER NOT NULL,
      new_quantity INTEGER NOT NULL,
      reference_type TEXT,
      reference_id TEXT,
      user_id INTEGER,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `
  );

  safeExec(
    db,
    `
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      current_debt_balance REAL NOT NULL DEFAULT 0.0,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `
  );

  safeExec(
    db,
    `
    CREATE TABLE IF NOT EXISTS customer_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      transaction_type TEXT NOT NULL,
      amount REAL NOT NULL,
      previous_balance REAL NOT NULL,
      new_balance REAL NOT NULL,
      payment_method TEXT DEFAULT 'CASH',
      reference_id TEXT,
      user_id INTEGER,
      user_display_name TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `
  );

  safeExec(
    db,
    `
    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL,
      customer_id INTEGER DEFAULT NULL,
      customer_name_snapshot TEXT DEFAULT NULL,
      customer_phone_snapshot TEXT DEFAULT NULL,
      subtotal REAL NOT NULL DEFAULT 0.0,
      discount_amount REAL NOT NULL DEFAULT 0.0,
      invoice_discount_type TEXT DEFAULT 'PERCENTAGE',
      invoice_discount_value REAL DEFAULT 0.0,
      tax_amount REAL NOT NULL DEFAULT 0.0,
      total_amount REAL NOT NULL DEFAULT 0.0,
      paid_amount REAL NOT NULL DEFAULT 0.0,
      change_amount REAL NOT NULL DEFAULT 0.0,
      debt_amount REAL NOT NULL DEFAULT 0.0,
      payment_method TEXT NOT NULL DEFAULT 'CASH',
      status TEXT NOT NULL DEFAULT 'COMPLETED',
      notes TEXT DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
    );
  `
  );

  safeExec(
    db,
    `
    CREATE TABLE IF NOT EXISTS sale_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_name_snapshot TEXT NOT NULL,
      barcode_snapshot TEXT,
      unit_price REAL NOT NULL,
      cost_price_snapshot REAL NOT NULL DEFAULT 0.0,
      quantity INTEGER NOT NULL,
      discount_type TEXT NOT NULL DEFAULT 'PERCENTAGE',
      discount_value REAL NOT NULL DEFAULT 0.0,
      discount_amount REAL NOT NULL DEFAULT 0.0,
      tax_rate REAL NOT NULL DEFAULT 15.0,
      tax_amount REAL NOT NULL DEFAULT 0.0,
      subtotal REAL NOT NULL,
      total REAL NOT NULL,
      FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );
  `
  );

  safeExec(
    db,
    `
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_id INTEGER NOT NULL,
      payment_method TEXT NOT NULL,
      amount REAL NOT NULL,
      reference TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE
    );
  `
  );

  safeExec(
    db,
    `
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'string',
      description TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `
  );

  safeExec(
    db,
    `
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      old_value TEXT,
      new_value TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `
  );

  // 3. Dynamic Column Synchronization on Existing Tables
  // Sales Table
  ensureColumn(db, 'sales', 'customer_id', 'INTEGER DEFAULT NULL');
  ensureColumn(db, 'sales', 'customer_name_snapshot', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'sales', 'customer_phone_snapshot', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'sales', 'debt_amount', 'REAL NOT NULL DEFAULT 0.0');
  ensureColumn(db, 'sales', 'paid_amount', 'REAL NOT NULL DEFAULT 0.0');
  ensureColumn(db, 'sales', 'change_amount', 'REAL NOT NULL DEFAULT 0.0');
  ensureColumn(db, 'sales', 'invoice_discount_type', "TEXT DEFAULT 'PERCENTAGE'");
  ensureColumn(db, 'sales', 'invoice_discount_value', 'REAL DEFAULT 0.0');
  ensureColumn(db, 'sales', 'discount_amount', 'REAL NOT NULL DEFAULT 0.0');
  ensureColumn(db, 'sales', 'tax_amount', 'REAL NOT NULL DEFAULT 0.0');
  ensureColumn(db, 'sales', 'subtotal', 'REAL NOT NULL DEFAULT 0.0');
  ensureColumn(db, 'sales', 'total_amount', 'REAL NOT NULL DEFAULT 0.0');
  ensureColumn(db, 'sales', 'payment_method', "TEXT NOT NULL DEFAULT 'CASH'");
  ensureColumn(db, 'sales', 'status', "TEXT NOT NULL DEFAULT 'COMPLETED'");
  ensureColumn(db, 'sales', 'notes', 'TEXT DEFAULT NULL');

  // Products Table
  ensureColumn(db, 'products', 'name_en', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'products', 'description', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'products', 'category_id', 'INTEGER DEFAULT NULL');
  ensureColumn(db, 'products', 'brand', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'products', 'tax_rate', 'REAL NOT NULL DEFAULT 15.0');
  ensureColumn(db, 'products', 'promo_qty', 'INTEGER DEFAULT NULL');
  ensureColumn(db, 'products', 'promo_price', 'REAL DEFAULT NULL');
  ensureColumn(db, 'products', 'is_promo_active', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'products', 'low_stock_threshold', 'INTEGER NOT NULL DEFAULT 5');
  ensureColumn(db, 'products', 'track_inventory', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn(db, 'products', 'cost_price', 'REAL NOT NULL DEFAULT 0.0');

  // Sale Items Table
  ensureColumn(db, 'sale_items', 'barcode_snapshot', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'sale_items', 'cost_price_snapshot', 'REAL NOT NULL DEFAULT 0.0');
  ensureColumn(db, 'sale_items', 'discount_type', "TEXT NOT NULL DEFAULT 'PERCENTAGE'");
  ensureColumn(db, 'sale_items', 'discount_value', 'REAL NOT NULL DEFAULT 0.0');
  ensureColumn(db, 'sale_items', 'discount_amount', 'REAL NOT NULL DEFAULT 0.0');
  ensureColumn(db, 'sale_items', 'tax_rate', 'REAL NOT NULL DEFAULT 15.0');
  ensureColumn(db, 'sale_items', 'tax_amount', 'REAL NOT NULL DEFAULT 0.0');

  // Customers Table
  ensureColumn(db, 'customers', 'current_debt_balance', 'REAL NOT NULL DEFAULT 0.0');
  ensureColumn(db, 'customers', 'notes', 'TEXT DEFAULT NULL');

  // Customer Transactions Table
  ensureColumn(db, 'customer_transactions', 'user_display_name', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'customer_transactions', 'payment_method', "TEXT DEFAULT 'CASH'");
  ensureColumn(db, 'customer_transactions', 'reference_id', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'customer_transactions', 'notes', 'TEXT DEFAULT NULL');

  // Settings Table
  ensureColumn(db, 'settings', 'type', "TEXT NOT NULL DEFAULT 'string'");
  ensureColumn(db, 'settings', 'description', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'settings', 'updated_at', 'DATETIME DEFAULT NULL');

  // Users Table
  ensureColumn(db, 'users', 'last_login_at', 'DATETIME DEFAULT NULL');
  ensureColumn(db, 'users', 'active', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn(db, 'users', 'created_at', 'DATETIME DEFAULT NULL');
  ensureColumn(db, 'users', 'updated_at', 'DATETIME DEFAULT NULL');

  // Categories Table
  ensureColumn(db, 'categories', 'name_en', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'categories', 'parent_id', 'INTEGER DEFAULT NULL');
  ensureColumn(db, 'categories', 'active', 'INTEGER NOT NULL DEFAULT 1');

  // Roles Table
  ensureColumn(db, 'roles', 'description', 'TEXT DEFAULT NULL');

  // Audit Logs Table
  ensureColumn(db, 'audit_logs', 'old_value', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'audit_logs', 'new_value', 'TEXT DEFAULT NULL');
  ensureColumn(db, 'audit_logs', 'entity_id', 'TEXT DEFAULT NULL');

  // 4. Safe Index Creation (Guaranteed to succeed now that columns exist)
  const indexStatements = [
    'CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);',
    'CREATE INDEX IF NOT EXISTS idx_products_name_ar ON products(name_ar);',
    'CREATE INDEX IF NOT EXISTS idx_products_name_en ON products(name_en);',
    'CREATE INDEX IF NOT EXISTS idx_products_active ON products(active);',
    'CREATE INDEX IF NOT EXISTS idx_product_barcodes_barcode ON product_barcodes(barcode);',
    'CREATE INDEX IF NOT EXISTS idx_product_barcodes_product_id ON product_barcodes(product_id);',
    'CREATE INDEX IF NOT EXISTS idx_sales_invoice_number ON sales(invoice_number);',
    'CREATE INDEX IF NOT EXISTS idx_sales_created_at ON sales(created_at);',
    'CREATE INDEX IF NOT EXISTS idx_sales_user_id ON sales(user_id);',
    'CREATE INDEX IF NOT EXISTS idx_sales_customer_id ON sales(customer_id);',
    'CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);',
    'CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name);',
    'CREATE INDEX IF NOT EXISTS idx_customer_tx_customer_id ON customer_transactions(customer_id);',
    'CREATE INDEX IF NOT EXISTS idx_customer_tx_created_at ON customer_transactions(created_at);',
    'CREATE INDEX IF NOT EXISTS idx_sale_items_sale_id ON sale_items(sale_id);',
    'CREATE INDEX IF NOT EXISTS idx_inventory_tx_product_id ON inventory_transactions(product_id);',
    'CREATE INDEX IF NOT EXISTS idx_inventory_tx_created_at ON inventory_transactions(created_at);',
    'CREATE INDEX IF NOT EXISTS idx_payments_sale_id ON payments(sale_id);',
    'CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);',
  ];

  for (const idxSql of indexStatements) {
    safeExec(db, idxSql);
  }

  console.log('[Migrator] Database schema synchronization completed successfully.');
}
