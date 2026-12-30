<script setup lang="ts">
import { ref, computed } from 'vue'
import Growth from './Growth.vue'
const pane = ref('growth')
const pages = [
  ['growth', '推广转化'],
  ['quality', '商家反馈'],
  ['kit', '推广素材'],
]
import {
  LockKeyhole,
  RefreshCw,
  LogOut,
  Download,
  ScanLine,
  MessageCircle,
  ChartColumn,
} from 'lucide-vue-next'
import { visionNames } from './ai/compose'
type Counts = Record<string, number>
type Report = {
  rows: (Counts & { channel: string })[]
  day: number
  total: Counts
  trend: Counts[]
  categories: Counts[]
  modes: (Counts & { mode: string })[]
  reasons: { reason: string; n: number }[]
}
const key = ref(''),
  error = ref(''),
  busy = ref(false),
  days = ref(7),
  scope = ref('photo'),
  report = ref<Report>(),
  time = ref('')
const filters = [
  ['photo', '自选照片'],
  ['demo', '内置示例'],
  ['all', '全部试用'],
]
const reasons: Record<string, string> = {
  crop: '照片裁切',
  design: '海报排版',
  robot: '文案不像我',
  facts: '信息不准',
  name: '认错商品',
  timing: '时机不合适',
  other: '其他',
}
const choices = [
  ['direct', '直接发'],
  ['edited', '改改再发'],
  ['skip', '暂时不发'],
  ['posted', '已发 · 自报'],
]
const stages = [
  ['trials', '完成识图'],
  ['made', '生成成品'],
  ['copied', '复制文案'],
  ['opened', '打开海报'],
]
const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) + '%' : '—')
const dayLabel = (d: number) => new Date(d * 86400000).toISOString().slice(5, 10).replace('-', '/')
const t = computed(() => report.value?.total || {})
const assessed = computed(() => t.value.good + t.value.bad)
const ratings = computed(() =>
  ['art', 'words'].map((k) => {
    const yes = t.value[k + 'Yes'],
      edit = t.value[k + 'Edit'],
      no = t.value[k + 'No']
    return { name: k === 'art' ? '海报' : '文案', yes, edit, no, n: yes + edit + no }
  }),
)
const trend = computed(() => {
  const data = report.value
  if (!data) return []
  return Array.from({ length: days.value }, (_, i) => {
    const d = data.day - days.value + i + 1,
      row = data.trend.find((v) => v.day === d)
    return {
      date: dayLabel(d),
      visitors: row?.visitors || 0,
      creators: row?.creators || 0,
      trials: row?.trials || 0,
      made: row?.made || 0,
      good: row?.good || 0,
      bad: row?.bad || 0,
      votes: row?.votes || 0,
      willing: row?.willing || 0,
      posted: row?.posted || 0,
    }
  })
})
const peak = computed(() => Math.max(1, ...trend.value.map((x) => x.visitors)))
let access = ''
function exit() {
  pane.value = 'growth'
  report.value = undefined
  key.value = access = error.value = ''
}
async function load(period = days.value, group = scope.value) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  const c = new AbortController(),
    timer = window.setTimeout(() => c.abort(), 15000)
  try {
    const input = access || key.value.trim()
    if (!/^[a-zA-Z0-9_-]{32,80}$/.test(input)) throw Error('请检查看板口令')
    const query = (path: string, payload: object) =>
      fetch(path, {
        method: 'POST',
        redirect: 'error',
        credentials: 'omit',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Seaflow': '7', 'X-Report-Key': input },
        body: JSON.stringify(payload),
        signal: c.signal,
      })
    const [quality, growth] = await Promise.all([
      query('/api/report', { scope: group, days: period }),
      query('/api/growth', { qa: 0, days: period }),
    ])
    const response = quality.ok ? growth : quality
    if (response.status === 403) {
      exit()
      throw Error('口令不正确，请重新输入')
    }
    if (response.status === 429) throw Error('操作较频繁，请稍后刷新')
    if (!response.ok) throw Error('统计服务暂不可用，请重试')
    const data = await quality.json()
    data.rows = (await growth.json()).rows
    if (!Array.isArray(data.rows)) throw Error()
    if (!data.total) throw Error()
    access = input
    key.value = ''
    days.value = period
    scope.value = group
    report.value = data
    time.value = new Date().toLocaleTimeString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai' })
  } catch (e) {
    error.value =
      e instanceof Error && /^[\u4e00-\u9fa5]/.test(e.message) ? e.message : '网络不稳定，请稍后重试'
  } finally {
    clearTimeout(timer)
    busy.value = false
  }
}
function csv() {
  const lines = [
    '日期,参与浏览器,生成浏览器,试用照片,生成成品,认对,认错,意愿回答,愿发含已发,自报已发',
    ...trend.value.map((row) => Object.values(row).join(',')),
  ]
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }),
  )
  link.download = '呈光-' + filters.find((x) => x[0] === scope.value)?.[1] + '-' + days.value + '日.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 3000)
}
window.addEventListener('pagehide', exit)
</script>
<template>
  <div class="sea-report">
    <header>
      <div>
        <a href="/"><img src="/light.webp" alt="" />呈光 AI <small>CHENGUANG</small></a
        ><span>经营者看板</span><button v-if="report" :disabled="busy" @click="exit"><LogOut />退出</button>
      </div>
    </header>
    <main v-if="!report" class="report-entry">
      <form @submit.prevent="load()">
        <div class="cover"></div>
        <h1>商家试用看板</h1>
        <p>查看推广渠道、流失步骤、跨天复用与商家反馈。</p>
        <label
          >看板口令<input
            type="password"
            placeholder="仅限经营者查看"
            v-model="key"
            autocomplete="current-password"
            maxlength="80"
            required
        /></label>
        <button class="unlock" :disabled="busy">
          <LockKeyhole />{{ busy ? '正在核对…' : '查看试用数据' }}
        </button>
        <p v-if="error" role="alert">{{ error }}</p>
        <small>关闭或刷新页面后需要重新输入口令。</small>
      </form>
    </main>
    <main v-else :aria-busy="busy">
      <div class="row heading">
        <div>
          <h1>商家试用看板</h1>
          <p>
            北京时间 · {{ dayLabel(report.day - days + 1) }} 至 {{ dayLabel(report.day) }} · {{ time }} 更新
          </p>
        </div>
        <div class="row">
          <button @click="load()" :disabled="busy"><RefreshCw />{{ busy ? '读取中' : '刷新' }}</button
          ><button v-if="pane === 'quality'" @click="csv"><Download />日报</button>
        </div>
      </div>
      <div class="v8-nav">
        <button v-for="[k, title] in pages" :aria-pressed="pane === k" @click="pane = k">{{ title }}</button>
      </div>
      <div v-if="pane !== 'kit'" class="row filters">
        <div v-if="pane === 'quality'">
          <button
            v-for="[id, label] in filters"
            :aria-pressed="scope === id"
            :disabled="busy"
            @click="load(days, id)"
          >
            {{ label }}
          </button>
        </div>
        <div>
          <button v-for="n in [1, 7, 30]" :aria-pressed="days === n" :disabled="busy" @click="load(n)">
            {{ n === 1 ? '今天' : '近 ' + n + ' 天' }}
          </button>
        </div>
      </div>
      <p role="alert" v-if="error">{{ error }}，当前显示上次结果。</p>
      <Growth
        v-if="pane !== 'quality'"
        :rows="report.rows"
        :days="days"
        :kit="pane === 'kit'"
        @kit="pane = 'kit'"
      />
      <template v-else>
        <p class="note" v-if="scope !== 'photo'">
          {{
            scope === 'demo' ? '仅含内置商品示例' : '含内置示例和自选照片，同一浏览器跨组去重'
          }}，请单独看自选照片判断实拍表现。
        </p>
        <div class="metrics">
          <article class="primary">
            <span>参与试用的浏览器</span><strong>{{ t.visitors }}</strong
            ><small>{{ t.creators }} 个生成过成品</small>
          </article>
          <article>
            <span>识图认对率</span><strong>{{ pct(t.good, assessed) }}</strong
            ><small>认对 {{ t.good }} / 明确判断 {{ assessed }}</small>
          </article>
          <article>
            <span>愿意发朋友圈</span><strong>{{ pct(t.willing, t.votes) }}</strong
            ><small>愿发含已发 {{ t.willing }} / 表态 {{ t.votes }}</small>
          </article>
          <article>
            <span>自报已经发出</span><strong>{{ t.posted }}</strong
            ><small>份成品 · {{ t.posters }} 个浏览器</small>
          </article>
        </div>
        <div class="note" v-if="!t.trials">
          <b>还没有这组试用记录</b>
          <p>
            商家选图后，在「确认商品」页自愿开启匿名统计，数据才会出现在这里。可切换内置示例或扩大日期范围。
          </p>
        </div>
        <div class="note" v-else>
          共有 {{ t.trials }} 张照片参与统计，{{ t.made }} 张生成了成品。{{
            t.voters
          }}
          个浏览器回答过发布意愿，其中 {{ t.advocates }} 个至少有一次愿意发或已发。{{
            assessed < 20 || t.votes < 20 ? '反馈较少，请结合样本量解读比例。' : ''
          }}
        </div>
        <div class="panels">
          <section>
            <h2><ChartColumn />每天有多少人试用</h2>
            <p>每天按浏览器去重 · <i></i>参与 <i class="gold"></i>已生成</p>
            <div class="chart">
              <div v-for="(d, i) in trend" :title="d.date + ' 参与 ' + d.visitors + '，生成 ' + d.creators">
                <b v-if="days !== 30">{{ d.visitors }}</b>
                <div class="bar">
                  <div :style="{ height: (100 * d.visitors) / peak + 'px' }"></div>
                  <div :style="{ height: (100 * d.creators) / peak + 'px' }"></div>
                </div>
                <span>{{ days !== 30 || i % 6 === 0 || i === 29 ? d.date : '' }}</span>
              </div>
            </div>
          </section>
          <section>
            <h2>照片用到了哪一步</h2>
            <div class="counts" v-for="[key, title] in stages">
              <span>{{ title }}</span>
              <div><div :style="{ width: pct(t[key], t.trials) }"></div></div>
              <b>{{ t[key] }}</b>
            </div>
            <p>按选图次数去重，重写不累加。复制和打开可分别发生，均不代表已发布。</p>
          </section>
          <section>
            <h2><ScanLine />商品认得准吗</h2>
            <div class="boxes">
              <div
                v-for="[name, n] in [
                  ['认对', t.good],
                  ['认错', t.bad],
                  ['不确定', t.unsure],
                  ['无定论', t.unresolved],
                ]"
              >
                <b>{{ n }}</b
                >{{ name }}
              </div>
            </div>
            <p>
              有明确判断 {{ assessed }} 张，另有
              {{ t.trials - assessed - t.unsure - t.unresolved }} 张有建议但未评价。无定论含
              {{ t.conflict }} 张识别分歧。生成前改名 {{ t.changed }} 次，不计作认错。
            </p>
            <table v-if="report.modes.length">
              <thead>
                <tr>
                  <th>识图方式</th>
                  <th>总图</th>
                  <th>无定论</th>
                  <th>对 / 错</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="m in report.modes">
                  <td>{{ m.mode === 'cloud' ? '智谱' : '本机' }}</td>
                  <td>{{ m.trials }}</td>
                  <td>{{ m.unresolved }}</td>
                  <td>{{ m.good }} / {{ m.bad }}</td>
                </tr>
              </tbody>
            </table>
          </section>
          <section>
            <h2>哪些商品容易认错</h2>
            <table v-if="report.categories.length">
              <thead>
                <tr>
                  <th>建议品名</th>
                  <th>建议数</th>
                  <th>对 / 错</th>
                  <th>认对率</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="c in report.categories">
                  <td>{{ visionNames[c.guess] }}</td>
                  <td>{{ c.trials }}</td>
                  <td>{{ c.good }} / {{ c.bad }}</td>
                  <td>{{ pct(c.good, c.good + c.bad) }}</td>
                </tr>
              </tbody>
            </table>
            <p v-else>暂无可核对的商品建议。</p>
            <p>按最初建议的品类分组。认对率只用明确回答的「认对了」和「认错了」计算。</p>
          </section>
          <section>
            <h2><MessageCircle />商家会发朋友圈吗</h2>
            <div class="counts" v-for="[key, title] in choices">
              <span>{{ title }}</span>
              <div><div :style="{ width: pct(t[key], t.votes) }"></div></div>
              <b>{{ t[key] }}</b>
            </div>
            <p>
              按成品最后一次表态统计，{{ t.made - t.votes }} 份未表态。已发为商家自报，无法核验微信发布记录。
            </p>
          </section>
          <section>
            <h2>海报和文案能直接用吗</h2>
            <table>
              <thead>
                <tr>
                  <th>成品</th>
                  <th>直接用</th>
                  <th>要改</th>
                  <th>不合适</th>
                  <th>直接用率</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in ratings">
                  <td>{{ r.name }}</td>
                  <td>{{ r.yes }}</td>
                  <td>{{ r.edit }}</td>
                  <td>{{ r.no }}</td>
                  <td>{{ pct(r.yes, r.n) }}</td>
                </tr>
              </tbody>
            </table>
            <h3>想改或不发的主要原因</h3>
            <div class="chips">
              <span v-for="r in report.reasons">{{ reasons[r.reason] }} · {{ r.n }}</span>
            </div>
            <p v-if="!report.reasons.length">还没有商家选择原因。</p>
          </section>
        </div>
        <footer>
          范围为试用开始日落在所选时间内、自愿参加的浏览器。跨设备或清除缓存可能重复计数，多人共用一个浏览器会合并。仅统计成功提交的数据。比例无样本时显示「—」。
        </footer>
      </template>
    </main>
  </div>
