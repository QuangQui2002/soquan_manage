import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { User } from '../../types/api'

const authStorageKey = 'soquan:user'
const legacyAuthStorageKey = 'beanlogix:user'

function readSavedUser() {
  const saved = localStorage.getItem(authStorageKey) || localStorage.getItem(legacyAuthStorageKey)
  if (saved && !localStorage.getItem(authStorageKey)) {
    localStorage.setItem(authStorageKey, saved)
    localStorage.removeItem(legacyAuthStorageKey)
  }
  return saved
}

export const useAuthStore = defineStore('auth', () => {
  const saved = readSavedUser()
  const user = ref<User | null>(saved ? JSON.parse(saved) : null)

  async function login(username: string, password: string) {
    if (!window.api?.auth) {
      throw new Error('Vui lòng chạy ứng dụng bằng Electron: npm run dev. Không đăng nhập trực tiếp trên trình duyệt Vite.')
    }
    user.value = await window.api.auth.login(username, password)
    localStorage.setItem(authStorageKey, JSON.stringify(user.value))
  }

  function logout() {
    user.value = null
    localStorage.removeItem(authStorageKey)
    localStorage.removeItem(legacyAuthStorageKey)
  }

  return { user, login, logout }
})
