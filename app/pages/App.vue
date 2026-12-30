<script setup lang="ts">
import { mobile, tabStore } from './platform.ts'
import { inject, type Component, computed, ref, watch, nextTick, onMounted } from 'vue'
import {
  Share2,
  Sparkles,
  Undo2,
  Plus,
  ChevronDown,
  ChevronRight,
  PackageOpen,
  Boxes,
  ClipboardPenLine,
  ArrowRightLeft,
  LockKeyhole,
  LockKeyholeOpen,
  Copy,
  SlidersHorizontal,
  ReceiptText,
  Check,
  History,
  X,
  ClipboardPaste,
  RefreshCw,
  Trash2,
  Pencil,
  MessageSquareText,
  ArrowRight,
  ShieldCheck,
  Info,
  LoaderCircle,
  Package,
  TriangleAlert,
} from 'lucide-vue-next'
import Studio from './Studio.vue'
import { read, write } from './library.ts'
import { Store, Home, Images, NotebookTabs } from 'lucide-vue-next'
import curl from '$elpisCurl'
import {
  checkLot,
  parseLine,
  seed,
  yuan,
  type Lot,
  type Plan,
  type Line,
  type Settings,
} from '../modules/sea/core.ts'
import type { State } from '../modules/sea/agent'
type View = {
  state: State
  alternatives: string[]
  version: number
  undo: boolean
  configured: boolean
  provider: 'local' | 'cloud' | 'off'
  plans: (Plan & { preview: string })[]
  reason: string
}
const data = ref<View>(),
  s = computed(() => data.value!.state),
  q = computed(() => s.value.q),
  c = computed(() => s.value.c)
const tab = ref(Number(tabStore.plan) || 0),
  plan = computed(() => data.value?.plans[tab.value]),
  calc = computed(() => plan.value?.calc)
const input = ref(tabStore.input ?? ''),
  raw = ref(tabStore.raw ?? ''),
  online = ref(tabStore.online === '1')
