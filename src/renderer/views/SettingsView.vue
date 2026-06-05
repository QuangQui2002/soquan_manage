<template>
  <AppLayout>
    <div class="page-head">
      <div><h1>Cấu hình</h1><p>Thiết lập cửa hàng, thanh toán, máy in và dữ liệu local.</p></div>
    </div>

    <div class="settings-layout">
      <section class="panel settings-card span-two">
        <div class="settings-card-head">
          <div><h2>Thông tin cửa hàng</h2><p>Thông tin này hiển thị trong sidebar, đăng nhập và mẫu in hóa đơn.</p></div>
        </div>
        <div class="settings-grid two-cols">
          <label>Tên cửa hàng<input v-model="form.store_name" /></label>
          <label>Địa chỉ cửa hàng<input v-model="form.store_address" placeholder="Ví dụ: 123 Nguyễn Huệ, Quận 1" /></label>
        </div>
        <div class="media-grid compact-media-grid">
          <div class="media-card"><ProductImage :image="form.store_logo" large /><div><b>Logo cửa hàng</b><span>Hiển thị ở sidebar và nhận diện cửa hàng.</span><button type="button" @click="pickLogo">Đổi logo</button></div></div>
          <div class="media-card cover"><ProductImage :image="form.store_cover" large /><div><b>Ảnh nền đăng nhập</b><span>Thay panel xanh bên trái màn đăng nhập.</span><button type="button" @click="pickCover">Đổi ảnh nền</button></div></div>
        </div>
        <div class="settings-save-row">
          <small class="error" v-if="error">{{ error }}</small><small class="success" v-if="message">{{ message }}</small>
          <button class="primary" :disabled="saving" @click="save">{{ saving ? 'Đang lưu...' : 'Lưu cấu hình' }}</button>
        </div>
      </section>

      <section class="panel settings-card compact"><h2>Chuyển khoản</h2><label>Ngân hàng<input v-model="form.bank_name" /></label><label>Số tài khoản<input v-model="form.bank_account" /></label><label>Chủ tài khoản<input v-model="form.bank_owner" /></label></section>
      <section class="panel settings-card compact"><h2>Ví MoMo</h2><label>Số điện thoại MoMo<input v-model="form.momo_phone" /></label><label>Người nhận<input v-model="form.momo_owner" /></label><p class="settings-note">Thông tin này dùng để tạo mã thanh toán ở POS.</p></section>
      <section class="panel settings-card compact"><h2>Wi‑Fi hóa đơn</h2><label>Tên Wi‑Fi<input v-model="form.wifi_name" /></label><label>Mật khẩu Wi‑Fi<input v-model="form.wifi_password" /></label><p class="settings-note">Hóa đơn sẽ có tên Wi‑Fi, mật khẩu và mã QR quét nhanh.</p></section>
      <section class="panel settings-card compact"><h2>Máy in</h2><label>Máy in mặc định<select v-model="form.printer_name"><option value="">Hộp thoại chọn máy in</option><option v-for="printer in printers" :key="printer.name" :value="printer.name">{{ printer.displayName || printer.name }}{{ printer.isDefault ? ' · mặc định Windows' : '' }}</option></select></label><label class="print-toggle"><input v-model="printSilent" type="checkbox" /> In nhanh không hiện hộp thoại</label><button type="button" @click="loadPrinters">Tải lại máy in</button></section>
      <section class="panel settings-card compact"><h2>Backup / Restore</h2><p class="muted">Sao lưu hoặc khôi phục toàn bộ SQLite local.</p><div class="settings-actions"><button @click="backupDb">Backup database</button><button class="danger" @click="restoreDb">Restore database</button></div><small class="success" v-if="backupMessage">{{ backupMessage }}</small><small class="error" v-if="backupError">{{ backupError }}</small></section>
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppLayout from '../components/AppLayout.vue'
import ProductImage from '../components/ProductImage.vue'
import { useSettingsStore } from '../stores/settings'

const settingsStore = useSettingsStore()
const printers = ref<Array<{ name: string; displayName?: string; isDefault?: boolean }>>([])
const form = ref<Record<string, string>>({ store_name: '', store_logo: '', store_cover: '', store_address: '', wifi_name: '', wifi_password: '', bank_name: '', bank_account: '', bank_owner: '', momo_phone: '', momo_owner: '', printer_name: '', print_silent: 'false' })
const printSilent = computed({ get: () => form.value.print_silent === 'true', set: value => { form.value.print_silent = value ? 'true' : 'false' } })
const message = ref(''), error = ref(''), saving = ref(false)
const backupMessage = ref(''), backupError = ref('')

async function load() { form.value = { ...form.value, ...await window.api.settings.get() } }
async function loadPrinters() { printers.value = await window.api.printers.list() }
async function pickLogo(){ const logo = await window.api.images.selectLogo(); if (logo) form.value.store_logo = logo }
async function pickCover(){ const cover = await window.api.images.selectLogo(); if (cover) form.value.store_cover = cover }
function payload(){ return { ...form.value, setup_completed: 'true' } }
async function save(){ try{ saving.value=true; error.value=''; message.value=''; await settingsStore.update(payload()); await load(); message.value='Đã lưu cấu hình' }catch(e:any){ error.value=e.message || 'Không lưu được cấu hình' }finally{ saving.value=false } }
async function backupDb(){ try{ backupError.value=''; backupMessage.value=''; const result=await window.api.backup.create(); if(!result.canceled) backupMessage.value=`Đã backup dữ liệu${result.path ? ': '+result.path : ''}` }catch(e:any){ backupError.value=e.message || 'Backup thất bại' } }
async function restoreDb(){ if(!confirm('Khôi phục database sẽ thay toàn bộ dữ liệu hiện tại. Tiếp tục?')) return; try{ backupError.value=''; backupMessage.value=''; const result=await window.api.backup.restore(); if(!result.canceled) backupMessage.value='Đã restore dữ liệu' }catch(e:any){ backupError.value=e.message || 'Restore thất bại' } }
onMounted(async()=>{ await load(); await loadPrinters() })
</script>
