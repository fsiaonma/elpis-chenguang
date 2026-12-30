<script setup lang="ts">
import { tr, english, localize } from '../app/pages/locale'
import { demo } from '../app/pages/runtime'
import Backup from './Backup.vue'
import { accessKind, closeBackup, initialMode } from './access'
import { ref, computed, onMounted, onUnmounted, watch, shallowRef } from 'vue'
import {
  Cloud,
  CircleCheck,
  CloudOff,
  CloudUpload,
  CloudDownload,
  LogOut,
  RefreshCw,
  ChevronDown,
  ShieldCheck,
  LoaderCircle,
} from 'lucide-vue-next'
import { accountId, readFrame, settleFrame, type LibraryFrame, type LibraryData } from '../app/pages/library'
import {
  cloudState,
  download,
  upload,
  hasContent,
  combineLibraries,
  VaultError,
  encode,
  type Remote,
} from './sync'
const p = defineProps<{ page: string; editing: boolean }>()
const emit = defineEmits<{ loaded: [LibraryData]; go: [string]; status: [boolean] }>()
const label = decodeURIComponent(document.documentElement.dataset.label || '')
const guest = shallowRef<LibraryData>(),
  local = shallowRef<LibraryFrame>(),
  remote = shallowRef<Remote>()
const busy = ref(''),
  issue = ref(''),
  details = ref(false),
  conflict = ref(false),
  expired = ref(false),
  choosing = ref(false),
  useLocal = ref(false),
  confirmCloud = ref(false)
const login = computed(() =>
  demo
    ? '?account=demo' + (english.value ? '&lang=en' : '') + '#shop'
    : '/signin-with-chatgpt?return_to=' + encodeURIComponent('/?merchant=1#shop'),
)
const logout = computed(() =>
  demo
    ? '?account=exit' + (english.value ? '&lang=en' : '') + '#shop'
    : '/signout-with-chatgpt?return_to=' + encodeURIComponent('/#shop'),
)
const enabled = computed(() => !!local.value?.mark.enabled)
const pending = computed(() => !!local.value && local.value.change !== local.value.mark.clean)
const guestReady = computed(() => guest.value && hasContent(guest.value) && !local.value?.mark.imported)
const available = computed(() => !!remote.value?.rev)
const filled = computed(() => !!local.value && hasContent(local.value.data))
const timeText = (ms: number) =>
  new Date(ms).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
const title = computed(
  () =>
    busy.value ||
    (expired.value
      ? '请重新登录'
      : issue.value
        ? '同步未完成'
        : conflict.value
          ? '两边都有修改'
          : !enabled.value
            ? available.value
              ? '找到云端店铺'
              : '开启云同步'
            : pending.value
              ? '等待上传'
              : '已同步'),
)
const stats = (d: LibraryData | NonNullable<Remote['data']>) =>
  d.products.length + ' 款商品 · ' + d.works.length + ' 份海报'
let timer = 0,
  interval = 0,
  again = false
