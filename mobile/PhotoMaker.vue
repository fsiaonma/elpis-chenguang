<script setup lang="ts">
import { sampleCopy, sampleMatch } from './ai/sampleCopy'
import { tr, english, localize } from '../app/pages/locale'
import { asset, demo } from '../app/pages/runtime'
import { samplePhoto, artDirection } from '../app/pages/editorial'
import { load as loadArt } from '../app/pages/poster'
import { computed, ref, watch, nextTick, onMounted } from 'vue'
import {
  ImagePlus,
  LockKeyhole,
  Sparkles,
  Copy,
  Download,
  RefreshCw,
  X,
  BookOpen,
  Images,
  Pencil,
  LoaderCircle,
  ScanLine,
} from 'lucide-vue-next'
import Landing from './Landing.vue'
import Feedback from './Feedback.vue'
import Shelf from './Shelf.vue'
import { orderShelf, dayNumber, nextIdea, remember, productError, productFrom, composeNew } from './daily'
import type { Product, LibraryChange } from '../app/pages/library'
import {
  arrive,
  startPhoto,
  startReuse,
  reuseStep,
  reach,
  forgetTrial,
  recordScan,
  noteUse,
  noteResult,
  visitor,
  trial,
} from './trial'
import { classes, voices, writer } from './ai/writer'
import { examples, retailCopy } from './ai/retail'
import { checkFrame, identify } from './ai/camera'
import Poster from '../app/pages/Poster.vue'
import { combine, cloud, thumbnail, cloudNames, freshen, type Look } from './ai/compose'
onMounted(arrive)
onMounted(() => {
  if (!demo || p.page !== 'home') return
  const item = new URLSearchParams(location.search).get('item') || ''
  const id = ['tulips', 'croissant', 'handbag'].indexOf(item)
  if (id >= 0) {
    const url = new URL(location.href)
    url.searchParams.delete('item')
    history.replaceState(history.state, '', url)
    void prepare(undefined, '', 6 + id)
  }
})
const shortlist = ref<string[]>([])
const templates = computed(() =>
  edition.value === 9
    ? ['拱廊', '留白', '暮色', '花影', '封面', '原图']
    : edition.value === 8
      ? ['暖杏', '素白', '深蓝', '画刊', '青茶', '原图']
      : edition.value === 7
        ? ['暖杏', '晴海', '深蓝', '光影', '青茶', '原图']
        : ['朱砂喜礼', '白瓷食集', '黛海金边', '满幅光影', '青瓷家宴', '原图画册'],
)
const enabled = !demo && document.documentElement.dataset.cloud === 'on'
const preview = ref(''),
  consent = ref(false),
  ask = ref(false),
  proof = ref(''),
  layout = ref(''),
  variant = ref(0),
  other = ref(''),
  model = ref(''),
  notice = ref(''),
  combined = ref(false),
  edition = ref<number | undefined>(9)
let signal: AbortController | undefined
const allowCopy = computed(() => consent.value && cloudNames.includes(name.value))
const publishing = ref(false)
async function readyToPost() {
  if (locked.value || !words.value.trim() || publishing.value) return
  publishing.value = true
  try {
    const ok = await copy(false)
    if (ok) {
      zoom()
      combined.value = true
    } else toCopy()
  } finally {
    publishing.value = false
  }
}
function useLocal() {
  signal?.abort()
  consent.value = false
  ask.value = false
  preview.value = ''
  notice.value = ''
}

import { photo, type Shop, type Work } from '../app/pages/library'
import type { PublicDraft } from '../app/modules/sea/marketing'
import { yuan } from '../app/modules/sea/core'
const p = defineProps<{
  page: string
  shop: Shop
  products: Product[]
  works: Work[]
  updateLibrary: (c: LibraryChange) => Promise<void>
}>()
const emit = defineEmits<{ go: [string]; toast: [string] }>()
const src = ref(''),
  example = ref(false),
  working = ref(''),
  error = ref(''),
  vision = ref(''),
  suggestion = ref('')
const name = ref(''),
  price = ref(''),
  spec = ref(''),
  tone = ref(0),
  style = ref(1),
  editing = ref(true),
  isAI = ref(false)
const lead = ref(''),
  words = ref(''),
  dialog = ref(''),
  productId = ref(''),
  sourceWork = ref<Work>(),
  savedId = ref(''),
  saving = ref(false),
  autoArchive = ref(false),
  saveWithCreation = ref(false),
  savedNote = ref(''),
  saveFailed = ref(false),
  reusing = ref(false),
  manual = ref(false)
