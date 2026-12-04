import { app, BrowserWindow } from 'electron';
import path from 'path';
import fs from 'fs';
import { createDatabase, closeDatabase } from './database/connection';
import { runMigrations } from './database/migrator';
import { seedDatabase } from './database/seed';
import { ProductRepository } from '../infrastructure/repositories/productRepository';
import { CategoryRepository } from '../infrastructure/repositories/categoryRepository';
import { SaleRepository } from '../infrastructure/repositories/saleRepository';
import { CustomerRepository } from '../infrastructure/repositories/customerRepository';
import { InventoryRepository } from '../infrastructure/repositories/inventoryRepository';
import { UserRepository } from '../infrastructure/repositories/userRepository';
import { SettingsRepository } from '../infrastructure/repositories/settingsRepository';
import { AuditLogRepository } from '../infrastructure/repositories/auditLogRepository';
import { AuthService } from '../application/services/authService';
import { ProductService } from '../application/services/productService';
import { SalesService } from '../application/services/salesService';
import { CustomerService } from '../application/services/customerService';
import { InventoryService } from '../application/services/inventoryService';
import { UserService } from '../application/services/userService';
import { ReportService } from '../application/services/reportService';
import { SettingsService } from '../application/services/settingsService';
import { AuditLogService } from '../application/services/auditLogService';
import { PrinterService } from './services/printerService';
import { BackupService } from './services/backupService';
import { registerIpcHandlers } from './ipc/registerHandlers';

let mainWindow: BrowserWindow | null = null;
let ipcRegistered = false;

function setupServicesAndIpc(db: any): void {
  if (ipcRegistered) return;

  // Run database migrations and seeding
  try {
    runMigrations(db);
    seedDatabase(db);
  } catch (err) {
    console.warn('[Main] Migration/Seeding warning:', err);
  }

  // Initialize Repositories
  const productRepo = new ProductRepository(db);
  const categoryRepo = new CategoryRepository(db);
  const saleRepo = new SaleRepository(db);
  const customerRepo = new CustomerRepository(db);
  const inventoryRepo = new InventoryRepository(db);
  const userRepo = new UserRepository(db);
  const settingsRepo = new SettingsRepository(db);
  const auditLogRepo = new AuditLogRepository(db);

  // Initialize Services
  const authService = new AuthService(userRepo, auditLogRepo);
  const productService = new ProductService(productRepo, categoryRepo, auditLogRepo);
  const salesService = new SalesService(saleRepo, settingsRepo);
  const customerService = new CustomerService(customerRepo);
  const inventoryService = new InventoryService(inventoryRepo, productRepo, auditLogRepo);
  const userService = new UserService(userRepo, auditLogRepo);
  const reportService = new ReportService(db);
  const settingsService = new SettingsService(settingsRepo, auditLogRepo);
  const auditLogService = new AuditLogService(auditLogRepo);
  const printerService = new PrinterService();
  const backupService = new BackupService();

  // Register All IPC Handlers immediately
  registerIpcHandlers({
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
  });

  ipcRegistered = true;
  console.log('[Main] All IPC handlers (auth, products, sales, users, settings) registered successfully.');
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 768,
    minWidth: 1024,
    minHeight: 700,
    title: "Al-Ala'a POS System - Commercial Retail POS",
    autoHideMenuBar: true,
    show: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  });

  const distPath = path.resolve(__dirname, '../../dist/index.html');
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;

  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl).catch((err) => {
      console.warn('[Main] Failed to connect to Vite dev server, loading local dist bundle...', err);
      if (fs.existsSync(distPath)) {
        mainWindow?.loadFile(distPath);
      }
    });
  } else if (fs.existsSync(distPath)) {
    mainWindow.loadFile(distPath);
  } else {
    mainWindow.loadURL('http://localhost:5173').catch((err) => {
      console.error('[Main] Failed to load URL or dist bundle:', err);
    });
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  console.log('[Main] Electron Window created.');
}

async function initializeApp(): Promise<void> {
  console.log('[Main] Initializing SQLite database and services...');
  try {
    const db = await createDatabase();
    setupServicesAndIpc(db);
    createWindow();
  } catch (err) {
    console.error('[Main] Database error on primary path, initializing fallback database...', err);
    try {
      // Fallback in-memory database so IPC handlers are never missing
      const memoryDb = await createDatabase(':memory:');
      setupServicesAndIpc(memoryDb);
    } catch (fallbackErr) {
      console.error('[Main] Fallback DB error:', fallbackErr);
    }
    createWindow();
  }
}

app.whenReady().then(async () => {
  await initializeApp();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  try {
    closeDatabase();
  } catch (e) {
    console.error(e);
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
