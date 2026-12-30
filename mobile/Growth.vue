<script setup lang="ts">
import { computed, ref } from 'vue'
import { Copy, Download, QrCode, Repeat2, ChartNoAxesCombined, Check } from 'lucide-vue-next'
import channels from './channels.json'
type Count = Record<string, number>
type Row = Count & { channel: string }
const p = defineProps<{ rows: Row[]; days: number; kit: boolean }>()
const emit = defineEmits<{ kit: [] }>()
const options = [...channels, { id: 'direct', name: '直接或未知', copy: '', hint: '' }]
const selected = ref(''),
  source = ref(channels[0]),
  state = ref(''),
  manual = ref('')
const link = computed(() => location.origin + '/?via=' + source.value.id)
const invite = computed(
  () =>
    source.value.copy +
    '\n\n' +
    link.value +
    '\n\n如果愿意帮忙改进，可以勾选「参与匿名试用统计」，告诉我们认得准不准、成品愿不愿意发。',
)
const pct = (n: number, b: number) => (b ? Math.round((n / b) * 100) + '%' : '—')
const label = (id: string) => options.find((o) => o.id === id)?.name || '全部渠道'
const keys = [
  'visitors',
  'newcomers',
  'picked',
  'loaded',
  'checked',
  'submitted',
  'made',
  'used',
  'returned',
  'reused',
  'base1',
  'base7',
  'nextDay',
  'week',
  'demo',
  'demoOnly',
  'multiple',
  'savedMade',
  'savedUsed',
]
const lines = computed(() =>
  options
    .map((o) => ({ id: o.id, name: o.name, n: p.rows.find((r) => r.channel === o.id) || ({} as Count) }))
    .sort((a, b) => (b.n.visitors || 0) - (a.n.visitors || 0)),
)
const n = computed(
  () =>
    Object.fromEntries(
      keys.map((k) => [
        k,
        p.rows.filter((r) => !selected.value || r.channel === selected.value).reduce((a, r) => a + r[k], 0),
      ]),
    ) as Count,
)
const steps = [
  ['visitors', '参与试用', ''],
  ['picked', '选了商品照', '让商家先看样例效果，再换成店里的商品照。'],
  ['loaded', '照片读取成功', '检查照片格式、文件大小和读取失败提示。'],
  ['checked', '到达品名核对', '检查识图等待时间，并提示商家也能选择本机处理。'],
  ['submitted', '点击生成', '检查认错的品类，提醒商家可以手填品名，售价可以留空。'],
  ['made', '生成成品', '检查文案生成、超时回退和海报绘制是否顺畅。'],
  ['used', '复制或打开保存页', '查看商家反馈，判断需要调整海报样式还是文案语气。'],
]
const funnel = computed(() =>
  steps.map(([k, name, tip], i) => {
    const num = n.value[k],
      prior = i ? n.value[steps[i - 1][0]] : num
    return { k, name, num, prior, loss: prior - num, tip }
  }),
)
const bottleneck = computed(
  () =>
    funnel.value
      .slice(1)
      .filter((x) => x.loss > 0)
      .sort((a, b) => b.loss - a.loss)[0],
)
function chooseChannel(o: (typeof channels)[number]) {
  source.value = o
  state.value = manual.value = ''
}
function change(id: string) {
  selected.value = selected.value === id ? '' : id
}
async function copy(value: string, tag: string) {
  manual.value = ''
  try {
    await navigator.clipboard.writeText(value)
    state.value = tag + '已复制'
  } catch {
    manual.value = value
    state.value = '请长按下方内容复制'
  }
}
function download() {
  const fields = [
    '参与',
    '首次参与',
    '选图',
    '读图',
    '核对',
    '提交',
    '成品',
    '复制或保存页',
    '跨日回访',
    '跨日复用',
    '次日到期',
    '七日到期',
    '次日复用',
    '七日内复用',
    '生成示例',
    '仅生成示例',
    '多次出图',
    '已有照片出新图',
    '已有照片新作复制或保存页',
  ]
  const rows = [['首次渠道', ...fields], ...lines.value.map((r) => [r.name, ...keys.map((k) => r.n[k] || 0)])]
  const el = document.createElement('a')
  el.download = '呈光-渠道转化-' + p.days + '天.csv'
  el.href = URL.createObjectURL(
    new Blob(['\uFEFF' + rows.map((r) => r.join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }),
  )
  el.click()
  setTimeout(() => URL.revokeObjectURL(el.href), 2000)
}
</script>
<template>
  <div class="growth">
    <div v-if="kit" class="kit-wrap">
      <div class="sources">
        <h2>准备发到哪里？</h2>
        <button
          v-for="o in channels"
          :key="o.id"
          :aria-pressed="source.id === o.id"
          @click="chooseChannel(o)"
        >
          <span
            ><b>{{ o.name }}</b
            ><small>{{ o.hint }}</small></span
          ><Check v-if="source.id === o.id" />
        </button>
      </div>
      <div class="kit-main">
        <div class="qr-head">
          <div><img src="/light.webp" alt="" /> 呈光 AI · 商家试用</div>
          <h2>拍张商品照，配好朋友圈</h2>
          <div class="qrcode">
            <img :src="'/via-' + source.id + '.png'" :alt="source.name + '专属二维码'" />
          </div>
          <p>{{ source.name }} · 微信扫码试用</p>
        </div>
        <div class="kit-body">
          <h3>邀请文案</h3>
          <p class="invite-text">{{ invite }}</p>
          <div class="actions">
            <button @click="copy(invite, '邀请文案')"><Copy />复制邀请</button>
            <button @click="copy(link, '链接')">仅复制链接</button>
            <a :href="'/via-' + source.id + '.png'" :download="'呈光-' + source.name + '.png'"
              ><QrCode />下载二维码</a
            >
          </div>
          <p role="status" v-if="state">{{ state }}</p>
          <textarea
            aria-label="手动复制"
            v-if="manual"
            readonly
            :value="manual"
            rows="6"
            @click="($event.target as HTMLTextAreaElement).select()"
          />
        </div>
      </div>
      <p class="legend">
        每个入口只带渠道标记。请分开发送，同一链接转发到其他地方仍保留原标记。商家从站内「分享试用」复制的链接标为商家转介绍。
      </p>
    </div>
    <template v-else>
      <div class="flex scope-tip" v-if="selected">
        <b>当前渠道 · {{ label(selected) }}</b
        ><button @click="selected = ''">取消筛选</button>
      </div>
      <div class="score">
        <div>
          <span>参与浏览器</span><b>{{ n.visitors }}</b
          ><small>首次参与 {{ n.newcomers }}</small>
        </div>
        <div>
          <span>自选照出图率</span><b>{{ pct(n.made, n.visitors) }}</b
          ><small>出图 {{ n.made }} / 参与 {{ n.visitors }}</small>
        </div>
        <div>
          <span>跨日回访</span><b>{{ n.returned }}</b
          ><small>含只回来查看</small>
        </div>
        <div>
          <span>跨日复用</span><b>{{ n.reused }}</b
          ><small>不同日期再次出图</small>
        </div>
      </div>
      <div class="tip" v-if="bottleneck">
        <b
          >流失最多的一步 · {{ bottleneck.prior }} 个浏览器中，{{ bottleneck.loss }} 个未到「{{
            bottleneck.name
          }}」</b
        >
        <p>{{ bottleneck.tip }}</p>
      </div>
      <div class="lead" v-if="!rows.length">
        <div>
          <b>还没有参与记录</b>
          <p>用不同渠道的专属链接邀请商家。自愿参与后，数据会出现在这里。</p>
        </div>
        <button @click="emit('kit')"><QrCode />领取推广素材</button>
      </div>
      <section class="source-list">
        <div class="flex">
          <h2>商家从哪里来</h2>
          <button @click="download"><Download />渠道报表</button>
        </div>
        <p>按近 30 天首次记录的渠道分组。点渠道查看对应步骤，再点一次取消。</p>
        <div class="channel-row header">
          <span>渠道</span><span>参与</span><span>出图</span><span>出图率</span><span>复用</span>
        </div>
        <button
          v-for="r in lines"
          class="channel-row"
          :aria-pressed="selected === r.id"
          :key="r.id"
          @click="change(r.id)"
        >
          <span>{{ r.name }}</span
          ><span>{{ r.n.visitors || 0 }}</span
          ><span>{{ r.n.made || 0 }}</span
          ><span>{{ pct(r.n.made, r.n.visitors) }}</span
          ><span>{{ r.n.reused || 0 }}</span>
        </button>
      </section>
      <div class="flex selector">
        <b>{{ label(selected) }} · {{ days === 1 ? '今天' : '近 ' + days + ' 天' }}</b
        ><button v-if="selected" @click="selected = ''">查看全部渠道</button>
      </div>
      <div class="breakdown">
        <section>
          <h2><ChartNoAxesCombined />商家停在哪一步</h2>
          <p>同一浏览器只计最远一步。选图及后续步骤只看自选照，未继续也可能是还在操作。</p>
          <div class="meter header">
            <span>步骤</span><span>到达</span><span>上步转化</span><span>未继续</span>
          </div>
          <div class="meter" v-for="r in funnel" :class="{ focus: bottleneck?.k === r.k }">
            <span>{{ r.name }}</span
            ><b>{{ r.num }}</b
            ><span>{{ r.k === 'visitors' ? '—' : pct(r.num, r.prior) }}</span
            ><span>{{ r.k === 'visitors' ? '—' : r.loss }}</span>
            <i><i :style="{ width: pct(r.num, n.visitors) }"></i></i>
          </div>
          <p>
            {{ n.demo }} 个浏览器生成过示例，其中
            {{ n.demoOnly }} 个尚未用自选照片出图。打开保存页不代表已保存或发布。
          </p>
        </section>
        <section>
          <h2><Repeat2 />有没有再来做图</h2>
          <p>
            本期
            <b>{{ n.multiple }}</b>
            个浏览器多次出图。新拍或用已有商品做新版各计一次，切换模板和查看旧作不累加。
          </p>
          <p>
            本期使用已有照片做新海报的浏览器有 <b>{{ n.savedMade }}</b> 个，复制文案或打开保存页的有
            <b>{{ n.savedUsed }}</b> 个。这些新作计入复用，不计入上方新选照片的步骤。
          </p>
          <p>跨日回访指不同日期再次参与。跨日复用要求至少两天用自选照片出图，且最近一次在本期。</p>
          <div class="repeat">
            <div>
              <span>次日复用率</span><strong>{{ pct(n.nextDay, n.base1) }}</strong>
              <p>{{ n.nextDay }} / {{ n.base1 }} 个已到期</p>
            </div>
            <div>
              <span>7 日内复用率</span><strong>{{ pct(n.week, n.base7) }}</strong>
              <p>{{ n.week }} / {{ n.base7 }} 个已到期</p>
            </div>
          </div>
          <p>
            按所选期间首次用自选照片出图的浏览器分组。次日看第二天，7
            日内看之后七个自然日。完整观察期结束后才纳入分母。
          </p>
          <div class="tip" v-if="days < 9 || !n.base7">
            七日复用需要完整七天的后续数据。{{ days < 9 ? '请切换到近 30 天查看。' : '当前还没有到期样本。' }}
          </div>
          <h3>统计范围</h3>
          <p>
            只记录自愿参与的浏览器，不包含未参与者。后续才同意的商家从当前步骤计入并包含前序步骤。刷新不会增加当天人数，跨设备、清缓存和重新开启可能重复。只保留近
            30 天的观察范围，采用北京时间。没有可计算样本时显示「—」。
          </p>
        </section>
      </div>
    </template>
  </div>
</template>
<style scoped>
.growth {
  color: #123f36;
  margin-top: 16px;
  line-height: 1.5;
}
.growth h2,
.growth h3,
.growth p {
  margin: 0;
}
.growth h2 {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 1.14rem;
}
.growth h3 {
  margin-top: 20px;
  font-size: 1rem;
}
.growth p,
.growth small,
.header {
  color: #49685f;
  font-size: 0.9rem;
  line-height: 1.65;
}
.growth p {
  margin-top: 7px;
}
.growth small {
  display: block;
}
.growth button,
.growth a {
  border: 1px solid #cbded5;
  border-radius: 10px;
  background: white;
  padding: 9px 13px;
  color: #115849;
  font-size: 0.94rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  text-decoration: none;
}
.growth svg {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}
.growth button:hover,
.growth button[aria-pressed='true'] {
  background: #dff0e6;
  border-color: #79ae96;
}
.growth .score,
.breakdown,
.kit-wrap,
.repeat {
  display: grid;
  gap: 14px;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.growth section,
.score > div,
.kit-main,
.sources {
  padding: 22px;
  border-radius: 17px;
  background: white;
  border: 1px solid #dbe6dd;
  min-width: 0;
}
.score > div:first-child {
  background: #075b4e;
  color: white;
}
.score > div:first-child small {
  color: #d2efe3;
}
.score b {
  display: block;
  font-size: 2.15rem;
  letter-spacing: -1px;
}
.flex,
.lead,
.sources button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.lead,
.tip {
  padding: 15px;
  border-radius: 12px;
  background: #f9efdc;
  color: #784520;
  margin: 15px 0;
  font-size: 0.95rem;
}
.lead p,
.tip p {
  color: #664b32;
}
.lead button {
  flex-shrink: 0;
}
.source-list {
  margin-top: 16px;
}
.growth .channel-row,
.meter {
  display: grid;
  grid-template-columns: 1.6fr repeat(4, 1fr);
  text-align: right;
  align-items: center;
  border: none;
  border-top: 1px solid #e7eee9;
  border-radius: 0;
  width: 100%;
  padding: 11px 8px;
  gap: 4px;
  font-variant-numeric: tabular-nums;
}
.channel-row span:first-child,
.meter span:first-child {
  text-align: left;
}
.growth .header {
  border-top: 0;
  font-size: 0.875rem;
  margin-top: 5px;
  color: #58766b;
}
.selector {
  min-height: 60px;
}
.breakdown {
  grid-template-columns: 1.12fr 1fr;
}
.meter {
  grid-template-columns: 2fr 0.6fr 1.25fr 1fr;
  font-size: 0.94rem;
  border: 0;
  padding: 8px 0;
}
.meter i {
  grid-column: 1/-1;
  height: 6px;
  background: #ecf1ed;
  border-radius: 5px;
  display: block;
}
.meter i i {
  background: #167964;
  width: 0;
}
.meter.focus span:last-of-type {
  color: #ad451c;
  font-weight: 700;
}
.meter.focus i i {
  background: #d9883d;
}
.repeat {
  grid-template-columns: repeat(2, 1fr);
  margin: 18px 0;
  gap: 8px;
}
.repeat > div {
  padding: 16px;
  background: #eef6f0;
  border-radius: 12px;
  font-size: 0.94rem;
}
.repeat strong {
  display: block;
  font-size: 1.7rem;
}
.kit-wrap {
  grid-template-columns: 0.72fr 1.3fr;
  align-items: start;
}
.kit-main {
  grid-column: 2;
  grid-row: 1/3;
  padding: 0;
  overflow: hidden;
}
.sources button {
  width: 100%;
  margin-top: 10px;
  justify-content: space-between;
  text-align: left;
}
.qr-head {
  background: #064b40;
  color: #fff5db;
  text-align: center;
  padding: 24px;
}
.qr-head h2 {
  justify-content: center;
  font-family: 'Songti SC', serif;
  font-size: 1.55rem;
  margin: 12px 0;
}
.qr-head img {
  width: 26px;
  vertical-align: middle;
}
.qr-head .qrcode img {
  width: 180px;
  max-width: 100%;
  border-radius: 10px;
}
.qr-head p {
  color: #f8ddb6;
}
.kit-body {
  padding: 18px;
}
.kit-body h3 {
  margin: 0;
}
.growth .invite-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: 1rem;
  color: #193f36;
}
.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 16px;
}
.actions button:first-child,
.lead button {
  background: #075b4e;
  color: white;
}
.kit-body textarea {
  margin-top: 8px;
  width: 100%;
  padding: 8px;
}
@media (max-width: 760px) {
  .growth .score {
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .score b {
    font-size: 1.7rem;
  }
  .growth .score > div,
  .growth section,
  .sources {
    padding: 14px;
  }
  .score span,
  .growth small {
    font-size: 0.875rem;
  }
  .kit-wrap,
  .breakdown {
    grid-template-columns: minmax(0, 1fr);
  }
  .kit-main {
    grid-column: auto;
    grid-row: auto;
  }
  .sources {
    display: flex;
    gap: 7px;
    flex-wrap: wrap;
  }
  .sources h2 {
    width: 100%;
  }
  .sources button {
    width: auto;
    margin: 0;
  }
  .sources small,
  .sources svg {
    display: none;
  }
  .growth button,
  .growth a {
    padding: 8px;
    font-size: 0.875rem;
  }
  .lead {
    flex-wrap: wrap;
  }
  .growth .channel-row,
  .meter {
    padding: 10px 0;
    font-size: 0.875rem;
    gap: 3px;
  }
  .growth .channel-row {
    grid-template-columns: 1.7fr 0.8fr 0.8fr 1.2fr 0.8fr;
  }
  .repeat > div {
    padding: 11px 8px;
  }
  .qr-head {
    padding: 18px 9px;
  }
  .qr-head h2 {
    font-size: 1.23rem;
  }
  .meter {
    grid-template-columns: 1.9fr 0.5fr 1.12fr 0.9fr;
  }
  .growth h2 {
    font-size: 1.04rem;
  }
}
.scope-tip {
  margin: 8px 0 12px;
}
.growth .channel-row {
  margin: 0;
  transition: background-color 0.14s;
}
.growth button.channel-row {
  min-height: 45px;
}
.growth .channel-row[aria-pressed='true'] {
  color: #084237;
  border-radius: 8px;
}
.growth button.channel-row span:first-child {
  padding-left: 4px;
}
.growth .channel-row span:last-child {
  padding-right: 5px;
}
.growth .header {
  margin-top: 6px;
}
.growth .actions button:first-child:hover,
.growth .lead button:hover {
  background: #03483e;
  color: white;
}
</style>