const poster = ref<InstanceType<typeof Poster>>(),
  field = ref<HTMLTextAreaElement>(),
  aiLabel = ref('')
const posterShop = computed(() => sourceWork.value?.shopSnapshot ?? p.shop)
const archive = computed(() =>
  p.works.filter(
    (w) =>
      w.capture &&
      !w.capture.example &&
      ((productId.value && w.productId === productId.value) || w.draft.title === name.value),
  ),
)
const recentProducts = computed(() => orderShelf(p.products, p.works))
const savedProduct = computed(() => p.products.find((v) => v.id === productId.value))
const amount = computed(() => Math.round(+price.value * 100) || 0)
const priceLine = computed(() =>
  [spec.value, amount.value ? '¥' + yuan(amount.value) : ''].filter(Boolean).join(' · '),
)
const sheet = computed<PublicDraft>(() => ({
  title: name.value,
  subtitle: lead.value,
  items: [],
  amount: amount.value,
  pack: '',
  delivery: '',
  moments: '',
  group: '',
  photoCard: {
    edition: edition.value,
    spec: spec.value,
    example: example.value,
    ai: isAI.value,
  },
}))
const currentImages = computed(() => [src.value])
const locked = computed(() => !!working.value || !poster.value?.ready || !name.value)
const landing = computed(() => p.page === 'home' || (p.page === 'photo' && !src.value && !working.value))
const invite = () => emit('go', 'photo')
let serial = 0
function top() {
  nextTick(() => window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }))
}
function resetSource() {
  productId.value = savedId.value = savedNote.value = ''
  sourceWork.value = undefined
  saveWithCreation.value = reusing.value = autoArchive.value = false
}
function addProduct() {
  if (working.value || saving.value) return
  blank()
  invite()
}
function blank() {
  if (working.value || saving.value) return
  forgetTrial()
  useLocal()
  src.value = ''
  name.value = ''
  error.value = ''
  dialog.value = ''
  words.value = ''
  manual.value = false
  resetSource()
  top()
}
watch(
  () => p.page,
  () => {
    dialog.value = ''
  },
)
async function fromFile(e: Event) {
  const target = e.target as HTMLInputElement,
    f = target.files?.[0]
  target.value = ''
  if (f) await prepare(f)
}
function voice(text: string) {
  if (/送礼|礼盒|走亲|gift/i.test(text)) return 1
  if (/推荐|好物|种草|recommend/i.test(text)) return 2
  if (/家常|分享|日常|everyday/i.test(text)) return 0
  return p.shop.tone ?? 0
}
async function prepare(f?: File, text = '', item = 0) {
  if (working.value || saving.value) return
  const n = ++serial
  forgetTrial()
  invite()
  useLocal()
  model.value = proof.value = layout.value = other.value = ''
  edition.value = 9
  variant.value = 0
  src.value = ''
  error.value = ''
  vision.value = ''
  suggestion.value = ''
  name.value = ''
  price.value = ''
  spec.value = ''
  words.value = ''
  resetSource()
  lastGenerated = undefined
  lead.value = ''
  editing.value = true
  manual.value = false
  example.value = !f
  startPhoto(!f)
  tone.value = voice(text)
  style.value = 1
  shortlist.value = []
  working.value = '正在读取照片…'
  try {
    const image =
      f ||
      new File([await (await fetch(asset('/demo-' + item + '.jpg'))).blob()], 'demo.jpg', {
        type: 'image/jpeg',
      })
    const data = await photo(image)
    if (n !== serial) return
    src.value = data
    reach(2)
    if (!f) {
      // Example photos already have a catalogue label. Never report them as a successful scan.
      name.value = tr(examples[item])
      vision.value = '示例商品'
      shortlist.value = []
      reach(3)
      recordScan(true, false, '', false)
      working.value = ''
      await create()
      return
    }
    if (await checkFrame(data)) {
      // Abstain before either model sees a graphic, even when cloud mode is available.
      if (n !== serial) return
      vision.value = '没有看清具体商品'
      proof.value = '图片可能是图表或截图。请换一张商品实拍照，或手动填写名称。'
      reach(3)
      recordScan(false, false, '', false)
      top()
      return
    }
    if (demo) {
      const match = await sampleMatch(image, examples).catch(() => '')
      name.value = tr(match)
      suggestion.value = name.value
      vision.value = match ? '演示样图，请核对' : '请填写商品名称'
      proof.value = '体验版仅匹配内置样图。你的照片不会上传，填写品名即可试做。'
      reach(3)
      recordScan(false, false, '', false)
      top()
      return
    }
    if (enabled) {
      preview.value = await thumbnail(data).catch(() => '')
    }
    working.value = ''
    if (preview.value) {
      ask.value = true
      top()
    } else await scan(false)
  } catch (e) {
    error.value =
      e instanceof Error && e.message.startsWith('请选择') ? e.message : '照片无法读取，请换一张 JPG 或 PNG'
  } finally {
    if (n === serial) working.value = ''
  }
}
async function scan(online: boolean) {
  if (working.value || !src.value) return
  ask.value = false
  consent.value = online
  notice.value = ''
  signal = new AbortController()
  const ctl = signal,
    timer = setTimeout(() => ctl.abort(), 18500)
  working.value = online ? '智谱正在看图，本机同时核对…' : '本机 AI 正在看图…'
  writer().catch(() => {})
  let failed = false
  shortlist.value = []
  const local = identify(src.value, (names) => {
    shortlist.value = names
  }).catch(() => {
    failed = true
    return ''
  })
  try {
    let remote = online
      ? await cloud<Look>('look', { image: preview.value }, ctl.signal).catch(() => null)
      : null
    const guess = await local
    if (!consent.value) remote = null
    const answer = remote ? combine(guess, remote.name) : { name: guess, conflict: false }
    suggestion.value = remote ? remote.name : guess
    other.value = answer.conflict ? guess : ''
    if (remote || answer.name || !online) shortlist.value = []
    if (remote || !online) preview.value = ''
    name.value = answer.name
    reach(3)
    recordScan(example.value, !!remote, answer.name, answer.conflict)
    proof.value = remote?.detail || ''
    layout.value = remote?.layout || ''
    if (online && !remote && consent.value) notice.value = '云端识别暂不可用，已改用本机识图。可以重试。'
    vision.value = answer.conflict
      ? '识别有分歧，请点选'
      : remote
        ? answer.name
          ? 'GLM-4V 建议，请核对'
          : '看不清品类，请填写'
        : failed
          ? '识别失败，请填品名'
          : guess
            ? '本机 AI 建议，请核对'
            : '没有把握，请填写'
  } finally {
    clearTimeout(timer)
    working.value = ''
    top()
  }
}
function currentProduct(id: string): Product {
  return { id, name: name.value, spec: spec.value, price: price.value, image: src.value }
}
function validate() {
  error.value = productError(currentProduct(''))
  return !error.value
}
const uid = () => Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
async function saveProduct() {
  if (example.value || saving.value || !validate()) return
  saving.value = true
  const item = currentProduct(savedProduct.value?.id || uid())
  const originalId = sourceWork.value?.id || savedId.value
  try {
    await p.updateLibrary((data) => {
      data.products = remember(data.products, item)
      const original = data.works.find((w) => w.id === originalId)
      if (original?.capture && !original.capture.example) original.productId = item.id
    })
    productId.value = item.id
    emit('toast', '商品已存到本机，下次从首页直接生成')
  } catch {
    error.value = '商品未保存，请检查本机存储空间。仍可继续做海报。'
  } finally {
    saving.value = false
  }
}
function make(item: Product, voice: number) {
  if (working.value || saving.value) return
  blank()
  invite()
  edition.value = 9
  example.value = false
  productId.value = item.id
  name.value = item.name
  spec.value = item.spec
  price.value = item.price
  src.value = item.image
  tone.value = voice
  proof.value = '已带入这款商品的照片、规格和价格。'
  vision.value = '来自我的商品'
  suggestion.value = layout.value = other.value = lead.value = ''
  shortlist.value = []
  editing.value = true
  reusing.value = true
  void create()
}
function remake(w: Work) {
  const item = p.products.find((v) => v.id === w.productId) ?? productFrom(w, uid())
  if (item) make(item, p.shop.tone ?? w.capture?.tone ?? 0)
}
let lastGenerated: { body: string; lead: string } | undefined
watch(english, () => {
  if (sourceWork.value || !name.value || (!demo && !example.value)) return
  if (example.value) {
    const key = ['郁金香', '可颂', '手袋'].find(
      (v, i) => v === name.value || ['Tulips', 'Croissant', 'Handbag'][i] === name.value,
    )
    if (key) name.value = tr(key)
  }
  if (!lastGenerated) return
  const translated = sampleCopy(name.value, tone.value, variant.value)
  if (words.value === lastGenerated.body) words.value = translated.body
  if (lead.value === lastGenerated.lead) lead.value = translated.lead
  lastGenerated = translated
})
async function create(rewrite = false) {
  if (working.value || saving.value || !validate()) return
  if (sourceWork.value && !rewrite) {
    reusing.value = !example.value
    sourceWork.value = undefined
  }
  if (reusing.value && !rewrite) startReuse()

  savedNote.value = ''
  const n = ++serial
  if (!reusing.value && !trial.value?.made) reach(4)
  working.value = demo ? localize('正在生成示例文案…', 'Preparing sample text…') : 'AI 正在写朋友圈…'
  try {
    const suggested =
      rewrite || reusing.value
        ? style.value
        : artDirection(name.value, samplePhoto(await loadArt(src.value)), layout.value)
    if (n !== serial) return
    const recent = archive.value
    const idea = nextIdea(recent, dayNumber(), tone.value)
    const angle = rewrite ? (variant.value + 1) % 3 : reusing.value ? idea.angle : tone.value
    variant.value = angle
    notice.value = ''
    let output: { lead: string; body: string } | null = null
    let credit = '本机 AI'
    if (demo || (english.value && !allowCopy.value)) {
      output = sampleCopy(name.value, tone.value, angle)
      credit = '本机文案'
    } else if (allowCopy.value) {
      signal = new AbortController()
      const ctl = signal,
        timeout = setTimeout(() => ctl.abort(), 17500)
      working.value = '智谱正在写朋友圈…'
      try {
        output = await cloud<{ lead: string; body: string }>(
          'copy',
          { name: name.value, angle, tone: tone.value },
          ctl.signal,
        )
        if (!output?.body || output.body === words.value) throw Error()
        credit = 'GLM-4 Flash'
      } catch {
        output = null
        notice.value = consent.value
          ? '云端文案暂不可用，已在本机生成。可以点「换一版」重试。'
          : '已切换到本机。'
      } finally {
        clearTimeout(timeout)
      }
    }
    if (!output && !classes.includes(name.value)) {
      output = retailCopy(name.value, tone.value, angle)
      credit = '本机文案'
    }
    if (!output) {
      const lm = await writer()
      output = freshen(
        name.value,
        tone.value,
        angle,
        lm.generate(name.value, tone.value, words.value || recent[0]?.draft.moments),
      )
    }
    if (n !== serial) return
    if ((reusing.value || rewrite) && !english.value) {
      output = composeNew(name.value, tone.value, angle, output, [
        words.value,
        ...recent.slice(0, 12).map((w) => w.draft.moments),
      ])
    }
    autoArchive.value = (reusing.value || saveWithCreation.value) && !rewrite

    if (!rewrite) savedId.value = ''
    model.value = credit
    edition.value = 9
    isAI.value = credit !== '本机文案'
    lastGenerated = output
    lead.value = output.lead
    words.value = output.body
    manual.value = false
    editing.value = false
    aiLabel.value = voices[tone.value]
    if (!rewrite) {
      style.value = reusing.value ? idea.design : suggested
      top()
    }
  } catch {
    error.value = '写作模型暂时不可用。照片已保留，可重试或自己写文案。'
    manual.value = true
  } finally {
    if (n === serial) working.value = ''
  }
}
function own() {
  if (!validate()) return
  sourceWork.value = undefined
  savedId.value = ''
  if (!reusing.value) reach(4)
  autoArchive.value = reusing.value || saveWithCreation.value
  isAI.value = false
  lead.value = ''
  words.value = name.value
  aiLabel.value = '手写'
  manual.value = false
  editing.value = false
  top()
}
function toCopy() {
  document.querySelector('.ai-content')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}
