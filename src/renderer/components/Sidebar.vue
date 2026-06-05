<template>
  <aside class="sidebar">
    <div class="brand"><ProductImage :image="settings.storeLogo" /><div><b>{{ settings.storeName }}</b><span>Manage System</span></div></div>
    <nav>
      <RouterLink v-if="auth.user?.role==='admin'" to="/">Tổng quan</RouterLink>
      <RouterLink to="/pos">Bán hàng POS</RouterLink>
      <RouterLink to="/categories">Danh mục</RouterLink>
      <RouterLink v-if="auth.user?.role==='admin'" to="/products">Quản lý món</RouterLink>
      <RouterLink to="/orders">Hóa đơn</RouterLink>
      <RouterLink v-if="auth.user?.role==='admin'" to="/reports">Thống kê</RouterLink>
      <RouterLink v-if="auth.user?.role==='admin'" to="/users">Nhân viên</RouterLink>
      <RouterLink v-if="auth.user?.role==='admin'" to="/settings">Cấu hình</RouterLink>
    </nav>
    <div class="profile"><button @click="signOut">Đăng xuất</button></div>
  </aside>
</template>
<script setup lang="ts">
import { useRouter } from 'vue-router'
import ProductImage from './ProductImage.vue'
import { useAuthStore } from '../stores/auth'
import { useSettingsStore } from '../stores/settings'
const auth = useAuthStore(); const settings = useSettingsStore(); const router = useRouter()
function signOut(){ auth.logout(); router.push('/login') }
</script>
