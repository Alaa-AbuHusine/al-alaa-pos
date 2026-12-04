export const PERMISSIONS = {
  // Products
  PRODUCTS_VIEW: 'products.view',
  PRODUCTS_CREATE: 'products.create',
  PRODUCTS_EDIT: 'products.edit',
  PRODUCTS_DELETE: 'products.delete',

  // Inventory
  INVENTORY_VIEW: 'inventory.view',
  INVENTORY_ADJUST: 'inventory.adjust',

  // Sales
  SALES_CREATE: 'sales.create',
  SALES_VIEW: 'sales.view',
  SALES_VOID: 'sales.void',
  SALES_REFUND: 'sales.refund',

  // Discounts & Pricing
  DISCOUNT_APPLY: 'discount.apply',
  DISCOUNT_OVERRIDE_PRICE: 'discount.override_price',

  // Users
  USERS_VIEW: 'users.view',
  USERS_CREATE: 'users.create',
  USERS_EDIT: 'users.edit',

  // Reports
  REPORTS_VIEW: 'reports.view',

  // Customers & Debt Ledger
  CUSTOMERS_VIEW: 'customers.view',
  CUSTOMERS_MANAGE: 'customers.manage',

  // Settings & System
  SETTINGS_VIEW: 'settings.view',
  SETTINGS_EDIT: 'settings.edit',
  BACKUP_MANAGE: 'backup.manage',
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ROLE_DEFAULT_PERMISSIONS: Record<string, PermissionCode[]> = {
  ADMIN: Object.values(PERMISSIONS),
  CASHIER: [
    PERMISSIONS.SALES_CREATE,
    PERMISSIONS.DISCOUNT_APPLY,
    PERMISSIONS.CUSTOMERS_VIEW,
    PERMISSIONS.CUSTOMERS_MANAGE,
  ],
};
