<script setup lang="ts">
import { tr, english, localize, switchLanguage } from '../app/pages/locale'
import { asset, demo } from '../app/pages/runtime'
import { ref, watch, onMounted, onUnmounted } from 'vue'
import {
  History,
  Menu,
  ArrowLeft,
  Store,
  Package,
  Gift,
  Share2,
  Calculator,
  X,
  Settings2,
} from 'lucide-vue-next'
import Feedback from './Feedback.vue'
const props = defineProps<{ page: string }>()
const emit = defineEmits<{ go: [string]; invite: [] }>()
const open = ref(false)
const items = [
  ['shop', '我的店铺', Store],
  ['goods', '我的商品', Package],
  ['studio', '礼盒配货', Gift],
  ['quote', '智能报价', Calculator],
] as const
const close = () => {
  open.value = false
}
const escape = (e: KeyboardEvent) => {
  if (e.key === 'Escape') close()
}
watch(() => props.page, close)
onMounted(() => window.addEventListener('keydown', escape))
onUnmounted(() => window.removeEventListener('keydown', escape))
function choose(key?: string) {
  close()
  if (key) emit('go', key)
  else emit('invite')
}
</script>
<template>
  <header
    class="sea-nav"
    @focusout="
      $event.relatedTarget &&
      !($event.currentTarget as HTMLElement).contains($event.relatedTarget as Node) &&
      close()
    "
  >
    <button v-if="page === 'home'" class="sea-brand" @click="emit('go', 'home')">
      <img :src="asset('/light.webp')" alt="" />{{ tr('呈光') }}<span>AI</span>
    </button>
    <button v-else class="sea-back" @click="emit('go', 'home')"><ArrowLeft />{{ tr('返回创作') }}</button>
    <span class="grow"></span>
    <a
      v-if="demo"
      class="demo-home"
      :href="english ? '../?lang=en' : '../'"
      :aria-label="localize('返回官网', 'Back to website')"
      >{{ localize('官网', 'Site') }}</a
    >
    <button
      class="sea-lang"
      id="lang"
      @click="switchLanguage"
      :aria-label="localize('Switch to English', '切换为中文')"
    >
      {{ localize('EN', '中文') }}
    </button>
    <button
      v-if="page !== 'history'"
      class="sea-history"
      :aria-label="tr('历史作品')"
      @click="emit('go', 'history')"
    >
      <History /><span>{{ tr('历史作品') }}</span>
    </button>
    <button
      class="sea-more"
      :aria-label="tr('更多工具')"
      aria-controls="sea-tools"
      :aria-expanded="open"
      @click="open = !open"
    >
      <X v-if="open" /><Menu v-else />
    </button>
    <template v-if="open">
      <div class="sea-scrim" @click="close"></div>
      <nav id="sea-tools" :aria-label="tr('经营工具')">
        <button v-for="[key, title, Icon] in items" :key="key" @click="choose(key)">
          <component :is="Icon" />{{ tr(title) }}
        </button>
        <button @click="choose()"><Share2 />{{ tr('分享试用') }}</button>
        <details>
          <summary><Settings2 />{{ tr('试用与隐私') }}</summary>
          <Feedback step="settings" />
        </details>
      </nav>
    </template>
  </header>
</template>
