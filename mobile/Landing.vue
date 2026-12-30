<script setup lang="ts">
import { demo } from '../app/pages/runtime'
import { tr, english, localize } from '../app/pages/locale'
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import { PencilLine, RefreshCw, Sparkles, Camera, Image as Picture } from 'lucide-vue-next'
import Showcase from './Showcase.vue'
import { examples } from './ai/retail'
import type { Product } from '../app/pages/library'
const props = defineProps<{ products: Product[]; busy: boolean }>()
const emit = defineEmits<{ file: [File, string]; demo: [number, string]; reuse: [Product, string] }>()
const prompt = ref(''),
  hint = ref(''),
  dragging = ref(false)
const expanded = ref(false)
const field = ref<HTMLTextAreaElement>()
function toggleBrief() {
  expanded.value = !expanded.value
  if (expanded.value) nextTick(() => field.value?.focus())
}
const show = ref<InstanceType<typeof Showcase>>()
const album = ref<HTMLInputElement>()
const chosen = ref('')
const main = computed(() => props.products.find((p) => p.id === chosen.value) || props.products[0])
function cycle() {
  const i = props.products.indexOf(main.value)
  chosen.value = props.products[(i + 1) % props.products.length].id
}
function select(el: HTMLInputElement) {
  const f = el.files?.[0]
  if (f && !props.busy) emit('file', f, prompt.value)
  el.value = ''
}
function drop(f?: File) {
  dragging.value = false
  if (props.busy) return
  if (f?.type.startsWith('image/')) emit('file', f, prompt.value)
  else hint.value = '请放入一张商品照片'
}
function paste(e: ClipboardEvent) {
  const f = e.clipboardData?.files[0]
  if (f?.type.startsWith('image/')) {
    e.preventDefault()
    drop(f)
  }
}
onMounted(() => window.addEventListener('paste', paste))
onUnmounted(() => window.removeEventListener('paste', paste))
function submit() {
  if (props.busy) return
  const text = prompt.value.trim()
  if (!text) {
    album.value?.click()
    return
  }
  const saved = props.products
    .filter((p) => text.includes(p.name))
    .sort((a, b) => b.name.length - a.name.length)
  const matches = examples
    .map((name, i) => (text.includes(name) || text.toLowerCase().includes(tr(name).toLowerCase()) ? i : -1))
    .filter((i) => i >= 0)
  if (matches.length > 1 || saved.length > 1) hint.value = '一次选一款商品，或从「我的商品」选中具体规格'
  else if (saved[0]) emit('reuse', saved[0], text)
  else if (matches.length) emit('demo', matches[0], text)
  else
    hint.value = localize(
      '给这款商品配张照片吧。也可以试试郁金香、可颂、手袋的示例图。',
      'Add a photo or try tulips, croissant or handbag.',
    )
}
</script>
<template>
  <div
    class="sea-stage"
    :class="{ dragging }"
    @dragover.prevent="dragging = true"
    @dragleave.self="dragging = false"
    @drop.prevent="drop($event.dataTransfer?.files[0])"
  >
    <div class="studio-intro">
      <h1>
        {{ tr('把商品照') }}<wbr /><span
          >{{ tr('变成海报')
          }}<svg aria-hidden="true" viewBox="0 0 258 20" preserveAspectRatio="none">
            <path d="M3 16Q110 -6 253 9Q154 4 29 18Z" fill="currentColor" /></svg
        ></span>
      </h1>
      <p>{{ tr('AI 自动排版，配好朋友圈文案') }}</p>
    </div>
    <Showcase :key="String(english)" ref="show" :busy="busy" @demo="(i) => emit('demo', i, prompt)" />
    <form class="sea-box" @submit.prevent="submit">
      <div class="photo-actions">
        <label
          ><Camera /><span>{{ tr('拍照创作') }}</span
          ><input
            type="file"
            :aria-label="tr('拍照做海报')"
            accept="image/*"
            capture="environment"
            :disabled="busy"
            @change="select($event.target as HTMLInputElement)"
        /></label>
        <label
          ><Picture /><span class="album-name">{{ tr('从相册选') }}</span
          ><span class="upload-name">{{ tr('上传商品照') }}</span
          ><input
            type="file"
            ref="album"
            :aria-label="tr('从相册选')"
            accept="image/*"
            :disabled="busy"
            @change="select($event.target as HTMLInputElement)"
        /></label>
        <button type="button" class="try-once" @click="show?.tryActive()" :disabled="busy">
          <Sparkles />{{ tr('试做示例') }}
        </button>
      </div>
      <div class="brief-line">
        <button type="button" :aria-expanded="expanded" aria-controls="brief" @click="toggleBrief">
          <PencilLine />{{ tr(expanded ? '收起要求' : prompt ? '已添加要求' : '补充创作要求') }}
        </button>
        <span>{{ tr('支持拖入或粘贴图片') }}</span>
      </div>
      <div v-show="expanded" id="brief">
        <textarea
          ref="field"
          :aria-label="tr('推广需求')"
          v-model="prompt"
          @input="hint = ''"
          rows="2"
          maxlength="100"
          @keydown.enter="
            !$event.isComposing &&
            $event.keyCode !== 229 &&
            !$event.shiftKey &&
            ($event.preventDefault(), submit())
          "
          @keydown.esc="toggleBrief"
          :placeholder="tr('例如「郁金香，日常分享」或「手袋，送礼」')"
        ></textarea>
        <button type="submit" :disabled="busy">
          <Sparkles />{{ tr(prompt.trim() ? '生成海报和文案' : '选择商品照') }}
        </button>
      </div>
      <p role="status" v-if="hint" class="sea-hint">{{ tr(hint) }}</p>
      <small v-if="demo" class="demo-note">{{
        localize(
          '演示模式 · 模拟识别和文案，照片与数据仅留在此浏览器',
          'Demo · Simulated AI. Photos and data stay in this browser.',
        )
      }}</small>
      <slot />
      <div v-if="main" class="sea-daily">
        <button type="button" class="daily-make" :disabled="busy" @click="emit('reuse', main, prompt)">
          <img :src="main.image" alt="" /><span>{{ main.name }}</span
          ><Sparkles />{{ tr('生成今日推广') }}
        </button>
        <button type="button" v-if="products.length > 1" @click="cycle">
          <RefreshCw />{{ tr('换一款') }}
        </button>
      </div>
    </form>
    <div v-if="dragging" class="drop-curtain">{{ tr('松开图片，开始创作') }}</div>
  </div>
</template>