const mode = computed(() =>
  online.value ? (data.value?.provider === 'local' ? '本机 AI' : '实时模型') : '离线规则',
)
const trialUrl = location.origin + '/?via=share'
const trialInput = ref<HTMLInputElement>()
async function invite() {
  try {
    await navigator.clipboard.writeText(trialUrl)
    toast('已复制试用链接，可粘贴到微信')
  } catch {
    trialInput.value?.focus()
    trialInput.value?.select()
    toast('请长按链接复制')
  }
}
const mobileNav = inject<Component | null>('mobileNav', null)
const pages = ['home', 'goods', 'studio', 'quote', 'shop', ...(mobile ? ['photo', 'history', 'stock'] : [])]
const navItems = [
  ['首页', Home],
  ['商品库', Boxes],
  [mobile ? '做海报' : 'AI 创作', Sparkles],
  ['智能报价', ReceiptText],
  ['我的店铺', Store],
] as const
const active = ref(pages.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home')
const studio = ref<InstanceType<typeof Studio>>()
function go(page: string) {
  active.value = page
  if (mobile) note.value = ''
  location.hash = page
  window.scrollTo({ top: 0 })
  err.value = ''
}
window.addEventListener('hashchange', () => {
  active.value = pages.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home'
})
async function carry() {
  if (!plan.value) return
  if (plan.value.lines.length > 6) {
    toast('单张海报最多展示六样商品')
    return
  }
  go('studio')
  await nextTick()
  studio.value?.useQuote(plan.value, q.value, c.value)
}
async function saveState() {
  const { messages, change, ...saved } = s.value
  try {
    await write('saved', saved)
  } catch {
    toast('浏览器存储空间不足，修改仅在本次会话中有效')
  }
}
async function boot() {
  const previous = await read('saved').catch(() => undefined)
  const found = !mobile && !!tabStore.seaToken
  if (!(await request(found ? 'read' : 'open'))) return
  if (mobile) online.value = false
  else if (tabStore.online === undefined || tabStore.authorizedProvider !== data.value?.provider)
    online.value = data.value?.provider === 'local'
  tabStore.authorizedProvider = data.value?.provider || 'off'
  if (previous && data.value?.version === 0 && (!found || !s.value.messages.length || tabStore.reopen)) {
    delete tabStore.reopen
    await request('restore', { saved: previous })
  }
}

watch(input, (v) => (tabStore.input = v))
watch(raw, (v) => (tabStore.raw = v))
watch(tab, (v) => (tabStore.plan = v))
watch(online, (v) => (tabStore.online = v ? '1' : '0'))
const busy = ref(false),
  err = ref(''),
  modal = ref(''),
  note = ref(''),
  copied = ref(false),
  filter = ref('全部'),
  box = ref<HTMLTextAreaElement>(),
  preview = ref<HTMLElement>()
let timer: number
function toast(msg: string) {
  note.value = msg
  clearTimeout(timer)
  timer = window.setTimeout(() => (note.value = ''), 3000)
}
function show(name = '') {
  if (mobile && name) note.value = ''
  modal.value = name
  err.value = ''
}
async function request(action: string, body: Record<string, unknown> = {}): Promise<any> {
  if (busy.value) return
  busy.value = true
  err.value = ''
  try {
    const init = action === 'open'
    const r = await curl({
      url: '/api/sea/' + (init ? 'open' : 'work'),
      headers: { 'x-sea-session': tabStore.seaToken || '' },
      data: init ? {} : { action, version: data.value?.version, ...body },
      timeout: 27000,
    })
    if (r.response?.status === 403 && action === 'read') {
      delete tabStore.seaToken
      tabStore.reopen = '1'
      busy.value = false
      toast('会话已过期，正在恢复本机工作区')
      return request('open')
    }
    if (!r.success || !r.data) throw Error('暂时无法连接，请重试或刷新')
    if (r.data.error) throw Error(r.data.error)
    if (init && !mobile) tabStore.seaToken = r.data.key
    if (action === 'campaign') return r.data
    if (action === 'parse') return r.data.rows
    data.value = r.data
    if (!['read', 'open', 'restore'].includes(action)) await saveState()
    if (!['read', 'config', 'lock', 'sampleStock'].includes(action) || !plan.value) tab.value = 0
    if (['new', 'demo', 'ask', 'undo'].includes(action)) {
      input.value = ''
    }
    show()
    copied.value = false
    return true
  } catch (e) {
    err.value = (e as Error).message
    return false
  } finally {
    busy.value = false
  }
}
onMounted(boot)
const known = (l: Lot) => seed.some((a) => a.name === l.name)
const weight = (g: number) => (g >= 1000 ? +(g / 1000).toFixed(3) + ' kg' : g + ' g')
const money = (n: number) =>
  '¥' +
  (n / 100).toLocaleString('zh-CN', { maximumFractionDigits: 2, minimumFractionDigits: n % 100 ? 2 : 0 })
const shown = computed(() =>
  s.value.lots.filter((l) => filter.value === '全部' || (filter.value === '整包') === l.fixed),
)
const inPlan = (l: Lot) => plan.value?.lines.find((x) => x.id === l.id)
const banned = (l: Lot) => q.value.ban?.includes(l.name)
const totalG = computed(() => plan.value?.lines.reduce((a, l) => a + l.g, 0))
const follow = '干贝每盒加到 150 克，其他要求不变'
const summary = computed(() => {
  const a = q.value
  return [
    a.use,
    a.qty && a.qty + ' 盒',
    a.budget && '≤ ¥' + yuan(a.budget) + '/盒',
    a.delivery || '含运',
    a.min && '至少 ' + a.min + ' 样',
    ...(a.need?.map(
      (n) => '必选 ' + (a.grades?.[n] || '') + n + (a.weights?.[n] ? ' ' + a.weights[n] + 'g' : ''),
    ) || []),
    ...(a.ban?.map((n) => '不含 ' + n) || []),
    ...(a.prefer?.map((n) => '偏好 ' + n) || []),
    '利润率 ≥ ' + Math.max(c.value.target, a.target || 0) + '%',
  ].filter(Boolean) as string[]
})
async function ask(text = input.value) {
  if (!text.trim() && s.value.messages.length) {
    text = s.value.messages.at(-1)!
  }
  if (!text.trim()) {
    err.value = '请粘贴客户原话或补充要求'
    box.value?.focus()
    return
  }
  input.value = text
  await request('ask', { text, online: online.value })
}
function begin() {
  request('new').then(async (ok) => {
    if (ok) {
      await nextTick()
      box.value?.focus()
    }
  })
}
async function paste() {
  try {
    input.value = await navigator.clipboard.readText()
  } catch {
    toast('请长按输入框粘贴')
  }
  box.value?.focus()
}
async function copy() {
  if (!plan.value) return
  try {
    await navigator.clipboard.writeText(plan.value.preview)
    copied.value = true
    toast('客户报价已复制，可粘贴到微信')
  } catch {
    show('对客预览')
    await nextTick()
    const field = document.querySelector<HTMLTextAreaElement>('.dialog textarea')
    field?.focus()
    field?.select()
    toast('请手动选中文字复制')
  }
}
const chosen = ref<Lot>(),
  grams = ref(0),
  replacement = ref<Line>(),
  draft = ref<Lot[]>([]),
  idx = ref(0),
  row = computed(() => draft.value[idx.value])
const stockExample =
  '干贝（瑶柱） GB-07 散装 50克 120元/市斤 可售3公斤 等级一级\n紫菜 ZC-08 固定 50克 16元/包 可售20包'
const conflict = computed(() =>
  draft.value.findIndex((l, i) => checkLot(l).length || draft.value.findIndex((x) => x.id === l.id) !== i),
)
function detail(l: Lot) {
  chosen.value = l
  grams.value = inPlan(l)?.g || q.value.weights?.[l.name] || l.step
  show('批次详情')
}
function inventory(i = 0) {
  draft.value = JSON.parse(JSON.stringify(s.value.lots))
  idx.value = Math.max(0, i)
  show('批次管理')
}
function add() {
  draft.value.push(parseLine(''))
  idx.value = draft.value.length - 1
}
function remove() {
  draft.value.splice(idx.value, 1)
  idx.value = Math.max(0, idx.value - 1)
}
async function parse() {
  const rows = await request('parse', { text: raw.value, online: online.value })
  if (!rows) return
  inventory(s.value.lots.length)
  if (s.value.synthetic) {
    draft.value = []
    idx.value = 0
  }
  draft.value.push(...rows)
}
function sync(l: Lot) {
  l.base = l.unit === '包' ? l.step : l.unit === '市斤' ? 500 : l.unit === '公斤' ? 1000 : 1
}
async function saveLots() {
  if (conflict.value >= 0) {
    idx.value = conflict.value
    err.value = '该批次待确认，请补全字段或修改重复批号'
    return
  }
  if (await request('lots', { lots: draft.value })) {
    raw.value = ''
    toast('批次已更新，已重新核价')
  }
}
function pin(l: Line) {
  request('lock', { id: l.id, g: s.value.pins[l.id] ? undefined : l.g })
}
function swap(l: Line) {
  replacement.value = l
  show('局部换货')
}
const alternate = computed(() =>
  s.value.lots.filter(
    (l) =>
      !inPlan(l) &&
      !banned(l) &&
      (!q.value.need?.includes(replacement.value!.name) || l.name === replacement.value!.name),
  ),
)
const cfg = ref<Settings>(),
  sale = ref<number>(),
  costBox = ref(0),
  freight = ref(0)
function settings() {
  cfg.value = { ...c.value }
  sale.value = q.value.budget ? (s.value.sale ?? q.value.budget) / 100 : undefined
  costBox.value = c.value.box / 100
  freight.value = c.value.shipping / 100
  show('核价设置')
}
const packs = [
  ['手提礼盒', 1200],
  ['牛皮纸盒', 600],
  ['简装袋', 150],
] as const
const channels = [
  ['微信直销', 0],
  ['电商平台', 2],
  ['线下批发', 0],
] as const
function option(type: 'channel' | 'pack', index: number) {
  if (index < 0) return settings()
  const next = { ...c.value }
  if (type === 'channel') [next.channel, next.fee] = channels[index]
  else [next.pack, next.box] = packs[index]
  request('config', { c: next })
}
function saveSettings() {
  const v = { ...cfg.value!, box: Math.round(costBox.value * 100), shipping: Math.round(freight.value * 100) }
  request('config', { c: v, sale: sale.value ? Math.round(sale.value * 100) : null })
}
const diff = computed(() => {
  if (!plan.value) return ''
  const used = plan.value.lines.filter((l) => l.g * q.value.qty! === l.stock).map((l) => l.name)
  const miss = q.value.prefer?.filter((n) => !plan.value?.lines.some((l) => l.name === n))
  return [
    used.length ? used.join('、') + ' 恰好用完可售库存' : '各批次库存充足',
    miss?.length ? '未满足偏好 ' + miss.join('、') : '',
    s.value.skip.length ? '已替换 ' + s.value.skip.join('、') : '',
  ]
    .filter(Boolean)
    .join(' · ')
})
const details = (l: Lot) => [
  ['等级', l.grade],
  ['产地', l.origin],
  ['保质期', l.life],
  ['认证', l.cert],
  ['泡发率', l.soak],
  ['别名', l.alias],
]
const metaFields = {
  alias: '别名',
  grade: '等级',
  origin: '产地',
  life: '保质期',
  cert: '认证',
  soak: '泡发率',
}
const inputActive = ref(false)
function clearDraft() {
  draft.value = []
  add()
}

function close() {
  if (!busy.value) show()
}
function windowKey(e: KeyboardEvent) {
  if (e.key === 'Escape') close()
}
onMounted(() => window.addEventListener('keydown', windowKey))
</script>

<template>
  <component v-if="mobileNav" :is="mobileNav" :page="active" @go="go" @invite="show('分享呈光')" />
  <header v-else class="sf-top">
    <div class="sf-nav">
      <button @click="go('home')" class="sf-logo">
        <img src="../public/chenguang.webp" alt="" />呈光 AI <em>CHENGUANG</em>
      </button>
      <div class="sf-sections">
        <button
          v-for="([name, icon], idx) in navItems"
          :class="{ current: active === pages[idx] || (active === 'photo' && idx === 2) }"
          @click="go(mobile && idx === 2 ? 'photo' : pages[idx])"
        >
          <component :is="icon" />{{ name }}
        </button>
      </div>
      <button v-if="mobile" class="sf-invite" @click="show('分享呈光')"><Share2 />分享试用</button>
      <button v-else class="mode" @click="show('工作模式')">
        <i :class="{ live: online && data?.configured }"></i>{{ mode }}<ChevronDown />
      </button>
      <button class="sf-shop" @click="go('shop')" aria-label="店铺信息"><Store /></button>
    </div>
  </header>
  <Studio
    ref="studio"
    v-if="data"
    v-show="active !== 'quote'"
    :page="active"
    :s="s"
    :request="request"
    :online="online"
    :busy="busy"
    :error="err"
    :mode="mode"
    :provider="data.provider"
    :version="data.version"
    @go="go"
    @edit="inventory"
    @modal="show"
    @toast="toast"
    @offline="online = false"
    @settings="settings"
    @clear="err = ''"
  />
  <main v-if="data && active === 'quote'">
    <div class="sf-quotehead">
      <h2>智能报价</h2>
      <div class="grow"></div>
      <button class="undo" :disabled="!data.undo || busy" @click="request('undo')"><Undo2 />撤销</button
      ><button class="new primary" @click="begin"><Plus />新询单</button>
    </div>
    <section class="ask">
      <div class="head">
        <h2><MessageSquareText />客户原话</h2>
        <span
          class="demo"
          v-if="
            s.synthetic ||
            s.lots.some((l) =>
              seed.some(
                (x) => x.id === l.id && x.name === l.name && x.cost === l.cost && x.stock === l.stock,
              ),
            )
          "
          >{{ s.synthetic ? '合成样例' : '含示例批次' }}</span
        >
        <div class="grow"></div>
        <button v-if="s.synthetic" class="quiet" @click="request('demo')"><RefreshCw />体验样例</button>
        <button class="quiet" @click="show('询单记录')"><History />记录 {{ s.messages.length }}</button>
      </div>
      <p v-if="!s.messages.length && q.qty" class="quote">已恢复上次的报价条件，客户原话未保存。</p>
      <div v-if="s.messages.length" class="quote" @click="show('询单记录')">{{ s.messages.at(-1) }}</div>
      <div class="entry" :class="{ focus: inputActive }">
        <textarea
          ref="box"
          v-model="input"
          rows="1"
          @focus="inputActive = true"
          @blur="inputActive = false"
          :placeholder="
            s.messages.length
              ? '追加客户要求，保留其他条件…'
              : '粘贴微信询单，例如：走亲戚，来六份，每份两百块，要干贝，别放虾皮'
          "
          @keydown.ctrl.enter="ask()"
          @keydown.meta.enter="ask()"
        ></textarea>
        <button class="paste quiet" @click="paste" aria-label="粘贴">
          <ClipboardPaste /><span>粘贴</span>
        </button>
        <button :disabled="busy" class="primary" @click="ask()">
          <LoaderCircle v-if="busy" class="spin" /><Sparkles v-else />{{
            busy ? '核算中' : s.messages.length ? '重新配货' : '开始配货'
          }}
        </button>
      </div>
      <div class="chips">
        <template v-if="s.messages.length || q.qty || q.budget"
          ><span
            v-for="v in summary"
            :key="v"
            :class="{ red: v.startsWith('不含'), green: v.startsWith('必选') }"
            >{{ v }}</span
          ></template
        >
        <button
          class="follow"
          v-if="s.synthetic && q.qty === 20 && q.need?.includes('干贝') && !q.weights?.['干贝']"
          @click="ask(follow)"
        >
          试试「干贝加到 150 克」<ArrowRight />
        </button>
      </div>
    </section>
    <div v-if="err && !modal" class="error" role="alert">
      <TriangleAlert />{{ err
      }}<button
        @click="
          () => {
            online = false
            ask()
          }
        "
        v-if="online"
      >
        离线重试</button
      ><button @click="err = ''"><X /></button>
    </div>
    <div class="grid">
      <section class="stock">
        <div class="head">
          <h2><Boxes />可用批次</h2>
          <small>{{ s.lots.length }}</small>
          <div class="grow"></div>
          <button class="text" @click="show('录入批次')"><Plus />录入</button>
        </div>
        <div class="filter">
          <button v-for="f in ['全部', '散装', '整包']" :class="{ active: filter === f }" @click="filter = f">
            {{ f }}
          </button>
          <div class="grow"></div>
          <button @click="inventory()" class="quiet">管理<ChevronRight /></button>
        </div>
        <button v-for="l in shown" :key="l.id" class="lot" @click="detail(l)" :class="{ muted: banned(l) }">
          <img v-if="known(l)" :src="'/art/' + l.name + '.svg'" alt="" /><Package
            v-else
            class="placeholder"
          />
          <div>
            <b>{{ l.name }}</b
            ><span class="lot-tag" v-if="banned(l)">禁选</span
            ><Check v-else-if="inPlan(l)" class="included" />
            <p>{{ l.grade || '等级未填' }} · {{ l.id }}</p>
          </div>
          <div class="grow"></div>
          <div class="right">
            <b>{{ weight(l.stock) }}</b>
            <p>{{ money(l.cost) }}/{{ l.unit }}</p>
          </div>
        </button>
        <p v-if="!shown.length" class="empty">暂无批次，请录入或切换分类。</p>
        <button v-if="s.synthetic" class="sample" @click="request('sampleStock')">
          <RefreshCw />切换干贝至 {{ s.lots[0].stock === 3000 ? '2999' : '3000' }} 克
        </button>
      </section>
      <section class="center">
        <div class="head">
          <h2><PackageOpen />礼盒搭配</h2>
          <div class="grow"></div>
          <button
            v-if="s.skip.length || Object.keys(s.pins).length"
            class="text"
            @click="request('resetPins')"
          >
            解除锁定与换货
          </button>
          <small v-else-if="plan">每盒 {{ totalG }} g · {{ plan.lines.length }} 样</small>
        </div>
        <template v-if="plan && calc">
          <div class="tabs">
            <button
              v-for="(p, i) in data.plans"
              :class="{ selected: tab === i }"
              @click="
                () => {
                  tab = i
                  copied = false
                }
              "
            >
              <span>{{ i ? 'B' : 'A' }}</span
              >{{ i ? '利润优先' : '丰盛优选'
              }}<small>{{ p.lines.length }} 样 · {{ p.calc.margin.toFixed(1) }}%</small>
            </button>
          </div>
          <div class="change" v-if="s.change && !tab">{{ s.change }}</div>
          <div class="tray">
            <div v-for="l in plan.lines" :key="l.id" class="portion">
              <div class="ticket">
                <span>{{ l.id }}</span
                ><button
                  :aria-label="(s.pins[l.id] ? '解锁' : '锁定') + l.name"
                  :class="{ pinned: s.pins[l.id] }"
                  @click="pin(l)"
                >
                  <LockKeyhole v-if="s.pins[l.id]" /><LockKeyholeOpen v-else />
                </button>
              </div>
              <button class="pic" @click="detail(l)">
                <img v-if="known(l)" :src="'/art/' + l.name + '.svg'" alt="" /><Package
                  v-else
                  class="placeholder"
                />
              </button>
              <div class="caption">
                <button @click="detail(l)">
                  <b>{{ l.name }}</b
                  ><span>{{ l.g }} g</span></button
                ><button
                  class="swap"
                  :aria-label="'替换' + l.name"
                  @click="swap(l)"
                  :disabled="!!s.pins[l.id]"
                >
                  <ArrowRightLeft />
                </button>
              </div>
            </div>
          </div>
          <div class="evidence">
            <ShieldCheck />
            <div>
              <b>{{ q.qty }} 盒可配齐</b>
              <p>{{ diff }}</p>
            </div>
            <div class="grow"></div>
            <button class="quiet" @click="show('库存核验')">核验明细<ChevronRight /></button>
          </div>
        </template>
        <div v-else class="blank">
          <PackageOpen />
          <h3>{{ s.messages.length ? '当前要求无法配齐' : '等待客户询单' }}</h3>
          <p>{{ data.reason }}</p>
          <button class="outline" v-for="fix in data.alternatives" @click="ask(fix)">
            同意{{ fix }}，重新试算</button
          ><button class="outline" @click="box?.focus()">补充或修改要求</button
          ><button v-if="data.undo" class="text" @click="request('undo')">撤销上一步</button>
        </div>
      </section>
      <div class="bill">
        <section>
          <div class="head">
            <h2><ReceiptText />商家核价</h2>
            <div class="grow"></div>
            <button class="quiet" @click="settings"><SlidersHorizontal />设置</button>
          </div>
          <div class="selects">
            <label v-for="k in ['channel', 'pack'] as const"
              >{{ c[k] }}<ChevronDown /><select
                :aria-label="k === 'channel' ? '销售渠道' : '包装'"
                :value="(k === 'channel' ? channels : packs).findIndex((x) => x[0] === c[k])"
                @change="
                  option(k, +($event.target as HTMLSelectElement).value)
                  ;($event.target as HTMLSelectElement).value = String(
                    (k === 'channel' ? channels : packs).findIndex((x) => x[0] === c[k]),
                  )
                "
              >
                <option v-for="(v, i) in k === 'channel' ? channels : packs" :value="i">{{ v[0] }}</option>
                <option value="-1">自定义…</option>
              </select></label
            >
          </div>
          <template v-if="calc">
            <div class="sale">
              <div>
                <small>单盒报价 · {{ q.delivery || '含运' }}</small
                ><button @click="settings">{{ money(calc.total / q.qty!) }}<Pencil /></button>
              </div>
              <div class="right">
                <small>{{ q.qty }} 盒合计</small><b>{{ money(calc.total) }}</b>
              </div>
            </div>
            <div class="fees">
              <div>
                原料成本 <b>{{ money(calc.goods) }}</b>
              </div>
              <div>
                包装费 · {{ money(c.box) }}/盒 <b>{{ money(calc.box) }}</b>
              </div>
              <div>
                整单运费 <b>{{ money(calc.shipping) }}</b>
              </div>
              <div>
                渠道佣金 · {{ c.fee }}% <b>{{ money(calc.fee) }}</b>
              </div>
            </div>
            <button class="profit" @click="show('核算说明')">
              <div>
                贡献利润 <Info /><b>{{ money(calc.profit) }}</b>
              </div>
              <div class="right">
                贡献利润率<b>{{ calc.margin.toFixed(2) }}%</b>
              </div>
            </button>
          </template>
          <p v-else class="empty">配齐并达到目标利润率后显示核算</p>
        </section>
        <section class="preview" ref="preview">
          <div class="head">
            <h2><ClipboardPenLine />对客预览</h2>
            <div class="grow"></div>
            <span class="safe"><ShieldCheck />已脱敏</span>
          </div>
          <button v-if="plan" class="text" style="margin-top: 10px" @click="carry">
            <Sparkles />用此报价做海报
          </button>
          <p v-if="plan" class="customer">{{ plan.preview }}</p>
          <p v-else class="empty">暂无可用报价</p>
          <button class="primary copy" :disabled="!plan || busy" @click="copy">
            <Check v-if="copied" /><Copy v-else />{{ copied ? '已复制报价' : '复制客户报价' }}
          </button>
        </section>
      </div>
    </div>
    <footer>试算不扣库存 · 商品为示意图 · 仅复制，不自动发送</footer>
    <div v-if="plan && calc" class="mobilebar">
      <b>{{ money(calc.total / q.qty!) }}<small> / 盒</small></b
      ><button class="text" @click="preview?.scrollIntoView({ behavior: 'smooth' })">核价</button
      ><button class="primary" @click="copy"><Copy />{{ copied ? '已复制' : '复制报价' }}</button>
    </div>
  </main>
  <div v-else-if="!data" class="blank">
    {{ err || '正在打开配货台…' }}<button class="outline" v-if="err" @click="request('open')">重试</button>
  </div>
  <div v-if="note" class="toast" role="status">{{ note }}</div>
  <div v-if="modal && data" class="back" @click.self="close">
    <section class="dialog" role="dialog" aria-modal="true" :aria-label="modal">
      <div class="head">
        <h2>{{ modal }}</h2>
        <div class="grow"></div>
        <button @click="close" aria-label="关闭"><X /></button>
      </div>
      <div v-if="mobile && modal === '分享呈光'" class="stack invite-content">
        <img :src="'/via-share.png'" alt="呈光试用二维码" width="174" height="174" />
        <b>长按二维码保存，或复制试用链接</b>
        <input
          readonly
          ref="trialInput"
          aria-label="试用链接"
          :value="trialUrl"
          @click="trialInput?.select()"
        />
        <button class="primary" @click="invite"><Copy />复制试用链接</button>
        <p>
          分享链接只标记商家转介绍渠道，不带照片、店铺或报价。商品和作品默认保存在当前浏览器，开启同步后会备份到账号。若开启云端创作，只有在你同意后才会将商品缩略图、标准品名和文案偏好交给智谱处理。
        </p>
      </div>
      <div v-if="modal === '工作模式'" class="stack">
        <button
          class="choice"
          :class="{ chosen: !online }"
          @click="
            () => {
              online = false
              show()
            }
          "
        >
          离线规则 <small>本地确定性解析，仅支持明确句式</small>
        </button>
        <button
          class="choice"
          :class="{ chosen: online }"
          @click="
            () => {
              online = true
              show()
            }
          "
        >
          {{ data.provider === 'local' ? '本机 AI · Qwen 1.5B' : '实时模型' }} ·
          {{ data.configured ? '已配置' : '尚未配置'
          }}<small>{{
            data.provider === 'local'
              ? '模型在本机运行，文本与照片不会上传'
              : '开启后询单、货单或营销主题会交给所配的云服务'
          }}</small>
        </button>
        <p>商品、核价设置和作品保存在当前浏览器。客户原话仅保留在临时会话中。请复核 AI 生成的内容。</p>
      </div>
      <div v-if="modal === '询单记录'" class="stack">
        <p v-if="!s.messages.length">暂无记录</p>
        <article v-for="(m, i) in s.messages">
          <small>{{ i ? '追加要求' : '客户原话' }}</small>
          <p>{{ m }}</p>
        </article>
        <button
          class="primary"
          @click="
            () => {
              show()
              box?.focus()
            }
          "
        >
          继续补充
        </button>
      </div>
      <div v-if="modal === '核算说明' && calc" class="stack">
        <p>贡献利润 = 整单销售额 − 原料 − 包装 − 运费 − 渠道佣金。利润率按利润除以销售额计算。</p>
        <p>
          {{ money(calc.profit) }} ÷ {{ money(calc.total) }} = {{ calc.margin.toFixed(2) }}%，满足最低
          {{ Math.max(q.target || 0, c.target) }}%。
        </p>
        <p>
          原料按整单分批取整到分。包装按盒，运费按单，自提免运，佣金按整单四舍五入到分。报价默认取单盒预算，可下调。
        </p>
      </div>
      <div v-if="modal === '库存核验' && plan" class="stack">
        <article v-for="l in plan.lines">
          <b>{{ l.name }} · {{ l.id }}</b>
          <p>{{ l.g }} 克 × {{ q.qty }} 盒 = {{ l.g * q.qty! }} 克 / 可售 {{ l.stock }} 克</p>
          <small
            >{{ l.fixed ? '整包' : '散装' }} · {{ l.step }} 克 × {{ l.g / l.step }} 份/盒，试算余
            {{ l.stock - l.g * q.qty! }} 克</small
          >
        </article>
        <p>同品不跨批拼配，试算不会扣库。丰盛优选优先丰富品类与份量，利润优先在满足要求下压低成本。</p>
      </div>
      <textarea v-if="modal === '对客预览'" readonly rows="6" :value="plan?.preview"></textarea>
      <div v-if="modal === '批次详情' && chosen" class="stack">
        <h3>{{ chosen.name }} · {{ chosen.id }}</h3>
        <p>
          {{ chosen.fixed ? '固定包装' : '散装分装' }} · {{ chosen.step }} 克/份 · {{ money(chosen.cost) }}/{{
            chosen.unit
          }}
          · 可售 {{ chosen.stock }} 克
        </p>
        <div class="facts">
          <span v-for="[k, v] in details(chosen)">{{ k }}　{{ v || '未提供' }}</span>
        </div>
        <label
          >每盒克数<input type="number" v-model.number="grams" :step="chosen.step" :min="chosen.step"
        /></label>
        <p v-if="q.qty">
          需 {{ grams * q.qty }} 克 · 按当前克数最多 {{ Math.floor(chosen.stock / grams) || 0 }} 盒
        </p>
        <button
          class="primary"
          :disabled="busy || !grams || banned(chosen)"
          @click="request('lock', { id: chosen.id, g: grams })"
        >
          <LockKeyhole />{{ banned(chosen) ? '客户禁选' : '锁入礼盒并重算' }}
        </button>
        <button class="text" @click="inventory(s.lots.findIndex((l) => l.id === chosen!.id))">
          编辑批次
        </button>
      </div>
      <div v-if="modal === '局部换货' && replacement" class="stack">
        <p>替换 {{ replacement.name }} · {{ replacement.id }}，新批次将锁定，其他未锁定项重新试算。</p>
        <p v-if="!alternate.length">
          没有符合要求的其他批次。必选商品只能换同品批次，可先修改客户要求或录入新批次。
        </p>
        <button
          class="choice"
          v-for="l in alternate"
          @click="request('swap', { id: l.id, other: replacement.id, g: q.weights?.[l.name] || l.step })"
        >
          {{ l.name }} {{ l.id }}<small>{{ l.step }} 克/份 · 可售 {{ weight(l.stock) }}</small>
        </button>
      </div>
      <div v-if="modal === '录入批次'" class="stack">
        <p>
          {{ mode }} · 每行一批，注明包装、净重、价格单位和可售量。解析后需确认。{{
            s.synthetic ? '确认入库将替换合成库存。' : ''
          }}
        </p>
        <textarea rows="6" v-model="raw" :placeholder="stockExample"></textarea
        ><button class="text" @click="raw = stockExample">填入示例</button
        ><button class="primary" :disabled="busy || !raw.trim()" @click="parse">
          {{ busy ? '解析中…' : '解析货单' }}</button
        ><button
          class="outline"
          @click="
            () => {
              inventory()
              s.synthetic ? clearDraft() : add()
            }
          "
        >
          手动录入
        </button>
      </div>
      <div v-if="modal === '批次管理'" class="stack">
        <button
          v-if="s.synthetic && draft.length && draft[0].id === s.lots[0]?.id"
          class="text"
          @click="clearDraft"
        >
          清空草稿，改录自己的批次
        </button>
        <div class="batchtabs">
          <button v-for="(l, i) in draft" :class="{ active: idx === i }" @click="idx = i">
            {{ l.id || '新批次' }}{{ checkLot(l).length ? ' !' : '' }}</button
          ><button @click="add"><Plus /></button>
        </div>
        <template v-if="row">
          <p v-if="checkLot(row).length" class="warn">{{ checkLot(row).join('，') }}</p>
          <div class="fields">
            <label>品名<input v-model.trim="row.name" /></label
            ><label>批号<input v-model.trim="row.id" placeholder="字母、数字与短横线" /></label>
            <label
              >包装方式<select v-model="row.fixed">
                <option :value="false">散装分装</option>
                <option :value="true">固定整包</option>
              </select></label
            >
            <label
              >{{ row.fixed ? '每包净重' : '分装步长' }}（克）<input
                type="number"
                v-model.number="row.step"
                @input="
                  ($event) => {
                    row.step = +($event.target as HTMLInputElement).value
                    sync(row)
                  }
                "
            /></label>
            <label
              >进价（元）<input
                type="number"
                :value="row.cost / 100"
                @change="row.cost = Math.round(+($event.target as HTMLInputElement).value * 100)"
            /></label>
            <label
              >计价单位<select v-model="row.unit" @change="sync(row)">
                <option v-for="u in ['市斤', '公斤', '包', '克']" :value="u">元/{{ u }}</option>
              </select></label
            >
            <label>可售总重（克）<input type="number" v-model.number="row.stock" /></label>
            <label v-for="(name, k) in metaFields"
              >{{ name }}<input v-model.trim="row[k]" placeholder="未提供"
            /></label>
          </div>
          <button class="text danger" @click="remove"><Trash2 />移除此批</button>
        </template>
        <p>
          共 {{ draft.length }} 批，最多 16 批。市斤为 500 克，公斤为 1000 克。请逐批确认，合成样例可移除。
        </p>
        <button class="primary" @click="saveLots" :disabled="busy">确认入库并重算</button>
      </div>
      <form v-if="modal === '核价设置' && cfg" class="stack" @submit.prevent="saveSettings">
        <div class="fields">
          <label
            >单盒售价（元）<input
              v-model.number="sale"
              type="number"
              min=".01"
              step=".01"
              placeholder="取预算上限"
          /></label>
          <label>起订量（盒）<input v-model.number="cfg.moq" type="number" min="1" required /></label>
          <label>销售渠道<input v-model="cfg.channel" required /></label
          ><label
            >佣金（%）<input type="number" v-model.number="cfg.fee" step=".01" min="0" max="100" required
          /></label>
          <label>对客包装名称<input v-model="cfg.pack" required /></label
          ><label
            >每盒包装（元）<input type="number" v-model.number="costBox" step=".01" min="0" required
          /></label>
          <label
            >整单运费（元）<input type="number" v-model.number="freight" step=".01" min="0" required
          /></label>
          <label
            >目标贡献利润率（%）<input type="number" v-model.number="cfg.target" min="0" max="100" required
          /></label>
        </div>
        <p>利润率取询单与设置中更高的门槛。自提时运费按零计，包装名称会出现在对客报价中。</p>
        <button class="primary" :disabled="busy">保存并重算</button>
      </form>
      <div v-if="err" class="error" role="alert">
        {{ err
        }}<button
          v-if="online"
          @click="
            () => {
              online = false
              err = ''
            }
          "
        >
          切换离线规则
        </button>
      </div>
    </section>
  </div>
</template>
<style src="./style.css"></style>
<style src="./studio.css"></style>
