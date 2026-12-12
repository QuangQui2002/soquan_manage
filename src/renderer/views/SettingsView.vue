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
          <div class="media-card cover"><ProductImage :image="form.store_cover" large /><div><b>Ảnh nền đăng nhập</b><span>Thay phần màu bên trái màn đăng nhập.</span><button type="button" @click="pickCover">Đổi ảnh nền</button></div></div>
        </div>
        <div class="theme-picker">
          <div><b>Màu chủ đạo</b><span>Màu của nút, menu và biểu đồ. Bấm để xem thử, nhấn "Lưu cấu hình" để giữ lại.</span></div>
          <div class="theme-swatches">
            <button v-for="swatch in swatches" :key="swatch.name" type="button" class="theme-swatch" :class="{ active: swatch.color === currentTheme }" :style="{ '--swatch': swatch.color }" :aria-pressed="swatch.color === currentTheme" @click="setTheme(swatch.color)"><i></i>{{ swatch.name }}</button>
            <label class="theme-swatch" :class="{ active: isCustomTheme }"><input type="color" :value="currentTheme" aria-label="Chọn màu khác" @input="setTheme(($event.target as HTMLInputElement).value)" />Màu khác</label>
          </div>
        </div>
        <div class="settings-save-row">
          <small class="error" v-if="error">{{ error }}</small><small class="success" v-if="message">{{ message }}</small>
          <button class="primary" :disabled="saving" @click="save">{{ saving ? 'Đang lưu...' : 'Lưu cấu hình' }}</button>
        </div>
      </section>

      <section class="panel settings-card compact"><h2>Chuyển khoản</h2><label>Ngân hàng<select v-model="bankBin"><option value="">Chọn ngân hàng</option><option v-for="bank in banks" :key="bank.bin" :value="bank.bin">{{ bank.name }}</option></select></label><small class="error" v-if="form.bank_name && !bankBin">Chưa nhận ra ngân hàng "{{ form.bank_name }}", hãy chọn trong danh sách để tạo được mã QR.</small><label>Số tài khoản<input v-model="form.bank_account" /></label><label>Chủ tài khoản<input v-model="form.bank_owner" /></label></section>
      <section class="panel settings-card compact"><h2>Ví MoMo</h2><label>Số điện thoại MoMo<input v-model="form.momo_phone" /></label><label>Người nhận<input v-model="form.momo_owner" /></label><p class="settings-note">Dùng để tạo mã VietQR ở POS. Hãy quét thử và kiểm tra tên người nhận trước khi dùng thật.</p></section>
      <section class="panel settings-card compact"><h2>Wi‑Fi hóa đơn</h2><label>Tên Wi‑Fi<input v-model="form.wifi_name" /></label><label>Mật khẩu Wi‑Fi<input v-model="form.wifi_password" /></label><p class="settings-note">Hóa đơn sẽ có tên Wi‑Fi, mật khẩu và mã QR quét nhanh.</p></section>
      <section class="panel settings-card compact"><h2>Máy in</h2><label>Máy in mặc định<select v-model="form.printer_name"><option value="">Hộp thoại chọn máy in</option><option v-for="printer in printers" :key="printer.name" :value="printer.name">{{ printer.displayName || printer.name }}{{ printer.isDefault ? ' · mặc định Windows' : '' }}</option></select></label><label class="print-toggle"><input v-model="printSilent" type="checkbox" /> In nhanh không hiện hộp thoại</label><button type="button" @click="loadPrinters">Tải lại máy in</button></section>
      <section class="panel settings-card compact"><h2>Backup / Restore</h2><p class="muted">Sao lưu hoặc khôi phục toàn bộ dữ liệu, gồm cả ảnh món và logo.</p><div class="settings-actions"><button @click="backupDb">Backup database</button><button class="danger" @click="restoreDb">Restore database</button></div><small class="success" v-if="backupMessage">{{ backupMessage }}</small><small class="error" v-if="backupError">{{ backupError }}</small></section>
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppLayout from '../components/AppLayout.vue'
import ProductImage from '../components/ProductImage.vue'
import { useSettingsStore } from '../stores/settings'
import { banks, findBank } from '../utils/vietQr'
import { DEFAULT_THEME, applyTheme, themePresets } from '../utils/theme'
import { dominantColor, isHexColor } from '../utils/color'

