const { contextBridge, ipcRenderer } = require('electron')

// Electron bọc lỗi thành "Error invoking remote method '...': Error: <nội dung>", chỉ giữ lại nội dung cho người dùng.
async function invoke(channel, ...args) {
  try {
    return await ipcRenderer.invoke(channel, ...args)
  } catch (error) {
    throw new Error(String(error.message).replace(/^Error invoking remote method '[^']*': (\w*Error: )?/, ''))
  }
}

contextBridge.exposeInMainWorld('api', {
  auth: {
    login: (username, password) => invoke('auth:login', username, password),
    logout: () => invoke('auth:logout'),
    current: () => invoke('auth:current'),
    changePassword: password => invoke('auth:changePassword', password)
  },
  users: {
    list: () => invoke('users:list'),
    create: data => invoke('users:create', data),
    update: (id, data) => invoke('users:update', id, data),
    remove: id => invoke('users:remove', id),
    activate: id => invoke('users:activate', id),
    resetPassword: (id, password) => invoke('users:resetPassword', id, password)
  },
  settings: {
    get: () => invoke('settings:get'),
    update: data => invoke('settings:update', data)
  },
  categories: {
    list: filters => invoke('categories:list', filters),
    create: data => invoke('categories:create', data),
    update: (id, data) => invoke('categories:update', id, data),
    remove: id => invoke('categories:remove', id),
    activate: id => invoke('categories:activate', id)
  },
  products: {
    list: filters => invoke('products:list', filters),
    create: data => invoke('products:create', data),
    update: (id, data) => invoke('products:update', id, data),
    remove: id => invoke('products:remove', id),
    activate: id => invoke('products:activate', id)
  },
  promotions: {
    list: filters => invoke('promotions:list', filters),
    create: data => invoke('promotions:create', data),
    update: (id, data) => invoke('promotions:update', id, data),
    remove: id => invoke('promotions:remove', id),
    activate: id => invoke('promotions:activate', id)
  },
  openOrders: {
    list: () => invoke('openOrders:list'),
    create: () => invoke('openOrders:create'),
    save: order => invoke('openOrders:save', order),
    remove: id => invoke('openOrders:remove', id)
  },
  orders: {
    create: payload => invoke('orders:create', payload),
    list: filters => invoke('orders:list', filters),
    detail: id => invoke('orders:detail', id),
    cancel: (id, reason) => invoke('orders:cancel', id, reason)
  },
  dashboard: { summary: () => invoke('dashboard:summary') },
  reports: { summary: filters => invoke('reports:summary', filters) },
  images: {
    selectProduct: () => invoke('images:selectProduct'),
    selectLogo: () => invoke('images:selectLogo'),
    resolveProduct: image => invoke('images:resolveProduct', image)
  },
  print: {
    receipt: payload => invoke('print:receipt', payload)
  },
  printers: { list: () => invoke('printers:list') },
  backup: {
    create: () => invoke('backup:create'),
    restore: () => invoke('backup:restore')
  }
})
