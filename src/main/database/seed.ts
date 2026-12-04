import { IDatabase } from './connection';
import { hashPassword } from '../../infrastructure/security/passwordHasher';
import { PERMISSIONS, ROLE_DEFAULT_PERMISSIONS } from '../../shared/constants/permissions';
import { DEFAULT_SETTINGS } from '../../shared/constants/defaults';

export function seedDatabase(db: IDatabase): void {
  const seedTx = db.transaction(() => {
    // 1. Seed Roles
    const insertRole = db.prepare('INSERT OR IGNORE INTO roles (name, description) VALUES (?, ?)');
    insertRole.run('ADMIN', 'مسؤول النظام - صلاحيات كاملة / System Administrator');
    insertRole.run('CASHIER', 'كاشير - عمليات نقطة البيع / Cashier POS Operations');

    // 2. Seed Permissions
    const insertPerm = db.prepare(
      'INSERT OR IGNORE INTO permissions (code, name_ar, name_en, category) VALUES (?, ?, ?, ?)'
    );

    const permsList = [
      { code: PERMISSIONS.PRODUCTS_VIEW, ar: 'عرض المنتجات', en: 'View Products', cat: 'Products' },
      { code: PERMISSIONS.PRODUCTS_CREATE, ar: 'إضافة منتجات', en: 'Create Products', cat: 'Products' },
      { code: PERMISSIONS.PRODUCTS_EDIT, ar: 'تعديل منتجات', en: 'Edit Products', cat: 'Products' },
      { code: PERMISSIONS.PRODUCTS_DELETE, ar: 'حذف/تعطيل منتجات', en: 'Delete Products', cat: 'Products' },

      { code: PERMISSIONS.INVENTORY_VIEW, ar: 'عرض المخزون', en: 'View Inventory', cat: 'Inventory' },
      { code: PERMISSIONS.INVENTORY_ADJUST, ar: 'تعديل كميات المخزون', en: 'Adjust Inventory', cat: 'Inventory' },

      { code: PERMISSIONS.SALES_CREATE, ar: 'إنشاء مبيعات', en: 'Create Sales', cat: 'Sales' },
      { code: PERMISSIONS.SALES_VIEW, ar: 'عرض سجل الفواتير', en: 'View Sales History', cat: 'Sales' },
      { code: PERMISSIONS.SALES_VOID, ar: 'إلغاء الفواتير', en: 'Void Sales', cat: 'Sales' },
      { code: PERMISSIONS.SALES_REFUND, ar: 'استرجاع الفواتير', en: 'Refund Sales', cat: 'Sales' },

      { code: PERMISSIONS.DISCOUNT_APPLY, ar: 'تطبيق الخصومات', en: 'Apply Discounts', cat: 'Discounts' },
      { code: PERMISSIONS.DISCOUNT_OVERRIDE_PRICE, ar: 'تعديل سعر البيع', en: 'Override Price', cat: 'Discounts' },

      { code: PERMISSIONS.USERS_VIEW, ar: 'عرض المستخدمين', en: 'View Users', cat: 'Users' },
      { code: PERMISSIONS.USERS_CREATE, ar: 'إضافة مستخدمين', en: 'Create Users', cat: 'Users' },
      { code: PERMISSIONS.USERS_EDIT, ar: 'تعديل المستخدمين', en: 'Edit Users', cat: 'Users' },

      { code: PERMISSIONS.REPORTS_VIEW, ar: 'عرض التقارير', en: 'View Reports', cat: 'Reports' },

      { code: PERMISSIONS.CUSTOMERS_VIEW, ar: 'عرض الزبائن والديون', en: 'View Customers', cat: 'Customers' },
      { code: PERMISSIONS.CUSTOMERS_MANAGE, ar: 'إدارة الزبائن والديون', en: 'Manage Customers', cat: 'Customers' },

      { code: PERMISSIONS.SETTINGS_VIEW, ar: 'عرض الإعدادات', en: 'View Settings', cat: 'Settings' },
      { code: PERMISSIONS.SETTINGS_EDIT, ar: 'تعديل الإعدادات', en: 'Edit Settings', cat: 'Settings' },
      { code: PERMISSIONS.BACKUP_MANAGE, ar: 'إدارة النسخ الاحتياطي', en: 'Manage Backup', cat: 'Settings' },
    ];

    const existingCodes = new Set(
      (db.prepare('SELECT code FROM permissions').all() as { code: string }[]).map((p) => p.code),
    );
    for (const p of permsList) {
      insertPerm.run(p.code, p.ar, p.en, p.cat);
    }

    // Grant role defaults only for permissions that are new to this database
    // (all of them on a fresh install). Re-granting on every launch would undo
    // permissions an administrator deliberately removed from a role.
    const allRoles = db.prepare('SELECT id, name FROM roles').all() as { id: number; name: string }[];
    const allPermissions = db.prepare('SELECT id, code FROM permissions').all() as { id: number; code: string }[];
    const permMap = new Map(
      allPermissions.filter((p) => !existingCodes.has(p.code)).map((p) => [p.code, p.id]),
    );

    const insertRolePerm = db.prepare(
      'INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)'
    );

    const allPermMap = new Map(allPermissions.map((p) => [p.code, p.id]));
    const countRolePerms = db.prepare('SELECT COUNT(*) as count FROM role_permissions WHERE role_id = ?');

    for (const role of allRoles) {
      const codes = ROLE_DEFAULT_PERMISSIONS[role.name] || [];
      // A role with no permissions at all (e.g. just created) gets the full default set.
      const roleIsEmpty = (countRolePerms.get(role.id) as { count: number }).count === 0;
      const lookup = roleIsEmpty ? allPermMap : permMap;
      for (const code of codes) {
        const permId = lookup.get(code);
        if (permId) {
          insertRolePerm.run(role.id, permId);
        }
      }
    }

    // 3. Seed the default Administrator (72102 / 2005) only when the store has no
    //    active administrator yet. Existing accounts are never modified, so a changed
    //    password survives restarts.
    const adminRole = db.prepare("SELECT id FROM roles WHERE name = 'ADMIN'").get() as { id: number } | undefined;
    if (adminRole) {
      const activeAdmin = db
        .prepare('SELECT id FROM users WHERE role_id = ? AND active = 1')
        .get(adminRole.id) as { id: number } | undefined;

      if (!activeAdmin) {
        const existingUser72102 = db
          .prepare("SELECT id FROM users WHERE LOWER(TRIM(username)) = '72102'")
          .get() as { id: number } | undefined;

        if (existingUser72102) {
          // Recovery path: no admin can log in, so restore the default admin account.
          db.prepare('UPDATE users SET password_hash = ?, role_id = ?, active = 1 WHERE id = ?').run(
            hashPassword('2005'),
            adminRole.id,
            existingUser72102.id,
          );
          console.log('[Seed] No active administrator found: restored default admin 72102.');
        } else {
          db.prepare(
            'INSERT INTO users (username, display_name, password_hash, role_id, active) VALUES (?, ?, ?, ?, 1)',
          ).run('72102', "Ala'a Hakim", hashPassword('2005'), adminRole.id);
          console.log('[Seed] Default admin user 72102 created.');
        }
      }
    }

    // 4. Seed Settings
    const countSettings = db.prepare('SELECT COUNT(*) as count FROM settings').get() as { count: number };
    if (countSettings.count === 0) {
      const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value, type, description) VALUES (?, ?, ?, ?)');
      for (const [key, val] of Object.entries(DEFAULT_SETTINGS)) {
        const type = typeof val;
        const stringVal = type === 'object' ? JSON.stringify(val) : String(val);
        insertSetting.run(key, stringVal, type, `System setting for ${key}`);
      }
    } else {
      // Make sure settings added in newer versions exist, without overwriting
      // values the store has already customised.
      const insertMissing = db.prepare(
        'INSERT OR IGNORE INTO settings (key, value, type, description) VALUES (?, ?, ?, ?)',
      );
      for (const [key, val] of Object.entries(DEFAULT_SETTINGS)) {
        const type = typeof val;
        const stringVal = type === 'object' ? JSON.stringify(val) : String(val);
        insertMissing.run(key, stringVal, type, `System setting for ${key}`);
      }
    }

    // 5. Seed Categories
    const countCats = db.prepare('SELECT COUNT(*) as count FROM categories').get() as { count: number };
    if (countCats.count === 0) {
      const insertCat = db.prepare('INSERT OR IGNORE INTO categories (name_ar, name_en) VALUES (?, ?)');
      insertCat.run('المشروبات والغازيات', 'Beverages & Soft Drinks');
      insertCat.run('الألبان والأجبان', 'Dairy & Cheese');
      insertCat.run('المخبوزات والحلويات', 'Bakery & Sweets');
      insertCat.run('المواد الغذائية والمعلبات', 'Groceries & Canned Goods');
      insertCat.run('العناية الشخصية والمنظفات', 'Personal Care & Detergents');
    }

    // 6. Seed Sample Products & Barcodes
    const countProds = db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number };
    if (countProds.count === 0) {
      const cats = db.prepare('SELECT id, name_en FROM categories').all() as { id: number; name_en: string }[];
      const catMap = new Map(cats.map((c) => [c.name_en, c.id]));

      const insertProd = db.prepare(`
        INSERT INTO products (
          sku, name_ar, name_en, description, category_id, brand,
          cost_price, selling_price, tax_rate, track_inventory, stock_quantity, low_stock_threshold, active,
          promo_qty, promo_price, is_promo_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
      `);

      const insertBarcode = db.prepare(`
        INSERT OR IGNORE INTO product_barcodes (product_id, barcode, is_primary) VALUES (?, ?, ?)
      `);

      const sampleProducts = [
        {
          sku: 'PRD-001',
          ar: 'حليب كامل الدسم المراعي 1 لتر',
          en: 'Almarai Full Cream Milk 1L',
          cat: catMap.get('Dairy & Cheese') || 1,
          brand: 'المراعي / Almarai',
          cost: 1.10,
          price: 1.50,
          stock: 45,
          barcodes: ['6281007001015', '1001'],
          promoQty: null,
          promoPrice: null,
          isPromoActive: 0,
        },
        {
          sku: 'BEV-001',
          ar: 'كوكاكولا علبة 330 مل',
          en: 'Coca Cola Can 330ml',
          cat: catMap.get('Beverages & Soft Drinks') || 1,
          brand: 'Coca Cola',
          cost: 0.35,
          price: 0.50,
          stock: 120,
          barcodes: ['6281001230011', '5449000000996', '1002'],
          promoQty: 3,
          promoPrice: 1.00,
          isPromoActive: 1,
        },
        {
          sku: 'PRD-003',
          ar: 'خبز توست أبيض كبير',
          en: 'White Toast Bread Large',
          cat: catMap.get('Bakery & Sweets') || 1,
          brand: 'المخبز الآلي',
          cost: 0.70,
          price: 1.00,
          stock: 25,
          barcodes: ['6281007002022', '1003'],
          promoQty: null,
          promoPrice: null,
          isPromoActive: 0,
        },
        {
          sku: 'PRD-004',
          ar: 'أرز بسمتي الشعلان 5 كغم',
          en: 'Al Shalan Basmati Rice 5kg',
          cat: catMap.get('Groceries & Canned Goods') || 1,
          brand: 'الشعلان',
          cost: 5.20,
          price: 6.75,
          stock: 15,
          barcodes: ['6281007003039', '1004'],
          promoQty: null,
          promoPrice: null,
          isPromoActive: 0,
        },
        {
          sku: 'PRD-005',
          ar: 'زيت دوار الشمس عافية 1.5 لتر',
          en: 'Afia Sunflower Oil 1.5L',
          cat: catMap.get('Groceries & Canned Goods') || 1,
          brand: 'عافية',
          cost: 2.80,
          price: 3.50,
          stock: 30,
          barcodes: ['6281007004046', '1005'],
          promoQty: null,
          promoPrice: null,
          isPromoActive: 0,
        },
        {
          sku: 'PRD-006',
          ar: 'شاي لبتون أكياس 100 كيس',
          en: 'Lipton Yellow Label Tea 100 Bags',
          cat: catMap.get('Beverages & Soft Drinks') || 1,
          brand: 'Lipton',
          cost: 2.10,
          price: 2.90,
          stock: 40,
          barcodes: ['6281007005053', '1006'],
          promoQty: null,
          promoPrice: null,
          isPromoActive: 0,
        },
        {
          sku: 'PRD-007',
          ar: 'جبنة كيري 24 قطعة',
          en: 'Kiri Cheese 24 Portions',
          cat: catMap.get('Dairy & Cheese') || 1,
          brand: 'Kiri',
          cost: 2.40,
          price: 3.25,
          stock: 20,
          barcodes: ['6281007006060', '1007'],
          promoQty: null,
          promoPrice: null,
          isPromoActive: 0,
        },
        {
          sku: 'PRD-008',
          ar: 'شامبو بانتين 400 مل',
          en: 'Pantene Pro-V Shampoo 400ml',
          cat: catMap.get('Personal Care & Detergents') || 1,
          brand: 'Pantene',
          cost: 2.00,
          price: 2.75,
          stock: 18,
          barcodes: ['6281007007077', '1008'],
          promoQty: null,
          promoPrice: null,
          isPromoActive: 0,
        },
        {
          sku: 'PRD-009',
          ar: 'مياه معدنية أروى 500 مل',
          en: 'Arwa Mineral Water 500ml',
          cat: catMap.get('Beverages & Soft Drinks') || 1,
          brand: 'أروى',
          cost: 0.15,
          price: 0.25,
          stock: 200,
          barcodes: ['6281007008084', '1009'],
          promoQty: 5,
          promoPrice: 1.00,
          isPromoActive: 1,
        },
        {
          sku: 'PRD-010',
          ar: 'بسكويت أوريو الأصلي 38 غرام',
          en: 'Oreo Original Biscuit 38g',
          cat: catMap.get('Bakery & Sweets') || 1,
          brand: 'Oreo',
          cost: 0.25,
          price: 0.40,
          stock: 80,
          barcodes: ['6281007009091', '1010'],
          promoQty: null,
          promoPrice: null,
          isPromoActive: 0,
        },
      ];

      for (const p of sampleProducts) {
        const prodInfo = insertProd.run(
          p.sku,
          p.ar,
          p.en,
          `وصف تجريبي لـ ${p.ar}`,
          p.cat,
          p.brand,
          p.cost,
          p.price,
          15.0,
          1,
          p.stock,
          5,
          p.promoQty || null,
          p.promoPrice || null,
          p.isPromoActive || 0
        );

        const prodId = Number(prodInfo.lastInsertRowid);
        p.barcodes.forEach((code, idx) => {
          insertBarcode.run(prodId, code, idx === 0 ? 1 : 0);
        });
      }
    }
  });

  seedTx();
}
