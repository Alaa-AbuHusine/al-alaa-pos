import {
  Product,
  Category,
  Sale,
  Customer,
  CustomerTransaction,
  InventoryTransaction,
  UserSummary,
  Role,
  Permission,
  SystemSettings,
  AuditLog,
  LowStockItem,
  DailyReportSummary,
} from '../../shared/types/models.types';
import {
  CreateProductInput,
  UpdateProductInput,
  CreateSaleInput,
  CreateCustomerInput,
  UpdateCustomerInput,
  CustomerPaymentInput,
  StockAdjustmentInput,
  CreateUserInput,
  UpdateUserInput,
  IpcApi,
} from '../../shared/types/ipc.types';
import { ReceiptData, PrinterDevice, PrintResult } from '../../shared/types/printer.types';
import { PERMISSIONS, ROLE_DEFAULT_PERMISSIONS } from '../../shared/constants/permissions';
import { DEFAULT_SETTINGS } from '../../shared/constants/defaults';
import { calculateCartTotals, calculateCashChange, roundMoney } from '../../domain/calculationEngine';
import { formatInvoiceNumber } from '../../domain/invoiceNumberGenerator';
import { formatTime12h, toLocalDateString } from '../../shared/utils/dateTime';

const STORAGE_KEYS = {
  PRODUCTS: 'pos_demo_products',
  CATEGORIES: 'pos_demo_categories',
  SALES: 'pos_demo_sales',
  CUSTOMERS: 'pos_demo_customers',
  CUSTOMER_TXS: 'pos_demo_customer_txs',
  INVENTORY_TXS: 'pos_demo_inventory_txs',
  SETTINGS: 'pos_demo_settings',
  USERS: 'pos_demo_users',
  SESSION: 'pos_demo_session',
  AUDIT_LOGS: 'pos_demo_audit_logs',
};

