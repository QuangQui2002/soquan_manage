declare module 'better-sqlite3';
declare module 'bcryptjs';

export type Role = 'admin' | 'staff'
export interface User { id: number; username: string; name: string; role: Role; status?: 'active' | 'inactive'; created_at: string }
export interface Category { id: number; name: string; description?: string; status: 'active' | 'inactive'; created_at: string }
export interface Product { id: number; category_id: number; category_name?: string; name: string; price: number; image?: string; description?: string; status: 'active' | 'inactive'; created_at: string }
export interface Order { id: number; code: string; user_id: number; user_name?: string; subtotal: number; discount_percent: number; discount_amount: number; vat_percent: number; vat_amount: number; total: number; payment_method: string; created_at: string }
export interface OrderItem { id: number; order_id: number; product_id: number; product_name: string; price: number; quantity: number; note?: string; subtotal: number }

export interface Api {
  auth: { login: (username: string, password: string) => Promise<User> }
  settings: { get: () => Promise<Record<string, string>>; update: (data: Record<string, string | number>) => Promise<Record<string, string>> }
  categories: { list: (filters?: { includeInactive?: boolean }) => Promise<Category[]>; create: (data: Partial<Category>) => Promise<Category>; update: (id: number, data: Partial<Category>) => Promise<Category>; remove: (id: number) => Promise<{ ok: boolean }>; activate: (id: number) => Promise<{ ok: boolean }> }
  products: { list: (filters?: { search?: string; categoryId?: number; includeInactive?: boolean }) => Promise<Product[]>; create: (data: Partial<Product>) => Promise<Product>; update: (id: number, data: Partial<Product>) => Promise<Product>; remove: (id: number) => Promise<{ ok: boolean }>; activate: (id: number) => Promise<{ ok: boolean }> }
  orders: { create: (payload: { userId: number; items: Array<{ productId: number; quantity: number; note?: string }>; discountPercent?: number; paymentMethod?: string; vatPercent?: number }) => Promise<Order>; list: (filters: { role: Role; userId: number; date?: string }) => Promise<Order[]>; detail: (id: number, context: { role: Role; userId: number }) => Promise<{ order: Order; items: OrderItem[] }> }
  dashboard: { summary: () => Promise<any> }
  reports: { summary: (filters?: { dateFrom?: string; dateTo?: string }) => Promise<any> }
  images: { selectProduct: () => Promise<string | null>; selectLogo: () => Promise<string | null>; resolveProduct: (image?: string) => Promise<string> }
  users: { list: () => Promise<User[]>; create: (data: Partial<User> & { password: string }) => Promise<User>; update: (id: number, data: Partial<User>) => Promise<User>; remove: (id: number) => Promise<{ ok: boolean }>; activate: (id: number) => Promise<{ ok: boolean }>; resetPassword: (id: number, password: string) => Promise<{ ok: boolean }> }
  print: { receipt: (payload: { order: Order; items: OrderItem[]; settings?: Record<string, string> }) => Promise<{ ok: boolean; canceled?: boolean }> }
  printers: { list: () => Promise<Array<{ name: string; displayName?: string; isDefault?: boolean; status?: number }>> }
  backup: { create: () => Promise<{ ok: boolean; canceled?: boolean; path?: string }>; restore: () => Promise<{ ok: boolean; canceled?: boolean }> }
}

declare global { interface Window { api: Api } }
