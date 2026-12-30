<script setup lang="ts">
import { tr } from '../app/pages/locale'
import { asset, demo } from '../app/pages/runtime'
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { MousePointerClick } from 'lucide-vue-next'
import { artDirection, samplePhoto } from '../app/pages/editorial'
import { render, load } from '../app/pages/poster'
import { sampleCopy } from './ai/sampleCopy'
import { examples } from './ai/retail'
const props = defineProps<{ busy: boolean }>()
const emit = defineEmits<{ demo: [number] }>()
const slides = [6, 7, 8].map((index) => ({
  index,
  name: examples[index],
  photo: asset('/demo-' + index + '.jpg'),
}))
const slug = new URLSearchParams(location.search).get('item') || ''
const initial = ['tulips', 'croissant', 'handbag'].indexOf(slug)
const active = ref(Math.max(0, initial))
const gallery = ref<HTMLElement>()
const loaded = ref([false, false, false])
const delta = (i: number) => (i - active.value + 3) % 3
const step = (n: number) => {
  active.value = (active.value + n + 3) % 3
}
let start: { x: number; y: number } | undefined
let swiped = 0
function begin(e: TouchEvent) {
  const t = e.touches[0]
  start = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : undefined
}
function finish(e: TouchEvent) {
  if (!start) return
  const t = e.changedTouches[0]
  const dx = t.clientX - start.x
  if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(t.clientY - start.y) * 1.35) {
    step(dx > 0 ? -1 : 1)
    swiped = Date.now()
  }
  start = undefined
}
function choose(i: number) {
  if (props.busy || Date.now() - swiped < 250) return
  if (i === active.value) emit('demo', slides[i].index)
  else active.value = i
}
function tryActive() {
  if (!props.busy) emit('demo', slides[active.value].index)
}
defineExpose({ tryActive })
let disposed = false
onBeforeUnmount(() => {
  disposed = true
})
onMounted(() => {
  const canvases = gallery.value!.querySelectorAll('canvas')
  slides.forEach(({ name, photo }, i) => {
    const draft = {
      title: tr(name),
      subtitle: sampleCopy(name, 0, 0).lead,
      items: [],
      amount: 0,
      pack: '',
      delivery: '',
      moments: '',
      group: '',
      photoCard: { edition: 9, spec: '', example: true, ai: false },
    }
    load(photo)
      .then((img) =>
        render(
          canvases[i],
          draft,
          artDirection(name, samplePhoto(img)),
          { name: '', contact: '', watermark: false, qr: '' },
          [photo],
          660,
        ),
      )
      .then(() => {
        if (!disposed) loaded.value[i] = true
      })
      .catch(() => {}) // The actual photo and label remain available if canvas decoding fails.
  })
})
</script>
<template>
  <section
    class="folio"
    :aria-label="tr('海报示例')"
    :aria-roledescription="tr('轮播')"
    @keydown.left.prevent="step(-1)"
    @keydown.right.prevent="step(1)"
  >
    <div
      class="covers"
      ref="gallery"
      @touchstart.passive="begin"
      @touchend.passive="finish"
      @touchcancel="start = undefined"
    >
      <button
        v-for="(s, i) in slides"
        :key="s.name"
        class="ai-demo"
        :class="['front', 'right', 'left'][delta(i)]"
        :disabled="busy"
        :aria-label="tr((i === active ? '体验' : '预览') + s.name + '海报')"
        @click="choose(i)"
      >
        <img :src="s.photo" alt="" draggable="false" />
        <canvas v-show="loaded[i]" aria-hidden="true" />
        <span :class="{ concealed: loaded[i] }">{{ tr(s.name) }}</span>
      </button>
    </div>
    <div class="folio-index">
      <button
        v-for="(s, i) in slides"
        :key="i"
        :aria-label="tr('展示' + s.name)"
        :aria-pressed="i === active"
        @click="active = i"
      >
        <i />
      </button>
    </div>
    <button class="sample-link" :disabled="busy" @click="tryActive">
      <MousePointerClick />{{ tr('用这张图试做') }}
    </button>
  </section>
</template>
