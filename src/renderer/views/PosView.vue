<template>
  <AppLayout>
    <div class="pos">
      <section class="pos-main">
        <div class="page-head">
          <div>
            <h1>Bán hàng</h1>
          </div>
          <input class="search" v-model="search" placeholder="Tìm kiếm món..." />
        </div>
        <div class="chips">
          <button :class="{ active: !categoryId }" @click="categoryId = 0">Tất cả</button>
          <button v-for="category in categories" :class="{ active: categoryId === category.id }" @click="categoryId = category.id" :key="category.id">{{ category.name }}</button>
        </div>
        <div class="product-grid">
          <button v-for="product in filtered" :key="product.id" type="button" class="product-card" :class="{ 'in-order': inOrder[product.id] }" :title="product.description || undefined" @click="add(product)">
            <ProductImage :image="product.image" large />
            <span v-if="inOrder[product.id]" class="product-qty" :aria-label="`Đơn đang có ${inOrder[product.id]} món này`">{{ inOrder[product.id] }}</span>
            <span class="product-name">{{ product.name }}</span>
            <b class="product-price">{{ money(product.price) }}</b>
          </button>
        </div>
        <p v-if="!filtered.length" class="muted">Không tìm thấy món nào.</p>
      </section>

      <aside class="cart" v-if="order">
        <div class="cart-head">
          <div class="order-tabs">
            <button v-for="item in openOrders.orders" :key="item.id" :class="{ active: item.id === order.id }" @click="switchTo(item.id)">{{ item.name || 'Chưa đặt tên' }} <span v-if="item.items.length">{{ countItems(item) }}</span></button>
            <button class="new-order" @click="startNew">+ Đơn mới</button>
          </div>
          <div class="order-name">
            <input v-model="order.name" maxlength="40" placeholder="Tên đơn: Bàn 3, Anh Nam..." aria-label="Tên đơn" />
            <button class="danger" @click="removeOrder">Xóa đơn</button>
          </div>
        </div>
        <div class="cart-scroll">
          <div class="cart-list">
            <div class="cart-item cart-item-with-note" v-for="(item, index) in order.items" :key="index">
              <div class="cart-item-main">
                <div>
                  <b>{{ item.name }}</b>
                  <span>{{ money(item.price) }}</span>
                  <span v-if="!item.available" class="error">Món đã ngừng bán, hãy bỏ khỏi đơn</span>
                </div>
                <div class="qty">
                  <button v-if="item.quantity > 1" class="split" title="Tách 1 phần ra dòng riêng để ghi chú khác" @click="split(index)">Tách</button>
                  <button @click="decrease(index)">-</button>
                  <b>{{ item.quantity }}</b>
                  <button @click="item.quantity++">+</button>
                </div>
              </div>
              <input class="item-note" v-model="item.note" placeholder="Ghi chú món: ít đá, ít ngọt, không hành..." />
            </div>
            <p v-if="!order.items.length" class="muted">Chưa có món nào.</p>
          </div>

          <div class="checkout-options">
            <label>Khuyến mãi
              <select v-model="order.promotionId">
                <option :value="0">Không áp dụng</option>
                <option v-for="item in promotions" :key="item.id" :value="item.id">{{ item.name }} ({{ item.percent }}%)</option>
                <option v-if="promotionEnded" :value="order.promotionId" disabled>Đã ngừng áp dụng</option>
              </select>
              <small v-if="promotionEnded" class="error">Hãy chọn lại khuyến mãi</small>
            </label>
            <label>VAT hóa đơn (%)<input v-model.number="order.vatPercent" type="number" min="0" max="100" /></label>
            <label class="payment-method-field">Phương thức thanh toán
              <select v-model="order.paymentMethod">
                <option value="cash">Tiền mặt</option>
                <option value="bank_transfer">Chuyển khoản</option>
                <option value="card">Cà thẻ</option>
                <option value="e_wallet">Ví điện tử</option>
                <option value="other">Khác</option>
              </select>
            </label>
          </div>
        </div>

        <div class="cart-summary">
          <div class="summary-line"><span>Tạm tính</span><b>{{ money(subtotal) }}</b></div>
          <div class="summary-line" v-if="discountAmount"><span>Giảm giá</span><b>-{{ money(discountAmount) }}</b></div>
          <div class="summary-line" v-if="vatAmount"><span>VAT {{ order.vatPercent || 0 }}%</span><b>{{ money(vatAmount) }}</b></div>
          <div class="total"><span>Tổng tiền</span><b>{{ money(total) }}</b></div>
          <label v-if="order.paymentMethod === 'cash'" class="summary-line cash-received"><span>Khách đưa</span><input v-model.number="order.cashReceived" type="number" min="0" step="1000" /></label>
          <div class="summary-line change" v-if="order.items.length && cashReceived > 0"><span>{{ change < 0 ? 'Còn thiếu' : 'Tiền thối' }}</span><b :class="{ error: change < 0 }">{{ money(Math.abs(change)) }}</b></div>
          <label class="print-toggle"><input v-model="printAfterCheckout" type="checkbox" /> In hóa đơn sau thanh toán</label>
          <button v-if="needsPaymentCode" class="primary" @click="openPayment" :disabled="!canCheckout">Mã thanh toán</button>
          <button v-else class="primary" @click="checkout" :disabled="!canCheckout || (cashReceived > 0 && change < 0)">{{ checkingOut ? 'Đang xử lý...' : 'Thanh toán' }}</button>
          <small class="success" v-if="message">{{ message }}</small>
          <small class="error" v-if="checkoutError">{{ checkoutError }}</small>
          <small class="error" v-if="printError">{{ printError }}</small>
          <small class="error" v-if="openOrders.saveError">{{ openOrders.saveError }}</small>
        </div>
      </aside>

      <Modal v-if="order" :open="showPaymentModal" title="Mã thanh toán" @close="showPaymentModal = false">
        <div class="pay-card" :style="{ '--brand': brand.color, '--on-brand': brand.text }">
          <div class="pay-head">
            <span class="pay-icon" aria-hidden="true">
              <svg v-if="isBankTransfer" viewBox="0 0 24 24"><path d="M3 9.5 12 4l9 5.5M5 10v8m4.7-8v8m4.6-8v8M19 10v8M3.5 20h17" /></svg>
              <svg v-else viewBox="0 0 24 24"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3M4 7.5v10A2.5 2.5 0 0 0 6.5 20H20v-12H6.5A2.5 2.5 0 0 1 4 7.5Zm12 6.5h1.5" /></svg>
            </span>
            <b class="pay-title">{{ brand.name }}</b>
          </div>
          <div class="pay-body">
            <div class="pay-scan">
              <div class="pay-qr">
                <PaymentQr v-if="paymentPayload" :value="paymentPayload" />
                <p v-else class="error">Chưa tạo được mã QR. Admin cần nhập {{ isBankTransfer ? 'ngân hàng và số tài khoản' : 'số điện thoại MoMo' }} trong màn Cấu hình.</p>
              </div>
              <small v-if="paymentPayload">{{ isBankTransfer ? 'Quét bằng app ngân hàng bất kỳ' : 'Quét bằng app MoMo hoặc app ngân hàng' }}</small>
            </div>
            <div class="pay-details">
              <div class="pay-amount"><span>Số tiền</span><b>{{ money(total) }}</b></div>
              <div class="pay-row"><span>{{ isBankTransfer ? 'Chủ tài khoản' : 'Người nhận' }}</span><b>{{ (isBankTransfer ? settings.bank_owner : settings.momo_owner) || '—' }}</b></div>
              <div class="pay-row"><span>{{ isBankTransfer ? 'Số tài khoản' : 'Số MoMo' }}</span><b>{{ (isBankTransfer ? settings.bank_account : settings.momo_phone) || '—' }}</b></div>
              <div class="pay-row"><span>Nội dung</span><b>{{ order.paymentCode }}</b></div>
            </div>
          </div>
        </div>
        <small class="error" v-if="checkoutError">{{ checkoutError }}</small>
        <button class="primary paid-button" @click="checkout" :disabled="checkingOut">{{ checkingOut ? 'Đang xử lý...' : 'Đã thanh toán' }}</button>
      </Modal>
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import AppLayout from '../components/AppLayout.vue'
import ProductImage from '../components/ProductImage.vue'
import PaymentQr from '../components/PaymentQr.vue'
import Modal from '../components/Modal.vue'
import { createBankQr, createMomoQr, paymentBrand } from '../utils/vietQr'
import { createWifiQrDataUrl } from '../utils/wifiQr'
import { useAuthStore } from '../stores/auth'
import { useOpenOrdersStore } from '../stores/openOrders'
import type { Category, OpenOrder, Order, Product, Promotion } from '../../types/api'

