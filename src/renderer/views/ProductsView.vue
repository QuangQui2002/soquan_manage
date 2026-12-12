<template>
  <AppLayout>
    <div class="page-head"><div><h1>Quản lý món</h1><p>Thông tin món, giá, hình ảnh và trạng thái.</p></div><button class="primary" @click="openForm()">Thêm món</button></div>
    <section class="panel">
      <table><thead><tr><th>Món</th><th>Danh mục</th><th>Giá</th><th>Trạng thái</th><th></th></tr></thead><tbody>
        <tr v-for="p in products" :key="p.id"><td><div class="table-product"><ProductImage :image="p.image" /><div><b>{{ p.name }}</b><small>{{ p.description }}</small></div></div></td><td>{{ p.category_name }}</td><td>{{ money(p.price) }}</td><td><span class="pill" :class="p.status">{{ p.status==='active'?'Còn bán':'Ngừng bán' }}</span></td><td><button @click="openForm(p)">Sửa</button><button v-if="p.status==='active'" class="danger" @click="remove(p.id)">Ngừng bán</button><button v-else @click="activate(p.id)">Mở bán lại</button></td></tr>
      </tbody></table>
    </section>
    <Modal :open="show" title="Thông tin món" @close="show=false">
      <form class="form" @submit.prevent="save">
        <label>Tên món<input v-model="form.name" required /></label>
        <label>Danh mục<select v-model.number="form.category_id"><option v-for="c in categories" :value="c.id" :key="c.id">{{ c.name }}</option></select></label>
        <label>Giá<input v-model.number="form.price" type="number" min="0" required /></label>
        <div class="image-picker"><ProductImage :image="form.image" large /><div><label>Hình ảnh<input v-model="form.image" placeholder="☕ hoặc chọn ảnh local" /></label><button type="button" @click="pickImage">Chọn ảnh local</button><small>Ảnh được copy vào thư mục dữ liệu local của ứng dụng.</small></div></div>
        <label>Mô tả<textarea v-model="form.description" /></label>
        <label>Trạng thái<select v-model="form.status"><option value="active">Còn bán</option><option value="inactive">Ngừng bán</option></select></label>
        <small class="error" v-if="error">{{ error }}</small><small class="success" v-if="message">{{ message }}</small>
        <button class="primary" :disabled="saving">{{ saving ? 'Đang lưu...' : 'Lưu' }}</button>
      </form>
    </Modal>
  </AppLayout>
</template>
<script setup lang="ts">
import { onMounted,ref } from 'vue'
import AppLayout from '../components/AppLayout.vue'
import Modal from '../components/Modal.vue'
import ProductImage from '../components/ProductImage.vue'
import type { Category,Product } from '../../types/api'
const categories=ref<Category[]>([]), products=ref<Product[]>([]), show=ref(false), saving=ref(false), editing=ref<number|null>(null), form=ref<any>({}), error=ref(''), message=ref('')
const money=(v:number)=>new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(v||0)
async function load(){ categories.value=await window.api.categories.list(); products.value=await window.api.products.list({includeInactive:true}) }
function openForm(p?:Product){ error.value=''; message.value=''; editing.value=p?.id??null; form.value=p?{...p}:{name:'',category_id:categories.value[0]?.id,price:0,image:'☕',description:'',status:'active'}; show.value=true }
async function pickImage(){ const image = await window.api.images.selectProduct(); if (image) form.value.image = image }
function payload(){ return { category_id:Number(form.value.category_id), name:String(form.value.name ?? '').trim(), price:Number(form.value.price), image:form.value.image ?? '', description:form.value.description ?? '', status:form.value.status === 'inactive' ? 'inactive' as const : 'active' as const } }
async function save(){ try{ saving.value=true; error.value=''; const data=payload(); if(editing.value){ await window.api.products.update(editing.value,data); message.value='Đã cập nhật món' } else { await window.api.products.create(data); message.value='Đã thêm món mới' } await load(); show.value=false }catch(e:any){ error.value=e.message || 'Không lưu được món' }finally{ saving.value=false } }
async function remove(id:number){ if(confirm('Ngừng bán món này?')){ await window.api.products.remove(id); await load() } }
async function activate(id:number){ await window.api.products.activate(id); await load() }
onMounted(load)
</script>