type Mode = 'check' | 'start' | 'import' | 'merge' | 'restore' | 'pause'
const retryMode = ref<Mode>('check')
function schedule() {
  if (!accountId) return
  if (busy.value) {
    again = true
    return
  }
  clearTimeout(timer)
  timer = window.setTimeout(() => run(), 400)
}
function onSave() {
  void readFrame()
    .then((v) => {
      local.value = v
      if (v.mark.enabled) schedule()
    })
    .catch(() => {
      issue.value = '本机存储不可用。'
    })
}
function wake() {
  if (document.visibilityState === 'visible' && accountId) schedule()
}
function pageshow(e: PageTransitionEvent) {
  if (e.persisted) location.reload()
}
onMounted(() => {
  window.addEventListener('pageshow', pageshow)
  if (!accountId) return
  void run(initialMode(accountId))
  window.addEventListener('seaflow-save', onSave)
  window.addEventListener('online', schedule)
  document.addEventListener('visibilitychange', wake)
  interval = window.setInterval(() => {
    if (enabled.value && !conflict.value && !busy.value) wake()
  }, 60000)
})
onUnmounted(() => {
  clearTimeout(timer)
  clearInterval(interval)
  window.removeEventListener('pageshow', pageshow)
  window.removeEventListener('online', schedule)
  document.removeEventListener('visibilitychange', wake)
  window.removeEventListener('seaflow-save', onSave)
})
watch(conflict, (v) => {
  if (v && p.page === 'shop') window.scrollTo({ top: 0 })
})
watch(enabled, (value) => emit('status', value))
watch(
  () => p.page,
  () => {
    confirmCloud.value = false
    if (p.page === 'shop' && accountId && !busy.value && !conflict.value) schedule()
  },
)
async function run(mode: Mode = 'check') {
  if (busy.value || !accountId) return
  clearTimeout(timer)
  busy.value = '正在核对云端'
  issue.value = ''
  expired.value = false
  try {
    const before = await readFrame()
    local.value = before
    if (!before.mark.imported && !guest.value) guest.value = (await readFrame(true)).data
    const mark = before.mark
    if (mode === 'pause') {
      await settleFrame(before, { ...mark, enabled: false })
      local.value = await readFrame()
      conflict.value = details.value = false
      return
    }
    const prior = remote.value?.rev
    const current = await cloudState(mode === 'check' ? prior : undefined)
    const server = current.same ? remote.value! : current
    remote.value = server
    if (mode === 'check' && !mark.enabled) return
    if (mode !== 'check' && prior !== undefined && prior !== server.rev) {
      conflict.value = true
      confirmCloud.value = false
      return
    }
    const dirty = before.change !== mark.clean
    const stale = server.rev !== mark.rev
    if (!server.rev && mark.rev) throw Error('missing')
    const pull = async () => {
      busy.value = '正在恢复店铺'
      return download(server, before.data, (n, total) => (busy.value = '正在恢复图片 ' + n + ' / ' + total))
    }
    let next = before.data,
      replace = false,
      send = false
    if (mode === 'import') {
      if (!guest.value || !guestReady.value) return
      const merged = server.rev ? combineLibraries(await pull(), before.data, false) : before.data
      next = combineLibraries(
        merged,
        guest.value,
        !hasContent({ shop: merged.shop, products: [], works: [] }),
      )
      replace = send = true
    } else if (mode === 'merge') {
      if (!server.data) return
      next = combineLibraries(await pull(), before.data, useLocal.value)
      replace = send = true
    } else if (mode === 'restore') {
      if (!server.data) return
      next = await pull()
      replace = true
    } else if (stale && ((dirty && filled.value) || (dirty && mark.rev > 0))) {
      const mine = await encode(before.data)
      if (JSON.stringify(mine.data) !== JSON.stringify(server.data)) {
        conflict.value = true
        return
      }
    } else if (stale) {
      if (p.editing) {
        issue.value = '云端有更新，请先完成本机编辑，再同步。'
        return
      }
      next = await pull()
      replace = true
    } else if (dirty || !server.rev) {
      send = true
    } else if (mark.enabled) {
      conflict.value = false
      return
    }
    if (p.editing && replace) {
      issue.value = '先保存或取消正在编辑的资料。'
      return
    }
    let target = server
    if (send) {
      busy.value = '正在上传修改'
      target = await upload(server, next)
      remote.value = target
    }
    await settleFrame(
      before,
      {
        enabled: true,
        rev: target.rev,
        time: target.time,
        clean: before.change,
        tag: mark.tag,
        imported: mark.imported || mode === 'import',
      },
      replace ? next : undefined,
    )
    local.value = await readFrame()
    if (replace) emit('loaded', local.value.data)
    conflict.value = choosing.value = details.value = confirmCloud.value = false
    if (local.value.change !== before.change) again = true
  } catch (e) {
    retryMode.value = mode === 'start' || mode === 'import' ? mode : 'check'
    if (e instanceof VaultError && [401, 403].includes(e.status)) {
      expired.value = true
      issue.value = '登录已过期或账号已切换。未上传的修改仍在原账号的本机分区。'
    } else if (e instanceof VaultError && e.status === 409) {
      conflict.value = true
      again = true
    } else if (e instanceof VaultError && e.status === 429) {
      issue.value = '备份请求较多，请稍后重试。请保留恢复码和本机资料。'
    } else if (e instanceof VaultError && e.status === 413) {
      issue.value = '本次资料过大，未同步。单次最多 16 MB，账号图片共 48 MB。请先另存重要作品，再精简资料。'
    } else if (e instanceof VaultError && e.status === 400) {
      issue.value = '部分资料格式异常，云端未更新。请检查最近保存的商品和图片。'
    } else if (e instanceof Error && e.message === 'concurrent') {
      again = true
    } else if (!local.value || (e instanceof DOMException && e.name !== 'AbortError'))
      issue.value = '无法保存到本机，请检查浏览器存储权限和可用空间。'
    else issue.value = '连接暂时中断，已保存的本机资料仍在。请联网后重试。'
  } finally {
    busy.value = ''
    if (again) {
      again = false
      schedule()
    }
  }
}
async function leaving(e: MouseEvent) {
  if (
    (pending.value || busy.value) &&
    !window.confirm('本机有修改可能还未上传。退出后需要在这台设备登录原账号继续同步，确认退出？')
  )
    return e.preventDefault()
  if (accessKind) {
    e.preventDefault()
    if (accessKind === 'code' && !window.confirm('退出后需重新输入恢复码。请确认已另存恢复码，继续退出？'))
      return
    try {
      await closeBackup()
    } catch {
      issue.value = '未能退出，请重试。'
    }
  }
}
</script>
<template>
  <div v-if="page === 'shop'" class="merchant">
    <Backup v-if="!accountId" :login="login" :editing="editing" />
    <template v-else>
      <p v-if="demo" class="scope">
        {{ localize('模拟同步 · 数据只在此浏览器中保存。', 'Simulated sync · Data stays in this browser.') }}
      </p>
      <div class="merchant-top">
        <span class="cloud-icon"
          ><LoaderCircle v-if="busy" class="spin" /><CloudOff v-else-if="issue || conflict" /><CircleCheck
            v-else-if="enabled" /><Cloud v-else
        /></span>
        <div>
          <h3 role="status">{{ tr(title) }}</h3>
          <p>
            {{ tr(label) }}<span class="account-mode">{{ tr(enabled ? '自动同步' : '仅本机') }}</span>
          </p>
        </div>
        <button class="manage-cloud" @click="details = !details" :aria-expanded="details">
          {{ tr('管理') }}<ChevronDown />
        </button>
      </div>
      <p class="cloud-warning" v-if="issue">{{ tr(issue) }}</p>
      <div class="cloud-info" v-if="remote?.data">
        <b>{{ tr(remote.data.shop.name || '云端店铺') }}</b
        ><span>{{ tr(stats(remote.data)) }}</span
        ><small>{{ tr('云端更新于') }}{{ tr(timeText(remote.time)) }}</small>
      </div>
      <a v-if="expired" class="cloud-primary" :href="login" target="_top">{{ tr('重新登录') }}</a>
      <button v-else-if="issue" class="cloud-primary" :disabled="!!busy" @click="run(retryMode)">
        {{ tr('重试同步') }}
      </button>
      <template v-else-if="conflict && local">
        <p class="cloud-warning">
          {{ tr('本机有') }}{{ tr(stats(local.data))
          }}{{
            tr(
              '。合并会保留两边商品和海报，包括一端已移除的项目。同款有修改会保留两份。请选择要使用的店铺资料。',
            )
          }}
        </p>
        <div class="shop-pick">
          <button :aria-pressed="!useLocal" @click="useLocal = false">
            {{ tr('云端 ·') }}{{ tr(remote?.data?.shop.name || '未命名') }}
          </button>
          <button :aria-pressed="useLocal" @click="useLocal = true">
            {{ tr('本机 ·') }}{{ tr(local.data.shop.name || '未命名') }}
          </button>
        </div>
        <button class="cloud-primary" :disabled="!!busy" @click="run('merge')">{{ tr('合并并同步') }}</button>
        <button v-if="!confirmCloud" class="cloud-sub" @click="confirmCloud = true">
          {{ tr('只采用云端资料') }}
        </button>
        <template v-else
          ><p class="cloud-warning">{{ tr('本机账号分区内未同步的商品、店铺和海报将被替换，无法撤销。') }}</p>
          <button class="cloud-sub danger" :disabled="!!busy" @click="run('restore')">
            {{ tr('确认替换本机资料') }}</button
          ><button class="cloud-sub" @click="confirmCloud = false">{{ tr('取消') }}</button></template
        >
      </template>
      <template v-else-if="remote">
        <p class="scope" v-if="!enabled || details">
          <ShieldCheck />{{
            tr(
              '同步店铺资料、二维码、商品照片、历史海报和文案。报价库存、成本与询单留在本机。删除操作也会同步。',
            )
          }}
        </p>
        <template v-if="guestReady && guest && (!enabled || details)">
          <p class="scope" v-if="!choosing">
            {{ tr('要备份之前存在这台手机上的资料，请先点下方「导入本机访客资料」。') }}
          </p>
          <button class="import-local" @click="choosing = !choosing" :aria-expanded="choosing">
            <CloudUpload /><span
              >{{ tr('导入本机访客资料') }}<small>{{ tr(stats(guest)) }}</small></span
            ><ChevronDown />
          </button>
          <div v-if="choosing">
            <p class="cloud-warning">
              {{ tr('请确认访客资料属于你。将合并商品和历史，优先保留已有店铺资料，原访客副本仍留在本机。') }}
            </p>
            <button class="cloud-primary" :disabled="!!busy" @click="run('import')">
              {{ tr('确认导入并开启同步') }}
            </button>
          </div>
        </template>
        <button v-if="!enabled && !choosing" class="cloud-primary" :disabled="!!busy" @click="run('start')">
          <CloudDownload v-if="available" /><CloudUpload v-else />{{
            tr(available ? (filled ? '核对两边资料' : '恢复店铺并开启同步') : '开启云同步')
          }}
        </button>
        <button v-if="enabled && !choosing" class="cloud-sub sync-check" :disabled="!!busy" @click="run()">
          <RefreshCw />{{ tr('立即同步') }}
        </button>
      </template>
      <div v-if="details" class="cloud-manage">
        <p v-if="demo">
          {{ localize('模拟账号仅在本浏览器生效。', 'Demo accounts are local to this browser.') }}
        </p>
        <p v-if="!demo">
          {{ tr('清理微信缓存前，请确认显示「已同步」。')
          }}{{
            tr(
              accessKind === 'code'
                ? '新手机选择「用恢复码找回」，输入保存的恢复码。'
                : accessKind === 'wx'
                  ? '新手机用同一微信登录。'
                  : '新手机用相同的 ChatGPT 账号登录。',
            )
          }}{{ tr('退出后访客副本仍可见。') }}
        </p>
        <button v-if="enabled" :disabled="!!busy" @click="run('pause')">{{ tr('暂停此设备同步') }}</button>
        <a :href="accessKind ? '#shop' : logout" target="_top" @click="leaving"
          ><LogOut />{{ tr('退出账号') }}</a
        >
      </div>
    </template>
  </div>
  <button
    v-else-if="accountId && page === 'home' && !enabled && available"
    class="sync-pill"
    @click="emit('go', 'shop')"
  >
    <Cloud />{{ tr(!enabled && available ? '恢复云端店铺' : title) }}
  </button>
