const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const { initDatabase, getDb } = require('./src/backend/db');
const authService = require('./src/backend/services/authService');
const clientService = require('./src/backend/services/clientService');
const orderService = require('./src/backend/services/orderService');
const paymentService = require('./src/backend/services/paymentService');
const reportService = require('./src/backend/services/reportService');
const backupService = require('./src/backend/services/backupService');
const settingsService = require('./src/backend/services/settingsService');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'src', 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));

  mainWindow.webContents.openDevTools(); // Uncomment for debugging
}

app.whenReady().then(() => {
  // Ensure required folders exist
  const dataDir = path.join(__dirname, 'data');
  const backupDir = path.join(__dirname, 'backups');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir);

  initDatabase(path.join(dataDir, 'app.db'));
  backupService.startAutoBackup(path.join(dataDir, 'app.db'), backupDir);

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC handlers

// Shop & setup
ipcMain.handle('app:get-initial-state', async () => {
  const shop = settingsService.getShopProfile();
  const hasUsers = authService.hasAnyUser();
  
  // Load translations in main process to pass to renderer
  let translations = { en: {}, ur: {} };
  try {
    const enPath = path.join(__dirname, 'src', 'renderer', 'locales', 'en.json');
    const urPath = path.join(__dirname, 'src', 'renderer', 'locales', 'ur.json');
    
    if (fs.existsSync(enPath)) {
      translations.en = JSON.parse(fs.readFileSync(enPath, 'utf8'));
    }
    if (fs.existsSync(urPath)) {
      translations.ur = JSON.parse(fs.readFileSync(urPath, 'utf8'));
    }
    console.log('Translations loaded successfully in main process.');
  } catch (error) {
    console.error('Error loading translations in main process:', error);
  }

  return { shop, hasUsers, translations };
});



ipcMain.handle('shop:save', async (_event, payload) => {
  return settingsService.saveShopProfile(payload);
});

// Auth
ipcMain.handle('auth:login', async (_event, { username, password }) => {
  return authService.login(username, password);
});

ipcMain.handle('auth:list-users', async () => {
  return authService.listUsers();
});

ipcMain.handle('auth:create-user', async (_e, user) => {
  return authService.createUser(user);
});

ipcMain.handle('auth:update-user', async (_e, user) => {
  return authService.updateUser(user);
});

ipcMain.handle('auth:deactivate-user', async (_e, userId) => {
  return authService.deactivateUser(userId);
});

// Clients
ipcMain.handle('clients:list', async (_e, filters) => {
  return clientService.listClients(filters);
});

ipcMain.handle('clients:create', async (_e, data) => {
  return clientService.createClient(data);
});

ipcMain.handle('clients:update', async (_e, data) => {
  return clientService.updateClient(data);
});

ipcMain.handle('clients:get', async (_e, clientId) => {
  return clientService.getClientById(clientId);
});

ipcMain.handle('clients:measurements:list', async (_e, clientId) => {
  return clientService.listMeasurements(clientId);
});

ipcMain.handle('clients:measurements:add', async (_e, payload) => {
  return clientService.addMeasurement(payload);
});

// Orders
ipcMain.handle('orders:list', async (_e, filters) => {
  return orderService.listOrders(filters);
});

ipcMain.handle('orders:create', async (_e, payload) => {
  return orderService.createOrder(payload);
});

ipcMain.handle('orders:update-status', async (_e, payload) => {
  return orderService.updateOrderStatus(payload);
});

ipcMain.handle('orders:update-delivery', async (_e, payload) => {
  return orderService.updateOrderDelivery(payload);
});

// Payments
ipcMain.handle('payments:list-pending', async () => {
  return paymentService.listPendingPayments();
});

ipcMain.handle('payments:record', async (_e, payload) => {
  return paymentService.recordPayment(payload);
});

// Dashboard / reports
ipcMain.handle('dashboard:get-metrics', async () => {
  return reportService.getDashboardMetrics();
});

ipcMain.handle('reports:client-report', async (_e, clientId) => {
  const { filePath } = await dialog.showSaveDialog({
    title: 'Save Client Report',
    defaultPath: `client_${clientId}_report.pdf`,
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (!filePath) return null;
  await reportService.generateClientReportPdf(clientId, filePath);
  return { filePath };
});

ipcMain.handle('reports:daily-orders', async () => {
  const { filePath } = await dialog.showSaveDialog({
    title: 'Save Daily Orders Report',
    defaultPath: `daily_orders_${new Date().toISOString().slice(0, 10)}.pdf`,
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (!filePath) return null;
  await reportService.generateDailyOrdersReportPdf(filePath);
  return { filePath };
});

ipcMain.handle('reports:monthly-income', async (_e, { year, month }) => {
  const ym = `${year}-${String(month).padStart(2, '0')}`;
  const { filePath } = await dialog.showSaveDialog({
    title: 'Save Monthly Income Report',
    defaultPath: `monthly_income_${ym}.pdf`,
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (!filePath) return null;
  await reportService.generateMonthlyIncomeReportPdf(year, month, filePath);
  return { filePath };
});

ipcMain.handle('reports:pending-payments', async () => {
  const { filePath } = await dialog.showSaveDialog({
    title: 'Save Pending Payments Report',
    defaultPath: `pending_payments.pdf`,
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (!filePath) return null;
  await reportService.generatePendingPaymentsReportPdf(filePath);
  return { filePath };
});

// Settings / backups
ipcMain.handle('settings:get', async () => {
  return settingsService.getSettings();
});

ipcMain.handle('settings:save', async (_e, payload) => {
  return settingsService.saveSettings(payload);
});

ipcMain.handle('backup:restore', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Select backup file',
    filters: [{ name: 'SQLite DB', extensions: ['db'] }]
  });
  if (canceled || !filePaths || !filePaths[0]) return { restored: false };
  const filePath = filePaths[0];
  backupService.restoreBackup(filePath);
  // Reinitialize DB connection
  const db = getDb();
  db.close();
  initDatabase(path.join(__dirname, 'data', 'app.db'));
  return { restored: true };
});

ipcMain.handle('app:save-logo', async (_e, base64Data) => {
  const dataDir = path.join(__dirname, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);
  
  const ext = base64Data.split(';')[0].split('/')[1];
  const buffer = Buffer.from(base64Data.split(',')[1], 'base64');
  const fileName = `logo_${Date.now()}.${ext}`;
  const filePath = path.join(dataDir, fileName);
  
  fs.writeFileSync(filePath, buffer);
  return filePath;
});


