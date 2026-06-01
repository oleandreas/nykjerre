<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{ value: number; max?: number; color?: string; editable?: boolean }>()
const emit = defineEmits<{ (e: 'update:value', v: number): void }>()

const hover = ref(0)

function klikk(n: number) {
  if (props.editable) emit('update:value', n)
}
</script>

<template>
  <span class="rating" :class="{ editbar: editable }">
    <span class="stars" @mouseleave="hover = 0">
      <span
        v-for="n in max ?? 10"
        :key="n"
        :class="n <= (editable && hover ? hover : value) ? 'star-on' : 'star-off'"
        :style="n <= (editable && hover ? hover : value) && color ? { color } : undefined"
        :title="editable ? n + '/' + (max ?? 10) : undefined"
        @click="klikk(n)"
        @mouseenter="editable ? (hover = n) : null"
        >★</span
      >
    </span>
    <span class="rating-num">{{ value }}/{{ max ?? 10 }}</span>
  </span>
</template>
