import {
  User,
  UserSummary,
  Role,
  Permission,
  Category,
  Product,
  ProductBarcode,
  Sale,
  Customer,
  CustomerTransaction,
  InventoryTransaction,
  SystemSettings,
  DailyReportSummary,
  ProductSaleReportItem,
  LowStockItem,
  AuditLog,
  DiscountType,
  PaymentMethod,
  CartItem,
} from './models.types';
import { ReceiptData, PrintResult, PrinterDevice } from './printer.types';

export interface CreateCustomerInput {
  name: string;
  phone: string;
  initial_debt?: number;
  notes?: string;
}

export interface UpdateCustomerInput {
  id: number;
  name: string;
  phone: string;
  notes?: string;
}

export interface CustomerPaymentInput {
  customerId: number;
  amount: number;
  paymentMethod: 'CASH' | 'CARD';
  notes?: string;
  userId?: number;
  userDisplayName?: string;
}

export interface CreateProductInput {
  sku: string;
  name_ar: string;
  name_en?: string;
  description?: string;
  category_id?: number | null;
  brand?: string;
  cost_price: number;
  selling_price: number;
  tax_rate?: number;
  track_inventory?: number;
  initial_stock?: number;
  low_stock_threshold?: number;
  promo_qty?: number | null;
  promo_price?: number | null;
  is_promo_active?: number | boolean;
  barcodes?: { barcode: string; is_primary: number }[];
}

export interface UpdateProductInput {
  id: number;
  sku: string;
  name_ar: string;
  name_en?: string;
  description?: string;
  category_id?: number | null;
  brand?: string;
  cost_price: number;
  selling_price: number;
  tax_rate?: number;
  track_inventory?: number;
  low_stock_threshold?: number;
  active?: number;
  promo_qty?: number | null;
  promo_price?: number | null;
  is_promo_active?: number | boolean;
  barcodes?: { barcode: string; is_primary: number }[];
}

export interface CreateSaleInput {
  userId: number;
  userDisplayName?: string;
  customerId?: number | null;
  customerName?: string | null;
  customerPhone?: string | null;
  items: CartItem[];
  invoiceDiscountType: DiscountType;
  invoiceDiscountValue: number;
  paymentMethod: PaymentMethod;
  paidAmount: number;
  notes?: string;
}

export interface StockAdjustmentInput {
  productId: number;
  quantity: number; // positive to add, negative to subtract
  type: 'ADJUSTMENT_IN' | 'ADJUSTMENT_OUT' | 'PURCHASE';
  note?: string;
  userId: number;
}

export interface CreateUserInput {
  username: string;
  display_name: string;
  password: string;
  role_id: number;
}

export interface UpdateUserInput {
  id: number;
  display_name: string;
  password?: string;
  role_id: number;
  active: number;
}

export interface IpcApi {
  // Customers & Debt Ledger
  customers: {
    getAll: (search?: string) => Promise<Customer[]>;
    getById: (id: number) => Promise<Customer | null>;
    search: (query: string) => Promise<Customer[]>;
    create: (data: CreateCustomerInput) => Promise<{ success: boolean; customer?: Customer; error?: string }>;
    update: (data: UpdateCustomerInput) => Promise<{ success: boolean; customer?: Customer; error?: string }>;
    delete: (id: number) => Promise<{ success: boolean; error?: string }>;
    registerPayment: (data: CustomerPaymentInput) => Promise<{
      success: boolean;
      transaction?: CustomerTransaction;
      customer?: Customer;
      error?: string;
    }>;
    getTransactions: (customerId: number) => Promise<CustomerTransaction[]>;
    getCustomerSales: (customerId: number) => Promise<Sale[]>;
  };

  // Auth
  auth: {
    login: (credentials: { username: string; password: string }) => Promise<{
      success: boolean;
      user?: UserSummary;
      permissions?: string[];
      error?: string;
    }>;
    logout: () => Promise<boolean>;
    getCurrentSession: () => Promise<{
      user: UserSummary | null;
      permissions: string[];
    }>;
  };

