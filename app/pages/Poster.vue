<script setup lang="ts">
import { tr } from './locale'
import { ref, watch, onMounted } from 'vue'
import { render } from './poster.ts'
import type { Shop } from './library.ts'
import type { PublicDraft } from '../modules/sea/marketing'
const props = defineProps<{
  draft: PublicDraft
  styleId: number
  shop: Shop
  images: string[]
  width?: number
}>()
const output = ref<HTMLCanvasElement>()
const ready = ref(false),
  fail = ref(false)
let generation = 0
async function paint() {
  const current = ++generation
  ready.value = false
  fail.value = false
  const temp = document.createElement('canvas')
  try {
    await render(temp, props.draft, props.styleId, props.shop, props.images, props.width)
    if (current !== generation || !output.value) return
    const c = output.value
    c.width = temp.width
    c.height = temp.height
    c.getContext('2d')!.drawImage(temp, 0, 0)
    ready.value = true
  } catch {
    if (current === generation) fail.value = true
  }
}
onMounted(paint)
watch(props, paint, { deep: true })
defineExpose({ output, ready })
</script>
<template>
  <canvas
    ref="output"
    :data-ready="ready"
    class="poster-sheet"
    :aria-label="tr(draft.title + '海报')"
  ></canvas>
  <button v-if="fail" @click="paint" class="text">{{ tr('海报载入失败，点此重试') }}</button>
</template>
