export type RoleName = 'ADMIN' | 'CASHIER';

export interface User {
  id: number;
  username: string;
  display_name: string;
  password_hash: string;
  role_id: number;
  role_name?: RoleName;
  active: number; // 0 or 1
  last_login_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserSummary {
  id: number;
  username: string;
  display_name: string;
  role_id: number;
  role_name: RoleName;
  active: number;
  last_login_at?: string | null;
  created_at: string;
}

export interface Role {
  id: number;
  name: RoleName;
  description: string;
  created_at: string;
  permissions?: string[];
}

export interface Permission {
  id: number;
  code: string;
  name_ar: string;
  name_en: string;
  category: string;
}

export interface Category {
  id: number;
  name_ar: string;
  name_en: string;
  parent_id?: number | null;
  active: number;
  created_at: string;
  updated_at: string;
}

export interface ProductBarcode {
  id?: number;
  product_id?: number;
  barcode: string;
  is_primary: number; // 0 or 1
  created_at?: string;
}

export interface Product {
  id: number;
  sku: string;
  name_ar: string;
  name_en?: string | null;
  description?: string | null;
  category_id?: number | null;
  category_name_ar?: string | null;
  category_name_en?: string | null;
  brand?: string | null;
  cost_price: number; // Stored in minor currency units / decimal
  selling_price: number;
  tax_rate: number; // e.g. 15 for 15%
  track_inventory: number; // 0 or 1
  stock_quantity: number;
  low_stock_threshold: number;
  active: number; // 0 or 1
  promo_qty?: number | null;
  promo_price?: number | null;
  is_promo_active?: number | boolean;
  primary_barcode?: string;
  barcodes?: ProductBarcode[];
  created_at: string;
  updated_at: string;
}

export type InventoryTransactionType =
  | 'SALE'
  | 'SALE_RETURN'
  | 'PURCHASE'
  | 'ADJUSTMENT_IN'
  | 'ADJUSTMENT_OUT'
  | 'INITIAL';

export interface InventoryTransaction {
  id: number;
  product_id: number;
  product_name_ar?: string;
  product_sku?: string;
  transaction_type: InventoryTransactionType;
  quantity: number;
  previous_quantity: number;
  new_quantity: number;
  reference_type?: string | null;
  reference_id?: number | string | null;
  user_id?: number | null;
  user_display_name?: string | null;
  note?: string | null;
  created_at: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  current_debt_balance: number;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export type CustomerTransactionType = 'CREDIT_SALE' | 'DEBT_PAYMENT' | 'ADJUSTMENT';

export interface CustomerTransaction {
  id: number;
  customer_id: number;
  transaction_type: CustomerTransactionType;
  amount: number;
  previous_balance: number;
  new_balance: number;
  payment_method?: string;
  reference_id?: string | null;
  user_id?: number | null;
  user_display_name?: string | null;
  notes?: string | null;
  created_at: string;
}

export type SaleStatus = 'COMPLETED' | 'VOIDED' | 'REFUNDED' | 'PARTIALLY_REFUNDED';
export type PaymentMethod = 'CASH' | 'CARD' | 'CREDIT' | 'SPLIT' | 'WALLET' | 'BANK_TRANSFER';
export type DiscountType = 'PERCENTAGE' | 'FIXED';

export interface SaleItem {
  id?: number;
  sale_id?: number;
  product_id: number;
  product_name_snapshot: string;
  barcode_snapshot?: string | null;
  unit_price: number;
  cost_price_snapshot?: number;
  quantity: number;
  discount_type: DiscountType;
  discount_value: number;
  discount_amount: number;
  tax_rate: number;
  tax_amount: number;
  subtotal: number;
  total: number;
}

export interface Payment {
  id?: number;
  sale_id?: number;
  payment_method: PaymentMethod;
  amount: number;
  reference?: string | null;
  created_at?: string;
}

export interface Sale {
  id: number;
  invoice_number: string;
  user_id: number;
  user_display_name?: string;
  customer_id?: number | null;
  customer_name_snapshot?: string | null;
  customer_phone_snapshot?: string | null;
  subtotal: number;
  discount_amount: number;
  invoice_discount_type?: DiscountType;
  invoice_discount_value?: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  change_amount: number;
  debt_amount: number;
  payment_method: PaymentMethod;
  status: SaleStatus;
  notes?: string | null;
  items?: SaleItem[];
  payments?: Payment[];
  created_at: string;
  updated_at: string;
}

export interface CartItem {
  product_id: number;
  sku: string;
  barcode?: string;
  name_ar: string;
  name_en?: string | null;
  unit_price: number;
  cost_price: number;
  quantity: number;
  stock_quantity: number;
  track_inventory: number;
  tax_rate: number;
  discount_type: DiscountType;
  discount_value: number;
  discount_amount: number;
  tax_amount: number;
  line_subtotal: number;
  line_total: number;
  promo_qty?: number | null;
  promo_price?: number | null;
  is_promo_active?: number | boolean;
  promo_savings?: number;
  bundles_applied?: number;
  is_return?: boolean;
}

export interface CartTotals {
  itemCount: number;
  subtotal: number;
  itemDiscountTotal: number;
  invoiceDiscountType: DiscountType;
  invoiceDiscountValue: number;
  invoiceDiscountTotal: number;
  totalDiscount: number;
  taxableAmount: number;
  taxTotal: number;
  grandTotal: number;
}

export interface HeldSale {
  id: string;
  heldAt: string;
  customerNote?: string;
  items: CartItem[];
  invoiceDiscountType: DiscountType;
  invoiceDiscountValue: number;
}

export interface SettingItem {
  key: string;
  value: string;
  type: 'string' | 'number' | 'boolean' | 'json';
  description?: string;
}

export interface SystemSettings {
  store_name: string;
  store_address: string;
  store_phone: string;
  currency: string;
  currency_symbol: string;
  tax_enabled: boolean;
  tax_rate: number;
  allow_negative_stock: boolean;
  receipt_width: '58mm' | '80mm';
  printer_name: string;
  auto_print_receipt: boolean;
  invoice_prefix: string;
  receipt_footer_ar: string;
  receipt_footer_en: string;
  low_stock_default_threshold: number;
}

export interface AuditLog {
  id: number;
  user_id?: number | null;
  user_display_name?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | number | null;
  old_value?: string | null;
  new_value?: string | null;
  created_at: string;
}

export interface DailyReportSummary {
  date: string;
  totalSales: number;
  totalTransactions: number;
  cashSales: number;
  cardSales: number;
  totalDiscount: number;
  totalTax: number;
  netRevenue: number;
}

export interface ProductSaleReportItem {
  product_id: number;
  sku: string;
  name_ar: string;
  quantity_sold: number;
  total_revenue: number;
  total_discount: number;
}

export interface LowStockItem {
  id: number;
  sku: string;
  name_ar: string;
  stock_quantity: number;
  low_stock_threshold: number;
  selling_price: number;
}
