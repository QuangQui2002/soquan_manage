<template>
  <section class="login-page">
    <div class="login-card">
      <div class="login-art" :class="{ 'has-cover': coverSrc }"><img v-if="coverSrc" class="login-cover" :src="coverSrc" alt="Store cover" /><div v-if="coverSrc" class="login-cover-overlay"></div><div class="login-art-content"><div v-if="!coverSrc" class="login-hero-image"><span>☕</span></div><h1>{{ settings.storeName }}</h1><p>Phần mềm quản lý quán cà phê, bạn đồng hành quan trọng!</p></div></div>
      <form class="login-form" @submit.prevent="submit">
        <h2>Chào mừng trở lại</h2><p>Đăng nhập để vận hành cửa hàng.</p>
        <label>Tên đăng nhập<input v-model="username" autofocus /></label>
        <label>Mật khẩu<input v-model="password" type="password" /></label>
        <button class="primary" :disabled="loading">{{ loading ? 'Đang đăng nhập...' : 'Đăng nhập' }}</button>
        <small class="error" v-if="error">{{ error }}</small>
        <small v-if="settings.loaded && !settings.setupCompleted">Lần đầu sử dụng: đăng nhập bằng <b>admin</b> / <b>admin123</b>, ứng dụng sẽ yêu cầu đổi mật khẩu.</small>
      </form>
    </div>
  </section>
</template>
<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'; import { useRouter } from 'vue-router'; import { useAuthStore } from '../stores/auth'; import { useSettingsStore } from '../stores/settings'
const username=ref(''), password=ref(''), error=ref(''), loading=ref(false), coverSrc=ref(''); const router=useRouter(), auth=useAuthStore(), settings=useSettingsStore()
async function resolveCover(){ if(!settings.loaded) await settings.load(); coverSrc.value = settings.storeCover ? await window.api.images.resolveProduct(settings.storeCover) : '' }
onMounted(resolveCover)
watch(() => settings.storeCover, resolveCover)
async function submit(){ try{ loading.value=true; error.value=''; await auth.login(username.value,password.value); await settings.load(); router.push(settings.setupCompleted ? (auth.user?.role==='admin'?'/':'/pos') : '/setup') }catch(e:any){ error.value=e.message }finally{ loading.value=false } }
</script>
