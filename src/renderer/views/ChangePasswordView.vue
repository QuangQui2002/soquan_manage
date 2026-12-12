<template>
  <section class="login-page">
    <div class="setup-card">
      <div>
        <h1>Đổi mật khẩu</h1>
        <p>Tài khoản <b>{{ auth.user?.username }}</b> đang dùng mật khẩu mặc định. Hãy đặt mật khẩu mới để tiếp tục.</p>
      </div>
      <form class="form" @submit.prevent="save">
        <label>Mật khẩu mới<input v-model="password" type="password" required autofocus /></label>
        <label>Nhập lại mật khẩu mới<input v-model="confirmation" type="password" required /></label>
        <small class="error" v-if="error">{{ error }}</small>
        <button class="primary" :disabled="saving">{{ saving ? 'Đang lưu...' : 'Đổi mật khẩu' }}</button>
        <button type="button" @click="signOut">Đăng xuất</button>
      </form>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useSettingsStore } from '../stores/settings'

const router = useRouter()
const auth = useAuthStore()
const settings = useSettingsStore()
const password = ref('')
const confirmation = ref('')
const error = ref('')
const saving = ref(false)

async function save() {
  error.value = ''
  if (password.value !== confirmation.value) {
    error.value = 'Hai mật khẩu không khớp'
    return
  }
  saving.value = true
  try {
    await auth.changePassword(password.value)
    await settings.load()
    router.push('/')
  } catch (err: any) {
    error.value = err.message || 'Không đổi được mật khẩu'
  } finally {
    saving.value = false
  }
}

async function signOut() {
  await auth.logout()
  router.push('/login')
}
</script>