const auth = useAuthStore()
const openOrders = useOpenOrdersStore()
// Chờ tải xong giá và khuyến mãi mới hiện giỏ hàng, để tổng tiền không bị nhảy số.
const ready = ref(false)
const order = computed(() => ready.value ? openOrders.active : undefined)
const categories = ref<Category[]>([])
const products = ref<Product[]>([])
const promotions = ref<Promotion[]>([])
const search = ref('')
const categoryId = ref(0)
const message = ref('')
const showPaymentModal = ref(false)
const settings = ref<Record<string, string>>({})
const printAfterCheckout = ref(false)
const printError = ref('')
const checkoutError = ref('')
const checkingOut = ref(false)

const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)
const filtered = computed(() => products.value.filter(product => (!categoryId.value || product.category_id === categoryId.value) && product.name.toLowerCase().includes(search.value.toLowerCase())))
const subtotal = computed(() => (order.value?.items ?? []).reduce((sum, item) => sum + item.price * item.quantity, 0))
const promotion = computed(() => promotions.value.find(item => item.id === order.value?.promotionId))
const promotionEnded = computed(() => Boolean(order.value?.promotionId && !promotion.value))
const discountAmount = computed(() => Math.round(subtotal.value * (promotion.value?.percent ?? 0) / 100))
const afterDiscount = computed(() => Math.max(0, subtotal.value - discountAmount.value))
const vatAmount = computed(() => Math.round(afterDiscount.value * Math.max(0, Math.min(100, Number(order.value?.vatPercent || 0))) / 100))
const total = computed(() => afterDiscount.value + vatAmount.value)
const needsPaymentCode = computed(() => ['bank_transfer', 'e_wallet'].includes(order.value?.paymentMethod ?? ''))
const paymentPayload = computed(() => {
  if (!order.value || !needsPaymentCode.value) return ''
  return (order.value.paymentMethod === 'bank_transfer' ? createBankQr : createMomoQr)(settings.value, total.value, order.value.paymentCode)
})
const isBankTransfer = computed(() => order.value?.paymentMethod === 'bank_transfer')
const brand = computed(() => paymentBrand(order.value?.paymentMethod ?? '', settings.value))
const cashReceived = computed(() => order.value?.paymentMethod === 'cash' ? Number(order.value.cashReceived || 0) : 0)
const change = computed(() => cashReceived.value - total.value)
// Chặn từ trước khi mở mã QR, để khách không chuyển tiền cho một đơn không lưu được.
const canCheckout = computed(() => Boolean(order.value?.items.length && order.value.items.every(item => item.available) && !promotionEnded.value && !checkingOut.value))

