<template>
  <section class="login-page">
    <div class="setup-card">
      <div>
        <h1>Thiết lập cửa hàng</h1>
        <p>Nhập thông tin thương hiệu để dùng cố định cho ứng dụng này.</p>
      </div>
      <form class="form" @submit.prevent="save">
        <label>Tên cửa hàng<input v-model="form.store_name" required placeholder="Tên cửa hàng của bạn" /></label>
        <div class="media-grid setup-media-grid"><div class="media-card"><ProductImage :image="form.store_logo" large /><div><b>Logo cửa hàng</b><span>Hiển thị ở sidebar và nhận diện cửa hàng.</span><button type="button" @click="pickLogo">Chọn logo</button></div></div><div class="media-card cover"><ProductImage :image="form.store_cover" large /><div><b>Ảnh nền đăng nhập</b><span>Thay toàn bộ panel xanh ở màn đăng nhập.</span><button type="button" @click="pickCover">Chọn ảnh nền</button></div></div></div>
        <small class="error" v-if="error">{{ error }}</small>
        <button class="primary" :disabled="saving">{{ saving ? 'Đang lưu...' : 'Hoàn tất thiết lập' }}</button>
      </form>
    </div>
  </section>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import ProductImage from '../components/ProductImage.vue'
import { useSettingsStore } from '../stores/settings'
const router = useRouter(), settings = useSettingsStore()
const form = ref({ store_name: '', store_logo: '', store_cover: '' }), saving = ref(false), error = ref('')
onMounted(async()=>{ const current = await settings.load(); form.value.store_name = current.store_name || ''; form.value.store_logo = current.store_logo || ''; form.value.store_cover = current.store_cover || '' })
async function pickLogo(){ const logo = await window.api.images.selectLogo(); if (logo) form.value.store_logo = logo }
async function pickCover(){ const cover = await window.api.images.selectLogo(); if (cover) form.value.store_cover = cover }
async function save(){ try{ saving.value=true; error.value=''; if(!form.value.store_name.trim()) throw new Error('Vui lòng nhập tên cửa hàng'); await settings.update({ ...form.value, store_name: form.value.store_name.trim(), setup_completed: 'true' }); router.push('/') }catch(e:any){ error.value=e.message || 'Không lưu được thông tin cửa hàng' }finally{ saving.value=false } }
</script>
