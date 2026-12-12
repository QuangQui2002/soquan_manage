import { createRouter, createWebHashHistory } from 'vue-router'
import LoginView from '../views/LoginView.vue'
import ChangePasswordView from '../views/ChangePasswordView.vue'
import SetupView from '../views/SetupView.vue'
import DashboardView from '../views/DashboardView.vue'
import PosView from '../views/PosView.vue'
import CategoriesView from '../views/CategoriesView.vue'
import ProductsView from '../views/ProductsView.vue'
import PromotionsView from '../views/PromotionsView.vue'
import OrdersView from '../views/OrdersView.vue'
import ReportsView from '../views/ReportsView.vue'
import SettingsView from '../views/SettingsView.vue'
import UsersView from '../views/UsersView.vue'
import { useAuthStore } from '../stores/auth'
import { useSettingsStore } from '../stores/settings'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/login', component: LoginView },
    { path: '/change-password', component: ChangePasswordView, meta: { auth: true } },
    { path: '/setup', component: SetupView, meta: { auth: true } },
    { path: '/', component: DashboardView, meta: { auth: true, admin: true, setup: true } },
    { path: '/pos', component: PosView, meta: { auth: true, setup: true } },
    { path: '/categories', component: CategoriesView, meta: { auth: true, setup: true } },
    { path: '/products', component: ProductsView, meta: { auth: true, admin: true, setup: true } },
    { path: '/promotions', component: PromotionsView, meta: { auth: true, admin: true, setup: true } },
    { path: '/orders', component: OrdersView, meta: { auth: true, setup: true } },
    { path: '/reports', component: ReportsView, meta: { auth: true, admin: true, setup: true } },
    { path: '/users', component: UsersView, meta: { auth: true, admin: true, setup: true } },
    { path: '/settings', component: SettingsView, meta: { auth: true, admin: true, setup: true } }
  ]
})

router.beforeEach(async to => {
  const auth = useAuthStore()
  const settings = useSettingsStore()
  await auth.refresh()
  if (to.meta.auth && !auth.user) return '/login'
  if (auth.user?.must_change_password) return to.path === '/change-password' || '/change-password'
  if (to.path === '/change-password') return '/'
  if (auth.user && !settings.loaded) await settings.load()
  if (to.meta.setup && !settings.setupCompleted) return '/setup'
  if (to.path === '/setup' && settings.setupCompleted) return auth.user?.role === 'admin' ? '/' : '/pos'
  if (to.meta.admin && auth.user?.role !== 'admin') return '/pos'
})
export default router