</template>
<style scoped>
.merchant {
  background: linear-gradient(115deg, #e3f4ea, #f3f9f5);
  padding: 18px 20px;
  border: 1px solid #cfe6da;
  border-radius: 16px;
  margin-bottom: 14px;
  color: #124a40;
  font-size: 15px;
}
.merchant-top,
.cloud-icon,
.cloud-primary,
.cloud-sub,
.merchant-top button,
.cloud-info,
.import-local,
.shop-pick,
.cloud-manage a,
.sync-pill {
  display: flex;
  align-items: center;
  gap: 9px;
}
.merchant-top > div {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.merchant-top h3 {
  font-size: 18px;
}
.cloud-icon {
  background: #fff;
  color: #08705b;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 14px;
  flex-shrink: 0;
}
.cloud-icon svg {
  width: 24px;
  height: 24px;
}
.merchant p,
.merchant small {
  font-size: 14px;
  line-height: 1.55;
  color: #43685c;
}
.merchant small {
  display: block;
}
.cloud-primary,
.cloud-sub,
.sync-pill {
  width: 100%;
  justify-content: center;
  min-height: 44px;
  border-radius: 10px;
  font-weight: 600;
  font-size: 16px;
  margin: 13px 0 8px;
  background: #096454;
  color: white;
  text-decoration: none;
}
.cloud-sub,
.sync-pill {
  background: #ffffffba;
  color: #0b6251;
  font-size: 14px;
  margin: 10px 0 0;
}
.sync-pill {
  background: #e1efe9;
  margin: 0 0 10px;
}
.merchant-top button {
  font-size: 14px;
  gap: 2px;
  min-height: 40px;
}
.cloud-info {
  margin-top: 14px;
  flex-wrap: wrap;
  gap: 3px 10px;
  padding: 12px;
  background: #ffffffb8;
  border-radius: 10px;
  overflow-wrap: anywhere;
}
.cloud-info small {
  width: 100%;
}
.cloud-info b {
  margin-right: auto;
}
p.cloud-warning {
  background: #fff2d8;
  color: #814327;
  padding: 10px;
  border-radius: 10px;
  margin-top: 10px;
}
.scope,
.cloud-manage {
  margin-top: 12px;
}
.scope svg {
  vertical-align: middle;
  margin-right: 5px;
}
.cloud-manage {
  border-top: 1px solid #c6ded2;
  padding-top: 10px;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 9px;
}
.cloud-manage p {
  width: 100%;
}
.cloud-manage a,
.danger {
  color: #9c3d22;
  text-decoration: none;
  min-height: 38px;
  font-size: 14px;
}
.import-local {
  margin-top: 12px;
  text-align: left;
  background: white;
  padding: 12px;
  border-radius: 12px;
  width: 100%;
}
.import-local span {
  flex: 1;
  font-weight: 600;
}
.shop-pick {
  margin-top: 12px;
}
.shop-pick button {
  flex: 1;
  background: white;
  padding: 8px;
  border-radius: 9px;
  border: 1px solid #dce6db;
  overflow-wrap: anywhere;
  min-width: 0;
}
.shop-pick button[aria-pressed='true'] {
  border-color: #076054;
  color: #076054;
  background: #d1eee3;
  font-weight: 650;
}
@media (max-width: 500px) {
  .merchant {
    padding: 14px;
  }
  .cloud-icon {
    width: 36px;
    height: 36px;
  }
  .merchant-top {
    gap: 8px;
  }
}
.account-mode::before {
  content: ' · ';
}
@media (max-width: 360px) {
  .account-mode {
    display: block;
  }
  .account-mode::before {
    content: '';
  }
}
</style>
