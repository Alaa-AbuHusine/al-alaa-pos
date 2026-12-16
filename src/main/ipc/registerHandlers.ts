import { app, ipcMain, dialog, IpcMainInvokeEvent } from 'electron';
import { AuthService } from '../../application/services/authService';
import { ProductService } from '../../application/services/productService';
import { SalesService } from '../../application/services/salesService';
import { CustomerService } from '../../application/services/customerService';
import { InventoryService } from '../../application/services/inventoryService';
import { UserService } from '../../application/services/userService';
import { ReportService } from '../../application/services/reportService';
import { SettingsService } from '../../application/services/settingsService';
import { AuditLogService } from '../../application/services/auditLogService';
import { PrinterService } from '../services/printerService';
import { BackupService } from '../services/backupService';
import { PERMISSIONS } from '../../shared/constants/permissions';
import { UserSummary } from '../../shared/types/models.types';

/* eslint-disable @typescript-eslint/no-explicit-any -- IPC arguments arrive untyped from the renderer */
type Handler<R> = (user: UserSummary, ...args: any[]) => R;

export function registerIpcHandlers(services: {
  authService: AuthService;
  productService: ProductService;
  salesService: SalesService;
  customerService: CustomerService;
  inventoryService: InventoryService;
  userService: UserService;
  reportService: ReportService;
  settingsService: SettingsService;
  auditLogService: AuditLogService;
  printerService: PrinterService;
  backupService: BackupService;
}): void {
  const {
    authService,
    productService,
    salesService,
    customerService,
    inventoryService,
    userService,
    reportService,
    settingsService,
    auditLogService,
    printerService,
    backupService,
  } = services;

  /**
   * Wraps a mutating handler: the caller must be logged in and hold `permission`
   * (checked in the main process, not only in the UI). On failure the handler
   * returns `{ success: false, error }`, the same shape the renderer already handles.
   */
  const guard =
    <R>(permission: string | undefined, fn: Handler<R>) =>
    async (_e: IpcMainInvokeEvent, ...args: any[]) => {
      const auth = authService.authorize(permission);
      if (!auth.allowed) return { success: false, error: auth.error };
      return fn(auth.user, ...args);
    };

  /** Same as `guard`, for read handlers that return a list: returns `[]` when not allowed. */
  const guardList =
    <R>(permission: string | undefined, fn: Handler<R>) =>
    async (_e: IpcMainInvokeEvent, ...args: any[]) => {
      const auth = authService.authorize(permission);
      if (!auth.allowed) return [];
      return fn(auth.user, ...args);
    };

  // 1. Auth IPC
  ipcMain.handle('auth:login', async (_e, credentials) => {
    return authService.login(credentials);
  });
  ipcMain.handle('auth:logout', async () => {
    return authService.logout();
  });
  ipcMain.handle('auth:getCurrentSession', async () => {
    return authService.getCurrentSession();
  });

  // 2. Products IPC
  ipcMain.handle('products:search', async (_e, query, limit) => {
    return productService.search(query, limit);
  });
  ipcMain.handle('products:findByBarcode', async (_e, barcode) => {
    return productService.findByBarcode(barcode);
  });
  ipcMain.handle('products:getById', async (_e, id) => {
    return productService.getById(id);
  });
  ipcMain.handle('products:getAll', async (_e, options) => {
    return productService.getAll(options);
  });
  ipcMain.handle('products:create', guard(PERMISSIONS.PRODUCTS_CREATE, (user, data) => productService.create(data, user.id)));
  ipcMain.handle('products:update', guard(PERMISSIONS.PRODUCTS_EDIT, (user, data) => productService.update(data, user.id)));
  ipcMain.handle('products:delete', guard(PERMISSIONS.PRODUCTS_DELETE, (user, id) => productService.delete(id, user.id)));

  // 3. Categories IPC
  ipcMain.handle('categories:getAll', async () => {
    return productService.getCategories();
  });
  ipcMain.handle('categories:create', guard(PERMISSIONS.PRODUCTS_EDIT, (_user, data) => productService.createCategory(data)));
  ipcMain.handle('categories:update', guard(PERMISSIONS.PRODUCTS_EDIT, (_user, data) => productService.updateCategory(data)));
  ipcMain.handle('categories:delete', guard(PERMISSIONS.PRODUCTS_EDIT, (_user, id) => productService.deleteCategory(id)));

  // 4. Sales IPC
  ipcMain.handle(
    'sales:create',
    guard(PERMISSIONS.SALES_CREATE, (user, data) =>
      // The cashier is always the logged-in user, never a value sent by the renderer.
      salesService.createSale({ ...data, userId: user.id, userDisplayName: user.display_name }),
    ),
  );
  ipcMain.handle('sales:getById', async (_e, id) => {
    return salesService.getById(id);
  });
  ipcMain.handle('sales:getByInvoiceNumber', async (_e, invoiceNumber) => {
    return salesService.getByInvoiceNumber(invoiceNumber);
  });
  ipcMain.handle('sales:getAll', async (_e, options) => {
    return salesService.getAll(options);
  });
  ipcMain.handle(
    'sales:voidSale',
    guard(PERMISSIONS.SALES_VOID, (user, saleId, reason) => salesService.voidSale(saleId, reason, user.id)),
  );
  ipcMain.handle('sales:clearSalesData', guard(PERMISSIONS.SETTINGS_EDIT, () => salesService.clearSalesData()));

  // 4.5 Customers & Debt Ledger IPC
  ipcMain.handle('customers:getAll', async (_e, search) => {
    return customerService.getAll(search);
  });
  ipcMain.handle('customers:getById', async (_e, id) => {
    return customerService.getById(id);
  });
  ipcMain.handle('customers:search', async (_e, query) => {
    return customerService.search(query);
  });
  ipcMain.handle(
    'customers:create',
    guard(PERMISSIONS.CUSTOMERS_MANAGE, (user, data) => customerService.create(data, user.id, user.display_name)),
  );
  ipcMain.handle('customers:update', guard(PERMISSIONS.CUSTOMERS_MANAGE, (user, data) => customerService.update(data, user.id)));
  ipcMain.handle('customers:delete', guard(PERMISSIONS.CUSTOMERS_MANAGE, (user, id) => customerService.delete(id, user.id)));
  ipcMain.handle(
    'customers:registerPayment',
    guard(PERMISSIONS.CUSTOMERS_MANAGE, (user, data) =>
      customerService.registerPayment({ ...data, userId: user.id, userDisplayName: user.display_name }),
    ),
  );
  ipcMain.handle('customers:getTransactions', async (_e, customerId) => {
    return customerService.getTransactions(customerId);
  });
  ipcMain.handle('customers:getCustomerSales', async (_e, customerId) => {
    return customerService.getCustomerSales(customerId);
  });

  // 5. Inventory IPC
  ipcMain.handle('inventory:getOverview', async () => {
    return inventoryService.getOverview();
  });
  ipcMain.handle('inventory:getLowStock', async () => {
    return inventoryService.getLowStock();
  });
  ipcMain.handle(
    'inventory:adjustStock',
    guard(PERMISSIONS.INVENTORY_ADJUST, (user, data) => inventoryService.adjustStock({ ...data, userId: user.id })),
  );
  ipcMain.handle('inventory:getTransactions', async (_e, options) => {
    return inventoryService.getTransactions(options);
  });

  // 6. Users & Roles IPC
  ipcMain.handle('users:getAll', guardList(PERMISSIONS.USERS_VIEW, () => userService.getAll()));
  ipcMain.handle('users:getById', async (_e, id) => {
    return userService.getById(id);
  });
  ipcMain.handle('users:create', guard(PERMISSIONS.USERS_CREATE, (user, data) => userService.create(data, user.id)));
  ipcMain.handle('users:update', guard(PERMISSIONS.USERS_EDIT, (user, data) => userService.update(data, user.id)));
  ipcMain.handle('users:delete', guard(PERMISSIONS.USERS_EDIT, (user, id) => userService.delete(id, user.id)));
  ipcMain.handle('users:getRoles', async () => {
    return userService.getRoles();
  });
  ipcMain.handle('users:getPermissions', async () => {
    return userService.getPermissions();
  });
  ipcMain.handle(
    'users:updateRolePermissions',
    guard(PERMISSIONS.USERS_EDIT, (user, data) =>
      userService.updateRolePermissions(data.roleId, data.permissions, user.id),
    ),
  );

  // 7. Reports IPC
  ipcMain.handle('reports:getDailySummary', async (_e, date) => {
    return reportService.getDailySummary(date);
  });
  ipcMain.handle('reports:getProductSales', async (_e, start, end) => {
    return reportService.getProductSales(start, end);
  });
  ipcMain.handle('reports:getInventoryValuation', async () => {
    return reportService.getInventoryValuation();
  });

  // 8. Settings IPC
  ipcMain.handle('settings:getAll', async () => {
    return settingsService.getAll();
  });
  ipcMain.handle('settings:update', guard(PERMISSIONS.SETTINGS_EDIT, (user, settings) => settingsService.update(settings, user.id)));

  // 9. Printer IPC
  ipcMain.handle('printer:getPrinters', async () => {
    return printerService.getPrinters();
  });
  ipcMain.handle('printer:printReceipt', async (_e, receipt) => {
    return printerService.printReceipt(receipt);
  });
  ipcMain.handle('printer:previewReceipt', async (_e, saleId) => {
    const sale = salesService.getById(saleId);
    if (!sale) return null;
    return salesService.generateReceiptData(sale);
  });

  // 10. Backup IPC
  ipcMain.handle('backup:createBackup', guard(PERMISSIONS.BACKUP_MANAGE, () => backupService.createBackup()));
  ipcMain.handle('backup:restoreBackup', async () => {
    const auth = authService.authorize(PERMISSIONS.BACKUP_MANAGE);
    if (!auth.allowed) return { success: false, error: auth.error };

    const result = await dialog.showOpenDialog({
      title: 'اختر ملف النسخة الاحتياطية / Select Backup File',
      filters: [{ name: 'SQLite Backup', extensions: ['db', 'bak', 'sqlite'] }],
      properties: ['openFile'],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { success: false, error: 'تم إلغاء عملية الاستعادة / Restore cancelled' };
    }

    return backupService.restoreBackup(result.filePaths[0]);
  });

  // 11. System & Audit Logs IPC
  ipcMain.handle('system:getAuditLogs', guardList(undefined, (_user, limit) => auditLogService.getLogs(limit)));
  ipcMain.handle('system:ping', async () => {
    return 'PONG';
  });
  ipcMain.handle('system:quit', async () => {
    app.quit();
    return true;
  });
}
