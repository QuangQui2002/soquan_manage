<template>
  <AppLayout>
    <div class="page-head">
      <div>
        <h1>Khuyến mãi</h1>
        <p>Nhân viên chọn khuyến mãi trong danh sách này khi bán hàng, không tự nhập phần trăm.</p>
      </div>
      <button class="primary" @click="openForm()">Thêm khuyến mãi</button>
    </div>

    <section class="panel">
      <table>
        <thead>
          <tr><th>Tên</th><th>Giảm</th><th>Trạng thái</th><th></th></tr>
        </thead>
        <tbody>
          <tr v-for="promotion in promotions" :key="promotion.id">
            <td><b>{{ promotion.name }}</b></td>
            <td>{{ promotion.percent }}%</td>
            <td><span class="pill" :class="promotion.status">{{ promotion.status === 'active' ? 'Đang áp dụng' : 'Đã ngừng' }}</span></td>
            <td>
              <button @click="openForm(promotion)">Sửa</button>
              <button v-if="promotion.status === 'active'" class="danger" @click="remove(promotion)">Ngừng</button>
              <button v-else @click="activate(promotion.id)">Mở lại</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="!promotions.length" class="muted">Chưa có khuyến mãi nào.</p>
    </section>

    <Modal :open="show" :title="editing ? 'Sửa khuyến mãi' : 'Thêm khuyến mãi'" @close="show = false">
      <form class="form" @submit.prevent="save">
        <label>Tên khuyến mãi<input v-model="form.name" required maxlength="60" placeholder="Khai trương, Khách quen..." /></label>
        <label>Giảm (%)<input v-model.number="form.percent" type="number" required min="0.1" max="100" step="0.1" /></label>
        <label>Trạng thái
          <select v-model="form.status">
            <option value="active">Đang áp dụng</option>
            <option value="inactive">Đã ngừng</option>
          </select>
        </label>
        <p v-if="editing" class="muted">Hóa đơn đã thanh toán giữ nguyên mức giảm cũ.</p>
        <small class="error" v-if="error">{{ error }}</small>
        <button class="primary" :disabled="saving">{{ saving ? 'Đang lưu...' : 'Lưu' }}</button>
      </form>
    </Modal>
  </AppLayout>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import AppLayout from '../components/AppLayout.vue'
import Modal from '../components/Modal.vue'
import type { Promotion } from '../../types/api'

const promotions = ref<Promotion[]>([])
const show = ref(false)
const saving = ref(false)
const editing = ref<number | null>(null)
const form = ref<{ name: string; percent: number | ''; status: Promotion['status'] }>({ name: '', percent: '', status: 'active' })
const error = ref('')

async function load() {
  promotions.value = await window.api.promotions.list({ includeInactive: true })
}

function openForm(promotion?: Promotion) {
  error.value = ''
  editing.value = promotion?.id ?? null
  form.value = promotion ? { name: promotion.name, percent: promotion.percent, status: promotion.status } : { name: '', percent: '', status: 'active' }
  show.value = true
}

async function save() {
  saving.value = true
  error.value = ''
  try {
    const payload = { name: form.value.name, percent: Number(form.value.percent), status: form.value.status }
    if (editing.value) await window.api.promotions.update(editing.value, payload)
    else await window.api.promotions.create(payload)
    await load()
    show.value = false
  } catch (err: any) {
    error.value = err.message || 'Không lưu được khuyến mãi'
  } finally {
    saving.value = false
  }
}

async function remove(promotion: Promotion) {
  if (!confirm(`Ngừng khuyến mãi "${promotion.name}"? Nhân viên sẽ không chọn được khuyến mãi này nữa.`)) return
  await window.api.promotions.remove(promotion.id)
  await load()
}

async function activate(id: number) {
  await window.api.promotions.activate(id)
  await load()
}

onMounted(load)
</script>
