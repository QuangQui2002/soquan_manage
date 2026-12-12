declare module 'better-sqlite3';
declare module 'bcryptjs';

export type Role = 'admin' | 'staff'
export interface User { id: number; username: string; name: string; role: Role; status?: 'active' | 'inactive'; must_change_password?: boolean; created_at: string }
export interface Category { id: number; name: string; description?: string; status: 'active' | 'inactive'; created_at: string }
export interface Product { id: number; category_id: number; category_name?: string; name: string; price: number; image?: string; description?: string; status: 'active' | 'inactive'; created_at: string }
export interface Promotion { id: number; name: string; percent: number; status: 'active' | 'inactive'; created_at: string }
export interface Order { id: number; code: string; user_id: number; user_name?: string; subtotal: number; promotion_name: string; discount_percent: number; discount_amount: number; vat_percent: number; vat_amount: number; total: number; payment_method: string; payment_code: string; cash_received: number; status: 'paid' | 'cancelled'; cancel_reason: string; cancelled_at: string | null; cancelled_by_name?: string | null; created_at: string }
export interface OrderItem { id: number; order_id: number; product_id: number; product_name: string; price: number; quantity: number; note?: string; subtotal: number }
export interface OpenOrderItem { productId: number; name: string; price: number; available: boolean; quantity: number; note: string }
export interface OpenOrder { id: number; name: string; items: OpenOrderItem[]; promotionId: number; vatPercent: number; paymentMethod: string; paymentCode: string; cashReceived: number }
export interface RevenueSeries { unit: 'hour' | 'day' | 'month'; points: Array<{ period: string; revenue: number; orders: number }> }
export interface SalesTotals { revenue: number; discount: number; orders: number }
export interface SoldProduct { product_id: number; product_name: string; quantity: number; gross_revenue: number }
export interface DashboardSummary { today: SalesTotals; topProducts: SoldProduct[]; series: RevenueSeries; openOrders: number }
export interface ReportSummary {
  from: string
  to: string
  overview: SalesTotals
  previous: (SalesTotals & { from: string; to: string; untilNow: boolean }) | null
  cancelled: { amount: number; orders: number }
  series: RevenueSeries
  paymentMethods: Array<{ method: string; revenue: number; orders: number }>
  staff: Array<{ id: number; name: string; revenue: number; orders: number }>
  soldProducts: SoldProduct[]
}

export interface Api {
  auth: { login: (username: string, password: string) => Promise<User>; logout: () => Promise<void>; current: () => Promise<User | null>; changePassword: (password: string) => Promise<User> }
  settings: { get: () => Promise<Record<string, string>>; update: (data: Record<string, string | number>) => Promise<Record<string, string>> }
  categories: { list: (filters?: { includeInactive?: boolean }) => Promise<Category[]>; create: (data: Partial<Category>) => Promise<Category>; update: (id: number, data: Partial<Category>) => Promise<Category>; remove: (id: number) => Promise<{ ok: boolean }>; activate: (id: number) => Promise<{ ok: boolean }> }
  products: { list: (filters?: { search?: string; categoryId?: number; includeInactive?: boolean }) => Promise<Product[]>; create: (data: Partial<Product>) => Promise<Product>; update: (id: number, data: Partial<Product>) => Promise<Product>; remove: (id: number) => Promise<{ ok: boolean }>; activate: (id: number) => Promise<{ ok: boolean }> }
  promotions: { list: (filters?: { includeInactive?: boolean }) => Promise<Promotion[]>; create: (data: Partial<Promotion>) => Promise<Promotion>; update: (id: number, data: Partial<Promotion>) => Promise<Promotion>; remove: (id: number) => Promise<{ ok: boolean }>; activate: (id: number) => Promise<{ ok: boolean }> }
  openOrders: { list: () => Promise<OpenOrder[]>; create: () => Promise<OpenOrder>; save: (order: OpenOrder) => Promise<{ ok: boolean }>; remove: (id: number) => Promise<{ ok: boolean }> }
  orders: { create: (payload: { openOrderId: number; items: Array<{ productId: number; quantity: number; note?: string }>; promotionId?: number; paymentMethod?: string; paymentCode?: string; vatPercent?: number; cashReceived?: number }) => Promise<Order>; list: (filters?: { date?: string; page?: number }) => Promise<{ rows: Order[]; total: number; pageCount: number }>; detail: (id: number) => Promise<{ order: Order; items: OrderItem[] }>; cancel: (id: number, reason: string) => Promise<{ order: Order; items: OrderItem[] }> }
  dashboard: { summary: () => Promise<DashboardSummary> }
  reports: { summary: (filters?: { dateFrom?: string; dateTo?: string }) => Promise<ReportSummary> }
  images: { selectProduct: () => Promise<string | null>; selectLogo: () => Promise<string | null>; resolveProduct: (image?: string) => Promise<string> }
  users: { list: () => Promise<User[]>; create: (data: Partial<User> & { password: string }) => Promise<User>; update: (id: number, data: Partial<User>) => Promise<User>; remove: (id: number) => Promise<{ ok: boolean }>; activate: (id: number) => Promise<{ ok: boolean }>; resetPassword: (id: number, password: string) => Promise<{ ok: boolean }> }
  print: { receipt: (payload: { order: Order; items: OrderItem[]; settings?: Record<string, string> }) => Promise<{ ok: boolean; canceled?: boolean }> }
  printers: { list: () => Promise<Array<{ name: string; displayName?: string; isDefault?: boolean; status?: number }>> }
  backup: { create: () => Promise<{ ok: boolean; canceled?: boolean; path?: string }>; restore: () => Promise<{ ok: boolean; canceled?: boolean }> }
}

declare global { interface Window { api: Api } }
