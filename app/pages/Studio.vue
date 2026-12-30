<script setup lang="ts">
import { mobile, tabStore } from './platform.ts'
import { inject, type Component, computed, ref, onMounted, watch, nextTick } from 'vue'
import {
  Sparkles,
  Star,
  ArrowRight,
  ArrowUpRight,
  Plus,
  Check,
  Clipboard,
  Copy,
  Store,
  Package,
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Images,
  Trash2,
  Download,
  Pencil,
  Save,
  LoaderCircle,
  RefreshCw,
  MessageCircle,
  Search,
  SlidersHorizontal,
  ShieldCheck,
  X,
  Tag,
  Gift,
  Camera,
  ShoppingBag,
  ReceiptText,
  History,
  FileText,
  BookOpen,
  Palette,
  ArrowLeft,
  Send,
  MapPin,
  ClipboardPenLine,
} from 'lucide-vue-next'
import type { State } from '../modules/sea/agent'
import { seed, yuan, type Plan, type Query, type Settings, type Lot } from '../modules/sea/core.ts'
import { publish, type PublicDraft } from '../modules/sea/marketing.ts'
import {
  photo,
  read,
  write,
  clear,
  reviseLibrary,
  type Product,
  type Shop,
  type LibraryData,
  type Work,
  type PhotoMap,
  type Option,
} from './library.ts'
import { source, templates, catalog, gift } from './poster.ts'
import Poster from './Poster.vue'
const p = defineProps<{
  page: string
  s: State
  request: (action: string, body?: Record<string, unknown>) => Promise<any>
  online: boolean
  busy: boolean
  error: string
  mode: string
  provider: string
  version: number
}>()
const emit = defineEmits<{
  go: [page: string]
  edit: [index: number]
  modal: [name: string]
  toast: [msg: string]
  offline: []
  settings: []
  clear: []
}>()
const account = inject<Component | null>('merchantAccount', null)
const syncing = ref(false),
  archivedWork = ref<Work>()
function loadedLibrary(data: LibraryData) {
  shop.value = data.shop
  profile.value = { ...data.shop }
  products.value = data.products
  works.value = data.works
}
const maker = inject<Component | null>('photoMaker', null)
const camera = ref<{ restore: (w: Work) => void; remake: (w: Work) => void; reset: () => void }>()
const products = ref<Product[]>([])
const historyQuery = ref(''),
  justStars = ref(false)
const visibleWorks = computed(() =>
  p.page === 'home'
    ? works.value.slice(0, 4)
    : works.value.filter(
        (w) =>
          (!justStars.value || w.starred) &&
          [w.draft.title, w.draft.moments, w.capture?.spec].join(' ').includes(historyQuery.value.trim()),
      ),
)
async function updateLibrary(change: Parameters<typeof reviseLibrary>[0]) {
  const data = await reviseLibrary(change)
  products.value = data.products
  works.value = data.works
}
async function toggleStar(id: string) {
  try {
    await updateLibrary((data) => {
      const item = data.works.find((w) => w.id === id)
      if (item) item.starred = !item.starred
    })
  } catch {
    toast('收藏未保存，请检查本机存储空间')
  }
}
watch(
  () => p.page,
  () => {
    historyQuery.value = ''
    justStars.value = false
  },
)
const toast = (s: string) => emit('toast', s)
const go = (s: string) => emit('go', s)
const initial: Shop = { name: '', contact: '', qr: '', watermark: false }
const shop = ref<Shop>({ ...initial }),
  profile = ref<Shop>({ ...initial }),
  photos = ref<PhotoMap>({}),
  works = ref<Work[]>([])
const studioCanvas = ref<InstanceType<typeof Poster>>(),
  prompt = ref(''),
  selected = ref<string[]>([]),
  selecting = ref(false),
  search = ref(''),
  editShop = ref(false)
const choices = ref<Option[]>([]),
  design = ref(0),
  pick = ref(0),
  reason = ref(''),
  copyTab = ref<'moments' | 'group'>('moments'),
  count = ref(1),
  price = ref(299),
  sourceText = ref(''),
  generator = ref(''),
  pending = ref(false),
  expanded = ref(false),
  dirty = ref(false)
const customImage = ref(''),
  confirm = ref(''),
  full = ref(''),
  lastSaved = ref('')
const offset = ref(0),
  all = ref(false)
