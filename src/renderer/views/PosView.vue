<template>
  <AppLayout>
    <div class="pos">
      <section class="pos-main">
        <div class="page-head">
          <div>
            <h1>Bán hàng POS</h1>
            <p>Chọn món, áp dụng khuyến mãi và thanh toán.</p>
          </div>
          <input class="search" v-model="search" placeholder="Tìm kiếm món..." />
        </div>
        <div class="chips">
          <button :class="{ active: !categoryId }" @click="categoryId = 0">Tất cả</button>
          <button v-for="category in categories" :class="{ active: categoryId === category.id }" @click="categoryId = category.id" :key="category.id">{{ category.name }}</button>
        </div>
        <div class="product-grid">
          <article class="product-card" v-for="product in filtered" :key="product.id" @click="add(product)">
            <ProductImage :image="product.image" large />
            <h3>{{ product.name }}</h3>
            <p>{{ product.description }}</p>
            <footer><b>{{ money(product.price) }}</b><button>Thêm</button></footer>
          </article>
        </div>
      </section>

      <aside class="cart">
        <h2>Giỏ hàng</h2>
        <div class="cart-scroll">
          <div class="cart-list">
            <div class="cart-item cart-item-with-note" v-for="item in cart" :key="item.product.id">
              <div class="cart-item-main">
                <div>
                  <b>{{ item.product.name }}</b>
                  <span>{{ money(item.product.price) }}</span>
                </div>
                <div class="qty">
                  <button @click="dec(item.product.id)">-</button>
                  <b>{{ item.quantity }}</b>
                  <button @click="inc(item.product.id)">+</button>
                </div>
              </div>
              <input class="item-note" v-model="item.note" placeholder="Ghi chú món: ít đá, ít ngọt, không hành..." />
            </div>
            <p v-if="!cart.length" class="muted">Chưa có món nào.</p>
          </div>

          <div class="checkout-options">
            <label>Khuyến mãi (%)<input v-model.number="discountPercent" type="number" min="0" max="100" /></label>
            <label>VAT hóa đơn (%)<input v-model.number="vatPercent" type="number" min="0" max="100" /></label>
            <label class="payment-method-field">Phương thức thanh toán
              <select v-model="paymentMethod">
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
          <div class="summary-line"><span>Giảm giá</span><b>-{{ money(discountAmount) }}</b></div>
          <div class="summary-line"><span>VAT {{ vatPercent }}%</span><b>{{ money(vatAmount) }}</b></div>
          <div class="total"><span>Tổng tiền</span><b>{{ money(total) }}</b></div>
          <label class="print-toggle"><input v-model="printAfterCheckout" type="checkbox" /> In hóa đơn sau thanh toán</label>
          <button v-if="needsPaymentCode" class="primary" @click="showPaymentModal = true"  :disabled="!cart.length || checkingOut">Mã thanh toán</button>
          <button v-else class="primary" @click="checkout" :disabled="!cart.length || checkingOut">{{ checkingOut ? 'Đang xử lý...' : 'Thanh toán' }}</button>
          <small class="success" v-if="message">{{ message }}</small>
          <small class="error" v-if="printError">{{ printError }}</small>
        </div>
      </aside>

      <Modal :open="showPaymentModal" title="Mã thanh toán" @close="showPaymentModal = false">
        <div class="payment-modal-content">
          <PaymentQr :value="paymentPayload" />
          <div class="payment-modal-info">
            <h3>{{ paymentMethod === 'bank_transfer' ? 'Chuyển khoản ngân hàng' : 'Ví điện tử MoMo' }}</h3>
            <template v-if="paymentMethod === 'bank_transfer'">
              <span>Ngân hàng: <b>{{ settings.bank_name }}</b></span>
              <span>STK: <b>{{ settings.bank_account }}</b></span>
              <span>Chủ TK: <b>{{ settings.bank_owner }}</b></span>
            </template>
            <template v-else>
              <span>MoMo: <b>{{ settings.momo_phone }}</b></span>
              <span>Người nhận: <b>{{ settings.momo_owner }}</b></span>
            </template>
            <span>Nội dung: <b>{{ paymentCode }}</b></span>
            <span>Số tiền: <b>{{ money(total) }}</b></span>
          </div>
          <button class="primary paid-button" @click="checkout" :disabled="checkingOut">{{ checkingOut ? 'Đang xử lý...' : 'Đã thanh toán' }}</button>
        </div>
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
import { createWifiQrDataUrl } from '../utils/wifiQr'
import { useAuthStore } from '../stores/auth'
import type { Category, Product } from '../../types/api'

