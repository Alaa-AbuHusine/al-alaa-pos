import { app, ipcMain, dialog } from 'electron';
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
  ipcMain.handle('products:create', async (_e, data) => {
    const session = authService.getCurrentSession();
    return productService.create(data, session.user?.id);
  });
  ipcMain.handle('products:update', async (_e, data) => {
    const session = authService.getCurrentSession();
    return productService.update(data, session.user?.id);
  });
  ipcMain.handle('products:delete', async (_e, id) => {
    const session = authService.getCurrentSession();
    return productService.delete(id, session.user?.id);
  });

  // 3. Categories IPC
  ipcMain.handle('categories:getAll', async () => {
    return productService.getCategories();
  });
  ipcMain.handle('categories:create', async (_e, data) => {
    return productService.createCategory(data);
  });
  ipcMain.handle('categories:update', async (_e, data) => {
    return productService.updateCategory(data);
  });
  ipcMain.handle('categories:delete', async (_e, id) => {
    return productService.deleteCategory(id);
  });

  // 4. Sales IPC
  ipcMain.handle('sales:create', async (_e, data) => {
    return salesService.createSale(data);
  });
  ipcMain.handle('sales:getById', async (_e, id) => {
    return salesService.getById(id);
  });
  ipcMain.handle('sales:getByInvoiceNumber', async (_e, invoiceNumber) => {
    return salesService.getByInvoiceNumber(invoiceNumber);
  });
  ipcMain.handle('sales:getAll', async (_e, options) => {
    return salesService.getAll(options);
  });
  ipcMain.handle('sales:voidSale', async (_e, saleId, reason, userId) => {
    return salesService.voidSale(saleId, reason, userId);
  });
  ipcMain.handle('sales:clearSalesData', async () => {
    return salesService.clearSalesData();
  });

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
  ipcMain.handle('customers:create', async (_e, data) => {
    const session = authService.getCurrentSession();
    return customerService.create(data, session.user?.id, session.user?.display_name);
  });
  ipcMain.handle('customers:update', async (_e, data) => {
    const session = authService.getCurrentSession();
    return customerService.update(data, session.user?.id);
  });
  ipcMain.handle('customers:delete', async (_e, id) => {
    const session = authService.getCurrentSession();
    return customerService.delete(id, session.user?.id);
  });
  ipcMain.handle('customers:registerPayment', async (_e, data) => {
    const session = authService.getCurrentSession();
    return customerService.registerPayment({
      ...data,
      userId: session.user?.id,
      userDisplayName: session.user?.display_name,
    });
  });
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
  ipcMain.handle('inventory:adjustStock', async (_e, data) => {
    return inventoryService.adjustStock(data);
  });
  ipcMain.handle('inventory:getTransactions', async (_e, options) => {
    return inventoryService.getTransactions(options);
  });

  // 6. Users & Roles IPC
  ipcMain.handle('users:getAll', async () => {
    return userService.getAll();
  });
  ipcMain.handle('users:getById', async (_e, id) => {
    return userService.getById(id);
  });
  ipcMain.handle('users:create', async (_e, data) => {
    const session = authService.getCurrentSession();
    return userService.create(data, session.user?.id);
  });
  ipcMain.handle('users:update', async (_e, data) => {
    const session = authService.getCurrentSession();
    return userService.update(data, session.user?.id);
  });
  ipcMain.handle('users:delete', async (_e, id) => {
    const session = authService.getCurrentSession();
    return userService.delete(id, session.user?.id);
  });
  ipcMain.handle('users:getRoles', async () => {
    return userService.getRoles();
  });
  ipcMain.handle('users:getPermissions', async () => {
    return userService.getPermissions();
  });
  ipcMain.handle('users:updateRolePermissions', async (_e, data) => {
    const session = authService.getCurrentSession();
    return userService.updateRolePermissions(data.roleId, data.permissions, session.user?.id);
  });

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
  ipcMain.handle('settings:update', async (_e, settings) => {
    const session = authService.getCurrentSession();
    return settingsService.update(settings, session.user?.id);
  });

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
  ipcMain.handle('backup:createBackup', async () => {
    return backupService.createBackup();
  });
  ipcMain.handle('backup:restoreBackup', async () => {
    const result = await dialog.showOpenDialog({
      title: 'اختر ملف النسخة الاحتياطية / Select Backup File',
      filters: [{ name: 'SQLite Backup', extensions: ['db', 'bak', 'sqlite'] }],
      properties: ['openFile'],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { success: false, error: 'تم إلغاء عملية الاستعادة' };
    }

    return backupService.restoreBackup(result.filePaths[0]);
  });

  // 11. System & Audit Logs IPC
  ipcMain.handle('system:getAuditLogs', async (_e, limit) => {
    return auditLogService.getLogs(limit);
  });
  ipcMain.handle('system:ping', async () => {
    return 'PONG';
  });
  ipcMain.handle('system:quit', async () => {
    app.quit();
    return true;
  });
}