const INITIAL_CATEGORIES: Category[] = [
  {
    id: 1,
    name_ar: 'المشروبات والغازيات',
    name_en: 'Beverages & Soft Drinks',
    active: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 2,
    name_ar: 'الألبان والأجبان',
    name_en: 'Dairy & Cheese',
    active: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 3,
    name_ar: 'المخبوزات والحلويات',
    name_en: 'Bakery & Sweets',
    active: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 4,
    name_ar: 'المواد الغذائية والمعلبات',
    name_en: 'Groceries & Canned Goods',
    active: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 5,
    name_ar: 'العناية الشخصية والمنظفات',
    name_en: 'Personal Care & Detergents',
    active: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const INITIAL_PRODUCTS: Product[] = [
  {
    id: 1,
    sku: 'BEV-001',
    name_ar: 'كوكاكولا علبة 330 مل',
    name_en: 'Coca-Cola Can 330ml',
    category_id: 1,
    category_name_ar: 'المشروبات والغازيات',
    brand: 'Coca-Cola',
    cost_price: 2.0,
    selling_price: 3.5,
    tax_rate: 15,
    track_inventory: 1,
    stock_quantity: 48,
    low_stock_threshold: 5,
    active: 1,
    primary_barcode: '6281001230011',
    barcodes: [
      { id: 1, product_id: 1, barcode: '6281001230011', is_primary: 1, created_at: new Date().toISOString() },
      { id: 2, product_id: 1, barcode: '10011', is_primary: 0, created_at: new Date().toISOString() },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 2,
    sku: 'BEV-002',
    name_ar: 'عصير برتقال طبيعي المراعي 1 لتر',
    name_en: 'Almarai Fresh Orange Juice 1L',
    category_id: 1,
    category_name_ar: 'المشروبات والغازيات',
    brand: 'Almarai',
    cost_price: 7.5,
    selling_price: 11.0,
    tax_rate: 15,
    track_inventory: 1,
    stock_quantity: 20,
    low_stock_threshold: 5,
    active: 1,
    primary_barcode: '6281001230028',
    barcodes: [
      { id: 3, product_id: 2, barcode: '6281001230028', is_primary: 1, created_at: new Date().toISOString() },
      { id: 4, product_id: 2, barcode: '10028', is_primary: 0, created_at: new Date().toISOString() },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 3,
    sku: 'DAIRY-001',
    name_ar: 'حليب كامل الدسم المراعي 2 لتر',
    name_en: 'Almarai Full Cream Milk 2L',
    category_id: 2,
    category_name_ar: 'الألبان والأجبان',
    brand: 'Almarai',
    cost_price: 8.0,
    selling_price: 12.0,
    tax_rate: 15,
    track_inventory: 1,
    stock_quantity: 30,
    low_stock_threshold: 5,
    active: 1,
    primary_barcode: '6281001230035',
    barcodes: [
      { id: 5, product_id: 3, barcode: '6281001230035', is_primary: 1, created_at: new Date().toISOString() },
      { id: 6, product_id: 3, barcode: '10035', is_primary: 0, created_at: new Date().toISOString() },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 4,
    sku: 'DAIRY-002',
    name_ar: 'جبنة فيتا يونانية 500 جرام',
    name_en: 'Greek Feta Cheese 500g',
    category_id: 2,
    category_name_ar: 'الألبان والأجبان',
    brand: 'Dodoni',
    cost_price: 15.0,
    selling_price: 22.5,
    tax_rate: 15,
    track_inventory: 1,
    stock_quantity: 15,
    low_stock_threshold: 5,
    active: 1,
    primary_barcode: '6281001230042',
    barcodes: [
      { id: 7, product_id: 4, barcode: '6281001230042', is_primary: 1, created_at: new Date().toISOString() },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 5,
    sku: 'BAK-001',
    name_ar: 'خبز توست أبيض لوزين 600 جرام',
    name_en: 'Lusine White Sliced Toast Bread 600g',
    category_id: 3,
    category_name_ar: 'المخبوزات والحلويات',
    brand: 'Lusine',
    cost_price: 4.0,
    selling_price: 6.5,
    tax_rate: 15,
    track_inventory: 1,
    stock_quantity: 25,
    low_stock_threshold: 5,
    active: 1,
    primary_barcode: '6281001230059',
    barcodes: [
      { id: 8, product_id: 5, barcode: '6281001230059', is_primary: 1, created_at: new Date().toISOString() },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 6,
    sku: 'GROC-001',
    name_ar: 'أرز بسمتي الشعلان 5 كجم',
    name_en: 'Al Shalan Basmati Rice 5kg',
    category_id: 4,
    category_name_ar: 'المواد الغذائية والمعلبات',
    brand: 'Al Shalan',
    cost_price: 38.0,
    selling_price: 49.0,
    tax_rate: 15,
    track_inventory: 1,
    stock_quantity: 12,
    low_stock_threshold: 5,
    active: 1,
    primary_barcode: '6281001230066',
    barcodes: [
      { id: 9, product_id: 6, barcode: '6281001230066', is_primary: 1, created_at: new Date().toISOString() },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 7,
    sku: 'GROC-002',
    name_ar: 'زيت دوار الشمس عافية 1.5 لتر',
    name_en: 'Afia Sunflower Oil 1.5L',
    category_id: 4,
    category_name_ar: 'المواد الغذائية والمعلبات',
    brand: 'Afia',
    cost_price: 18.0,
    selling_price: 24.0,
    tax_rate: 15,
    track_inventory: 1,
    stock_quantity: 18,
    low_stock_threshold: 5,
    active: 1,
    primary_barcode: '6281001230073',
    barcodes: [
      { id: 10, product_id: 7, barcode: '6281001230073', is_primary: 1, created_at: new Date().toISOString() },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 8,
    sku: 'SNK-001',
    name_ar: 'شيبس ليز بالملح والخل 160 جرام',
    name_en: 'Lays Salt & Vinegar Chips 160g',
    category_id: 3,
    category_name_ar: 'المخبوزات والحلويات',
    brand: 'Lays',
    cost_price: 4.5,
    selling_price: 7.0,
    tax_rate: 15,
    track_inventory: 1,
    stock_quantity: 35,
    low_stock_threshold: 5,
    active: 1,
    primary_barcode: '6281001230080',
    barcodes: [
      { id: 11, product_id: 8, barcode: '6281001230080', is_primary: 1, created_at: new Date().toISOString() },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const INITIAL_ROLES: Role[] = [
  {
    id: 1,
    name: 'ADMIN',
    description: 'مسؤول النظام - صلاحيات كاملة',
    created_at: new Date().toISOString(),
    permissions: Object.values(PERMISSIONS),
  },
  {
    id: 2,
    name: 'CASHIER',
    description: 'كاشير - عمليات نقطة البيع',
    created_at: new Date().toISOString(),
    permissions: ROLE_DEFAULT_PERMISSIONS['CASHIER'],
  },
];

interface StoredUser extends UserSummary {
  password?: string;
}

const INITIAL_USERS: StoredUser[] = [
  {
    id: 1,
    username: '72102',
    display_name: "Ala'a Hakim",
    role_id: 1,
    role_name: 'ADMIN',
    active: 1,
    password: '2005',
    created_at: new Date().toISOString(),
  },
];

const INITIAL_CUSTOMERS: Customer[] = [
  {
    id: 1,
    name: 'أحمد محمود القيسي',
    phone: '0791234567',
    current_debt_balance: 45.0,
    notes: 'عميل مميز - متجر الجوار',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 2,
    name: 'خالد عبد الله النجار',
    phone: '0787654321',
    current_debt_balance: 0.0,
    notes: 'سداد منتظم',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 3,
    name: 'مؤسسة الوفاء للتجارة',
    phone: '0770001122',
    current_debt_balance: 120.5,
    notes: 'حساب توريدات أسبوعي',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export function setupBrowserApiFallback(): void {
  if (typeof window.api !== 'undefined') return;

  console.info('[POS System] Web Browser Mode: In-Memory/LocalStorage API Fallback initialized.');

  const load = <T>(key: string, fallback: T): T => {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : fallback;
    } catch {
      return fallback;
    }
  };

  const save = <T>(key: string, data: T): void => {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
      console.warn('LocalStorage error', e);
    }
  };

  // Seed default data if storage empty
  if (!localStorage.getItem(STORAGE_KEYS.CATEGORIES)) save(STORAGE_KEYS.CATEGORIES, INITIAL_CATEGORIES);
  if (!localStorage.getItem(STORAGE_KEYS.PRODUCTS)) save(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
  if (!localStorage.getItem(STORAGE_KEYS.USERS)) save(STORAGE_KEYS.USERS, INITIAL_USERS);
  if (!localStorage.getItem(STORAGE_KEYS.CUSTOMERS)) save(STORAGE_KEYS.CUSTOMERS, INITIAL_CUSTOMERS);
  if (!localStorage.getItem(STORAGE_KEYS.CUSTOMER_TXS)) save(STORAGE_KEYS.CUSTOMER_TXS, []);
  if (!localStorage.getItem('pos_roles')) save('pos_roles', INITIAL_ROLES);
  if (!localStorage.getItem(STORAGE_KEYS.SETTINGS)) save(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
  if (!localStorage.getItem(STORAGE_KEYS.SALES)) save(STORAGE_KEYS.SALES, []);
  if (!localStorage.getItem(STORAGE_KEYS.INVENTORY_TXS)) save(STORAGE_KEYS.INVENTORY_TXS, []);
  if (!localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS)) save(STORAGE_KEYS.AUDIT_LOGS, []);

  const fallbackApi: IpcApi = {
    auth: {
      login: async ({ username, password }: { username: string; password: string }) => {
        const users = load<StoredUser[]>(STORAGE_KEYS.USERS, INITIAL_USERS);
        const cleanUser = username.trim().toLowerCase();
        const user = users.find(
          (u) =>
            u.username.toLowerCase() === cleanUser ||
            (cleanUser === '72102' && u.username === 'cashier') ||
            (cleanUser === '1001' && u.username === 'admin')
        );
        if (!user || user.password !== password) {
          return { success: false, error: 'الرقم الوظيفي أو كلمة المرور غير صحيحة / Invalid employee ID or password' };
        }
        if (user.active === 0) {
          return { success: false, error: 'هذا الحساب معطل، يرجى مراجعة مسؤول النظام / Account is deactivated' };
        }
        const role = INITIAL_ROLES.find((r) => r.id === user.role_id) || INITIAL_ROLES[2];
        const permissions = role.permissions || [];
        save(STORAGE_KEYS.SESSION, { user, permissions });
        return { success: true, user, permissions };
      },
      logout: async () => {
        localStorage.removeItem(STORAGE_KEYS.SESSION);
        return true;
      },
      getCurrentSession: async () => {
        const session = load<any>(STORAGE_KEYS.SESSION, null);
        return session ? { user: session.user, permissions: session.permissions } : { user: null, permissions: [] };
      },
    },

    products: {
      search: async (query: string, limit?: number) => {
        const list = load<Product[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
        const q = query.toLowerCase();
        const res = list.filter(
          (p) =>
            p.active === 1 &&
            (p.name_ar.toLowerCase().includes(q) ||
              (p.name_en && p.name_en.toLowerCase().includes(q)) ||
              p.sku.toLowerCase().includes(q) ||
              p.barcodes?.some((b) => b.barcode.toLowerCase().includes(q)))
        );
        return limit ? res.slice(0, limit) : res;
      },
      findByBarcode: async (barcode: string) => {
        const list = load<Product[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
        const clean = barcode.trim();
        return (
          list.find(
            (p) =>
              p.active === 1 &&
              (p.primary_barcode === clean ||
                p.sku.toLowerCase() === clean.toLowerCase() ||
                p.barcodes?.some((b) => b.barcode === clean))
          ) || null
        );
      },
      getById: async (id: number) => {
        const list = load<Product[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
        return list.find((p) => p.id === id) || null;
      },
      getAll: async (options?: { category_id?: number; activeOnly?: boolean; search?: string }) => {
        let list = load<Product[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
        if (options?.category_id) {
          list = list.filter((p) => p.category_id === options.category_id);
        }
        if (options?.activeOnly) {
          list = list.filter((p) => p.active === 1);
        }
        if (options?.search) {
          const q = options.search.toLowerCase();
          list = list.filter(
            (p) =>
              p.name_ar.toLowerCase().includes(q) ||
              (p.name_en && p.name_en.toLowerCase().includes(q)) ||
              p.sku.toLowerCase().includes(q) ||
              p.barcodes?.some((b) => b.barcode.toLowerCase().includes(q))
          );
        }
        return list;
      },
      create: async (data: CreateProductInput) => {
        const list = load<Product[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
        const cats = load<Category[]>(STORAGE_KEYS.CATEGORIES, INITIAL_CATEGORIES);
        const cat = cats.find((c) => c.id === data.category_id);
        const nextId = (list.length > 0 ? Math.max(...list.map((p) => p.id)) : 0) + 1;

        const newProd: Product = {
          id: nextId,
          sku: data.sku,
          name_ar: data.name_ar,
          name_en: data.name_en,
          category_id: data.category_id || null,
          category_name_ar: cat?.name_ar,
          cost_price: data.cost_price,
          selling_price: data.selling_price,
          tax_rate: data.tax_rate ?? 15,
          track_inventory: data.track_inventory ?? 1,
          stock_quantity: data.initial_stock ?? 0,
          low_stock_threshold: data.low_stock_threshold ?? 5,
          active: 1,
          primary_barcode: data.barcodes?.[0]?.barcode || undefined,
          barcodes: data.barcodes?.map((b, idx) => ({
            id: idx + 1,
            product_id: nextId,
            barcode: b.barcode,
            is_primary: b.is_primary,
            created_at: new Date().toISOString(),
          })),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        list.push(newProd);
        save(STORAGE_KEYS.PRODUCTS, list);
        return { success: true, product: newProd };
      },
      update: async (data: UpdateProductInput) => {
        const list = load<Product[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
        const idx = list.findIndex((p) => p.id === data.id);
        if (idx === -1) return { success: false, error: 'المنتج غير موجود / Product not found' };

        const current = list[idx];
        const updated: Product = {
          ...current,
          ...data,
          primary_barcode: data.barcodes?.find((b) => b.is_primary)?.barcode || current.primary_barcode,
          barcodes: data.barcodes?.map((b, bIdx) => ({
            id: bIdx + 1,
            product_id: data.id,
            barcode: b.barcode,
            is_primary: b.is_primary,
            created_at: new Date().toISOString(),
          })) || current.barcodes,
          updated_at: new Date().toISOString(),
        };
        list[idx] = updated;
        save(STORAGE_KEYS.PRODUCTS, list);
        return { success: true, product: updated };
      },
      delete: async (id: number) => {
        const list = load<Product[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
        const prod = list.find((p) => p.id === id);
        if (prod) {
          prod.active = 0;
          save(STORAGE_KEYS.PRODUCTS, list);
        }
        return { success: true };
      },
    },

    categories: {
      getAll: async () => load<Category[]>(STORAGE_KEYS.CATEGORIES, INITIAL_CATEGORIES),
      create: async (data: { name_ar: string; name_en?: string; parent_id?: number }) => {
        const list = load<Category[]>(STORAGE_KEYS.CATEGORIES, INITIAL_CATEGORIES);
        const nextId = list.length + 1;
        const newCat: Category = {
          id: nextId,
          name_ar: data.name_ar,
          name_en: data.name_en || '',
          parent_id: data.parent_id || null,
          active: 1,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        list.push(newCat);
        save(STORAGE_KEYS.CATEGORIES, list);
        return { success: true, category: newCat };
      },
      update: async (data: { id: number; name_ar: string; name_en?: string; active: number }) => {
        const list = load<Category[]>(STORAGE_KEYS.CATEGORIES, INITIAL_CATEGORIES);
        const cat = list.find((c) => c.id === data.id);
        if (!cat) return { success: false, error: 'التصنيف غير موجود / Category not found' };
        cat.name_ar = data.name_ar;
        if (data.name_en !== undefined) cat.name_en = data.name_en;
        cat.active = data.active;
        save(STORAGE_KEYS.CATEGORIES, list);
        return { success: true, category: cat };
      },
      delete: async (id: number) => {
        const list = load<Category[]>(STORAGE_KEYS.CATEGORIES, INITIAL_CATEGORIES);
        const cat = list.find((c) => c.id === id);
        if (cat) cat.active = 0;
        save(STORAGE_KEYS.CATEGORIES, list);
        return { success: true };
      },
    },

    sales: {
      create: async (data: CreateSaleInput) => {
        const products = load<Product[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
        const sales = load<Sale[]>(STORAGE_KEYS.SALES, []);
        const txs = load<InventoryTransaction[]>(STORAGE_KEYS.INVENTORY_TXS, []);
        const settings = load<SystemSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS as SystemSettings);

        // 1. Stock validation
        for (const item of data.items) {
          const p = products.find((x) => x.id === item.product_id);
          if (!p || p.active === 0) {
            return { success: false, error: `المنتج ${item.name_ar} غير متوفر للبيع / Product [${item.name_ar}] is not available for sale` };
          }
          if (p.track_inventory && !settings.allow_negative_stock && p.stock_quantity < item.quantity) {
            return { success: false, error: `الكمية غير متوفرة من [${p.name_ar}]. المتاح: ${p.stock_quantity} / Not enough stock for [${p.name_ar}]. Available: ${p.stock_quantity}` };
          }
        }

        // 2. Financial calculation
        const totals = calculateCartTotals(
          data.items,
          data.invoiceDiscountType,
          data.invoiceDiscountValue,
          settings.tax_rate,
          settings.tax_enabled
        );

        let paidAmount = roundMoney(data.paidAmount);
        let changeAmount = 0;
        if (data.paymentMethod === 'CASH') {
          const cashVal = calculateCashChange(totals.grandTotal, paidAmount);
          if (!cashVal.isValid) {
            return { success: false, error: 'المبلغ المدفوع أقل من إجمالي الفاتورة / Paid amount is less than the invoice total' };
          }
          changeAmount = cashVal.change;
        } else {
          paidAmount = totals.grandTotal;
        }

        const nextId = sales.length + 1;
        const invoiceNumber = formatInvoiceNumber(settings.invoice_prefix || '', nextId);

        // 3. Deduct stock & create transactions
        for (const item of data.items) {
          const p = products.find((x) => x.id === item.product_id);
          if (p && p.track_inventory) {
            const prev = p.stock_quantity;
            p.stock_quantity -= item.quantity;
            txs.unshift({
              id: txs.length + 1,
              product_id: p.id,
              product_name_ar: p.name_ar,
              product_sku: p.sku,
              transaction_type: 'SALE',
              quantity: item.quantity,
              previous_quantity: prev,
              new_quantity: p.stock_quantity,
              reference_type: 'SALE_INVOICE',
              reference_id: String(nextId),
              user_id: data.userId,
              user_display_name: 'كاشير',
              note: `Sale ${invoiceNumber}`,
              created_at: new Date().toISOString(),
            });
          }
        }

        const users = load<StoredUser[]>(STORAGE_KEYS.USERS, INITIAL_USERS);
        const activeUser = users.find((u) => u.id === data.userId);
        const resolvedCashierName = data.userDisplayName || activeUser?.display_name || "Ala'a Hakim";

        const customers = load<Customer[]>(STORAGE_KEYS.CUSTOMERS, INITIAL_CUSTOMERS);
        const custTxs = load<CustomerTransaction[]>(STORAGE_KEYS.CUSTOMER_TXS, []);
        const selectedCust = data.customerId ? customers.find((c) => c.id === data.customerId) : null;

        let debtAmount = 0;
        if (data.paymentMethod === 'CREDIT') {
          if (!selectedCust) {
            return { success: false, error: 'العميل غير موجود لإتمام البيع الآجل / Customer not found for the credit sale' };
          }
          paidAmount = Math.max(0, Math.min(paidAmount, totals.grandTotal));
          debtAmount = roundMoney(totals.grandTotal - paidAmount);
          changeAmount = 0;

          if (debtAmount > 0) {
            const prevBal = selectedCust.current_debt_balance;
            const newBal = roundMoney(prevBal + debtAmount);
            selectedCust.current_debt_balance = newBal;
            selectedCust.updated_at = new Date().toISOString();

            custTxs.unshift({
              id: custTxs.length + 1,
              customer_id: selectedCust.id,
              transaction_type: 'CREDIT_SALE',
              amount: debtAmount,
              previous_balance: prevBal,
              new_balance: newBal,
              payment_method: 'CREDIT',
              reference_id: invoiceNumber,
              user_id: data.userId,
              user_display_name: resolvedCashierName,
              notes: `فاتورة بيع آجل رقم #${invoiceNumber}`,
              created_at: new Date().toISOString(),
            });

            save(STORAGE_KEYS.CUSTOMERS, customers);
            save(STORAGE_KEYS.CUSTOMER_TXS, custTxs);
          }
        }

        const now = new Date();
        const newSale: Sale = {
          id: nextId,
          invoice_number: invoiceNumber,
          user_id: data.userId,
          user_display_name: resolvedCashierName,
          customer_id: selectedCust?.id || data.customerId || null,
          customer_name_snapshot: selectedCust?.name || data.customerName || null,
          customer_phone_snapshot: selectedCust?.phone || data.customerPhone || null,
          subtotal: totals.subtotal,
          discount_amount: totals.totalDiscount,
          invoice_discount_type: data.invoiceDiscountType,
          invoice_discount_value: data.invoiceDiscountValue,
          tax_amount: totals.taxTotal,
          total_amount: totals.grandTotal,
          paid_amount: paidAmount,
          change_amount: changeAmount,
          debt_amount: debtAmount,
          payment_method: data.paymentMethod,
          status: 'COMPLETED',
          notes: data.notes,
          items: data.items.map((item, idx) => ({
            id: idx + 1,
            sale_id: nextId,
            product_id: item.product_id,
            product_name_snapshot: item.name_ar,
            barcode_snapshot: item.barcode || null,
            unit_price: item.unit_price,
            cost_price_snapshot: item.cost_price,
            quantity: item.quantity,
            discount_type: item.discount_type,
            discount_value: item.discount_value,
            discount_amount: item.discount_amount,
            tax_rate: item.tax_rate,
            tax_amount: item.tax_amount,
            subtotal: item.line_subtotal,
            total: item.line_total,
          })),
          payments: [
            {
              id: 1,
              sale_id: nextId,
              payment_method: data.paymentMethod,
              amount: paidAmount,
              reference: invoiceNumber,
              created_at: now.toISOString(),
            },
          ],
          created_at: now.toISOString(),
          updated_at: now.toISOString(),
        };

        sales.unshift(newSale);
        save(STORAGE_KEYS.SALES, sales);
        save(STORAGE_KEYS.PRODUCTS, products);
        save(STORAGE_KEYS.INVENTORY_TXS, txs);

        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const hh = String(now.getHours()).padStart(2, '0');
        const min = String(now.getMinutes()).padStart(2, '0');
        const ss = String(now.getSeconds()).padStart(2, '0');

        const receiptData: ReceiptData = {
          storeName: settings.store_name,
          storeAddress: settings.store_address,
          storePhone: settings.store_phone,
          currencySymbol: settings.currency_symbol,
          invoiceNumber: newSale.invoice_number,
          date: `${yyyy}-${mm}-${dd}`,
          time: `${hh}:${min}:${ss}`,
          cashierName: resolvedCashierName,
          customerName: newSale.customer_name_snapshot || null,
          customerPhone: newSale.customer_phone_snapshot || null,
          saleType:
            newSale.payment_method === 'CREDIT'
              ? 'آجل (على الحساب)'
              : newSale.payment_method === 'CARD'
              ? 'بطاقة مدى'
              : 'نقدي',
          debtAmount: newSale.debt_amount,
          items: (newSale.items || []).map((i) => ({
            name: i.product_name_snapshot,
            quantity: i.quantity,
            unitPrice: i.unit_price,
            discount: i.discount_amount,
            total: i.total,
          })),
          subtotal: newSale.subtotal,
          discountTotal: newSale.discount_amount,
          taxTotal: newSale.tax_amount,
          grandTotal: newSale.total_amount,
          paidAmount: newSale.paid_amount,
          changeAmount: newSale.change_amount,
          paymentMethod: newSale.payment_method,
          footerMessageAr: settings.receipt_footer_ar,
          footerMessageEn: settings.receipt_footer_en,
          receiptWidth: settings.receipt_width,
          notes: newSale.notes,
        };

        return { success: true, sale: newSale, receiptData };
      },
      getById: async (id: number) => {
        const sales = load<Sale[]>(STORAGE_KEYS.SALES, []);
        return sales.find((s) => s.id === id) || null;
      },
      getByInvoiceNumber: async (invoiceNumber: string) => {
        const q = invoiceNumber.trim();
        const sales = load<Sale[]>(STORAGE_KEYS.SALES, []);
        return (
          sales.find((s) => s.invoice_number === q) ||
          sales.find((s) => s.invoice_number.endsWith(q)) ||
          sales.find((s) => s.invoice_number.replace(/\D/g, '') === q.replace(/\D/g, '')) ||
          null
        );
      },
      getAll: async (options?: {
        startDate?: string;
        endDate?: string;
        paymentMethod?: string;
        status?: string;
        limit?: number;
        offset?: number;
      }) => {
        let list = load<Sale[]>(STORAGE_KEYS.SALES, []);
        if (options?.status) {
          list = list.filter((s) => s.status === options.status);
        }
        if (options?.paymentMethod) {
          list = list.filter((s) => s.payment_method === options.paymentMethod);
        }
        if (options?.limit) {
          const off = options.offset || 0;
          list = list.slice(off, off + options.limit);
        }
        return list;
      },
      voidSale: async (saleId: number, reason: string, userId: number) => {
        const sales = load<Sale[]>(STORAGE_KEYS.SALES, []);
        const products = load<Product[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
        const txs = load<InventoryTransaction[]>(STORAGE_KEYS.INVENTORY_TXS, []);

        const sale = sales.find((s) => s.id === saleId);
        if (!sale) return { success: false, error: 'الفاتورة غير موجودة / Sale not found' };
        if (sale.status === 'VOIDED') return { success: false, error: 'الفاتورة ملغاة مسبقاً / Sale already voided' };

        sale.status = 'VOIDED';
        sale.notes = reason;

        if (sale.items) {
          for (const item of sale.items) {
            const p = products.find((x) => x.id === item.product_id);
            if (p && p.track_inventory) {
              const prev = p.stock_quantity;
              p.stock_quantity += item.quantity;
              txs.unshift({
                id: txs.length + 1,
                product_id: p.id,
                product_name_ar: p.name_ar,
                product_sku: p.sku,
                transaction_type: 'SALE_RETURN',
                quantity: item.quantity,
                previous_quantity: prev,
                new_quantity: p.stock_quantity,
                reference_type: 'VOID_INVOICE',
                reference_id: String(sale.id),
                user_id: userId,
                note: `Void invoice ${sale.invoice_number}: ${reason}`,
                created_at: new Date().toISOString(),
              });
            }
          }
        }

        save(STORAGE_KEYS.SALES, sales);
        save(STORAGE_KEYS.PRODUCTS, products);
        save(STORAGE_KEYS.INVENTORY_TXS, txs);
        return { success: true };
      },
      clearSalesData: async () => {
        save(STORAGE_KEYS.SALES, []);
        let txs = load<InventoryTransaction[]>(STORAGE_KEYS.INVENTORY_TXS, []);
        txs = txs.filter((t) => t.transaction_type !== 'SALE');
        save(STORAGE_KEYS.INVENTORY_TXS, txs);
        return { success: true, count: 0 };
      },
    },

    customers: {
      getAll: async (search?: string) => {
        let list = load<Customer[]>(STORAGE_KEYS.CUSTOMERS, INITIAL_CUSTOMERS);
        if (search && search.trim()) {
          const q = search.trim().toLowerCase();
          list = list.filter((c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q));
        }
        return list.sort((a, b) => (b.current_debt_balance || 0) - (a.current_debt_balance || 0));
      },
      getById: async (id: number) => {
        const list = load<Customer[]>(STORAGE_KEYS.CUSTOMERS, INITIAL_CUSTOMERS);
        return list.find((c) => c.id === id) || null;
      },
      search: async (query: string) => {
        let list = load<Customer[]>(STORAGE_KEYS.CUSTOMERS, INITIAL_CUSTOMERS);
        if (query && query.trim()) {
          const q = query.trim().toLowerCase();
          list = list.filter((c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q));
        }
        return list.slice(0, 20);
      },
      create: async (data: CreateCustomerInput) => {
        const list = load<Customer[]>(STORAGE_KEYS.CUSTOMERS, INITIAL_CUSTOMERS);
        const txs = load<CustomerTransaction[]>(STORAGE_KEYS.CUSTOMER_TXS, []);
        const cleanPhone = data.phone.trim();
        if (list.some((c) => c.phone.trim() === cleanPhone)) {
          return { success: false, error: 'رقم الهاتف مستخدم لعميل آخر / Phone number belongs to another customer' };
        }
        const nextId = list.length > 0 ? Math.max(...list.map((c) => c.id)) + 1 : 1;
        const initialDebt = roundMoney(data.initial_debt || 0);
        const newCust: Customer = {
          id: nextId,
          name: data.name.trim(),
          phone: cleanPhone,
          current_debt_balance: initialDebt,
          notes: data.notes || null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        list.push(newCust);
        save(STORAGE_KEYS.CUSTOMERS, list);

        if (initialDebt > 0) {
          txs.unshift({
            id: txs.length + 1,
            customer_id: nextId,
            transaction_type: 'ADJUSTMENT',
            amount: initialDebt,
            previous_balance: 0,
            new_balance: initialDebt,
            payment_method: 'CASH',
            reference_id: 'INITIAL_BALANCE',
            notes: 'رصيد افتتاحي عند التسجيل',
            created_at: new Date().toISOString(),
          });
          save(STORAGE_KEYS.CUSTOMER_TXS, txs);
        }

        return { success: true, customer: newCust };
      },
      update: async (data: UpdateCustomerInput) => {
        const list = load<Customer[]>(STORAGE_KEYS.CUSTOMERS, INITIAL_CUSTOMERS);
        const cust = list.find((c) => c.id === data.id);
        if (!cust) return { success: false, error: 'العميل غير موجود / Customer not found' };

        const cleanPhone = data.phone.trim();
        if (list.some((c) => c.id !== data.id && c.phone.trim() === cleanPhone)) {
          return { success: false, error: 'رقم الهاتف مستخدم لعميل آخر / Phone number belongs to another customer' };
        }

        cust.name = data.name.trim();
        cust.phone = cleanPhone;
        cust.notes = data.notes || null;
        cust.updated_at = new Date().toISOString();
        save(STORAGE_KEYS.CUSTOMERS, list);
        return { success: true, customer: cust };
      },
      delete: async (id: number) => {
        let list = load<Customer[]>(STORAGE_KEYS.CUSTOMERS, INITIAL_CUSTOMERS);
        const cust = list.find((c) => c.id === id);
        if (!cust) return { success: false, error: 'العميل غير موجود / Customer not found' };
        if (cust.current_debt_balance > 0.001) {
          return { success: false, error: 'لا يمكن حذف عميل عليه ديون قائمة / A customer with outstanding debt cannot be deleted' };
        }
        list = list.filter((c) => c.id !== id);
        save(STORAGE_KEYS.CUSTOMERS, list);
        return { success: true };
      },
      registerPayment: async (data: CustomerPaymentInput) => {
        const list = load<Customer[]>(STORAGE_KEYS.CUSTOMERS, INITIAL_CUSTOMERS);
        const txs = load<CustomerTransaction[]>(STORAGE_KEYS.CUSTOMER_TXS, []);
        const cust = list.find((c) => c.id === data.customerId);
        if (!cust) return { success: false, error: 'العميل غير موجود / Customer not found' };

        const payAmt = roundMoney(data.amount);
        const prevBal = cust.current_debt_balance;
        const newBal = roundMoney(Math.max(0, prevBal - payAmt));
        cust.current_debt_balance = newBal;
        cust.updated_at = new Date().toISOString();

        const txRow: CustomerTransaction = {
          id: txs.length + 1,
          customer_id: cust.id,
          transaction_type: 'DEBT_PAYMENT',
          amount: payAmt,
          previous_balance: prevBal,
          new_balance: newBal,
          payment_method: data.paymentMethod || 'CASH',
          reference_id: `PAY-${Date.now().toString().slice(-6)}`,
          user_id: data.userId || null,
          user_display_name: data.userDisplayName || null,
          notes: data.notes || 'تسديد دفعة دين',
          created_at: new Date().toISOString(),
        };
        txs.unshift(txRow);

        save(STORAGE_KEYS.CUSTOMERS, list);
        save(STORAGE_KEYS.CUSTOMER_TXS, txs);
        return { success: true, customer: cust, transaction: txRow };
      },
      getTransactions: async (customerId: number) => {
        const txs = load<CustomerTransaction[]>(STORAGE_KEYS.CUSTOMER_TXS, []);
        return txs.filter((t) => t.customer_id === customerId);
      },
      getCustomerSales: async (customerId: number) => {
        const sales = load<Sale[]>(STORAGE_KEYS.SALES, []);
        return sales.filter((s) => s.customer_id === customerId);
      },
    },

    inventory: {
      getOverview: async () => load<Product[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS),
      getLowStock: async (): Promise<LowStockItem[]> => {
        const products = load<Product[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
        return products
          .filter((p) => p.track_inventory === 1 && p.stock_quantity <= p.low_stock_threshold)
          .map((p) => ({
            id: p.id,
            sku: p.sku,
            name_ar: p.name_ar,
            stock_quantity: p.stock_quantity,
            low_stock_threshold: p.low_stock_threshold,
            selling_price: p.selling_price,
          }));
      },
      adjustStock: async (data: StockAdjustmentInput) => {
        const products = load<Product[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
        const txs = load<InventoryTransaction[]>(STORAGE_KEYS.INVENTORY_TXS, []);
        const p = products.find((x) => x.id === data.productId);
        if (!p) return { success: false, error: 'المنتج غير موجود / Product not found' };

        const prev = p.stock_quantity;
        p.stock_quantity += data.quantity;
        txs.unshift({
          id: txs.length + 1,
          product_id: p.id,
          product_name_ar: p.name_ar,
          product_sku: p.sku,
          transaction_type: data.type,
          quantity: Math.abs(data.quantity),
          previous_quantity: prev,
          new_quantity: p.stock_quantity,
          reference_type: 'MANUAL_ADJUSTMENT',
          user_id: data.userId,
          user_display_name: 'المسؤول',
          note: data.note,
          created_at: new Date().toISOString(),
        });

        save(STORAGE_KEYS.PRODUCTS, products);
        save(STORAGE_KEYS.INVENTORY_TXS, txs);
        return { success: true };
      },
      getTransactions: async (options?: { productId?: number; limit?: number }) => {
        let list = load<InventoryTransaction[]>(STORAGE_KEYS.INVENTORY_TXS, []);
        if (options?.productId) {
          list = list.filter((t) => t.product_id === options.productId);
        }
        if (options?.limit) {
          list = list.slice(0, options.limit);
        }
        return list;
      },
    },

    users: {
      getAll: async () => load<UserSummary[]>(STORAGE_KEYS.USERS, INITIAL_USERS),
      getById: async (id: number) => {
        const users = load<UserSummary[]>(STORAGE_KEYS.USERS, INITIAL_USERS);
        return users.find((u) => u.id === id) || null;
      },
      getRoles: async () => load<Role[]>('pos_roles', INITIAL_ROLES),
      getPermissions: async () =>
        Object.values(PERMISSIONS).map((code, idx) => ({
          id: idx + 1,
          code,
          name_ar: code,
          name_en: code,
          category: 'General',
        })),
      create: async (data: CreateUserInput) => {
        const users = load<StoredUser[]>(STORAGE_KEYS.USERS, INITIAL_USERS);
        const roles = load<Role[]>('pos_roles', INITIAL_ROLES);
        const role = roles.find((r) => r.id === data.role_id) || roles[1] || roles[0];
        const nextId = users.length > 0 ? Math.max(...users.map((u) => u.id)) + 1 : 1;
        const newUser: StoredUser = {
          id: nextId,
          username: data.username,
          display_name: data.display_name,
          password: data.password,
          role_id: data.role_id,
          role_name: role.name,
          active: 1,
          created_at: new Date().toISOString(),
        };
        users.push(newUser);
        save(STORAGE_KEYS.USERS, users);
        return { success: true, user: newUser };
      },
      update: async (data: UpdateUserInput) => {
        const users = load<StoredUser[]>(STORAGE_KEYS.USERS, INITIAL_USERS);
        const u = users.find((x) => x.id === data.id);
        if (!u) return { success: false, error: 'المستخدم غير موجود / User not found' };
        if (data.display_name) u.display_name = data.display_name;
        if (data.role_id) {
          u.role_id = data.role_id;
          const roles = load<Role[]>('pos_roles', INITIAL_ROLES);
          const r = roles.find((x) => x.id === data.role_id);
          if (r) u.role_name = r.name;
        }
        if (typeof data.active === 'number') u.active = data.active;
        if (data.password) u.password = data.password;
        save(STORAGE_KEYS.USERS, users);
        return { success: true, user: u };
      },
      delete: async (id: number) => {
        let users = load<StoredUser[]>(STORAGE_KEYS.USERS, INITIAL_USERS);
        users = users.filter((x) => x.id !== id);
        save(STORAGE_KEYS.USERS, users);
        return { success: true };
      },
      updateRolePermissions: async (data: { roleId: number; permissions: string[] }) => {
        const roles = load<Role[]>('pos_roles', INITIAL_ROLES);
        const r = roles.find((x) => x.id === data.roleId);
        if (r) {
          r.permissions = data.permissions;
          save('pos_roles', roles);
        }
        return { success: true };
      },
    },

    reports: {
      getDailySummary: async (dateStr: string): Promise<DailyReportSummary> => {
        const sales = load<Sale[]>(STORAGE_KEYS.SALES, []).filter((s) => s.status === 'COMPLETED');
        const targetDate = dateStr || toLocalDateString();
        const daySales = sales.filter((s) => toLocalDateString(new Date(s.created_at)) === targetDate);

        const totalSales = daySales.reduce((sum, s) => sum + s.total_amount, 0);
        const cashSales = daySales.filter((s) => s.payment_method === 'CASH').reduce((sum, s) => sum + s.total_amount, 0);
        const cardSales = daySales.filter((s) => s.payment_method === 'CARD').reduce((sum, s) => sum + s.total_amount, 0);
        const totalDiscount = daySales.reduce((sum, s) => sum + s.discount_amount, 0);
        const totalTax = daySales.reduce((sum, s) => sum + s.tax_amount, 0);

        return {
          date: targetDate,
          totalSales,
          cashSales,
          cardSales,
          totalDiscount,
          totalTax,
          netRevenue: totalSales - totalTax,
          totalTransactions: daySales.length,
        };
      },
      getProductSales: async (startDate: string, endDate: string) => {
        const sales = load<Sale[]>(STORAGE_KEYS.SALES, []).filter((s) => s.status === 'COMPLETED');
        const map = new Map<number, { product_id: number; sku: string; name_ar: string; quantity_sold: number; total_revenue: number; total_discount: number }>();

        for (const s of sales) {
          for (const item of s.items || []) {
            const cur = map.get(item.product_id) || {
              product_id: item.product_id,
              sku: 'SKU',
              name_ar: item.product_name_snapshot,
              quantity_sold: 0,
              total_revenue: 0,
              total_discount: 0,
            };
            cur.quantity_sold += item.quantity;
            cur.total_revenue += item.total;
            cur.total_discount += item.discount_amount;
            map.set(item.product_id, cur);
          }
        }
        return Array.from(map.values());
      },
      getInventoryValuation: async () => {
        const products = load<Product[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
        let totalItems = 0;
        let totalCostValue = 0;
        let totalRetailValue = 0;

        for (const p of products) {
          if (p.track_inventory) {
            totalItems += p.stock_quantity;
            totalCostValue += p.stock_quantity * p.cost_price;
            totalRetailValue += p.stock_quantity * p.selling_price;
          }
        }
        return { totalItems, totalCostValue, totalRetailValue };
      },
    },

    settings: {
      getAll: async () => load<SystemSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS as SystemSettings),
      update: async (settings: Partial<SystemSettings>) => {
        const current = load<SystemSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS as SystemSettings);
        const updated = { ...current, ...settings };
        save(STORAGE_KEYS.SETTINGS, updated);
        return { success: true };
      },
    },

    printer: {
      getPrinters: async (): Promise<PrinterDevice[]> => [
        {
          name: 'EPSON TM-T88VI Thermal',
          displayName: 'EPSON TM-T88VI (80mm USB Receipt Printer)',
          isDefault: true,
          status: 'online',
        },
        {
          name: 'Xprinter XP-58IIH',
          displayName: 'Xprinter XP-58IIH (58mm Thermal Printer)',
          isDefault: false,
          status: 'online',
        },
      ],
      printReceipt: async (_receipt: ReceiptData): Promise<PrintResult> => {
        console.log('[Mock Printer] Receipt printed successfully');
        return { success: true };
      },
      previewReceipt: async (saleId: number) => {
        const sales = load<Sale[]>(STORAGE_KEYS.SALES, []);
        const settings = load<SystemSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS as SystemSettings);
        const sale = sales.find((s) => s.id === saleId);
        if (!sale) return null;

        const saleDate = new Date(sale.created_at);
        return {
          storeName: settings.store_name,
          storeAddress: settings.store_address,
          storePhone: settings.store_phone,
          currencySymbol: settings.currency_symbol,
          invoiceNumber: sale.invoice_number,
          date: toLocalDateString(saleDate),
          time: formatTime12h(saleDate),
          cashierName: sale.user_display_name || "Ala'a Hakim",
          items: (sale.items || []).map((i) => ({
            name: i.product_name_snapshot,
            quantity: i.quantity,
            unitPrice: i.unit_price,
            discount: i.discount_amount,
            total: i.total,
          })),
          subtotal: sale.subtotal,
          discountTotal: sale.discount_amount,
          taxTotal: sale.tax_amount,
          grandTotal: sale.total_amount,
          paidAmount: sale.paid_amount,
          changeAmount: sale.change_amount,
          paymentMethod: sale.payment_method,
          footerMessageAr: settings.receipt_footer_ar,
          footerMessageEn: settings.receipt_footer_en,
          receiptWidth: settings.receipt_width,
        };
      },
    },

    backup: {
      createBackup: async () => ({
        success: true,
        filePath: 'browser-localstorage-backup.json',
      }),
      restoreBackup: async () => ({
        success: true,
        message: 'تمت استعادة البيانات بنجاح في المتصفح / Data restored in the browser',
      }),
    },

    system: {
      getAuditLogs: async () => load<AuditLog[]>(STORAGE_KEYS.AUDIT_LOGS, []),
      ping: async () => 'pong (browser fallback)',
      quit: async () => {
        window.close();
        return true;
      },
    },
  };

  (window as any).api = fallbackApi;
}
