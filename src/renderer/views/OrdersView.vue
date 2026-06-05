<template>
  <AppLayout>
    <div class="page-head">
      <div>
        <h1>Lịch sử hóa đơn</h1>
        <p>Xem tất cả hóa đơn để tra cứu và in lại khi cần.</p>
      </div>
      <input class="search" type="date" v-model="date" @change="load" />
    </div>

    <div class="grid two">
      <section class="panel">
        <table>
          <thead>
            <tr><th>Mã</th><th>Nhân viên</th><th>Thanh toán</th><th>Tổng</th><th>Thời gian</th></tr>
          </thead>
          <tbody>
            <tr v-for="order in orders" :key="order.id" @click="select(order.id)" class="clickable">
              <td><b>{{ order.code }}</b></td>
              <td>{{ order.user_name }}</td>
              <td>{{ methodLabel(order.payment_method) }}</td>
              <td>{{ money(order.total) }}</td>
              <td>{{ order.created_at }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="!orders.length" class="muted">Chưa có hóa đơn nào.</p>
      </section>

      <section class="panel">
        <div class="receipt-title-row">
          <h2>Chi tiết hóa đơn</h2>
          <div class="receipt-actions" v-if="detail">
            <button @click="showPreview = true">Xem mẫu</button>
            <button class="primary" :disabled="printing" @click="printOrder">{{ printing ? 'Đang in...' : 'In hóa đơn' }}</button>
          </div>
        </div>
        <template v-if="detail">
          <div class="receipt-head"><b>{{ detail.order.code }}</b><span>{{ money(detail.order.total) }}</span></div>
          <div class="row"><span>Tạm tính</span><b>{{ money(detail.order.subtotal || detail.order.total + (detail.order.discount_amount || 0)) }}</b></div>
          <div class="row"><span>Khuyến mãi {{ detail.order.discount_percent || 0 }}%</span><b>{{ money(detail.order.discount_amount || 0) }}</b></div>
          <div class="row"><span>VAT {{ detail.order.vat_percent || 0 }}%</span><b>{{ money(detail.order.vat_amount || 0) }}</b></div>
          <div class="row"><span>Thanh toán</span><b>{{ methodLabel(detail.order.payment_method) }}</b></div>
          <div class="row order-item-row" v-for="item in detail.items" :key="item.id">
            <span>
              <b>{{ item.product_name }} × {{ item.quantity }}</b>
              <small v-if="item.note">Ghi chú: {{ item.note }}</small>
            </span>
            <b>{{ money(item.subtotal) }}</b>
          </div>
          <small class="success" v-if="printMessage">{{ printMessage }}</small>
          <small class="error" v-if="printError">{{ printError }}</small>
        </template>
        <p v-else class="muted">Chọn hóa đơn để xem chi tiết.</p>
      </section>
    </div>

    <Modal :open="showPreview" title="Xem trước mẫu hóa đơn" @close="showPreview = false">
      <div v-if="detail" class="receipt-preview">
        <div class="preview-paper">
          <div class="preview-head">
            <h3>{{ settings.store_name || 'Sổ Quán' }}</h3><p v-if="settings.store_address" class="preview-address">{{ settings.store_address }}</p>
            <p>HÓA ĐƠN BÁN HÀNG</p>
          </div>
          <div class="preview-meta">
            <div><span>Mã hóa đơn</span><b>{{ detail.order.code }}</b></div>
            <div><span>Thời gian</span><span>{{ detail.order.created_at }}</span></div>
            <div><span>Thanh toán</span><span>{{ methodLabel(detail.order.payment_method) }}</span></div>
          </div>
          <table class="preview-table">
            <thead><tr><th>Món</th><th>SL</th><th>Tiền</th></tr></thead>
            <tbody>
              <tr v-for="item in detail.items" :key="item.id">
                <td><b>{{ item.product_name }}</b><small v-if="item.note">Ghi chú: {{ item.note }}</small></td>
                <td>{{ item.quantity }}</td>
                <td>{{ money(item.subtotal) }}</td>
              </tr>
            </tbody>
          </table>
          <div class="preview-total">
            <div><span>Tạm tính</span><span>{{ money(detail.order.subtotal) }}</span></div>
            <div><span>Khuyến mãi {{ detail.order.discount_percent || 0 }}%</span><span>{{ money(detail.order.discount_amount || 0) }}</span></div>
            <div><span>VAT {{ detail.order.vat_percent || 0 }}%</span><span>{{ money(detail.order.vat_amount || 0) }}</span></div>
            <div class="grand"><span>Tổng cộng</span><b>{{ money(detail.order.total) }}</b></div>
          </div>
          <div v-if="settings.wifi_name || settings.wifi_password" class="preview-wifi"><b>Wi-Fi</b><span v-if="settings.wifi_name">{{ settings.wifi_name }}</span><span v-if="settings.wifi_password">Mật khẩu: {{ settings.wifi_password }}</span><PaymentQr v-if="wifiQrValue" :value="wifiQrValue" /></div><p class="preview-thanks">Cảm ơn quý khách!</p>
        </div>
      </div>
    </Modal>
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppLayout from '../components/AppLayout.vue'
import Modal from '../components/Modal.vue'
import PaymentQr from '../components/PaymentQr.vue'
import { createWifiQrDataUrl, createWifiQrValue } from '../utils/wifiQr'
import { useAuthStore } from '../stores/auth'
import type { Order } from '../../types/api'

const auth = useAuthStore()
const orders = ref<Order[]>([])
const detail = ref<any>(null)
const date = ref('')
const printing = ref(false)
const printMessage = ref('')
const printError = ref('')
const showPreview = ref(false)
const settings = ref<Record<string, string>>({})

const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)
const methodLabel = (method: string) => ({ cash: 'Tiền mặt', bank_transfer: 'Chuyển khoản', card: 'Cà thẻ', e_wallet: 'Ví điện tử', other: 'Khác' } as any)[method] || method
const wifiQrValue = computed(() => createWifiQrValue(settings.value.wifi_name, settings.value.wifi_password))

async function load() {
  orders.value = await window.api.orders.list({ role: auth.user!.role, userId: auth.user!.id, date: date.value || undefined })
  detail.value = null
  showPreview.value = false
  printMessage.value = ''
  printError.value = ''
}

async function select(id: number) {
  detail.value = await window.api.orders.detail(id, { role: auth.user!.role, userId: auth.user!.id })
  printMessage.value = ''
  printError.value = ''
}


async function printOrder() {
  if (!detail.value) return
  try {
    printing.value = true
    printMessage.value = ''
    printError.value = ''
    const payload = JSON.parse(JSON.stringify({ order: detail.value.order, items: detail.value.items, settings: await createWifiQrDataUrl(settings.value) }))
    const result = await window.api.print.receipt(payload)
    if (!result.canceled) printMessage.value = 'Đã gửi hóa đơn tới máy in'
  } catch (err: any) {
    printError.value = err.message || 'Không in được hóa đơn'
  } finally {
    printing.value = false
  }
}

onMounted(async () => {
  settings.value = await window.api.settings.get()
  await load()
})
</script>


