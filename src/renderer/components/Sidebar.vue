<template>
  <aside class="sidebar">
    <div class="brand">
      <ProductImage :image="settings.storeLogo" />
      <div><b>{{ settings.storeName }}</b><span :title="settings.settings.store_address">{{ settings.settings.store_address || 'Quản lý quán' }}</span></div>
    </div>
    <nav>
      <RouterLink v-for="item in visibleLinks" :key="item.to" :to="item.to">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="item.icon" /></svg>{{ item.label }}
      </RouterLink>
    </nav>
    <div class="profile">
      <div class="profile-user">
        <span class="avatar" aria-hidden="true">{{ initial }}</span>
        <div><b>{{ auth.user?.name }}</b><small>{{ isAdmin ? 'Quản lý' : 'Nhân viên' }}</small></div>
      </div>
      <button @click="signOut">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h10" /></svg>Đăng xuất
      </button>
    </div>
  </aside>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import ProductImage from './ProductImage.vue'
import { useAuthStore } from '../stores/auth'
import { useSettingsStore } from '../stores/settings'

const auth = useAuthStore()
const settings = useSettingsStore()
const router = useRouter()
const isAdmin = computed(() => auth.user?.role === 'admin')
const initial = computed(() => (auth.user?.name ?? '?').trim().split(/\s+/).pop()?.charAt(0).toUpperCase() ?? '?')

const links = [
  { to: '/', label: 'Tổng quan', admin: true, icon: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 8h6V4h-6z' },
  { to: '/pos', label: 'Bán hàng', admin: false, icon: 'M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 9h1.5a2.5 2.5 0 0 1 0 5H17M8 3v2M12 3v2M4 21h13' },
  { to: '/categories', label: 'Danh mục', admin: false, icon: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01' },
  { to: '/products', label: 'Quản lý món', admin: true, icon: 'M6 4h10a3 3 0 0 1 3 3v13H9a3 3 0 0 1-3-3zM6 17a3 3 0 0 1 3-3h10M10 8h5' },
  { to: '/promotions', label: 'Khuyến mãi', admin: true, icon: 'M20 13l-7 7-9-9V4h7zM8 8h.01' },
  { to: '/orders', label: 'Hóa đơn', admin: false, icon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3' },
  { to: '/reports', label: 'Thống kê', admin: true, icon: 'M4 20h16M7 16v-5M12 16V7M17 16v-8' },
  { to: '/users', label: 'Nhân viên', admin: true, icon: 'M15 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 20v-1a4 4 0 0 0-3-3.9M15 4.1a3.5 3.5 0 0 1 0 6.8' },
  { to: '/settings', label: 'Cấu hình', admin: true, icon: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4' }
]
const visibleLinks = computed(() => links.filter(link => !link.admin || isAdmin.value))

async function signOut() {
  await auth.logout()
  router.push('/login')
}
</script>
