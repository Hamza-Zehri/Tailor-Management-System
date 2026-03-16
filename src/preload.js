const { contextBridge, ipcRenderer } = require('electron');

console.log('Preload script starting...');

try {
  contextBridge.exposeInMainWorld('api', {
    getInitialState: () => ipcRenderer.invoke('app:get-initial-state'),
    saveShop: (payload) => ipcRenderer.invoke('shop:save', payload),
    login: (credentials) => ipcRenderer.invoke('auth:login', credentials),
    listUsers: () => ipcRenderer.invoke('auth:list-users'),
    createUser: (user) => ipcRenderer.invoke('auth:create-user', user),
    updateUser: (user) => ipcRenderer.invoke('auth:update-user', user),
    deactivateUser: (userId) => ipcRenderer.invoke('auth:deactivate-user', userId),
    listClients: (filters) => ipcRenderer.invoke('clients:list', filters),
    createClient: (data) => ipcRenderer.invoke('clients:create', data),
    updateClient: (data) => ipcRenderer.invoke('clients:update', data),
    getClient: (clientId) => ipcRenderer.invoke('clients:get', clientId),
    listMeasurements: (clientId) => ipcRenderer.invoke('clients:measurements:list', clientId),
    addMeasurement: (payload) => ipcRenderer.invoke('clients:measurements:add', payload),
    listOrders: (filters) => ipcRenderer.invoke('orders:list', filters),
    createOrder: (payload) => ipcRenderer.invoke('orders:create', payload),
    updateOrderStatus: (payload) => ipcRenderer.invoke('orders:update-status', payload),
    updateOrderDelivery: (payload) => ipcRenderer.invoke('orders:update-delivery', payload),
    listPendingPayments: () => ipcRenderer.invoke('payments:list-pending'),
    recordPayment: (payload) => ipcRenderer.invoke('payments:record', payload),
    getDashboardMetrics: () => ipcRenderer.invoke('dashboard:get-metrics'),
    generateClientReport: (clientId) => ipcRenderer.invoke('reports:client-report', clientId),
    generateDailyOrdersReport: () => ipcRenderer.invoke('reports:daily-orders'),
    generateMonthlyIncomeReport: (params) => ipcRenderer.invoke('reports:monthly-income', params),
    generatePendingPaymentsReport: () => ipcRenderer.invoke('reports:pending-payments'),
    getSettings: () => ipcRenderer.invoke('settings:get'),
    saveSettings: (payload) => ipcRenderer.invoke('settings:save', payload),
    restoreBackup: () => ipcRenderer.invoke('backup:restore'),
    saveLogo: (base64Data) => ipcRenderer.invoke('app:save-logo', base64Data)
  });

  console.log('Preload script exposed API successfully.');
} catch (error) {
  console.error('Error in preload script:', error);
}
