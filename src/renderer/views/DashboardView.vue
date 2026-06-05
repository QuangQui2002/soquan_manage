<template>
  <AppLayout>
    <div class="page-head"><div><h1>Tổng quan</h1><p>Hiệu suất bán hàng hôm nay</p></div></div>
    <div class="stats">
      <div class="stat"><span>Doanh thu hôm nay</span><b>{{ money(data.todayRevenue) }}</b></div>
      <div class="stat"><span>Số hóa đơn hôm nay</span><b>{{ data.todayOrders }}</b></div>
      <div class="stat"><span>Trạng thái</span><b>Đang bán</b></div>
    </div>
    <div class="grid two">
      <section class="panel"><h2>Top món bán chạy</h2><div class="row" v-for="p in data.topProducts" :key="p.product_name"><span>{{ p.product_name }}</span><b>{{ p.quantity }} món</b></div><p v-if="!data.topProducts?.length" class="muted">Chưa có dữ liệu bán hàng.</p></section>
      <section class="panel"><h2>Doanh thu theo ngày</h2><div class="bar" v-for="d in data.revenueByDay" :key="d.day"><span>{{ d.day }}</span><div><i :style="{width: barWidth(d.revenue)}"></i></div><b>{{ money(d.revenue) }}</b></div><p v-if="!data.revenueByDay?.length" class="muted">Chưa có hóa đơn.</p></section>
    </div>
  </AppLayout>
</template>
<script setup lang="ts">import { onMounted, ref } from 'vue'; import AppLayout from '../components/AppLayout.vue'; const data=ref<any>({topProducts:[],revenueByDay:[],todayRevenue:0,todayOrders:0}); const money=(v:number)=>new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(v||0); const barWidth=(v:number)=>`${Math.max(8, Math.min(100, (v/(Math.max(...data.value.revenueByDay.map((x:any)=>x.revenue),1)))*100))}%`; onMounted(async()=>data.value=await window.api.dashboard.summary())</script>
