<template>
  <AppLayout>
    <div class="page-head">
      <div><h1>Nhân viên</h1><p>Quản lý tài khoản staff, trạng thái và cấp lại mật khẩu.</p></div>
      <button class="primary" @click="openForm()">Thêm nhân viên</button>
    </div>

    <section class="panel table-panel">
      <table>
        <thead><tr><th>Tên</th><th>Tài khoản</th><th>Quyền</th><th>Trạng thái</th><th></th></tr></thead>
        <tbody>
          <tr v-for="user in users" :key="user.id">
            <td><b>{{ user.name }}</b></td>
            <td>{{ user.username }}</td>
            <td>{{ user.role === 'admin' ? 'Admin' : 'Staff' }}</td>
            <td><span class="pill" :class="user.status === 'inactive' ? 'inactive' : 'active'">{{ user.status === 'inactive' ? 'Đã khóa' : 'Đang hoạt động' }}</span></td>
            <td class="table-actions">
              <button v-if="user.role !== 'admin'" type="button" @click="openForm(user)">Sửa</button>
              <button type="button" @click="openReset(user)">Reset mật khẩu</button>
              <button v-if="user.role !== 'admin'" type="button" :class="user.status === 'inactive' ? '' : 'danger'" @click="toggleStatus(user)">{{ user.status === 'inactive' ? 'Mở khóa' : 'Khóa' }}</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="!users.length" class="muted">Chưa có nhân viên nào.</p>
    </section>

    <Modal :open="showForm" :title="editing ? 'Sửa nhân viên' : 'Thêm nhân viên'" @close="showForm = false">
      <form class="form" @submit.prevent="save">
        <label>Tên nhân viên<input v-model="form.name" required /></label>
        <label>Tên đăng nhập<input v-model="form.username" required /></label>
        <label v-if="!editing">Mật khẩu<input v-model="form.password" type="password" required /></label>
        <label>Trạng thái<select v-model="form.status"><option value="active">Đang hoạt động</option><option value="inactive">Đã khóa</option></select></label>
        <small class="error" v-if="error">{{ error }}</small>
        <button class="primary" :disabled="saving">{{ saving ? 'Đang lưu...' : editing ? 'Cập nhật nhân viên' : 'Thêm nhân viên' }}</button>
      </form>
    </Modal>

    <Modal :open="showReset" title="Reset mật khẩu" @close="showReset = false">
      <form class="form" @submit.prevent="resetPassword">
        <p class="muted">Đặt mật khẩu mới cho <b>{{ resetUser?.name }}</b>.</p>
        <label>Mật khẩu mới<input v-model="newPassword" type="password" required /></label>
        <small class="error" v-if="error">{{ error }}</small>
        <button class="primary" :disabled="saving">Reset mật khẩu</button>
      </form>
    </Modal>
  </AppLayout>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import AppLayout from '../components/AppLayout.vue'
import Modal from '../components/Modal.vue'
import type { User } from '../../types/api'

const users = ref<User[]>([])
const showForm = ref(false)
const showReset = ref(false)
const editing = ref<number | null>(null)
const resetUser = ref<User | null>(null)
const saving = ref(false)
const error = ref('')
const newPassword = ref('')
const form = ref({ name: '', username: '', password: '', status: 'active' })

async function load() {
  users.value = await window.api.users.list()
}

function openForm(user?: User) {
  if (user?.role === 'admin') return
  error.value = ''
  editing.value = user?.id ?? null
  form.value = user
    ? { name: user.name, username: user.username, password: '', status: user.status || 'active' }
    : { name: '', username: '', password: '', status: 'active' }
  showForm.value = true
}

function userPayload() {
  return {
    name: String(form.value.name || '').trim(),
    username: String(form.value.username || '').trim(),
    password: String(form.value.password || ''),
    role: 'staff' as const,
    status: form.value.status === 'inactive' ? 'inactive' as const : 'active' as const
  }
}

async function save() {
  try {
    saving.value = true
    error.value = ''
    const payload = userPayload()
    if (editing.value) await window.api.users.update(editing.value, payload)
    else await window.api.users.create(payload)
    showForm.value = false
    await load()
  } catch (err: any) {
    error.value = err.message || 'Không lưu được nhân viên'
  } finally {
    saving.value = false
  }
}

function openReset(user: User) {
  error.value = ''
  resetUser.value = user
  newPassword.value = ''
  showReset.value = true
}

async function resetPassword() {
  if (!resetUser.value) return
  try {
    saving.value = true
    error.value = ''
    await window.api.users.resetPassword(resetUser.value.id, String(newPassword.value || ''))
    showReset.value = false
  } catch (err: any) {
    error.value = err.message || 'Không reset được mật khẩu'
  } finally {
    saving.value = false
  }
}

async function toggleStatus(user: User) {
  if (user.role === 'admin') return
  const isInactive = user.status === 'inactive'
  const message = isInactive
    ? `Mở khóa tài khoản ${user.name}?`
    : `Khóa tài khoản ${user.name}? Nhân viên này sẽ không đăng nhập được nữa.`
  if (!confirm(message)) return
  try {
    if (isInactive) await window.api.users.activate(user.id)
    else await window.api.users.remove(user.id)
    await load()
  } catch (err: any) {
    alert(err.message || 'Không cập nhật được trạng thái nhân viên')
  }
}

onMounted(load)
</script>