function fullText() {
  return [
    words.value.trim(),
    [priceLine.value, posterShop.value.name, posterShop.value.contact].filter(Boolean).join('  ·  '),
    example.value ? tr('图片为合成示例，仅供体验') : '',
  ]
    .filter(Boolean)
    .join('\n\n')
}
const fallback = ref(false)
async function copy(notify = true) {
  if (!words.value.trim()) return
  try {
    await navigator.clipboard.writeText(fullText())
    if (trial.value?.made) reach(6)
    reuseStep(6)
    noteUse('copied')
    if (notify) emit('toast', '朋友圈文案已复制')
    return true
  } catch {
    fallback.value = true
    await nextTick()
    field.value?.focus()
    field.value?.select()
    emit('toast', '请长按选中文案复制')
    return false
  }
}
async function save(automatic = false) {
  if (locked.value || saving.value || !words.value.trim()) return
  saving.value = true
  saveFailed.value = false
  const n = serial
  const item = example.value ? undefined : currentProduct(productId.value || uid())
  const workId = uid()
  const linkNew = !!item && !savedProduct.value && (!automatic || saveWithCreation.value) && !savedId.value
  const linkExisting = !!item && !!savedProduct.value
  try {
    const c = poster.value!.output!
    const thumb = document.createElement('canvas')
    thumb.width = 300
    thumb.height = 400
    thumb.getContext('2d')!.drawImage(c, 0, 0, 300, 400)
    const w: Work = {
      id: workId,
      date: new Date().toISOString(),
      draft: { ...sheet.value, moments: words.value },
      design: style.value,
      thumb: thumb.toDataURL('image/jpeg', 0.85),
      prompt: '',
      ids: [],
      photoKeys: [],
      count: 1,
      image: src.value,
      shopSnapshot: { ...posterShop.value },
      capture: {
        model: model.value,
        angle: variant.value,
        spec: spec.value,
        price: price.value,
        tone: tone.value,
        example: example.value,
        ai: isAI.value,
      },
    }
    await p.updateLibrary((data) => {
      if (linkNew && item) data.products = remember(data.products, item)
      if (item && (linkNew || linkExisting) && data.products.some((v) => v.id === item.id))
        w.productId = item.id
      data.works = remember(data.works, w)
    })
    if (n !== serial) return
    if (w.productId) productId.value = w.productId
    savedId.value = workId
    savedNote.value = linkNew ? '商品和海报已存到本机' : '已保存到历史海报'
    if (!automatic) emit('toast', savedNote.value)
  } catch {
    saveFailed.value = true
    savedNote.value = '未能存入本机，请长按存图并复制文案'
    emit('toast', savedNote.value)
  } finally {
    saving.value = false
  }
}
function restore(w: Work) {
  if (!w.capture || working.value || saving.value) return
  resetSource()
  sourceWork.value = w
  productId.value = w.productId || ''
  variant.value = w.capture.angle ?? w.capture.tone
  forgetTrial()
  useLocal()
  proof.value = other.value = layout.value = ''
  shortlist.value = []
  const a = w.capture
  model.value = a.model || '本机 AI'
  edition.value = w.draft.photoCard?.edition
  invite()
  editing.value = false
  src.value = w.image
  style.value = w.design
  words.value = w.draft.moments
  lead.value = w.draft.subtitle
  savedId.value = w.id
  name.value = w.draft.title
  price.value = a.price
  spec.value = a.spec
  tone.value = a.tone
  example.value = a.example
  isAI.value = a.ai
  suggestion.value = ''
  vision.value = '已保存的品名'
  aiLabel.value = a.ai || a.model === '本机文案' ? voices[a.tone] : '手写'
  error.value = ''
  manual.value = false
}
watch(
  () => !editing.value && !working.value && !!poster.value?.ready && !!words.value.trim(),
  (ready) => {
    if (ready) {
      noteResult(name.value)
      if (reusing.value && autoArchive.value) reuseStep(5)
      if (autoArchive.value) {
        autoArchive.value = false
        void save(true)
      }
    }
  },
  { flush: 'post' },
)
watch(dialog, (value, prev) => {
  if (!value && prev && visitor.value && !trial.value?.intent && p.page === 'photo' && !editing.value) {
    nextTick(() =>
      document
        .querySelector('.ai-content .sea-feedback')
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
    )
  }
})
watch([words, lead, style], () => {
  if (!saving.value) savedNote.value = ''
})
defineExpose({ restore, remake, reset: blank })
function zoom(saving = false) {
  if (locked.value) return
  const uri = poster.value!.output!.toDataURL('image/png')
  if (uri.length < 100) {
    emit('toast', '内存不足，请重新打开页面')
    return
  }
  combined.value = false
  dialog.value = uri
  if (saving && trial.value?.made) reach(6)
  if (saving) reuseStep(6)
  noteUse('opened')
}
watch(
  () => [p.page, editing.value, words.value],
  () => {
    fallback.value = false
  },
)
</script>
<template>
  <Shelf
    v-if="page === 'goods'"
    :products="products"
    :shop="shop"
    :update-library="updateLibrary"
    :busy="!!working || saving"
    @go="(v) => emit('go', v)"
    @toast="(v) => emit('toast', v)"
    @make="make"
    @add="addProduct"
  />
  <Landing
    v-if="landing"
    :products="recentProducts"
    :busy="!!working || saving"
    @file="prepare"
    @demo="(i, text) => prepare(undefined, text, i)"
    @reuse="(item, text) => make(item, voice(text))"
  >
    <p v-if="error" role="alert" class="sf-warning">{{ tr(error) }}</p>
  </Landing>
  <div v-else-if="page === 'photo'" class="photo-work" :class="{ 'sea-narrow': editing || working || ask }">
    <div class="sf-heading">
      <h2>{{ tr(working ? '正在创作' : ask ? '识别商品' : editing ? '确认商品' : '推广作品') }}</h2>
      <div class="grow"></div>
      <button
        :disabled="!!working || saving"
        v-if="!editing"
        @click="
          () => {
            error = ''
            if (sourceWork) {
              reusing = !example
              sourceWork = undefined
            }
            editing = true
            top()
          }
        "
      >
        <Pencil />{{ tr('改资料') }}
      </button>
      <button :disabled="!!working || saving" @click="blank"><Images />{{ tr('换图') }}</button>
    </div>
    <div v-if="working" class="ai-load" role="status">
      <LoaderCircle class="spin" /><b>{{ tr(working) }}</b
      ><small>{{
        demo
          ? localize('演示模式 · 不上传照片', 'Demo · No uploads')
          : tr(consent ? '智谱仅处理你授权的内容' : '本机识别与写作，不向模型上传照片')
      }}</small>
      <button v-if="consent" class="text" @click="useLocal">{{ tr('切换到本机') }}</button>
    </div>
    <div v-else-if="ask" class="ai-guide ai-permit">
      <img :src="preview" :alt="tr('将发送给智谱的商品缩略图')" />
      <h3>{{ tr('让 AI 看看这张商品照？') }}</h3>
      <p>{{ tr('同意后，智谱 GLM-4V 读取上方缩略图，GLM-4 根据你确认的标准品名和语气写文案。') }}</p>
      <p>{{ tr('请避开人脸和订单。原片、价格和联系方式不会发给智谱。') }}</p>
      <button class="sf-btn ai-agree" @click="scan(true)"><Sparkles />{{ tr('同意并识别') }}</button>
      <button class="sf-plain ai-local" @click="scan(false)"><LockKeyhole />{{ tr('仅在本机处理') }}</button>
    </div>
    <template v-else-if="editing">
      <div class="ai-check">
        <img :src="src" :alt="tr('所选商品')" />
        <div>
          <b><ScanLine />{{ tr(vision) }}</b>
          <p>
            {{ tr(example ? '合成示例。' : '')
            }}{{
              tr(
                proof ||
                  (consent
                    ? '请核对商品名称，也可以直接修改。'
                    : '本机仅能识别部分干货，其他商品请手填品名。'),
              )
            }}
          </p>
        </div>
      </div>
      <div class="ai-note" v-if="notice">
        {{ tr(notice) }}<button class="text" v-if="consent" @click="scan(true)">{{ tr('重试识图') }}</button>
      </div>
      <div class="ai-choice" v-if="shortlist.length">
        <button class="sf-plain" v-for="candidate in shortlist" @click="name = candidate">
          {{ tr('可能是') }}{{ tr(candidate) }}
        </button>
      </div>
      <div class="ai-choice" v-if="other">
        <button class="sf-plain" @click="name = suggestion">{{ tr('云端 ·') }}{{ tr(suggestion) }}</button
        ><button class="sf-plain" @click="name = other">{{ tr('本机 ·') }}{{ tr(other) }}</button>
      </div>

      <form class="ai-form" @submit.prevent="create(false)">
        <label
          >{{ tr('商品名称')
          }}<input
            class="ai-name"
            v-model.trim="name"
            maxlength="14"
            :placeholder="tr('例如 郁金香、可颂、手袋')"
        /></label>
        <details class="sea-adjust" :open="!!(spec || price)">
          <summary>
            {{ tr('规格与售价') }}<small>{{ tr('选填') }}</small>
          </summary>
          <div class="ai-fields">
            <label
              >{{ tr('规格（选填）')
              }}<input
                class="ai-spec"
                maxlength="16"
                :placeholder="tr('如 玫瑰粉 / 中号')"
                v-model.trim="spec"
            /></label>
            <label
              >{{ tr('售价（选填）')
              }}<input
                class="ai-price"
                inputmode="decimal"
                :placeholder="tr('元，留空可询价')"
                v-model.trim="price"
            /></label>
          </div>
        </details>
        <b>{{ tr('朋友圈语气') }}</b>
        <div class="ai-voices">
          <button type="button" :class="{ chosen: i === tone }" v-for="(v, i) in voices" @click="tone = i">
            {{ tr(v) }}
          </button>
        </div>
        <small v-if="allowCopy">{{ tr('智谱将使用确认的标准品名和语气写文案。') }}</small>
        <div v-if="error" role="alert" class="sf-warning">{{ tr(error) }}</div>
        <label v-if="!example && !reusing" class="archive-choice">
          <input type="checkbox" v-model="saveWithCreation" />
          {{ tr(savedProduct ? '生成后把海报存入历史' : '同时保存商品和海报到本机') }}
        </label>
        <button class="sf-btn ai-create" :disabled="saving || !name.trim()">
          <Sparkles />{{ tr('生成海报和文案') }}
        </button>
        <button
          v-if="!example && (!saveWithCreation || savedProduct)"
          class="text keep-product"
          type="button"
          :disabled="saving || !name.trim()"
          @click="saveProduct"
        >
          <BookOpen />{{ tr(savedProduct ? '更新我的商品' : '先存到我的商品') }}
        </button>
        <small v-if="!example" class="local-hint">{{
          demo
            ? localize('演示数据仅保存在此浏览器。', 'Demo data stays in this browser.')
            : tr('下次从首页做新版。已开启同步的资料会备份到云端。')
        }}</small>
        <button v-if="manual" type="button" class="sf-plain ai-own" @click="own">
          {{ tr('自己写文案') }}
        </button>
      </form>
      <details v-if="trial && !example" class="sea-feedback">
        <summary>{{ tr('反馈识别结果') }}</summary>
        <Feedback step="scan" />
      </details>
    </template>
    <template v-else>
      <div class="from-archive" v-if="sourceWork">
        <span
          >{{ tr(sourceWork.shopSnapshot ? '历史版本 · 含当时的店铺资料' : '历史版本 · 使用当前店铺资料')
          }}<small>{{ tr('请核对价格和联系方式') }}</small></span
        >
        <button class="sf-plain" v-if="!example" @click="remake(sourceWork)" :disabled="saving">
          <RefreshCw />{{ tr('做个新版') }}
        </button>
      </div>
      <div class="ai-output">
        <div class="ai-art">
          <button class="ai-preview" :aria-label="tr('放大海报')" @click="zoom()">
            <Poster
              ref="poster"
              :draft="sheet"
              :style-id="style"
              :images="currentImages"
              :shop="posterShop"
            />
          </button>
          <details class="sea-adjust sea-looks">
            <summary>
              {{ tr('换版式') }}<small>{{ tr(templates[style]) }}</small>
            </summary>
            <div class="ai-picker">
              <button
                v-for="(t, i) in templates"
                :aria-label="tr(t)"
                :aria-pressed="i === style"
                :class="{ selected: i === style }"
                @click="style = i"
              >
                <Poster
                  :draft="sheet"
                  :style-id="i"
                  :images="currentImages"
                  :shop="posterShop"
                  :width="132"
                /><span>{{ tr(t) }}</span>
              </button>
            </div>
          </details>
        </div>
        <div class="ai-content">
          <div class="sf-row">
            <h3>{{ tr('朋友圈文案') }}</h3>
            <div class="grow"></div>
            <button class="text ai-rewrite" :disabled="saving" @click="create(true)">
              <RefreshCw />{{ tr('换一版') }}
            </button>
          </div>
          <small
            >{{ tr(example ? '示例图 · ' : '')
            }}{{
              demo
                ? localize('演示文案 · ', 'Demo copy · ')
                : tr(isAI || model === '本机文案' ? model + ' · ' : '')
            }}{{ tr(aiLabel) }}{{ tr('· 可直接编辑') }}</small
          >
          <p v-if="notice" class="ai-note" role="status">{{ tr(notice) }}</p>
          <textarea
            class="ai-copy"
            v-model="words"
            :rows="
              Math.min(
                9,
                Math.max(
                  4,
                  words.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 17)), 0),
                ),
              )
            "
            maxlength="600"
            :aria-label="tr('朋友圈文案')"
          ></textarea>
          <p class="ai-info" v-if="priceLine || posterShop.name || posterShop.contact">
            {{ tr([priceLine, posterShop.name, posterShop.contact].filter(Boolean).join(' · '))
            }}<small>{{ tr('复制时一并附上') }}</small>
          </p>
          <button
            class="sf-btn ai-post"
            :disabled="locked || !words.trim() || publishing"
            @click="readyToPost"
          >
            <Copy />{{ tr('复制文案并打开海报') }}
          </button>
          <button class="text ai-copy-btn" :disabled="!words.trim()" @click="copy()">
            <Copy />{{ tr('仅复制文案') }}
          </button>
          <div class="ai-buttons">
            <button class="sf-plain" :disabled="locked || saving || !words.trim()" @click="save()">
              <BookOpen />{{ tr(saving ? '保存中' : savedId ? '另存一份' : '存到店铺') }}
            </button>
            <button class="sf-plain ai-export" :disabled="locked" @click="zoom(true)">
              <Download />{{ tr('保存海报') }}
            </button>
          </div>
          <div class="save-tip" v-if="!example || savedNote" role="status">
            <span v-if="savedNote">{{ tr(savedNote) }}</span>
            <span v-else-if="!savedProduct && !savedId">{{
              tr('存到店铺后，首页可以用这款商品做新版。')
            }}</span>
            <span v-else-if="savedProduct">{{ tr(priceLine || '欢迎询价') }}{{ tr('· 请核对售价') }}</span>
            <button v-if="savedNote && savedId && !saveFailed" @click="emit('go', 'history')">
              {{ tr('查看历史') }}
            </button>
            <button v-else-if="!savedProduct && savedId && !example" @click="saveProduct" :disabled="saving">
              {{ tr('加入我的商品') }}
            </button>
          </div>
          <label v-if="example" class="sf-plain try-own"
            ><ImagePlus />{{ tr('换成我店里的商品照')
            }}<input
              type="file"
              accept="image/*"
              :aria-label="tr('换成我店里的商品照')"
              hidden
              @change="fromFile"
          /></label>

          <textarea
            v-if="fallback"
            ref="field"
            class="ai-fallback"
            readonly
            :value="fullText()"
            :rows="
              Math.min(
                9,
                Math.max(
                  4,
                  words.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 17)), 0),
                ),
              )
            "
            :aria-label="tr('手动复制全文')"
          ></textarea>
          <p v-if="error" role="alert" class="sf-warning">{{ tr(error) }}</p>
          <details class="sea-adjust">
            <summary>{{ tr('编辑海报副标题') }}</summary>
            <label
              >{{ tr('海报副标题')
              }}<input v-model="lead" maxlength="36" :placeholder="tr('可选，自定义海报上的一句话')"
            /></label>
          </details>
          <p class="ai-note">
            {{ tr(example ? '合成示例仅供试用。' : '') }}{{ tr('发布前请核对商品信息与售价。') }}
          </p>
          <details class="sea-feedback" v-if="trial?.made">
            <summary>{{ tr('这版你会发吗？') }}</summary>
            <Feedback step="post" />
          </details>
        </div>
      </div>
    </template>
    <div
      class="back sf-zoom ai-zoom"
      role="dialog"
      :aria-label="tr('保存图片')"
      v-if="dialog"
      @click.self="dialog = ''"
    >
      <strong>{{ tr(combined ? '文案已复制 · 长按保存海报' : '长按下方海报，选择保存图片') }}</strong
      ><img :src="dialog" :alt="tr('高清海报')" />
      <small v-if="combined" class="ai-wechat">{{ tr('去朋友圈选图，粘贴文案后发布') }}</small>
      <div class="phone-actions">
        <a :href="dialog" :download="name + localize('-呈光.png', '-Chenguang.png')">{{ tr('浏览器下载') }}</a
        ><button @click="dialog = ''"><X />{{ tr('关闭') }}</button>
      </div>
    </div>
  </div>
</template>