const cards = computed(() => Array.from({ length: all.value ? 6 : 4 }, (_, i) => (offset.value + i) % 6))
const current = computed(() => choices.value[pick.value])
const draft = computed(() => current.value?.draft)
const filtered = computed(() =>
  p.s.lots.filter((l) => [l.name, l.id, l.alias].join(' ').includes(search.value.trim())),
)
const examples = [
  ['中秋团圆礼', '中秋回家，一起做顿团圆饭。', 299, '干贝', '中秋送礼，要有干贝，299元一盒'],
  ['淡干瑶柱', '一勺鲜香，慢慢煨出家的味道。', 99, '干贝', '干贝单品推广，售价99元'],
  ['山海珍礼', '山海之间，礼遇相逢。', 399, '花胶', '送礼套餐，花胶与鱿鱼干，399元'],
  ['周末鲜报', '一起给周末餐桌加个菜。', 168, '鱿鱼干', '周末促销，鱿鱼干单品168元，活泼一点'],
  ['一席家宴', '把团圆和牵挂，都装进这一盒。', 199, '海带干', '家宴套餐，海带干和干贝，199元'],
  ['渔港手记', '风从海上来，捎一口家常鲜味。', 129, '紫菜', '紫菜单品推广，每盒129元'],
] as const
const demos: PublicDraft[] = examples.map(([title, subtitle, n, item], i) => ({
  title,
  subtitle,
  amount: n * 100,
  group: '',
  moments: '',
  items:
    i === 0
      ? [
          { name: '干贝', g: 100 },
          { name: '鱿鱼干', g: 150 },
          { name: '海带干', g: 100 },
          { name: '花胶', g: 75 },
        ]
      : [{ name: item, g: i === 5 ? 50 : 100 }],
  delivery: '含运费',
  pack: '手提礼盒',
}))
const sampleShop: Shop = { name: '呈光', contact: '欢迎私信', watermark: false, qr: '' }
const presets = [
  ['中秋送礼', '中秋送礼，干贝礼盒 299 元一盒，帮我做张朋友圈海报'],
  ['周末促销', '周末促销，配一盒 169 元的礼盒，活泼一点'],
  ['单品推广', '做一张干贝单品海报，每盒 99 元，适合发朋友圈'],
]
const defaultText = computed(() =>
  p.s.synthetic && !selected.value.length ? presets[0][1] : '中秋送礼，每盒 299 元，生成一套朋友圈推广素材',
)
const featured = computed(
  () =>
    p.s.lots
      .filter((l) => l.stock >= l.step * p.s.c.moq)
      .slice()
      .sort((a, b) => Math.floor(b.stock / b.step) - Math.floor(a.stock / a.step))[0],
)
const capacity = computed(() =>
  Math.min(
    ...(current.value?.lines || []).map((l) =>
      Math.floor((p.s.lots.find((x) => x.id === l.id)?.stock || 0) / l.g),
    ),
  ),
)
const suggestion = computed(() =>
  count.value > 1
    ? '先在群里收集盒数，按本次核算的数量确认运费后再收款。'
    : draft.value?.items.length === 1
      ? '发朋友圈时配一张商品近照，邀请顾客私信确认规格。'
      : '先发礼盒海报，再把每样克数和交付方式发到群里，方便顾客核对。',
)

