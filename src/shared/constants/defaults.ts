import { SystemSettings } from '../types/models.types';

export const DEFAULT_SETTINGS: SystemSettings = {
  store_name: 'متجر العلاء',
  store_address: 'عمان، المملكة الأردنية الهاشمية',
  store_phone: '+962 6 000 0000',
  currency: 'JOD',
  currency_symbol: 'د.أ',
  tax_enabled: true,
  tax_rate: 15.0, // 15% VAT
  allow_negative_stock: false,
  receipt_width: '58mm',
  printer_name: 'Default Thermal Printer',
  auto_print_receipt: true,
  invoice_prefix: '',
  receipt_footer_ar: 'شكراً لاختياركم متجرنا ونتمنى أن تزورونا مجدداً',
  receipt_footer_en: 'Thank you for choosing our store, we look forward to seeing you again.',
  low_stock_default_threshold: 5,
};

export const KEYBOARD_SHORTCUTS = {
  SEARCH_FOCUS: 'F1',
  NEW_SALE: 'F2',
  PAYMENT_MODAL: 'F4',
  DISCOUNT_MODAL: 'F6',
  HOLD_SALE: 'F8',
  RECALL_SALE: 'F9',
  CLOSE_MODAL: 'Escape',
  CONFIRM: 'Enter',
  REMOVE_ITEM: 'Delete',
} as const;
