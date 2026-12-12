<template>
  <AppLayout>
    <div class="page-head"><div><h1>Thống kê bán hàng</h1><p>Doanh thu, phương thức thanh toán, nhân viên và số lượng món bán ra.</p></div></div>
    <div class="report-filters">
      <div class="chips">
        <button v-for="preset in presets" :key="preset.label" :class="{ active: preset.from === dateFrom && preset.to === dateTo }" @click="apply(preset)">{{ preset.label }}</button>
      </div>
      <div class="date-filters">
        <label>Từ ngày<input type="date" v-model="dateFrom" :max="today" @change="load" /></label>
        <label>Đến ngày<input type="date" v-model="dateTo" :max="today" @change="load" /></label>
      </div>
    </div>
    <p v-if="error" class="error">{{ error }}</p>

    <div v-if="data" :class="{ refreshing: loading }">
      <div class="stats four">
        <div class="stat"><span>Doanh thu</span><b>{{ money(data.overview.revenue) }}</b><small v-if="revenueChange" :class="revenueChange.tone">{{ revenueChange.text }}</small></div>
        <div class="stat"><span>Số hóa đơn</span><b>{{ data.overview.orders }}</b><small v-if="ordersChange" :class="ordersChange.tone">{{ ordersChange.text }}</small></div>
        <div class="stat"><span>Khuyến mãi</span><b>{{ money(data.overview.discount) }}</b></div>
        <div class="stat"><span>Đơn đã hủy</span><b>{{ data.cancelled.orders }}</b><small class="muted" v-if="data.cancelled.orders">{{ money(data.cancelled.amount) }}, không tính vào doanh thu</small></div>
      </div>
      <p class="muted report-note">
        Số liệu từ {{ formatDay(data.from) }} đến {{ formatDay(data.to) }}.
        <template v-if="data.previous">Kỳ trước: {{ previousLabel }}.</template>
      </p>

      <section class="panel report-section">
        <h2>Doanh thu {{ unitName[data.series.unit] }}</h2>
        <RevenueChart v-if="data.overview.orders" :series="data.series" />
        <p v-else class="muted">Không có hóa đơn nào trong khoảng thời gian này.</p>
      </section>

      <div class="grid halves report-section">
        <section class="panel">
          <h2>Phương thức thanh toán</h2>
          <div class="row" v-for="item in data.paymentMethods" :key="item.method"><span>{{ methodLabel(item.method) }} · {{ item.orders }} hóa đơn</span><b>{{ money(item.revenue) }}</b></div>
          <p v-if="!data.paymentMethods.length" class="muted">Chưa có dữ liệu.</p>
        </section>
        <section class="panel">
          <h2>Doanh thu theo nhân viên</h2>
          <div class="row" v-for="item in data.staff" :key="item.id"><span>{{ item.name }} · {{ item.orders }} hóa đơn</span><b>{{ money(item.revenue) }}</b></div>
          <p v-if="!data.staff.length" class="muted">Chưa có dữ liệu.</p>
        </section>
      </div>

      <section class="panel report-section">
        <h2>Số lượng hàng bán ra</h2>
        <table>
          <thead><tr><th>Món</th><th>Số lượng</th><th>Doanh thu gốc</th></tr></thead>
          <tbody>
            <tr v-for="product in data.soldProducts" :key="`${product.product_id}-${product.product_name}`">
              <td><b>{{ product.product_name }}</b></td><td>{{ product.quantity }}</td><td>{{ money(product.gross_revenue) }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="!data.soldProducts.length" class="muted">Chưa có món nào được bán.</p>
      </section>
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppLayout from '../components/AppLayout.vue'
import RevenueChart from '../components/RevenueChart.vue'
import { rangePresets, toDay } from '../../shared/dateRange'
import { formatDay } from '../../shared/format'
import type { ReportSummary } from '../../types/api'

const today = toDay(new Date())
const presets = rangePresets(today)
const dateFrom = ref('')
const dateTo = ref('')
const data = ref<ReportSummary | null>(null)
const loading = ref(false)
const error = ref('')

const unitName = { hour: 'theo giờ', day: 'theo ngày', month: 'theo tháng' }
const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value)
const methodLabel = (method: string) => ({ cash: 'Tiền mặt', bank_transfer: 'Chuyển khoản', card: 'Cà thẻ', e_wallet: 'Ví điện tử', other: 'Khác' } as Record<string, string>)[method] || method

const previousLabel = computed(() => {
  const previous = data.value?.previous
  if (!previous) return ''
  const range = previous.from === previous.to ? formatDay(previous.from) : `${formatDay(previous.from)} – ${formatDay(previous.to)}`
  return previous.untilNow ? `${range}, tính tới cùng giờ này` : range
})
const revenueChange = computed(() => data.value?.previous && describeChange(data.value.overview.revenue, data.value.previous.revenue))
const ordersChange = computed(() => data.value?.previous && describeChange(data.value.overview.orders, data.value.previous.orders))

function describeChange(current: number, previous: number) {
  if (!previous) return { text: 'Kỳ trước chưa có hóa đơn', tone: 'muted' }
  const percent = Math.round((current - previous) / previous * 100)
  if (!percent) return { text: 'Gần như không đổi so với kỳ trước', tone: 'muted' }
  return percent > 0
    ? { text: `▲ Tăng ${percent}% so với kỳ trước`, tone: 'success' }
    : { text: `▼ Giảm ${-percent}% so với kỳ trước`, tone: 'error' }
}

function apply(range: { from: string; to: string }) {
  dateFrom.value = range.from
  dateTo.value = range.to
  return load()
}

let latestRequest = 0
async function load() {
  const request = ++latestRequest
  loading.value = true
  error.value = ''
  try {
    const result = await window.api.reports.summary({ dateFrom: dateFrom.value || undefined, dateTo: dateTo.value || undefined })
    if (request === latestRequest) data.value = result
  } catch (err: any) {
    if (request === latestRequest) error.value = err.message || 'Không tải được thống kê'
  } finally {
    if (request === latestRequest) loading.value = false
  }
}

onMounted(() => apply(presets[2]))
</script>
