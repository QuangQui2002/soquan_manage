<template>
  <AppLayout>
    <div class="page-head">
      <div>
        <h1>Quản lý danh mục</h1>
        <p>{{ isAdmin ? 'Thêm, sửa, đóng/mở nhóm món.' : 'Danh sách nhóm món của cửa hàng.' }}</p>
      </div>
      <button v-if="isAdmin" class="primary" @click="openForm()">Thêm danh mục</button>
    </div>

    <section class="panel">
      <table>
        <thead>
          <tr><th>Tên</th><th>Mô tả</th><th>Trạng thái</th><th v-if="isAdmin"></th></tr>
        </thead>
        <tbody>
          <tr v-for="category in categories" :key="category.id">
            <td><b>{{ category.name }}</b></td>
            <td>{{ category.description }}</td>
            <td><span class="pill" :class="category.status">{{ category.status === 'active' ? 'Đang bán' : 'Đã đóng' }}</span></td>
            <td v-if="isAdmin">
              <button @click="openForm(category)">Sửa</button>
              <button v-if="category.status === 'active'" class="danger" @click="remove(category.id)">Đóng</button>
              <button v-else @click="activate(category.id)">Mở lại</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="!categories.length" class="muted">Chưa có danh mục nào.</p>
    </section>

    <Modal :open="show" title="Danh mục" @close="show = false">
      <form class="form" @submit.prevent="save">
        <label>Tên danh mục<input v-model="form.name" required /></label>
        <label>Mô tả<textarea v-model="form.description" /></label>
        <label>Trạng thái
          <select v-model="form.status">
            <option value="active">Đang bán</option>
            <option value="inactive">Đã đóng</option>
          </select>
        </label>
        <small class="error" v-if="error">{{ error }}</small>
        <small class="success" v-if="message">{{ message }}</small>
        <button class="primary" :disabled="saving">{{ saving ? 'Đang lưu...' : 'Lưu' }}</button>
      </form>
    </Modal>
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppLayout from '../components/AppLayout.vue'
import Modal from '../components/Modal.vue'
import { useAuthStore } from '../stores/auth'
import type { Category } from '../../types/api'

const auth = useAuthStore()
const isAdmin = computed(() => auth.user?.role === 'admin')
const categories = ref<Category[]>([])
const show = ref(false)
const saving = ref(false)
const editing = ref<number | null>(null)
const form = ref<{ name: string; description: string; status: Category['status'] }>({ name: '', description: '', status: 'active' })
const error = ref('')
const message = ref('')

async function load() {
  categories.value = await window.api.categories.list({ includeInactive: true })
}

function openForm(category?: Category) {
  error.value = ''
  message.value = ''
  editing.value = category?.id ?? null
  form.value = category ? { name: category.name, description: category.description ?? '', status: category.status } : { name: '', description: '', status: 'active' }
  show.value = true
}

async function save() {
  try {
    saving.value = true
    error.value = ''
    message.value = ''
    const payload = {
      name: form.value.name.trim(),
      description: form.value.description ?? '',
      status: form.value.status
    }
    if (editing.value) {
      await window.api.categories.update(editing.value, payload)
      message.value = 'Đã cập nhật danh mục'
    } else {
      await window.api.categories.create(payload)
      message.value = 'Đã thêm danh mục mới'
    }
    await load()
    show.value = false
  } catch (err: any) {
    error.value = err.message || 'Không lưu được danh mục'
  } finally {
    saving.value = false
  }
}

async function remove(id: number) {
  if (confirm('Đóng danh mục này? Các món thuộc danh mục sẽ không còn bán ở POS.')) {
    await window.api.categories.remove(id)
    await load()
  }
}

async function activate(id: number) {
  await window.api.categories.activate(id)
  await load()
}

onMounted(load)
</script>