function key(l: { id: string; name: string }) {
  return l.id + '-' + l.name
}
function sampleArt(i: number) {
  return i === 0 ? [gift] : i === 4 ? [source('海带干'), source('干贝')] : [source(examples[i][3])]
}
const art = computed(() => {
  if (customImage.value) return [customImage.value]
  if (!draft.value) return []
  const lines = current.value.lines
  const actual = lines.map((l) => photos.value[key(l)]).filter(Boolean)
  if (actual.length) return actual
  if (
    lines.length === 4 &&
    ['干贝', '鱿鱼干', '海带干', '花胶'].every((n) => lines.some((l) => l.name === n))
  )
    return [gift]
  return lines.map((l) => source(l.name)).filter(Boolean)
})
const illustration = computed(() => art.value.some((u) => u.startsWith('/studio/')))
const canUse = computed(
  () =>
    draft.value &&
    !dirty.value &&
    !reason.value &&
    !p.busy &&
    studioCanvas.value?.ready &&
    draft.value.title.trim(),
)
function selectLot(l: Lot) {
  const ids = selected.value
  if (ids.includes(l.id)) selected.value = ids.filter((id) => id !== l.id)
  else if (ids.length >= 6) toast('单张海报最多展示六种商品')
  else selected.value = [...ids, l.id]
}
function usePreset(i: number) {
  selected.value = []
  prompt.value = p.s.synthetic
    ? presets[i][1]
    : i === 0
      ? defaultText.value
      : i === 1
        ? presets[1][1]
        : (featured.value?.name || '') + '单品推广，每盒99元'
  design.value = [0, 3, 1][i]
}
const originalSelection = ref<string[]>([])
function openSelector() {
  originalSelection.value = [...selected.value]
  selecting.value = true
}
function cancelSelector() {
  selected.value = originalSelection.value
  selecting.value = false
}
watch(
  prompt,
  () => {
    if (draft.value) dirty.value = true
  },
  { flush: 'sync' },
)
function updateHeadline(field: 'title' | 'subtitle', e: Event) {
  const previous = draft.value[field],
    value = (e.target as HTMLInputElement).value
  for (const k of ['group', 'moments'] as const) {
    if (previous && draft.value[k].includes(previous))
      draft.value[k] = draft.value[k].replace(previous, () => value)
  }
  draft.value[field] = value
}
function single(l: Lot) {
  selected.value = [l.id]
  design.value = 1
  const c = p.s.c
  const floor =
    ((l.cost * l.step) / l.base + c.box + c.shipping) / Math.max(0.01, 1 - (c.fee + c.target) / 100)
  prompt.value = l.name + '单品推广，' + c.moq + '盒，每盒 ' + Math.ceil(floor / 100 / 10) * 10 + ' 元'
  go('studio')
  resetResult()
}
function resetResult() {
  choices.value = []
  pick.value = 0
  reason.value = ''
  dirty.value = false
  customImage.value = ''
  lastSaved.value = ''
  emit('clear')
}
function newIdea() {
  resetResult()
  prompt.value = ''
  selected.value = []
  design.value = 0
  go('studio')
}
function useTemplate(i: number) {
  design.value = i
  prompt.value = p.s.synthetic ? examples[i][4] : defaultText.value
  selected.value = []
  generate()
}
function toggleView() {
  all.value = !all.value
  offset.value = 0
}
async function generate(adjust = false) {
  if (p.busy) return
  if (
    adjust &&
    (!Number.isFinite(+price.value) || price.value <= 0 || !Number.isInteger(count.value) || count.value < 1)
  ) {
    toast('请输入有效单价和盒数')
    return
  }
  const text = prompt.value.trim() || defaultText.value
  const ids = [...selected.value]
  if (p.page !== 'studio') go('studio')
  prompt.value = text
  reason.value = ''
  pending.value = true
  dirty.value = true
  emit('clear')
  const reply = await p.request('campaign', {
    text,
    online: p.online,
    ids,
    sale: adjust ? Math.round(price.value * 100) : undefined,
    count: adjust ? count.value : undefined,
  })
  pending.value = false
  if (!reply) {
    choices.value = []
    return
  }
  if (!reply.options.length || reply.options[0].lines.length > 6) {
    choices.value = []
    reason.value = reply.reason || '一张海报最多六样，请减少商品数量'
    return
  }
  customImage.value = ''
  choices.value = reply.options
  pick.value = 0
  sourceText.value = text
  count.value = reply.brief.q.qty
  price.value = reply.brief.q.budget / 100
  generator.value = reply.generated ? p.mode : '离线规则'
  dirty.value = false
  lastSaved.value = ''
  copyTab.value = 'moments'
  await nextTick()
  if (matchMedia('(max-width:760px)').matches)
    document.querySelector('.sf-editor')?.scrollIntoView({ behavior: 'smooth' })
}
function useQuote(plan: Plan, q: Query, c: Settings) {
  if (plan.lines.length > 6) {
    toast('单张海报最多展示六样商品')
    return
  }
  const b = { theme: '今日', tone: '温暖', q, single: plan.lines.length === 1 }
  resetResult()
  selected.value = plan.lines.map((l) => l.id)
  prompt.value = sourceText.value =
    plan.lines.map((l) => l.name + l.g + '克').join('，') +
    '，每盒' +
    yuan(plan.calc.total / q.qty!) +
    '元，' +
    q.qty +
    '盒，' +
    (q.delivery || '含运')
  price.value = plan.calc.total / q.qty! / 100
  count.value = q.qty!
  generator.value = '已核报价'
  dirty.value = false
  choices.value = [
    {
      draft: publish(plan, b, c),
      calc: plan.calc,
      lines: plan.lines.map(({ name, id, g }) => ({ name, id, g })),
    },
  ]
}
defineExpose({ useQuote })
async function fileChange(e: Event, action: 'lot' | 'qr' | 'poster', l?: Lot) {
  const input = e.target as HTMLInputElement,
    f = input.files?.[0]
  input.value = ''
  if (!f) return
  try {
    const value = await photo(f, action === 'qr')
    if (action === 'qr') profile.value.qr = value
    if (action === 'poster') {
      customImage.value = value
      lastSaved.value = ''
    }
    if (action === 'lot' && l) {
      const next = { ...photos.value, [key(l)]: value }
      await write('photos', next)
      photos.value = next
      toast('商品图已保存到本机')
    }
  } catch (e) {
    toast(e instanceof Error ? e.message : '无法读取照片，请更换图片')
  }
}
async function removePhoto(l: Lot) {
  const next = { ...photos.value }
  delete next[key(l)]
  await write('photos', next)
  photos.value = next
}
async function saveShop() {
  try {
    const snapshot = { ...profile.value }
    await write('shop', snapshot)
    shop.value = snapshot
    editShop.value = false
    toast('店铺资料已保存')
  } catch {
    toast('本机存储空间不足，请清理后重试')
  }
}
async function copy() {
  if (!canUse.value) return
  try {
    await navigator.clipboard.writeText(draft.value[copyTab.value])
    toast('已复制' + (copyTab.value === 'group' ? '微信群' : '朋友圈') + '文案')
  } catch {
    const field = document.querySelector<HTMLTextAreaElement>('.sf-copy')
    field?.focus()
    field?.select()
    toast('已选中文案，请长按复制')
  }
}
async function save() {
  const c = studioCanvas.value?.output
  if (!canUse.value || !c) return
  const thumb = document.createElement('canvas')
  thumb.width = 300
  thumb.height = 400
  thumb.getContext('2d')!.drawImage(c, 0, 0, 300, 400)
  const id = crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
  const item: Work = {
    id,
    date: new Date().toISOString(),
    draft: { ...draft.value },
    design: design.value,
    thumb: thumb.toDataURL('image/jpeg', 0.85),
    prompt: sourceText.value,
    ids: current.value.lines.map((l) => l.id),
    count: count.value,
    image: customImage.value,
    ...(mobile ? { print: c.toDataURL('image/jpeg', 0.93), shopSnapshot: { ...shop.value } } : {}),
    photoKeys: current.value.lines.map(key),
  }
  const previous = lastSaved.value
  try {
    const saved = JSON.parse(JSON.stringify(item))
    await updateLibrary((data) => {
      data.works = [saved, ...data.works.filter((w) => w.id !== previous || w.design !== item.design)]
    })
    lastSaved.value = id
    if (!full.value) toast('作品已保存到「我的店铺」')
  } catch {
    toast('无法保存作品，请长按海报存图')
  }
}
async function download() {
  const c = studioCanvas.value?.output
  if (!c || !canUse.value) return
  if (mobile) {
    enlarge()
    if (!full.value) return
    await save()
    return
  }
  const a = document.createElement('a')
  a.download = draft.value.title + '-呈光.png'
  const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/png'))
  if (!blob) {
    toast('导出失败，请重试')
    return
  }
  a.href = URL.createObjectURL(blob)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  await save()
}
function toPricing() {
  expanded.value = true
  nextTick(() => document.querySelector('.sf-price')?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
}
function toCopy() {
  nextTick(() => document.querySelector('.sf-copy')?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
}
function enlarge() {
  if (!canUse.value) return
  try {
    const url = studioCanvas.value!.output!.toDataURL('image/png')
    if (url.length < 100) throw Error()
    full.value = url
  } catch {
    toast('图片生成失败，请关闭其他页面后重试')
  }
}
async function reopen(w: Work) {
  if (w.archived) {
    archivedWork.value = w
    return
  }
  if (w.capture && camera.value) {
    camera.value.restore(w)
    return
  }
  resetResult()
  go('studio')
  design.value = w.design
  selected.value = [...w.ids]
  prompt.value = w.prompt
  price.value = w.draft.amount / 100
  count.value = w.count
  if (w.photoKeys.some((k) => !p.s.lots.some((l) => key(l) === k))) {
    reason.value = '旧批次已变更，请重新选择商品'
    selected.value = []
    return
  }
  await generate(true)
  if (current.value) {
    const d = draft.value
    if (
      JSON.stringify(d.items) === JSON.stringify(w.draft.items) &&
      d.amount === w.draft.amount &&
      d.pack === w.draft.pack &&
      d.delivery === w.draft.delivery
    ) {
      current.value.draft = JSON.parse(JSON.stringify(w.draft))
      customImage.value = w.image
      generator.value = '历史作品'
      toast('已按现有库存重新核验')
    } else toast('商品或包装有变化，已重新生成文案')
  }
}
async function erase() {
  if (confirm.value === 'all') {
    try {
      await clear()
    } catch {
      toast('清除失败，请检查浏览器权限')
      return
    }
    if (mobile)
      try {
        localStorage.removeItem('sf-feedback-v8')
        localStorage.removeItem('sf-feedback-v8-qa')
        localStorage.removeItem('sf-feedback-v7')
        localStorage.removeItem('sf-feedback-v7-qa')
      } catch {}
    tabStore.removeItem('seaToken')
    tabStore.removeItem('raw')
    tabStore.removeItem('input')
    location.replace(location.pathname)
    location.reload()
    return
  }
  const removing = confirm.value
  try {
    await updateLibrary((data) => {
      data.works = data.works.filter((w) => w.id !== removing)
    })
  } catch {
    toast('删除未完成，请重试')
    return
  }
  confirm.value = ''
}
watch(
  () => p.version,
  () => {
    if (draft.value) dirty.value = true
  },
)
onMounted(async () => {
  try {
    const [a, b, c, d] = await Promise.all([read('shop'), read('photos'), read('works'), read('products')])
    if (a) shop.value = a
    profile.value = { ...shop.value }
    if (b) photos.value = b
    if (c) works.value = c
    if (d) products.value = d
  } catch {
    toast('本机存储不可用，当前只能临时试用')
  }
})
</script>
<template>
  <div class="sf" :class="{ 'sea-home': mobile && page === 'home' }">
    <component
      v-if="account"
      :is="account"
      :page="page"
      :editing="editShop || !!confirm"
      @loaded="loadedLibrary"
      @go="go"
      @status="(v: boolean) => (syncing = v)"
    />
    <component
      v-if="maker"
      :is="maker"
      ref="camera"
      :page="page"
      :shop="shop"
      :products="products"
      :works="works"
      :update-library="updateLibrary"
      @go="go"
      @toast="toast"
    />

    <template v-if="!mobile && page === 'home'">
      <div class="sf-hero">
        <div class="sf-hero-content">
          <div class="sf-supra">
            <i></i> 经营助手 <span>／</span>
            CHENGUANG STUDIO
          </div>
          <h1>今天，想推<wbr />什么好货<span>？</span></h1>
          <div class="sf-compose">
            <textarea
              v-model="prompt"
              rows="2"
              aria-label="推广需求"
              :placeholder="defaultText"
              @keydown.meta.enter="generate()"
              @keydown.ctrl.enter="generate()"
            ></textarea>
            <div class="sf-row">
              <button class="sf-add" @click="openSelector">
                <Plus />{{ selected.length ? '已选 ' + selected.length + ' 样' : '选择商品' }}
              </button>
              <div class="grow"></div>
              <button class="sf-btn" @click="generate()" :disabled="busy"><Sparkles />生成推广素材</button>
            </div>
          </div>
          <div class="sf-tips">
            <span>试试</span
            ><button v-for="([label], i) in presets" @click="usePreset(i)">
              {{ label }}<ArrowUpRight v-if="!mobile" />
            </button>
          </div>
        </div>
      </div>
      <div class="sf-shortcuts">
        <button class="sf-legacy" @click="newIdea()">
          <span class="sf-ico"><Images /></span>
          <div><b>做张海报</b><small>选商品，做好图和文案</small></div>
          <ChevronRight />
        </button>
        <button @click="go('quote')">
          <span class="sf-ico"><MessageCircle /></span>
          <div><b>客户询价</b><small>粘贴微信原话，生成报价</small></div>
          <ChevronRight />
        </button>
        <button @click="go('goods')">
          <span class="sf-ico"><Boxes /></span>
          <div><b>管理商品</b><small>保存商品，随时做新版</small></div>
          <ChevronRight />
        </button>
      </div>
      <div class="sf-heading">
        <h2>海报灵感</h2>
        <small>选择模板，直接生成</small><span class="grow"></span
        ><button @click="toggleView">{{ all ? '收起' : '全部模板' }}<ChevronRight /></button>
        <button
          v-if="!all && !mobile"
          class="sf-circle"
          aria-label="上一组模板"
          @click="offset = (offset + 5) % 6"
        >
          <ChevronLeft /></button
        ><button
          v-if="!all && !mobile"
          class="sf-circle"
          aria-label="下一组模板"
          @click="offset = (offset + 1) % 6"
        >
          <ChevronRight />
        </button>
      </div>
      <div class="sf-gallery">
        <button v-for="i in cards" :key="i" @click="useTemplate(i)" :aria-label="'使用' + templates[i]">
          <Poster :draft="demos[i]" :style-id="i" :shop="sampleShop" :images="sampleArt(i)" :width="600" />
          <div>
            <b>{{ templates[i] }}</b
            ><ArrowUpRight v-if="!mobile" />
          </div>
        </button>
      </div>
    </template>

    <template v-if="page === (mobile ? 'stock' : 'goods')">
      <div class="sf-heading">
        <h2>{{ mobile ? '报价库存' : '商品库' }}</h2>
        <small>{{ s.lots.length }} 个批次{{ s.synthetic ? ' · 合成样例' : '' }}</small>
        <div class="grow"></div>
        <button class="sf-plain" @click="emit('edit', 0)">管理批次</button
        ><button class="sf-btn" @click="emit('modal', '录入批次')"><Plus />录入商品</button>
      </div>
      <div class="sf-search">
        <Search /><input placeholder="搜索商品、别名或批号" v-model="search" /><button
          v-if="search"
          @click="search = ''"
        >
          <X />
        </button>
      </div>
      <div class="sf-goods">
        <article v-for="l in filtered" :key="l.id">
          <div
            class="sf-product-img"
            :style="photos[key(l)] ? { backgroundImage: 'url(' + photos[key(l)] + ')' } : {}"
          >
            <div
              v-if="!photos[key(l)] && source(l.name)"
              class="sf-catalog"
              :style="{
                backgroundPosition:
                  (+source(l.name).split('#')[1] % 2) * 100 +
                  '% ' +
                  Math.floor(+source(l.name).split('#')[1] / 2) * 50 +
                  '%',
              }"
            ></div>
            <Package v-if="!photos[key(l)] && !source(l.name)" />
            <span>{{ photos[key(l)] ? '本机照片' : source(l.name) ? '示意图' : '待上传' }}</span>
            <label
              ><Camera />{{ photos[key(l)] ? '换图' : '上传照片'
              }}<input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                @change="fileChange($event, 'lot', l)"
            /></label>
          </div>
          <div class="sf-pad">
            <div class="sf-row">
              <h3>{{ l.name }}</h3>
              <small>{{ l.id }}</small>
              <div class="grow"></div>
              <button @click="emit('edit', s.lots.indexOf(l))"><Pencil />编辑</button>
            </div>
            <p>
              {{ l.grade || '等级未填' }} · {{ l.fixed ? '整包' : '散装' }} {{ l.step }}g · 可售
              {{ l.stock }}g
            </p>
            <div class="sf-row">
              <small>进价 ¥{{ yuan(l.cost) }}/{{ l.unit }}</small>
              <div class="grow"></div>
              <button class="text" v-if="photos[key(l)]" @click="removePhoto(l)">移除照片</button
              ><button class="text" @click="single(l)" :disabled="l.stock < l.step">
                做推广<ArrowRight v-if="!mobile" />
              </button>
            </div>
          </div>
        </article>
      </div>
      <p v-if="!filtered.length" class="empty">暂无匹配商品，可录入新批次或调整搜索词。</p>
    </template>

    <template v-if="page === 'studio'">
      <div class="sf-heading">
        <h2>{{ mobile ? '礼盒配货' : 'AI 创作' }}</h2>
        <small>{{ mode }} · {{ s.synthetic ? '合成库存' : '本机库存' }}</small
        ><span class="grow"></span><button @click="newIdea"><Plus />新建推广</button
        ><button v-if="!mobile" @click="go('shop')"><History />历史作品</button>
      </div>

      <div class="sf-composer-panel" :class="{ compact: !!draft }">
        <textarea
          aria-label="创作需求"
          v-model="prompt"
          :placeholder="defaultText"
          rows="2"
          :disabled="busy"
          @input="dirty = true"
          @keydown.meta.enter="generate()"
        ></textarea>
        <div class="sf-row">
          <button class="sf-add" @click="openSelector">
            <Plus />{{ selected.length ? '选定 ' + selected.length + ' 样' : '选择商品' }}</button
          ><small v-if="!draft">未填时按 1 盒、¥299 试算</small>
          <div class="grow"></div>
          <button :disabled="busy" class="sf-btn" @click="generate()">
            <LoaderCircle v-if="busy" class="spin" /><Sparkles v-else />{{
              busy ? '生成中' : draft ? '重新生成' : '生成推广素材'
            }}
          </button>
        </div>
      </div>
      <div class="sf-warning" v-if="reason || error">
        <span>{{ reason || error }}</span
        ><button
          v-if="online && error"
          @click="
            () => {
              emit('offline')
              nextTick(() => generate())
            }
          "
        >
          离线重试</button
        ><button @click="emit('settings')">核价设置</button>
      </div>
      <div v-if="pending" class="sf-wait">
        <LoaderCircle class="spin" />
        <h3>{{ online ? '正在创作文案并核对批次…' : '正在试算可售组合…' }}</h3>
        <p>海报、朋友圈文案和群消息将一起生成</p>
      </div>
      <div v-else-if="draft && !reason" class="sf-editor">
        <div class="sf-preview">
          <button title="放大预览" @click="enlarge">
            <Poster ref="studioCanvas" :draft="draft" :style-id="design" :shop="shop" :images="art" />
          </button>
          <small
            >1200 × 1600 PNG · {{ illustration ? '含示意图' : art.length ? '本机照片' : '纯文字' }} ·
            点击放大</small
          >
          <div class="sf-row">
            <button class="sf-plain" :disabled="!canUse" @click="save">
              <Save />{{ mobile ? '存到店铺' : '保存作品' }}</button
            ><button class="sf-btn" :disabled="!canUse" @click="download">
              <Download />{{ mobile ? '保存到手机' : '下载高清海报' }}
            </button>
          </div>
        </div>
        <div class="phone-jump" v-if="mobile">
          <button @click="toCopy"><Copy />查看微信文案</button>
          <button @click="toPricing"><SlidersHorizontal />核价与改价</button>
        </div>
        <div class="sf-options">
          <div class="sf-row">
            <h3>海报设计</h3>
            <div class="grow"></div>
            <small>{{ generator }} · {{ templates[design] }}</small>
          </div>
          <div class="sf-styles">
            <button
              v-for="(t, i) in templates"
              :aria-label="t"
              :class="{ picked: design === i }"
              @click="design = i"
            >
              <Poster :draft="draft" :style-id="i" :shop="shop" :images="art" :width="180" /><span>{{
                t
              }}</span>
            </button>
          </div>
          <div class="sf-row">
            <input
              class="sf-titlefield"
              aria-label="海报标题"
              maxlength="12"
              :value="draft.title"
              @input="updateHeadline('title', $event)"
            />
            <label class="sf-plain"
              ><ImagePlus />上传封面<input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                @change="fileChange($event, 'poster')" /></label
            ><button v-if="customImage" @click="customImage = ''"><X /></button>
          </div>
          <input
            aria-label="海报副标题"
            maxlength="38"
            :value="draft.subtitle"
            @input="updateHeadline('subtitle', $event)"
          />
          <div class="sf-row sf-rule">
            <h3>商品与核价</h3>
            <button @click="expanded = !expanded" class="text">内部核算<ChevronDown /></button>
            <div class="grow"></div>
            <button @click="emit('settings')"><SlidersHorizontal />设置</button>
          </div>
          <div class="sf-plan">
            <button
              v-for="(o, i) in choices"
              :class="{ picked: i === pick }"
              @click="
                () => {
                  pick = i
                  copyTab = 'moments'
                }
              "
            >
              {{ i ? '利润优先' : '推荐组合' }} · {{ o.lines.length }} 样
            </button>
            <div class="grow"></div>
            <small>贡献率 {{ current.calc.margin.toFixed(1) }}%</small>
          </div>
          <p>{{ draft.items.map((l) => l.name + ' ' + l.g + 'g').join('　') }}</p>
          <div class="sf-strategy">
            <b>可配 {{ capacity }} 盒</b> · {{ suggestion }}
          </div>
          <div class="sf-math" v-if="expanded">
            整单收入 ¥{{ yuan(current.calc.total) }} · 原料 ¥{{ yuan(current.calc.goods) }} · 包装 ¥{{
              yuan(current.calc.box)
            }}
            · 运费 ¥{{ yuan(current.calc.shipping) }} · 佣金 ¥{{ yuan(current.calc.fee) }} · 贡献利润 ¥{{
              yuan(current.calc.profit)
            }}。试算不扣库存。
          </div>
          <div class="sf-row sf-price">
            <label
              >售价 ¥<input
                type="number"
                v-model.number="price"
                min="0.01"
                step=".01"
                @input="dirty = true" /></label
            ><label>盒数<input type="number" min="1" v-model.number="count" @input="dirty = true" /></label
            ><button class="sf-plain" :disabled="busy" @click="generate(true)">重新核价</button>
          </div>
          <div class="sf-warning" v-if="dirty">条件已变化，重新生成或核价后再导出。</div>
          <div class="sf-row sf-rule">
            <button
              v-for="k in ['moments', 'group'] as const"
              :class="{ chosenText: k === copyTab }"
              @click="copyTab = k"
            >
              {{ k === 'moments' ? '朋友圈文案' : '微信群话术' }}
            </button>
            <div class="grow"></div>
            <button class="text" @click="copy" :disabled="!canUse"><Copy />复制文案</button>
          </div>
          <textarea class="sf-copy" v-model="draft[copyTab]" rows="6" maxlength="1200"></textarea>
          <small>文案可编辑。分享前请核对照片、价格、联系方式及交付条件。</small>
        </div>
      </div>
      <component :is="mobile ? 'details' : 'div'" class="sea-adjust" v-else-if="!draft && !reason">
        <summary v-if="mobile">从礼盒模板开始</summary>
        <div v-else class="sf-heading">
          <h2>选择模板开始</h2>
          <small>示例价格与商品可改</small>
        </div>
        <div class="sf-gallery">
          <button v-for="(t, i) in templates" @click="useTemplate(i)">
            <Poster :draft="demos[i]" :style-id="i" :shop="sampleShop" :images="sampleArt(i)" :width="600" />
            <div>{{ t }}<ArrowUpRight v-if="!mobile" /></div>
          </button>
        </div>
      </component>
    </template>

    <template v-if="page === 'shop'">
      <div class="sf-heading">
        <h2>我的店铺</h2>
        <div class="grow"></div>
        <button @click="emit('settings')"><SlidersHorizontal />核价设置</button>
      </div>
      <div class="sf-profile">
        <div class="sf-row">
          <span class="sf-ico"><Store /></span>
          <div>
            <h3>{{ shop.name || '设置你的店铺' }}</h3>
            <small>{{ shop.contact || '在海报上展示店铺名称、联系方式和二维码' }}</small>
          </div>
          <div class="grow"></div>
          <button
            class="sf-plain"
            @click="
              () => {
                editShop = !editShop
                profile = { ...shop }
              }
            "
          >
            <Pencil />{{ editShop ? '取消' : '编辑资料' }}
          </button>
        </div>
        <form v-if="editShop" @submit.prevent="saveShop">
          <div class="pref" v-if="mobile">
            <b>常用朋友圈语气</b>
            <div class="ai-voices">
              <button
                type="button"
                v-for="(v, i) in ['日常分享', '送礼灵感', '好物推荐']"
                :aria-pressed="(profile.tone ?? 0) === i"
                :class="{ chosen: (profile.tone ?? 0) === i }"
                @click="profile.tone = i"
              >
                {{ v }}
              </button>
            </div>
            <small>店名和联系方式会随文案复制，二维码会印在海报上。仅填写可公开的资料。</small>
          </div>
          <label
            >店铺名<input
              type="text"
              v-model.trim="profile.name"
              maxlength="16"
              placeholder="例如 拾光小店"
          /></label>
          <label
            >公开联系方式<input
              type="text"
              v-model.trim="profile.contact"
              maxlength="26"
              placeholder="微信号或手机号"
          /></label>
          <label class="sf-plain"
            ><ImagePlus />上传联系二维码<input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              @change="fileChange($event, 'qr')"
          /></label>
          <button type="button" v-if="profile.qr" @click="profile.qr = ''">
            <img :src="profile.qr" width="54" />移除
          </button>
          <label class="sf-check"
            ><input type="checkbox" v-model="profile.watermark" />显示「{{
              mobile ? '呈光制作' : '呈光 AI 制作'
            }}」</label
          >
          <button type="submit" class="sf-btn">保存资料</button>
        </form>
      </div>
    </template>
    <template v-if="mobile ? page === 'history' : page === 'shop' || (page === 'home' && works.length)">
      <div class="sf-heading">
        <h2>{{ mobile ? '历史海报' : '最近作品' }}</h2>
        <small>{{ works.length }} 份 · {{ syncing ? '同步已开启' : '本机保存' }}</small>
        <div class="grow"></div>
        <button v-if="page === 'home'" @click="go('shop')">全部作品<ChevronRight /></button>
      </div>
      <div v-if="mobile && page === 'history' && works.length" class="history-tools">
        <div class="sf-search">
          <Search /><input
            aria-label="搜索历史海报"
            v-model="historyQuery"
            placeholder="搜商品、规格或文案"
          /><button aria-label="清空搜索" v-if="historyQuery" @click="historyQuery = ''"><X /></button>
        </div>
        <button :aria-pressed="justStars" @click="justStars = !justStars"><Star />只看收藏</button>
      </div>
      <p v-if="works.length && !visibleWorks.length" class="empty-hits">没有符合条件的海报</p>
      <div class="sf-gallery" :class="{ 'work-list': mobile }">
        <article v-for="w in visibleWorks" :key="w.id">
          <button @click="reopen(w)" :disabled="busy">
            <img :src="w.thumb" :alt="w.draft.title" loading="lazy" />
            <div>
              <b>{{ w.draft.title }}</b
              ><span
                >{{
                  w.archived ? '查看' : mobile && w.capture ? (w.capture.example ? '示例' : '查看') : '复用'
                }}<ArrowUpRight v-if="!mobile"
              /></span>
            </div>
          </button>
          <div class="sf-row">
            <small>{{ new Date(w.date).toLocaleDateString() }}</small>
            <button
              v-if="mobile"
              class="fav-work"
              :aria-pressed="!!w.starred"
              :aria-label="w.starred ? '取消收藏' : '收藏海报'"
              @click="toggleStar(w.id)"
            >
              <Star />
            </button>
            <div class="grow"></div>
            <button aria-label="删除作品" @click="confirm = w.id"><Trash2 /></button>
          </div>
          <button class="again" v-if="mobile && w.capture && !w.capture.example" @click="camera?.remake(w)">
            <RefreshCw />做个新版
          </button>
        </article>
      </div>
      <div v-if="!works.length" class="sf-wait">
        <Images />
        <h3>还没有保存过作品</h3>
        <button class="text" @click="mobile ? go('home') : newIdea()">
          开始创作<ArrowRight v-if="!mobile" />
        </button>
      </div>
    </template>
    <div v-if="page === 'shop'" class="sf-note">
      <span>{{
        syncing
          ? '清除前请确认已同步。清除本机数据不会删除云端资料。'
          : '当前仅保存在本机。清理前请先同步或另存重要海报。'
      }}</span
      ><button @click="confirm = 'all'">清除本机数据</button>
    </div>
    <div class="sf-today" v-if="featured && page === 'home' && !mobile">
      <span class="sf-ico"><Tag /></span>
      <div>
        <b>今日可推 · {{ featured.name }}</b>
        <p>
          按每份 {{ featured.step }}g，当前库存最多可分 {{ Math.floor(featured.stock / featured.step) }} 份。
        </p>
      </div>
      <div class="grow"></div>
      <button @click="single(featured)" class="text">做单品推广<ArrowRight v-if="!mobile" /></button>
    </div>
    <div class="sf-foot" v-if="!mobile">
      呈光 AI · {{ mobile && page === 'home' ? '拍照创作' : mode }}　{{
        s.synthetic ? '合成样例库存 · ' : ''
      }}仅生成草稿，不自动发送
    </div>
    <div v-if="archivedWork" class="back" @click.self="archivedWork = undefined">
      <section class="dialog restored-gift">
        <div class="sf-row">
          <h3>历史海报</h3>
          <div class="grow" />
          <button @click="archivedWork = undefined"><X />关闭</button>
        </div>
        <img :src="archivedWork.print || archivedWork.thumb" alt="礼盒历史海报" />
        <p>
          {{
            archivedWork.print ? '长按图片可保存。' : '旧版礼盒仅保存了预览图。'
          }}报价批次未同步，发布前请核对。
        </p>
        <textarea readonly rows="6" :value="archivedWork.draft.moments" aria-label="历史朋友圈文案" />
      </section>
    </div>
    <div class="back" v-if="selecting" @click.self="cancelSelector">
      <section class="dialog">
        <div class="head">
          <h2>选择推广商品</h2>
          <div class="grow"></div>
          <button @click="cancelSelector"><X /></button>
        </div>
        <p>只搭配选中的批次。不选时由系统搭配。</p>
        <button v-for="l in s.lots" class="sf-pick" :disabled="l.stock < l.step" @click="selectLot(l)">
          <div>
            <b>{{ l.name }}</b
            >　{{ l.id }} <small>{{ l.step }}g / 份</small>
          </div>
          <div class="grow"></div>
          可售 {{ l.stock }}g<Check :style="{ opacity: selected.includes(l.id) ? 1 : 0 }" />
        </button>
        <div class="sf-row">
          <button class="text" @click="selected = []">清空</button>
          <div class="grow"></div>
          <button
            class="sf-btn"
            @click="
              () => {
                selecting = false
                dirty = true
              }
            "
          >
            确定选择
          </button>
        </div>
      </section>
    </div>
    <div class="back" v-if="confirm" @click.self="confirm = ''">
      <section class="dialog">
        <h3>{{ confirm === 'all' ? '清除本机保存的商品、照片与作品？' : '删除这份作品？' }}</h3>
        <p>
          {{
            confirm === 'all'
              ? '尚未同步的资料无法找回，已同步的云端资料会保留。'
              : syncing
                ? '删除也会同步到其他设备，无法撤销。'
                : '此操作不可撤销。'
          }}
        </p>
        <div class="sf-row">
          <div class="grow"></div>
          <button class="sf-plain" @click="confirm = ''">取消</button
          ><button class="sf-btn" @click="erase">确认删除</button>
        </div>
      </section>
    </div>
    <div v-if="full" class="back sf-zoom" role="dialog" aria-label="保存海报" @click.self="full = ''">
      <strong v-if="mobile">长按下方海报，选择保存图片</strong>
      <img :src="full" alt="海报大图" />
      <div v-if="mobile" class="phone-actions">
        <a :href="full" :download="draft.title + '-呈光.png'">浏览器下载</a>
        <button
          @click="
            () => {
              full = ''
              toCopy()
            }
          "
        >
          查看文案
        </button>
      </div>
      <button @click="full = ''"><X />关闭</button>
    </div>
  </div>
</template>