watch(() => order.value?.paymentMethod, () => { showPaymentModal.value = false })

// Số lượng từng món trong đơn đang chọn, để hiện ngay trên thẻ món.
const inOrder = computed(() => (order.value?.items ?? []).reduce<Record<number, number>>((map, line) => {
  map[line.productId] = (map[line.productId] ?? 0) + line.quantity
  return map
}, {}))

const countItems = (item: OpenOrder) => item.items.reduce((sum, line) => sum + line.quantity, 0)

function clearMessages() {
  message.value = ''
  printError.value = ''
  checkoutError.value = ''
}

function switchTo(id: number) {
  clearMessages()
  openOrders.activeId = id
}

async function startNew() {
  clearMessages()
  await openOrders.startNew()
}

async function removeOrder() {
  if (!order.value) return
  if (order.value.items.length && !confirm(`Xóa đơn "${order.value.name}" đang có ${countItems(order.value)} món? Đơn này chưa thanh toán.`)) return
  clearMessages()
  await openOrders.remove(order.value.id)
}

function openPayment() {
  if (!order.value) return
  // Giữ nguyên mã khi đóng/mở lại cho cùng một đơn, vì khách có thể đã quét mã đó rồi.
  if (!order.value.paymentCode) order.value.paymentCode = `SQ${new Date().toLocaleString('sv-SE').replace(/\D/g, '').slice(2)}`
  checkoutError.value = ''
  showPaymentModal.value = true
}