const settingsStore = useSettingsStore()
const printers = ref<Array<{ name: string; displayName?: string; isDefault?: boolean }>>([])
const form = ref<Record<string, string>>({ store_name: '', store_logo: '', store_cover: '', store_address: '', wifi_name: '', wifi_password: '', bank_bin: '', bank_name: '', bank_account: '', bank_owner: '', momo_phone: '', momo_owner: '', printer_name: '', print_silent: 'false', theme_color: '' })
const printSilent = computed({ get: () => form.value.print_silent === 'true', set: value => { form.value.print_silent = value ? 'true' : 'false' } })
const bankBin = computed({ get: () => findBank(form.value)?.bin ?? '', set: bin => { form.value.bank_bin = bin; form.value.bank_name = banks.find(bank => bank.bin === bin)?.name ?? '' } })
const message = ref(''), error = ref(''), saving = ref(false)
const logoColor = ref('')
const currentTheme = computed(() => isHexColor(form.value.theme_color) ? form.value.theme_color.toLowerCase() : DEFAULT_THEME)
const swatches = computed(() => [...(logoColor.value ? [{ name: 'Theo logo', color: logoColor.value }] : []), ...themePresets])
const isCustomTheme = computed(() => !swatches.value.some(swatch => swatch.color === currentTheme.value))
function setTheme(color: string) { form.value.theme_color = color.toLowerCase(); applyTheme(color) }
watch(() => form.value.store_logo, async logo => {
  logoColor.value = ''
  if (!/^(file:|data:)/.test(logo ?? '')) return
  const src = logo.startsWith('file:') ? await window.api.images.resolveProduct(logo) : logo
  logoColor.value = src ? await dominantColor(src) : ''
}, { immediate: true })
// Màu chỉ đang xem thử mà chưa lưu thì trả lại màu đã lưu khi rời trang.
onBeforeUnmount(() => applyTheme(settingsStore.settings.theme_color))
const backupMessage = ref(''), backupError = ref('')

async function load() { form.value = { ...form.value, ...await window.api.settings.get() } }
async function loadPrinters() { printers.value = await window.api.printers.list() }
async function pickLogo(){ const logo = await window.api.images.selectLogo(); if (logo) form.value.store_logo = logo }
async function pickCover(){ const cover = await window.api.images.selectLogo(); if (cover) form.value.store_cover = cover }
function payload(){ return { ...form.value, setup_completed: 'true' } }
async function save(){ try{ saving.value=true; error.value=''; message.value=''; await settingsStore.update(payload()); await load(); message.value='Đã lưu cấu hình' }catch(e:any){ error.value=e.message || 'Không lưu được cấu hình' }finally{ saving.value=false } }
async function backupDb(){ try{ backupError.value=''; backupMessage.value=''; const result=await window.api.backup.create(); if(!result.canceled) backupMessage.value=`Đã backup dữ liệu${result.path ? ': '+result.path : ''}` }catch(e:any){ backupError.value=e.message || 'Backup thất bại' } }
async function restoreDb(){ if(!confirm('Khôi phục database sẽ thay toàn bộ dữ liệu hiện tại và yêu cầu đăng nhập lại. Dữ liệu hiện tại sẽ được giữ một bản trong thư mục dữ liệu. Tiếp tục?')) return; try{ backupError.value=''; backupMessage.value=''; await window.api.backup.restore() }catch(e:any){ backupError.value=e.message || 'Restore thất bại' } }
onMounted(async()=>{ await load(); await loadPrinters() })
</script>