  // Products
  products: {
    search: (query: string, limit?: number) => Promise<Product[]>;
    findByBarcode: (barcode: string) => Promise<Product | null>;
    getById: (id: number) => Promise<Product | null>;
    getAll: (options?: { category_id?: number; activeOnly?: boolean; search?: string }) => Promise<Product[]>;
    create: (data: CreateProductInput) => Promise<{ success: boolean; product?: Product; error?: string }>;
    update: (data: UpdateProductInput) => Promise<{ success: boolean; product?: Product; error?: string }>;
    delete: (id: number) => Promise<{ success: boolean; error?: string }>;
  };

  // Categories
  categories: {
    getAll: () => Promise<Category[]>;
    create: (data: { name_ar: string; name_en?: string; parent_id?: number }) => Promise<{ success: boolean; category?: Category; error?: string }>;
    update: (data: { id: number; name_ar: string; name_en?: string; active: number }) => Promise<{ success: boolean; category?: Category; error?: string }>;
    delete: (id: number) => Promise<{ success: boolean; error?: string }>;
  };

  // Sales
  sales: {
    create: (data: CreateSaleInput) => Promise<{
      success: boolean;
      sale?: Sale;
      receiptData?: ReceiptData;
      error?: string;
    }>;
    getById: (id: number) => Promise<Sale | null>;
    getByInvoiceNumber: (invoiceNumber: string) => Promise<Sale | null>;
    getAll: (options?: {
      startDate?: string;
      endDate?: string;
      paymentMethod?: string;
      status?: string;
      limit?: number;
      offset?: number;
    }) => Promise<Sale[]>;
    voidSale: (saleId: number, reason: string, userId: number) => Promise<{ success: boolean; error?: string }>;
    clearSalesData: () => Promise<{ success: boolean; error?: string; count?: number }>;
  };

  // Inventory
  inventory: {
    getOverview: () => Promise<Product[]>;
    getLowStock: () => Promise<LowStockItem[]>;
    adjustStock: (data: StockAdjustmentInput) => Promise<{ success: boolean; error?: string }>;
    getTransactions: (options?: { productId?: number; limit?: number }) => Promise<InventoryTransaction[]>;
  };

  // Users & Roles
  users: {
    getAll: () => Promise<UserSummary[]>;
    getById: (id: number) => Promise<UserSummary | null>;
    create: (data: CreateUserInput) => Promise<{ success: boolean; user?: UserSummary; error?: string }>;
    update: (data: UpdateUserInput) => Promise<{ success: boolean; user?: UserSummary; error?: string }>;
    delete: (id: number) => Promise<{ success: boolean; error?: string }>;
    getRoles: () => Promise<Role[]>;
    getPermissions: () => Promise<Permission[]>;
    updateRolePermissions: (data: { roleId: number; permissions: string[] }) => Promise<{ success: boolean; error?: string }>;
  };

  // Reports
  reports: {
    getDailySummary: (date: string) => Promise<DailyReportSummary>;
    getProductSales: (startDate: string, endDate: string) => Promise<ProductSaleReportItem[]>;
    getInventoryValuation: () => Promise<{ totalItems: number; totalCostValue: number; totalRetailValue: number }>;
  };

  // Settings
  settings: {
    getAll: () => Promise<SystemSettings>;
    update: (settings: Partial<SystemSettings>) => Promise<{ success: boolean; error?: string }>;
  };

  // Printer
  printer: {
    getPrinters: () => Promise<PrinterDevice[]>;
    printReceipt: (receipt: ReceiptData) => Promise<PrintResult>;
    previewReceipt: (saleId: number) => Promise<ReceiptData | null>;
  };

  // Backup & Restore
  backup: {
    createBackup: () => Promise<{ success: boolean; filePath?: string; error?: string }>;
    restoreBackup: () => Promise<{ success: boolean; message?: string; error?: string }>;
  };

  // System & Logs
  system: {
    getAuditLogs: (limit?: number) => Promise<AuditLog[]>;
    ping: () => Promise<string>;
    quit: () => Promise<boolean>;
  };
}

declare global {
  interface Window {
    api: IpcApi;
  }
}
