<template>
  <div class="modal-backdrop" v-if="open"><div class="modal"><header><h3>{{ title }}</h3><button @click="$emit('close')">×</button></header><slot/></div></div>
</template>
<script setup lang="ts">defineProps<{ open:boolean; title:string }>(); defineEmits(['close'])</script>
