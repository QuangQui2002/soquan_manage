<template>
  <div class="qr-box">
    <img v-if="src" :src="src" alt="QR thanh toán" />
  </div>
</template>
<script setup lang="ts">
import { ref, watch } from 'vue'
import QRCode from 'qrcode'
const props = defineProps<{ value: string }>()
const src = ref('')
watch(() => props.value, async value => {
  src.value = value ? await QRCode.toDataURL(value, { width: 440, margin: 2, errorCorrectionLevel: 'M' }) : ''
}, { immediate: true })
</script>