</template>
<style scoped>
.sea-report {
  background: #f3f6f2;
  color: #163e36;
  min-height: 100dvh;
  font:
    1rem/1.55 -apple-system,
    BlinkMacSystemFont,
    'PingFang SC',
    sans-serif;
}
.sea-report * {
  box-sizing: border-box;
}
header {
  background: #fff;
  border-bottom: 1px solid #dfe8df;
}
header > div,
main {
  width: min(1100px, 94%);
  margin: auto;
}
header > div,
header a,
button,
h2,
.row,
.filters > div {
  display: flex;
  align-items: center;
  gap: 8px;
}
header > div {
  height: 66px;
  gap: 16px;
}
header button {
  margin-left: auto;
}
header a {
  font: 700 23px serif;
  text-decoration: none;
  color: #104a3c;
}
header img {
  background: #084d40;
  padding: 4px;
  border-radius: 9px;
  width: 34px;
}
header span,
small,
p,
footer,
.note {
  font-size: 0.875rem;
  color: #4a675f;
  line-height: 1.65;
}
header small {
  letter-spacing: 2px;
  font: 700 12px sans-serif;
}
header span {
  border-left: 1px solid #c7d8ce;
  padding-left: 16px;
}
main {
  padding: 30px 0;
}
button,
input {
  font: inherit;
  border-radius: 10px;
  border: 1px solid #d6e2dc;
  padding: 10px 13px;
  background: white;
  color: #155c4c;
}
button {
  cursor: pointer;
  justify-content: center;
  font-weight: 600;
  font-size: 0.9rem;
}
button:hover {
  background: #eff8f1;
}
button:disabled {
  opacity: 0.55;
}
button svg,
h2 svg {
  width: 19px;
  height: 19px;
}
h1,
h2,
h3,
p {
  margin: 0;
}
h1 {
  font:
    700 1.85rem/1.4 'Songti SC',
    serif;
}
h2 {
  font-size: 1.125rem;
  margin-bottom: 12px;
}
h3 {
  font-size: 1rem;
  margin: 18px 0 6px;
}
.report-entry {
  display: grid;
  min-height: 78vh;
  place-items: center;
}
form,
article,
section {
  background: white;
  border: 1px solid #e0e8df;
  border-radius: 18px;
  padding: 22px;
  min-width: 0;
}
form {
  width: min(100%, 430px);
  box-shadow: 0 14px 50px #183a3210;
  padding: 26px;
  overflow: hidden;
}
.cover {
  height: 142px;
  margin: -26px -26px 24px;
  background: #faeacf url('/studio/coast.webp') center 55% / cover;
}
form p {
  margin: 6px 0 22px;
}
form label {
  font-weight: 600;
}
form input,
.unlock {
  width: 100%;
  padding: 13px;
  margin: 7px 0 12px;
  font-size: 1rem;
}
form small {
  display: block;
  text-align: center;
}
[role='alert'] {
  color: #a23715;
  margin: 10px 0;
}
.heading,
.filters {
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.filters {
  margin: 22px 0 14px;
}
.filters > div {
  background: #e4ece6;
  padding: 4px;
  border-radius: 13px;
  gap: 0;
}
.filters button {
  border: none;
  background: transparent;
  padding: 9px 18px;
}
.filters button[aria-pressed='true'],
.primary,
.unlock {
  background: #075b4e;
  color: white;
}
.unlock:hover {
  background: #064e43;
}
.metrics,
.panels {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}
article span {
  font-size: 0.9375rem;
  font-weight: 600;
}
article strong {
  font-size: 2.25rem;
  letter-spacing: -1px;
  display: block;
  line-height: 1.4;
  margin: 6px 0;
}
.primary small {
  color: #d2efe3;
}
.note {
  background: #e5ede4;
  padding: 12px 18px;
  border-radius: 12px;
  margin: 15px 0;
}
.note b {
  font-size: 1rem;
  color: #104a3b;
}
.panels {
  grid-template-columns: 1fr 1fr;
}
.chart {
  display: flex;
  align-items: flex-end;
  height: 165px;
  justify-content: center;
  gap: 2px;
}
.chart > div {
  flex: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  min-width: 0;
  font-size: 0.8125rem;
}
.chart span {
  width: 100%;
  text-align: center;
  height: 20px;
  white-space: nowrap;
  font-size: 0.75rem;
  color: #55736a;
}
.chart > div:last-child span {
  text-align: right;
  direction: rtl;
}
.chart > div:first-child span {
  text-align: left;
}
.bar {
  width: 80%;
  max-width: 48px;
  display: flex;
  gap: 1px;
  align-items: flex-end;
  margin: 5px 0;
  border-bottom: 1px solid #cddcd4;
}
.bar > div {
  background: #16846e;
  flex: 1;
  border-radius: 3px 3px 0 0;
}
.bar > div + div,
i.gold {
  background: #e9a451;
}
i {
  display: inline-block;
  background: #16846e;
  width: 10px;
  height: 10px;
  margin: 0 2px 0 6px;
}
.counts {
  display: grid;
  align-items: center;
  grid-template-columns: 6.4em 1fr 3em;
  gap: 8px;
  margin: 12px 0;
  font-size: 0.9375rem;
}
.counts > b {
  text-align: right;
}
.counts > div {
  height: 10px;
  background: #ebf1ec;
  border-radius: 6px;
  overflow: hidden;
}
.counts > div > div {
  height: 100%;
  max-width: 100%;
  background: #13816d;
  border-radius: 6px;
  width: 0;
}
.boxes {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  text-align: center;
  gap: 4px;
  margin-bottom: 12px;
}
.boxes > div,
.chips span {
  background: #f2f6ef;
  border-radius: 8px;
  padding: 8px;
  font-size: 0.875rem;
}
.boxes b {
  display: block;
  font-size: 1.25rem;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
  margin: 12px 0;
}
th,
td {
  padding: 10px 0;
  text-align: right;
  border-bottom: 1px solid #e2ece5;
  font-variant-numeric: tabular-nums;
}
th {
  color: #547368;
  font-size: 0.875rem;
}
td:first-child,
th:first-child {
  text-align: left;
}
footer {
  padding: 20px 0;
}
@media (max-width: 780px) {
  .metrics {
    grid-template-columns: 1fr 1fr;
    gap: 9px;
  }
  .panels {
    grid-template-columns: 1fr;
  }
  .heading h1 {
    font-size: 1.5rem;
  }
  main {
    padding: 20px 0;
  }
  .filters {
    gap: 6px;
    margin: 16px 0 12px;
  }
  .filters > div {
    width: 100%;
  }
  .filters button {
    flex: 1;
    padding: 8px 2px;
  }
  article {
    padding: 13px;
  }
  article strong {
    font-size: 1.8rem;
  }
  section {
    padding: 16px;
  }
  header small {
    display: none;
  }
  article span,
  small,
  .heading p {
    font-size: 0.875rem;
  }
  .chart span {
    font-size: 0.75rem;
  }
  header > div {
    gap: 10px;
  }
  .heading > .row {
    gap: 5px;
  }
  .heading button {
    padding: 8px;
    font-size: 0.875rem;
  }
}
@media (max-width: 365px) {
  section {
    padding: 12px;
  }
  .boxes > div {
    padding: 5px 1px;
  }
  th {
    font-size: 0.81rem;
  }
  .chart span {
    font-size: 0.75rem;
  }
  article {
    padding: 10px;
  }
}
.v8-nav {
  display: flex;
  margin: 20px 0 10px;
  border-bottom: 1px solid #c7dbd3;
  gap: 20px;
}
.v8-nav button {
  font-size: 1rem;
  border: 0;
  border-radius: 0;
  padding: 9px 2px;
  border-bottom: 3px solid transparent;
  color: #506961;
  background: transparent;
}
.v8-nav button[aria-pressed='true'] {
  color: #075e50;
  border-color: #075e50;
}
.v8-nav + .filters {
  margin-top: 12px;
}
@media (max-width: 520px) {
  .v8-nav {
    gap: 0;
    justify-content: space-between;
  }
  .v8-nav button {
    flex: 1;
    font-size: 0.95rem;
  }
}
.sea-report button {
  transition:
    background-color 0.14s,
    color 0.14s;
  white-space: nowrap;
}
.sea-report .filters > div:only-child {
  margin-left: auto;
}
.sea-report .filters > div:only-child button {
  min-width: 77px;
}
</style>
