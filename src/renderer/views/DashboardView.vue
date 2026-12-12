<template>
  <AppLayout>
    <div class="page-head"><div><h1>Tổng quan</h1><p>Hiệu suất bán hàng hôm nay</p></div></div>
    <template v-if="data">
      <div class="stats">
        <div class="stat"><span>Doanh thu hôm nay</span><b>{{ money(data.today.revenue) }}</b></div>
        <div class="stat"><span>Số hóa đơn hôm nay</span><b>{{ data.today.orders }}</b><small v-if="data.openOrders" class="muted">{{ data.openOrders }} đơn đang mở, chưa thanh toán</small></div>
        <div class="stat"><span>Trung bình mỗi hóa đơn</span><b>{{ data.today.orders ? money(Math.round(data.today.revenue / data.today.orders)) : '—' }}</b></div>
      </div>
      <div class="grid two">
        <section class="panel"><h2>Doanh thu 7 ngày gần nhất</h2><RevenueChart :series="data.series" /></section>
        <section class="panel">
          <h2>Món bán chạy hôm nay</h2>
          <div class="row" v-for="product in data.topProducts" :key="`${product.product_id}-${product.product_name}`"><span>{{ product.product_name }}</span><b>{{ product.quantity }} món</b></div>
          <p v-if="!data.topProducts.length" class="muted">Hôm nay chưa bán món nào.</p>
        </section>
      </div>
    </template>
  </AppLayout>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import AppLayout from '../components/AppLayout.vue'
import RevenueChart from '../components/RevenueChart.vue'
import type { DashboardSummary } from '../../types/api'

const data = ref<DashboardSummary | null>(null)
const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value)

onMounted(async () => { data.value = await window.api.dashboard.summary() })
</script>
