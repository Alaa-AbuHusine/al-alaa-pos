import { z } from 'zod';

export const LoginSchema = z.object({
  username: z.string().min(1, 'الرقم الوظيفي مطلوب / Employee ID is required'),
  password: z.string().min(1, 'كلمة المرور مطلوبة / Password is required'),
});

export const ProductSchema = z.object({
  id: z.number().optional(),
  sku: z.string().min(1, 'رمز المنتج (SKU) مطلوب / SKU is required'),
  name_ar: z.string().min(1, 'اسم المنتج بالعربية مطلوب / Arabic name is required'),
  name_en: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  category_id: z.number().optional().nullable(),
  brand: z.string().optional().nullable(),
  cost_price: z.number().min(0, 'سعر التكلفة يجب أن يكون 0 أو أكثر / Cost price must be 0 or more'),
  selling_price: z.number().min(0.01, 'سعر البيع يجب أن يكون أكبر من 0 / Selling price must be greater than 0'),
  tax_rate: z.number().min(0).default(15),
  track_inventory: z.number().min(0).max(1).default(1),
  initial_stock: z.number().optional().default(0),
  low_stock_threshold: z.number().min(0).default(5),
  active: z.number().min(0).max(1).default(1),
  promo_qty: z.number().min(1).optional().nullable(),
  promo_price: z.number().min(0).optional().nullable(),
  is_promo_active: z.number().min(0).max(1).default(0),
  barcodes: z
    .array(
      z.object({
        barcode: z.string().min(1, 'الباركود مطلوب / Barcode is required'),
        is_primary: z.number().min(0).max(1).default(0),
      })
    )
    .optional(),
});

export const CategorySchema = z.object({
  id: z.number().optional(),
  name_ar: z.string().min(1, 'اسم التصنيف بالعربية مطلوب / Arabic category name is required'),
  name_en: z.string().optional().nullable(),
  parent_id: z.number().optional().nullable(),
  active: z.number().min(0).max(1).default(1),
});

export const CartItemSchema = z.object({
  product_id: z.number(),
  sku: z.string(),
  barcode: z.string().optional(),
  name_ar: z.string(),
  name_en: z.string().optional().nullable(),
  unit_price: z.number().min(0),
  cost_price: z.number().min(0).optional().default(0),
  quantity: z.number().refine((val) => val !== 0, 'الكمية يجب ألا تكون صفراً / Quantity cannot be zero'),
  stock_quantity: z.number().optional().default(0),
  track_inventory: z.number().optional().default(1),
  tax_rate: z.number().min(0).optional().default(0),
  discount_type: z.enum(['PERCENTAGE', 'FIXED']).optional().default('PERCENTAGE'),
  discount_value: z.number().min(0).optional().default(0),
  discount_amount: z.number().min(0).optional().default(0),
  tax_amount: z.number().min(0).optional().default(0),
  line_subtotal: z.number(),
  line_total: z.number(),
  promo_qty: z.number().optional().nullable(),
  promo_price: z.number().optional().nullable(),
  is_promo_active: z.union([z.number(), z.boolean()]).optional(),
  promo_savings: z.number().optional(),
  bundles_applied: z.number().optional(),
  is_return: z.boolean().optional(),
});

export const CreateSaleSchema = z.object({
  userId: z.number(),
  userDisplayName: z.string().optional(),
  customerId: z.number().optional().nullable(),
  customerName: z.string().optional().nullable(),
  customerPhone: z.string().optional().nullable(),
  items: z.array(CartItemSchema).min(1, 'يجب أن تحتوي الفاتورة على منتج واحد على الأقل / The invoice must contain at least one product'),
  invoiceDiscountType: z.enum(['PERCENTAGE', 'FIXED']),
  invoiceDiscountValue: z.number().min(0),
  paymentMethod: z.enum(['CASH', 'CARD', 'CREDIT', 'SPLIT', 'WALLET', 'BANK_TRANSFER']),
  paidAmount: z.number().min(0),
  notes: z.string().optional(),
});

export const CustomerSchema = z.object({
  id: z.number().optional(),
  name: z.string().min(1, 'اسم العميل مطلوب / Customer name is required'),
  phone: z.string().min(1, 'رقم الهاتف مطلوب / Phone number is required'),
  initial_debt: z.number().min(0).optional(),
  notes: z.string().optional().nullable(),
});

export const StockAdjustmentSchema = z.object({
  productId: z.number(),
  quantity: z.number().refine((val) => val !== 0, 'يجب أن تكون الكمية غير صفرية / Quantity cannot be zero'),
  type: z.enum(['ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'PURCHASE']),
  note: z.string().optional(),
  userId: z.number(),
});

export const UserFormSchema = z.object({
  id: z.number().optional(),
  username: z.string().min(1, 'الرقم الوظيفي مطلوب / Employee ID is required'),
  display_name: z.string().min(1, 'الاسم مطلوب / Name is required'),
  password: z.string().min(1, 'كلمة المرور مطلوبة / Password is required').optional(),
  role_id: z.number(),
  active: z.number().min(0).max(1).default(1),
});

export const SettingsSchema = z.object({
  store_name: z.string().min(1, 'اسم المتجر مطلوب / Store name is required'),
  store_address: z.string().default(''),
  store_phone: z.string().default(''),
  currency: z.string().default('JOD'),
  currency_symbol: z.string().default('د.أ'),
  tax_enabled: z.boolean().default(true),
  tax_rate: z.number().min(0).max(100).default(15),
  allow_negative_stock: z.boolean().default(false),
  receipt_width: z.enum(['58mm', '80mm']).default('58mm'),
  printer_name: z.string().default(''),
  auto_print_receipt: z.boolean().default(true),
  invoice_prefix: z.string().default(''),
  receipt_footer_ar: z.string().default(''),
  receipt_footer_en: z.string().default(''),
  low_stock_default_threshold: z.number().min(0).default(5),
});
