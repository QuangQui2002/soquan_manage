<template>
  <Teleport to="body">
    <div v-if="open" class="modal-backdrop" @mousedown.self="emit('close')">
      <div ref="modalRef" class="modal" role="dialog" aria-modal="true" :aria-label="title" @mousedown.stop @click.stop>
        <header>
          <h3>{{ title }}</h3>
          <button type="button" class="modal-close" aria-label="Đóng" @click="emit('close')">×</button>
        </header>
        <slot />
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'

const props = defineProps<{ open: boolean; title: string }>()
const emit = defineEmits<{ close: [] }>()
const modalRef = ref<HTMLElement | null>(null)

watch(() => props.open, async isOpen => {
  if (!isOpen) return
  await nextTick()
  const firstField = modalRef.value?.querySelector<HTMLElement>('input:not([disabled]), select:not([disabled]), textarea:not([disabled])')
  firstField?.focus()
})
</script>
