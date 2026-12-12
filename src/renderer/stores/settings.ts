import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { applyTheme } from '../utils/theme'

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref<Record<string, string>>({})
  const loaded = ref(false)
  const storeName = computed(() => settings.value.store_name || 'Sổ Quán')
  const storeLogo = computed(() => settings.value.store_logo || '')
  const storeCover = computed(() => settings.value.store_cover || '')
  const setupCompleted = computed(() => settings.value.setup_completed === 'true')

  watch(() => settings.value.theme_color, color => applyTheme(color), { immediate: true })

  async function load() {
    settings.value = await window.api.settings.get()
    loaded.value = true
    return settings.value
  }

  async function update(data: Record<string, string | number>) {
    settings.value = await window.api.settings.update(data)
    loaded.value = true
    return settings.value
  }

  return { settings, loaded, storeName, storeLogo, storeCover, setupCompleted, load, update }
})
