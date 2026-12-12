<template>
  <div class="chart">
    <div class="chart-plot">
      <div class="chart-grid" v-for="tick in ticks" :key="tick" :style="{ bottom: `${tick / top * 100}%` }"><span>{{ compactMoney(tick) }}</span></div>
      <div class="chart-columns" role="list" :aria-label="`Doanh thu ${unitName[series.unit]}`">
        <div
          class="chart-slot"
          role="listitem"
          tabindex="0"
          v-for="(point, index) in series.points"
          :key="point.period"
          :aria-label="`${periodLabel(point.period)}: ${money(point.revenue)}, ${point.orders} hóa đơn`"
          @pointerenter="hovered = index"
          @pointerleave="hovered = -1"
          @focus="hovered = index"
          @blur="hovered = -1"
        >
          <i :style="{ height: `${point.revenue / top * 100}%` }"></i>
          <small v-if="index % labelStep === 0">{{ shortLabel(point.period) }}</small>
        </div>
      </div>
      <div v-if="series.points[hovered]" class="chart-tooltip" :style="tooltipStyle">
        <b>{{ money(series.points[hovered].revenue) }}</b>
        <span>{{ periodLabel(series.points[hovered].period) }}</span>
        <span>{{ series.points[hovered].orders }} hóa đơn</span>
      </div>
    </div>
    <details>
      <summary>Xem bảng số liệu</summary>
      <table>
        <thead><tr><th>Thời gian</th><th>Hóa đơn</th><th>Doanh thu</th></tr></thead>
        <tbody>
          <tr v-for="point in series.points" :key="point.period">
            <td>{{ periodLabel(point.period) }}</td><td>{{ point.orders }}</td><td>{{ money(point.revenue) }}</td>
          </tr>
        </tbody>
      </table>
    </details>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { formatDay } from '../../shared/format'
import type { RevenueSeries } from '../../types/api'

const props = defineProps<{ series: RevenueSeries }>()
const hovered = ref(-1)

const unitName = { hour: 'theo giờ', day: 'theo ngày', month: 'theo tháng' }
const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value)
const compactMoney = (value: number) => new Intl.NumberFormat('vi-VN', { notation: 'compact', compactDisplay: 'long' }).format(value)

// Trục dọc chia khoảng 4 mức, mỗi mức làm tròn lên 1, 2 hoặc 5 nhân lũy thừa của 10 cho dễ đọc.
const ticks = computed(() => {
  const highest = Math.max(1000, ...props.series.points.map(point => point.revenue))
  const base = 10 ** Math.floor(Math.log10(highest / 4))
  const step = base * ([1, 2, 5].find(factor => factor * base >= highest / 4) ?? 10)
  return Array.from({ length: Math.ceil(highest / step) + 1 }, (_, index) => index * step)
})
const top = computed(() => ticks.value[ticks.value.length - 1])
const labelStep = computed(() => Math.ceil(props.series.points.length / 10))
const tooltipStyle = computed(() => {
  // Đặt cạnh cột đang xem, về phía còn nhiều chỗ, để không che mất cột.
  const center = (hovered.value + 0.5) / props.series.points.length * 100
  return center < 50 ? { left: `calc(${center}% + 20px)` } : { right: `calc(${100 - center}% + 20px)` }
})

function shortLabel(period: string) {
  if (props.series.unit === 'hour') return `${Number(period)}h`
  return formatDay(props.series.unit === 'day' ? period.slice(5) : period)
}

function periodLabel(period: string) {
  if (props.series.unit === 'hour') return `${period}:00 – ${period}:59`
  return props.series.unit === 'month' ? `Tháng ${formatDay(period)}` : formatDay(period)
}
</script>
