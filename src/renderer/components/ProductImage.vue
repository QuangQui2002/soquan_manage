<template>
  <div class="product-image" :class="{ large }">
    <img v-if="displaySrc" :src="displaySrc" alt="" />
    <span v-else>{{ emoji }}</span>
  </div>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
const props = defineProps<{ image?: string; large?: boolean }>()
const displaySrc = ref('')
const emoji = computed(() => props.image && !isImageLike(props.image) ? props.image : '☕')
function isImageLike(value?: string) { return Boolean(value && /^(file:|https?:|data:)/.test(value)) }
watch(() => props.image, async image => {
  displaySrc.value = ''
  if (!isImageLike(image)) return
  try {
    displaySrc.value = image!.startsWith('file://') ? await window.api.images.resolveProduct(image) : image!
  } catch {
    displaySrc.value = ''
  }
}, { immediate: true })
</script>