type CartItem = { product: Product; quantity: number; note: string }

const auth = useAuthStore()
const categories = ref<Category[]>([])
const products = ref<Product[]>([])
const cart = ref<CartItem[]>([])
const search = ref('')
const categoryId = ref(0)
const message = ref('')
const discountPercent = ref(0)
const paymentMethod = ref('cash')
const vatPercent = ref(0)
const showPaymentModal = ref(false)
const settings = ref<Record<string, string>>({})
const printAfterCheckout = ref(false)
const printError = ref('')
const checkingOut = ref(false)

const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)
const filtered = computed(() => products.value.filter(product => (!categoryId.value || product.category_id === categoryId.value) && product.name.toLowerCase().includes(search.value.toLowerCase())))
const subtotal = computed(() => cart.value.reduce((sum, item) => sum + item.product.price * item.quantity, 0))
const discountAmount = computed(() => Math.round(subtotal.value * Math.max(0, Math.min(100, Number(discountPercent.value || 0))) / 100))
const afterDiscount = computed(() => Math.max(0, subtotal.value - discountAmount.value))
const vatAmount = computed(() => Math.round(afterDiscount.value * Math.max(0, Math.min(100, Number(vatPercent.value || 0))) / 100))
const total = computed(() => afterDiscount.value + vatAmount.value)
const paymentCode = computed(() => `BLX ${Date.now().toString().slice(-6)}`)
const paymentPayload = computed(() => paymentMethod.value === 'bank_transfer' ? `BANK|${settings.value.bank_name || ''}|${settings.value.bank_account || ''}|${settings.value.bank_owner || ''}|${total.value}|${paymentCode.value}` : `MOMO|${settings.value.momo_phone || ''}|${settings.value.momo_owner || ''}|${total.value}|${paymentCode.value}`)
const needsPaymentCode = computed(() => ['bank_transfer', 'e_wallet'].includes(paymentMethod.value))

watch(paymentMethod, () => { showPaymentModal.value = false })


function add(product: Product) {
  const item = cart.value.find(cartItem => cartItem.product.id === product.id)
  item ? item.quantity++ : cart.value.push({ product, quantity: 1, note: '' })
  message.value = ''
  printError.value = ''
}

function inc(id: number) {
  const item = cart.value.find(cartItem => cartItem.product.id === id)
  if (item) item.quantity++
}

function dec(id: number) {
  const index = cart.value.findIndex(item => item.product.id === id)
  if (index < 0) return
  if (cart.value[index].quantity > 1) cart.value[index].quantity--
  else cart.value.splice(index, 1)
}

async function checkout() {
  if (checkingOut.value || !cart.value.length) return
  checkingOut.value = true
  printError.value = ''

  try {
    const currentItems = cart.value.map(item => ({
      product_id: item.product.id,
      product_name: item.product.name,
      price: item.product.price,
      quantity: item.quantity,
      note: item.note,
      subtotal: item.product.price * item.quantity
    }))
    const order = await window.api.orders.create({
      userId: auth.user!.id,
      items: cart.value.map(item => ({ productId: item.product.id, quantity: item.quantity, note: item.note })),
      discountPercent: discountPercent.value,
      paymentMethod: paymentMethod.value,
      vatPercent: vatPercent.value
    })
    if (printAfterCheckout.value) {
      try {
        const payload = JSON.parse(JSON.stringify({ order: { ...order, user_name: auth.user?.name }, items: currentItems, settings: await createWifiQrDataUrl(settings.value) }))
        await window.api.print.receipt(payload)
      } catch (err: any) {
        printError.value = err.message || 'Không in được hóa đơn'
      }
    }
    cart.value = []
    discountPercent.value = 0
    vatPercent.value = 0
    paymentMethod.value = 'cash'
    showPaymentModal.value = false
    message.value = `Đã lưu hóa đơn ${order.code}`
  } finally {
    checkingOut.value = false
  }
}

onMounted(async () => {
  categories.value = await window.api.categories.list()
  products.value = await window.api.products.list()
  settings.value = await window.api.settings.get()
})
</script>



