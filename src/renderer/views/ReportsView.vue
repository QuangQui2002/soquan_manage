<template>
  <AppLayout>
    <div class="page-head"><div><h1>Thống kê bán hàng</h1><p>Doanh thu, phương thức thanh toán và số lượng món bán ra.</p></div><div class="date-filters"><input type="date" v-model="dateFrom" @change="load" /><input type="date" v-model="dateTo" @change="load" /></div></div>
    <div class="stats"><div class="stat"><span>Doanh thu</span><b>{{ money(data.overview?.revenue) }}</b></div><div class="stat"><span>Số hóa đơn</span><b>{{ data.overview?.orders || 0 }}</b></div><div class="stat"><span>Khuyến mãi</span><b>{{ money(data.overview?.discount) }}</b></div></div>
    <div class="grid two"><section class="panel"><h2>Doanh thu theo ngày</h2><div class="bar" v-for="d in data.revenueByDay" :key="d.day"><span>{{ d.day }}</span><div><i :style="{width: barWidth(d.revenue)}"></i></div><b>{{ money(d.revenue) }}</b></div><p v-if="!data.revenueByDay?.length" class="muted">Chưa có dữ liệu.</p></section><section class="panel"><h2>Phương thức thanh toán</h2><div class="row" v-for="m in data.paymentMethods" :key="m.method"><span>{{ methodLabel(m.method) }} · {{ m.orders }} hóa đơn</span><b>{{ money(m.revenue) }}</b></div><p v-if="!data.paymentMethods?.length" class="muted">Chưa có dữ liệu.</p></section></div>
    <section class="panel report-table"><h2>Số lượng hàng bán ra</h2><table><thead><tr><th>Món</th><th>Số lượng</th><th>Doanh thu gốc</th></tr></thead><tbody><tr v-for="p in data.soldProducts" :key="p.product_name"><td><b>{{ p.product_name }}</b></td><td>{{ p.quantity }}</td><td>{{ money(p.gross_revenue) }}</td></tr></tbody></table><p v-if="!data.soldProducts?.length" class="muted">Chưa có món nào được bán.</p></section>
  </AppLayout>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import AppLayout from '../components/AppLayout.vue'
const data=ref<any>({overview:{},revenueByDay:[],paymentMethods:[],soldProducts:[]}), dateFrom=ref(''), dateTo=ref('')
const money=(v:number)=>new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(v||0)
const methodLabel=(m:string)=>({cash:'Tiền mặt',bank_transfer:'Chuyển khoản',card:'Cà thẻ',e_wallet:'Ví điện tử',other:'Khác'} as any)[m] || m
const barWidth=(v:number)=>String(Math.max(8, Math.min(100, (v/(Math.max(...data.value.revenueByDay.map((x:any)=>x.revenue),1)))*100)))+'%'
async function load(){ data.value=await window.api.reports.summary({dateFrom:dateFrom.value||undefined,dateTo:dateTo.value||undefined}) }
onMounted(load)
</script>
