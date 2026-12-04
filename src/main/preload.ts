import { contextBridge, ipcRenderer } from 'electron';
import { IpcApi } from '../shared/types/ipc.types';

const api: IpcApi = {
  auth: {
    login: (credentials) => ipcRenderer.invoke('auth:login', credentials),
    logout: () => ipcRenderer.invoke('auth:logout'),
    getCurrentSession: () => ipcRenderer.invoke('auth:getCurrentSession'),
  },
  products: {
    search: (query, limit) => ipcRenderer.invoke('products:search', query, limit),
    findByBarcode: (barcode) => ipcRenderer.invoke('products:findByBarcode', barcode),
    getById: (id) => ipcRenderer.invoke('products:getById', id),
    getAll: (options) => ipcRenderer.invoke('products:getAll', options),
    create: (data) => ipcRenderer.invoke('products:create', data),
    update: (data) => ipcRenderer.invoke('products:update', data),
    delete: (id) => ipcRenderer.invoke('products:delete', id),
  },
  categories: {
    getAll: () => ipcRenderer.invoke('categories:getAll'),
    create: (data) => ipcRenderer.invoke('categories:create', data),
    update: (data) => ipcRenderer.invoke('categories:update', data),
    delete: (id) => ipcRenderer.invoke('categories:delete', id),
  },
  sales: {
    create: (data) => ipcRenderer.invoke('sales:create', data),
    getById: (id) => ipcRenderer.invoke('sales:getById', id),
    getByInvoiceNumber: (inv) => ipcRenderer.invoke('sales:getByInvoiceNumber', inv),
    getAll: (options) => ipcRenderer.invoke('sales:getAll', options),
    voidSale: (saleId, reason, userId) => ipcRenderer.invoke('sales:voidSale', saleId, reason, userId),
    clearSalesData: () => ipcRenderer.invoke('sales:clearSalesData'),
  },
  customers: {
    getAll: (search) => ipcRenderer.invoke('customers:getAll', search),
    getById: (id) => ipcRenderer.invoke('customers:getById', id),
    search: (query) => ipcRenderer.invoke('customers:search', query),
    create: (data) => ipcRenderer.invoke('customers:create', data),
    update: (data) => ipcRenderer.invoke('customers:update', data),
    delete: (id) => ipcRenderer.invoke('customers:delete', id),
    registerPayment: (data) => ipcRenderer.invoke('customers:registerPayment', data),
    getTransactions: (customerId) => ipcRenderer.invoke('customers:getTransactions', customerId),
    getCustomerSales: (customerId) => ipcRenderer.invoke('customers:getCustomerSales', customerId),
  },
  inventory: {
    getOverview: () => ipcRenderer.invoke('inventory:getOverview'),
    getLowStock: () => ipcRenderer.invoke('inventory:getLowStock'),
    adjustStock: (data) => ipcRenderer.invoke('inventory:adjustStock', data),
    getTransactions: (options) => ipcRenderer.invoke('inventory:getTransactions', options),
  },
  users: {
    getAll: () => ipcRenderer.invoke('users:getAll'),
    getById: (id) => ipcRenderer.invoke('users:getById', id),
    create: (data) => ipcRenderer.invoke('users:create', data),
    update: (data) => ipcRenderer.invoke('users:update', data),
    delete: (id) => ipcRenderer.invoke('users:delete', id),
    getRoles: () => ipcRenderer.invoke('users:getRoles'),
    getPermissions: () => ipcRenderer.invoke('users:getPermissions'),
    updateRolePermissions: (data) => ipcRenderer.invoke('users:updateRolePermissions', data),
  },
  reports: {
    getDailySummary: (date) => ipcRenderer.invoke('reports:getDailySummary', date),
    getProductSales: (start, end) => ipcRenderer.invoke('reports:getProductSales', start, end),
    getInventoryValuation: () => ipcRenderer.invoke('reports:getInventoryValuation'),
  },
  settings: {
    getAll: () => ipcRenderer.invoke('settings:getAll'),
    update: (settings) => ipcRenderer.invoke('settings:update', settings),
  },
  printer: {
    getPrinters: () => ipcRenderer.invoke('printer:getPrinters'),
    printReceipt: (receipt) => ipcRenderer.invoke('printer:printReceipt', receipt),
    previewReceipt: (saleId) => ipcRenderer.invoke('printer:previewReceipt', saleId),
  },
  backup: {
    createBackup: () => ipcRenderer.invoke('backup:createBackup'),
    restoreBackup: () => ipcRenderer.invoke('backup:restoreBackup'),
  },
  system: {
    getAuditLogs: (limit) => ipcRenderer.invoke('system:getAuditLogs', limit),
    ping: () => ipcRenderer.invoke('system:ping'),
    quit: () => ipcRenderer.invoke('system:quit'),
  },
};

contextBridge.exposeInMainWorld('api', api);
