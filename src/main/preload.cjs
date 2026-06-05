const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('api', {
  auth: { login: (username, password) => ipcRenderer.invoke('auth:login', username, password) },
  users: {
    list: () => ipcRenderer.invoke('users:list'),
    create: data => ipcRenderer.invoke('users:create', data),
    update: (id, data) => ipcRenderer.invoke('users:update', id, data),
    remove: id => ipcRenderer.invoke('users:remove', id),
    activate: id => ipcRenderer.invoke('users:activate', id),
    resetPassword: (id, password) => ipcRenderer.invoke('users:resetPassword', id, password)
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    update: data => ipcRenderer.invoke('settings:update', data)
  },
  categories: {
    list: filters => ipcRenderer.invoke('categories:list', filters),
    create: data => ipcRenderer.invoke('categories:create', data),
    update: (id, data) => ipcRenderer.invoke('categories:update', id, data),
    remove: id => ipcRenderer.invoke('categories:remove', id),
    activate: id => ipcRenderer.invoke('categories:activate', id)
  },
  products: {
    list: filters => ipcRenderer.invoke('products:list', filters),
    create: data => ipcRenderer.invoke('products:create', data),
    update: (id, data) => ipcRenderer.invoke('products:update', id, data),
    remove: id => ipcRenderer.invoke('products:remove', id),
    activate: id => ipcRenderer.invoke('products:activate', id)
  },
  orders: {
    create: payload => ipcRenderer.invoke('orders:create', payload),
    list: filters => ipcRenderer.invoke('orders:list', filters),
    detail: (id, context) => ipcRenderer.invoke('orders:detail', id, context)
  },
  dashboard: { summary: () => ipcRenderer.invoke('dashboard:summary') },
  reports: { summary: filters => ipcRenderer.invoke('reports:summary', filters) },
  images: {
    selectProduct: () => ipcRenderer.invoke('images:selectProduct'),
    selectLogo: () => ipcRenderer.invoke('images:selectLogo'),
    resolveProduct: image => ipcRenderer.invoke('images:resolveProduct', image)
  },
  print: {
    receipt: payload => ipcRenderer.invoke('print:receipt', payload)
  },
  printers: { list: () => ipcRenderer.invoke('printers:list') },
  backup: {
    create: () => ipcRenderer.invoke('backup:create'),
    restore: () => ipcRenderer.invoke('backup:restore')
  }
})
