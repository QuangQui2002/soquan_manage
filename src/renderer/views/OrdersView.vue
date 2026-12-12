<template>
  <AppLayout>
    <div class="orders-page">
      <div class="page-head">
        <div>
          <h1>Lịch sử hóa đơn</h1>
          <p>Xem tất cả hóa đơn để tra cứu và in lại khi cần.</p>
        </div>
        <input class="search" type="date" v-model="date" @change="load()" />
      </div>

      <div class="grid two">
        <section class="panel">
          <div ref="listScroll" class="orders-scroll">
            <table>
              <thead>
                <tr><th>Hóa đơn</th><th>Nhân viên</th><th class="num">Tổng tiền</th></tr>
              </thead>
              <tbody>
                <tr v-for="order in orders" :key="order.id" @click="select(order.id)" class="clickable" :class="{ selected: order.id === detail?.order.id }">
                  <td><b>{{ order.code }}</b> <span v-if="order.status === 'cancelled'" class="pill inactive">Đã hủy</span><small>{{ formatDateTime(order.created_at) }}</small></td>
                  <td class="ellipsis" :title="order.user_name">{{ order.user_name }}</td>
                  <td class="num"><s v-if="order.status === 'cancelled'" class="muted">{{ money(order.total) }}</s><template v-else>{{ money(order.total) }}</template><small>{{ methodLabel(order.payment_method) }}</small></td>
                </tr>
              </tbody>
            </table>
            <p v-if="!orders.length" class="muted">Chưa có hóa đơn nào.</p>
          </div>
          <div v-if="orders.length" class="pager">
            <button :disabled="page <= 1" @click="load(page - 1)">Trước</button>
            <span>Trang {{ page }}/{{ pageCount }} · {{ total }} hóa đơn</span>
            <button :disabled="page >= pageCount" @click="load(page + 1)">Sau</button>
          </div>
        </section>

        <section class="panel">
          <div class="receipt-title-row">
            <h2>Chi tiết hóa đơn</h2>
            <div class="receipt-actions" v-if="detail">
              <button v-if="isAdmin && detail.order.status === 'paid'" class="danger" @click="openCancel">Hủy đơn</button>
              <button @click="showPreview = true">Xem mẫu</button>
              <button class="primary" :disabled="printing" @click="printOrder">{{ printing ? 'Đang in...' : 'In hóa đơn' }}</button>
            </div>
          </div>
          <div v-if="detail" :key="detail.order.id" class="orders-scroll">
            <div v-if="detail.order.status === 'cancelled'" class="cancelled-note">
              <b>Đã hủy, không tính vào doanh thu</b>
              <span>Lý do: {{ detail.order.cancel_reason }}</span>
              <span>{{ detail.order.cancelled_by_name }} · {{ formatDateTime(detail.order.cancelled_at ?? '') }}</span>
            </div>
            <div class="receipt-head"><b>{{ detail.order.code }}</b><span>{{ money(detail.order.total) }}</span></div>
            <div class="row"><span>Tạm tính</span><b>{{ money(detail.order.subtotal || detail.order.total + (detail.order.discount_amount || 0)) }}</b></div>
            <div class="row order-item-row"><span>Khuyến mãi {{ detail.order.discount_percent || 0 }}%<small v-if="detail.order.promotion_name">{{ detail.order.promotion_name }}</small></span><b>{{ money(detail.order.discount_amount || 0) }}</b></div>
            <div class="row"><span>VAT {{ detail.order.vat_percent || 0 }}%</span><b>{{ money(detail.order.vat_amount || 0) }}</b></div>
            <div class="row"><span>Thanh toán</span><b>{{ methodLabel(detail.order.payment_method) }}</b></div>
            <template v-if="detail.order.cash_received">
              <div class="row"><span>Khách đưa</span><b>{{ money(detail.order.cash_received) }}</b></div>
              <div class="row"><span>Tiền thối</span><b>{{ money(detail.order.cash_received - detail.order.total) }}</b></div>
            </template>
            <div class="row" v-if="detail.order.payment_code"><span>Nội dung chuyển khoản</span><b>{{ detail.order.payment_code }}</b></div>
            <div class="row order-item-row" v-for="item in detail.items" :key="item.id">
              <span>
                <b>{{ item.product_name }} × {{ item.quantity }}</b>
                <small v-if="item.note">Ghi chú: {{ item.note }}</small>
              </span>
              <b>{{ money(item.subtotal) }}</b>
            </div>
          </div>
          <p v-else class="muted">Chọn hóa đơn để xem chi tiết.</p>
          <small class="success" v-if="printMessage">{{ printMessage }}</small>
          <small class="error" v-if="printError">{{ printError }}</small>
        </section>
      </div>
    </div>

    <Modal :open="showPreview" title="Xem trước mẫu hóa đơn" @close="showPreview = false">
      <div v-if="detail" class="receipt-preview">
        <div class="preview-paper">
          <div class="preview-head">
            <h3>{{ settings.store_name || 'Sổ Quán' }}</h3><p v-if="settings.store_address" class="preview-address">{{ settings.store_address }}</p>
            <p>HÓA ĐƠN BÁN HÀNG</p>
            <p v-if="detail.order.status === 'cancelled'" class="error">ĐÃ HỦY</p>
          </div>
          <div class="preview-meta">
            <div><span>Mã hóa đơn</span><b>{{ detail.order.code }}</b></div>
            <div><span>Thời gian</span><span>{{ formatDateTime(detail.order.created_at) }}</span></div>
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
            <div><span>Khuyến mãi {{ detail.order.discount_percent || 0 }}%<small v-if="detail.order.promotion_name">{{ detail.order.promotion_name }}</small></span><span>{{ money(detail.order.discount_amount || 0) }}</span></div>
            <div><span>VAT {{ detail.order.vat_percent || 0 }}%</span><span>{{ money(detail.order.vat_amount || 0) }}</span></div>
            <div class="grand"><span>Tổng cộng</span><b>{{ money(detail.order.total) }}</b></div>
            <template v-if="detail.order.cash_received">
              <div><span>Khách đưa</span><span>{{ money(detail.order.cash_received) }}</span></div>
              <div><span>Tiền thối</span><span>{{ money(detail.order.cash_received - detail.order.total) }}</span></div>
            </template>
          </div>
          <div v-if="settings.wifi_name || settings.wifi_password" class="preview-wifi"><b>Wi-Fi</b><span v-if="settings.wifi_name">{{ settings.wifi_name }}</span><span v-if="settings.wifi_password">Mật khẩu: {{ settings.wifi_password }}</span><PaymentQr v-if="wifiQrValue" :value="wifiQrValue" /></div><p class="preview-thanks">Cảm ơn quý khách!</p>
        </div>
      </div>
    </Modal>

    <Modal :open="showCancel" :title="`Hủy hóa đơn ${detail?.order.code ?? ''}`" @close="showCancel = false">
      <form class="form" @submit.prevent="cancelOrder">
        <p class="muted">Hóa đơn vẫn nằm trong lịch sử với nhãn "Đã hủy" nhưng không tính vào doanh thu. Không thể hoàn tác.</p>
        <label>Lý do hủy<input v-model="cancelReason" required placeholder="Bấm nhầm, khách trả món..." /></label>
        <small class="error" v-if="cancelError">{{ cancelError }}</small>
        <button class="primary" :disabled="cancelling">{{ cancelling ? 'Đang hủy...' : 'Xác nhận hủy' }}</button>
      </form>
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
import { formatDateTime } from '../../shared/format'
import type { Order, OrderItem } from '../../types/api'

