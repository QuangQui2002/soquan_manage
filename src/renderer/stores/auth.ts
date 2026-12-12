import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { User } from '../../types/api'

// Phiên đăng nhập nằm ở main process, store này chỉ giữ bản sao để hiển thị.
export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)

  async function refresh() {
    user.value = window.api?.auth ? await window.api.auth.current() : null
  }

  async function login(username: string, password: string) {
    if (!window.api?.auth) {
      throw new Error('Vui lòng chạy ứng dụng bằng Electron: npm run dev. Không đăng nhập trực tiếp trên trình duyệt Vite.')
    }
    user.value = await window.api.auth.login(username, password)
  }

  async function changePassword(password: string) {
    user.value = await window.api.auth.changePassword(password)
  }

  async function logout() {
    await window.api.auth.logout()
    user.value = null
  }

  return { user, refresh, login, changePassword, logout }
})