function add(product: Product) {
  if (!order.value) return
  // Dòng đã có ghi chú là phần riêng của khách, bấm thêm món thì mở dòng mới thay vì cộng dồn vào đó.
  const line = order.value.items.find(item => item.productId === product.id && !item.note.trim())
  if (line) line.quantity++
  else order.value.items.push({ productId: product.id, name: product.name, price: product.price, available: true, quantity: 1, note: '' })
  clearMessages()
}

function split(index: number) {
  if (!order.value) return
  const line = order.value.items[index]
  line.quantity--
  order.value.items.splice(index + 1, 0, { ...line, quantity: 1, note: '' })
}

function decrease(index: number) {
  if (!order.value) return
  const line = order.value.items[index]
  if (line.quantity > 1) line.quantity--
  else order.value.items.splice(index, 1)
  if (!order.value.items.length) Object.assign(order.value, { paymentCode: '', cashReceived: 0 })
}

async function checkout() {
  const current = order.value
  if (checkingOut.value || !current?.items.length) return
  checkingOut.value = true
  clearMessages()

  try {
    const items = current.items.map(item => ({ product_name: item.name, quantity: item.quantity, note: item.note, subtotal: item.price * item.quantity }))
    const saved = await window.api.orders.create({
      openOrderId: current.id,
      items: current.items.map(item => ({ productId: item.productId, quantity: item.quantity, note: item.note })),
      promotionId: current.promotionId,
      paymentMethod: current.paymentMethod,
      paymentCode: current.paymentCode,
      vatPercent: Number(current.vatPercent || 0),
      cashReceived: cashReceived.value
    })
    showPaymentModal.value = false
    message.value = `Đã lưu hóa đơn ${saved.code}${saved.cash_received ? ` · Tiền thối ${money(saved.cash_received - saved.total)}` : ''}`
    // Đơn đã lưu: chuyển sang đơn mới ngay, không chờ máy in, để không bị bấm thanh toán lần hai.
    if (printAfterCheckout.value) printReceipt(saved, items)
    await openOrders.close(current.id)
  } catch (err: any) {
    checkoutError.value = `Chưa lưu được hóa đơn: ${err.message || 'lỗi không xác định'}`
  } finally {
    checkingOut.value = false
  }
}

async function printReceipt(order: Order, items: Array<Record<string, unknown>>) {
  try {
    const payload = JSON.parse(JSON.stringify({ order: { ...order, user_name: auth.user?.name }, items, settings: await createWifiQrDataUrl(settings.value) }))
    await window.api.print.receipt(payload)
  } catch (err: any) {
    printError.value = `Hóa đơn ${order.code} đã lưu nhưng không in được: ${err.message || 'lỗi không xác định'}`
  }
}

onMounted(async () => {
  categories.value = await window.api.categories.list()
  products.value = await window.api.products.list()
  promotions.value = await window.api.promotions.list()
  settings.value = await window.api.settings.get()
  await openOrders.load()
  ready.value = true
})
</script>



