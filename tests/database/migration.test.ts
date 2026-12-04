import { describe, it, expect } from 'vitest';
import initSqlJs from 'sql.js';
import { runMigrations } from '../../src/main/database/migrator';
import { CustomerRepository } from '../../src/infrastructure/repositories/customerRepository';
import { SaleRepository } from '../../src/infrastructure/repositories/saleRepository';
import { SettingsRepository } from '../../src/infrastructure/repositories/settingsRepository';
import { SalesService } from '../../src/application/services/salesService';
import { ProductRepository } from '../../src/infrastructure/repositories/productRepository';

describe('Database Migration & Safe Schema Synchronization', () => {
  it('safely migrates an existing legacy database lacking customer_id and credit columns', async () => {
    const SQL = await initSqlJs();
    const sqlDb = new SQL.Database();

    // 1. Create OLD legacy schema (missing customer_id, debt_amount, etc.)
    sqlDb.exec(`
      CREATE TABLE roles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        description TEXT
      );
      INSERT INTO roles (id, name) VALUES (1, 'ADMIN');

      CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        display_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role_id INTEGER NOT NULL
      );
      INSERT INTO users (id, username, display_name, password_hash, role_id)
      VALUES (1, '72102', 'Alaa Hakim', 'hash123', 1);

      CREATE TABLE products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sku TEXT UNIQUE NOT NULL,
        name_ar TEXT NOT NULL,
        selling_price REAL NOT NULL,
        stock_quantity INTEGER NOT NULL DEFAULT 10,
        active INTEGER NOT NULL DEFAULT 1
      );
      INSERT INTO products (id, sku, name_ar, selling_price, stock_quantity)
      VALUES (1, 'BEV-001', 'عصير برتقال', 2.5, 50);

      -- Old sales table without customer_id or debt_amount
      CREATE TABLE sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        invoice_number TEXT UNIQUE NOT NULL,
        user_id INTEGER NOT NULL,
        subtotal REAL NOT NULL,
        discount_amount REAL NOT NULL DEFAULT 0.0,
        tax_amount REAL NOT NULL DEFAULT 0.0,
        total_amount REAL NOT NULL,
        paid_amount REAL NOT NULL,
        change_amount REAL NOT NULL DEFAULT 0.0,
        payment_method TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'COMPLETED',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      INSERT INTO sales (invoice_number, user_id, subtotal, total_amount, paid_amount, payment_method)
      VALUES ('100001', 1, 10.0, 10.0, 10.0, 'CASH');

      CREATE TABLE sale_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        product_name_snapshot TEXT NOT NULL,
        unit_price REAL NOT NULL,
        quantity INTEGER NOT NULL,
        subtotal REAL NOT NULL,
        total REAL NOT NULL
      );

      CREATE TABLE settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      INSERT INTO settings (key, value) VALUES ('currency_symbol', 'د.أ');
    `);

    // Verify customer_id does NOT exist yet
    const colsBefore = sqlDb.exec("PRAGMA table_info('sales');")[0].values.map((v) => v[1]);
    expect(colsBefore).not.toContain('customer_id');
    expect(colsBefore).not.toContain('debt_amount');

    // 2. Wrap sqlDb to IDatabase interface
    const dbWrapper = {
      exec: (sql: string) => sqlDb.exec(sql),
      prepare: (sql: string) => {
        return {
          run: (...params: any[]) => {
            const stmt = sqlDb.prepare(sql);
            const flat = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
            stmt.run(flat);
            stmt.free();
            let lastId = 0;
            try {
              const res = sqlDb.exec('SELECT last_insert_rowid()');
              if (res.length > 0 && res[0].values.length > 0) {
                lastId = Number(res[0].values[0][0]);
              }
            } catch {}
            return { changes: 1, lastInsertRowid: lastId };
          },
          get: (...params: any[]) => {
            const stmt = sqlDb.prepare(sql);
            const flat = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
            if (flat.length > 0) stmt.bind(flat);
            if (stmt.step()) {
              const res = stmt.getAsObject();
              stmt.free();
              return res;
            }
            stmt.free();
            return undefined;
          },
          all: (...params: any[]) => {
            const stmt = sqlDb.prepare(sql);
            const flat = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
            if (flat.length > 0) stmt.bind(flat);
            const results: any[] = [];
            while (stmt.step()) results.push(stmt.getAsObject());
            stmt.free();
            return results;
          },
        };
      },
      transaction: (fn: any) => fn,
      close: () => sqlDb.close(),
      exportDatabase: () => sqlDb.export(),
      pragma: (str: string) => {
        try {
          sqlDb.exec(`PRAGMA ${str};`);
        } catch {}
      },
    };

    // 3. Run Migrations
    runMigrations(dbWrapper as any);

    // 4. Verify columns have been dynamically and safely added!
    const colsAfter = sqlDb.exec("PRAGMA table_info('sales');")[0].values.map((v) => v[1]);
    expect(colsAfter).toContain('customer_id');
    expect(colsAfter).toContain('customer_name_snapshot');
    expect(colsAfter).toContain('customer_phone_snapshot');
    expect(colsAfter).toContain('debt_amount');

    // Verify existing sales data is preserved
    const oldSale = dbWrapper.prepare("SELECT * FROM sales WHERE invoice_number = '100001'").get() as any;
    expect(oldSale).toBeDefined();
    expect(oldSale.total_amount).toBe(10.0);

    // 5. Test executing a new Credit Sale through the full pipeline
    const customerRepo = new CustomerRepository(dbWrapper as any);
    const saleRepo = new SaleRepository(dbWrapper as any);
    const settingsRepo = new SettingsRepository(dbWrapper as any);
    const productRepo = new ProductRepository(dbWrapper as any);
    const salesService = new SalesService(saleRepo, settingsRepo);

    // Create customer
    const newCust = customerRepo.create({ name: 'موسى عثمان', phone: '0799887766', initial_debt: 0 });
    expect(newCust).toBeDefined();

    // Disable tax for clean 10.00 JD total
    settingsRepo.update({ tax_enabled: false, tax_rate: 0 });

    // Perform credit sale
    const saleRes = salesService.createSale({
      userId: 1,
      userDisplayName: "Ala'a Hakim",
      customerId: newCust.id,
      customerName: newCust.name,
      customerPhone: newCust.phone,
      items: [
        {
          product_id: 1,
          sku: 'BEV-001',
          name_ar: 'عصير برتقال',
          unit_price: 2.5,
          quantity: 4,
          discount_type: 'PERCENTAGE',
          discount_value: 0,
          discount_amount: 0,
          tax_rate: 0,
          tax_amount: 0,
          line_subtotal: 10.0,
          line_total: 10.0,
        },
      ],
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      paymentMethod: 'CREDIT',
      paidAmount: 3.0, // 3 JD down payment, 7 JD debt
    });

    if (!saleRes.success) {
      console.log('MIGRATION SALE ERROR:', saleRes.error);
    }

    expect(saleRes.success).toBe(true);
    expect(saleRes.sale?.customer_id).toBe(newCust.id);
    expect(saleRes.sale?.debt_amount).toBe(7.0);

    // Verify customer balance updated
    const updatedCust = customerRepo.getById(newCust.id)!;
    expect(updatedCust.current_debt_balance).toBe(7.0);

    // Verify customer ledger transaction
    const txs = customerRepo.getTransactions(newCust.id);
    expect(txs.length).toBe(1);
    expect(txs[0].transaction_type).toBe('CREDIT_SALE');
    expect(txs[0].amount).toBe(7.0);
  });
});