const auth = useAuthStore()
const isAdmin = computed(() => auth.user?.role === 'admin')
const orders = ref<Order[]>([])
const detail = ref<{ order: Order; items: OrderItem[] } | null>(null)
const listScroll = ref<HTMLElement | null>(null)
const date = ref('')
const page = ref(1)
const pageCount = ref(1)
const total = ref(0)
const printing = ref(false)
const printMessage = ref('')
const printError = ref('')
const showPreview = ref(false)
const showCancel = ref(false)
const cancelReason = ref('')
const cancelError = ref('')
const cancelling = ref(false)
const settings = ref<Record<string, string>>({})

const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)
const methodLabel = (method: string) => ({ cash: 'Tiền mặt', bank_transfer: 'Chuyển khoản', card: 'Cà thẻ', e_wallet: 'Ví điện tử', other: 'Khác' } as any)[method] || method
const wifiQrValue = computed(() => createWifiQrValue(settings.value.wifi_name, settings.value.wifi_password))

async function load(nextPage = 1) {
  const result = await window.api.orders.list({ date: date.value || undefined, page: nextPage })
  orders.value = result.rows
  total.value = result.total
  pageCount.value = result.pageCount
  page.value = nextPage
  if (listScroll.value) listScroll.value.scrollTop = 0
  detail.value = null
  showPreview.value = false
  printMessage.value = ''
  printError.value = ''
}

async function select(id: number) {
  detail.value = await window.api.orders.detail(id)
  printMessage.value = ''
  printError.value = ''
}

function openCancel() {
  cancelReason.value = ''
  cancelError.value = ''
  showCancel.value = true
}

async function cancelOrder() {
  if (!detail.value) return
  cancelling.value = true
  cancelError.value = ''
  try {
    const result = await window.api.orders.cancel(detail.value.order.id, cancelReason.value)
    detail.value = result
    const row = orders.value.find(order => order.id === result.order.id)
    if (row) row.status = 'cancelled'
    showCancel.value = false
  } catch (err: any) {
    cancelError.value = err.message || 'Không hủy được hóa đơn'
  } finally {
    cancelling.value = false
  }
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


