<script setup lang="ts">
import { demo } from '../app/pages/runtime'
import { tr, localize } from '../app/pages/locale'
import { ref } from 'vue'
import { Copy, CloudUpload, KeyRound, MessageCircle, Check } from 'lucide-vue-next'
import { newCode, displayCode, openBackup, inWeChat, wxOrigin, notice, startWx } from './access'
import { readFrame } from '../app/pages/library'
import { hasContent } from './sync'
const props = defineProps<{ login: string; editing: boolean }>()
const panel = ref<'new' | 'restore' | ''>(''),
  code = ref(''),
  copied = ref(false),
  saved = ref(false),
  loading = ref(false),
  error = ref(notice),
  info = ref('')
const viaWx = inWeChat && !!wxOrigin
async function show(mode: 'new' | 'restore') {
  if (props.editing) {
    error.value = '请先保存或取消正在编辑的资料。'
    return
  }
  try {
    const d = (await readFrame(true)).data
    info.value = hasContent(d)
      ? (d.shop.name || '访客资料') + ' · ' + d.products.length + ' 款商品 · ' + d.works.length + ' 份海报'
      : ''
    panel.value = mode
    code.value = mode === 'new' ? displayCode(newCode()) : ''
    copied.value = saved.value = false
    error.value = ''
  } catch {
    error.value = '请允许浏览器使用本机存储。'
  }
}
function cancel() {
  panel.value = ''
  code.value = ''
  error.value = ''
}
async function copy() {
  try {
    await navigator.clipboard.writeText(code.value)
    copied.value = true
    error.value = ''
  } catch {
    error.value = '请长按恢复码，全选并复制。'
  }
}
async function enter(wx = false) {
  if (loading.value) return
  if (props.editing) {
    error.value = '请先保存或取消正在编辑的资料。'
    return
  }
  loading.value = true
  error.value = ''
  try {
    if (wx) await startWx()
    else if (panel.value) await openBackup(code.value, panel.value, !!info.value)
  } catch (e) {
    const reason = e instanceof Error ? e.message : ''
    error.value =
      reason === 'format'
        ? '请完整输入 32 位恢复码，可直接粘贴。'
        : reason === 'none'
          ? '没有找到已同步的店铺，请检查恢复码，并确认旧手机显示「已同步」。'
          : reason === 'storage'
            ? '无法保存到这台设备，请检查存储权限。'
            : '连接失败，请检查网络后重试。'
    loading.value = false
  }
}
</script>
<template>
  <div class="backup">
    <div class="backup-head">
      <span><CloudUpload /></span>
      <div>
        <h3>
          {{ tr(panel === 'new' ? '保存你的恢复码' : panel === 'restore' ? '找回云端店铺' : '换机与云备份') }}
        </h3>
        <p v-if="!panel">
          {{
            demo
              ? localize(
                  '模拟备份只在此浏览器有效，无法跨设备恢复。',
                  'Demo backups work only in this browser.',
                )
              : tr('店铺、商品和海报，换手机也能找回。')
          }}
        </p>
      </div>
    </div>
    <template v-if="!panel">
      <button v-if="viaWx" class="action wx" @click="enter(true)" :disabled="loading">
        <MessageCircle />{{ tr('微信一键登录') }}
      </button>
      <p v-if="viaWx" class="note">{{ tr('只用微信标识找回店铺，不读取昵称和头像。') }}</p>
      <div class="choices">
        <button class="action" :class="{ second: viaWx }" @click="show('new')" :disabled="loading">
          {{ demo ? localize('模拟备份', 'Demo backup') : tr('创建云备份') }}
        </button>
        <button class="action second" :disabled="loading" @click="show('restore')">
          {{ tr('用恢复码找回') }}
        </button>
      </div>
      <p class="note">
        {{
          demo
            ? localize('请勿使用真实账号或恢复码。', 'Use only demo data and codes.')
            : tr('恢复码无需注册。原有账号可继续登录。')
        }}
      </p>
      <a class="old-login" :href="login" target="_top">{{
        demo ? localize('体验模拟登录', 'Try demo sign-in') : tr('使用 ChatGPT 账号登录')
      }}</a>
    </template>
    <template v-else>
      <template v-if="panel === 'new'">
        <p class="note">
          {{
            demo
              ? localize(
                  '仅供体验，请保留演示恢复码以便在当前浏览器中试用恢复。',
                  'Keep this example code to test recovery in this browser only.',
                )
              : tr(
                  '请另存到手机的密码管理器。持码人能查看、修改和删除资料。恢复码只显示这一次，丢失无法补发。',
                )
          }}
        </p>
        <div class="keybox">
          <output>{{ code }}</output>
          <button @click="copy">
            <Check v-if="copied" /><Copy v-else />{{ tr(copied ? '已复制' : '复制恢复码') }}
          </button>
        </div>
        <p class="note" v-if="info">{{ tr('将导入「') }}{{ info }}{{ tr('」，访客副本留在本机。') }}</p>
        <p class="note">
          {{ tr('同步店铺资料、二维码、商品照片、海报与文案，删除也会同步。成本、库存和询单留在本机。') }}
        </p>
        <label class="ack"
          ><input type="checkbox" v-model="saved" />{{ tr('已另存恢复码，同意在这台设备自动同步') }}</label
        >
      </template>
      <template v-else>
        <p class="note">
          {{
            demo
              ? localize('输入本浏览器生成的演示恢复码。', 'Enter the demo code created in this browser.')
              : tr('输入旧手机创建备份时保存的恢复码。可以先核对云端店铺，再决定是否恢复。')
          }}
        </p>
        <div class="entry">
          <KeyRound /><input
            :aria-label="tr('恢复码')"
            :placeholder="tr('粘贴 32 位恢复码')"
            v-model.trim="code"
            maxlength="64"
            type="password"
            autocomplete="off"
            @keydown.enter.prevent="enter()"
          />
        </div>
        <p class="note">{{ tr('本机会记住访问权限。共用设备使用后请退出。') }}</p>
      </template>
      <button class="action" :disabled="loading || (panel === 'new' ? !saved : !code)" @click="enter()">
        {{
          tr(
            loading
              ? '正在核对云端'
              : panel === 'new'
                ? info
                  ? '导入并开启同步'
                  : '开启云同步'
                : '查找我的店铺',
          )
        }}
      </button>
      <button class="cancel" :disabled="loading" @click="cancel">{{ tr('取消') }}</button>
    </template>
    <p role="alert" v-if="error">{{ tr(error) }}</p>
  </div>
</template>
<style scoped>
.backup {
  color: #124a40;
  font-size: 16px;
}
.backup-head,
.choices,
.action,
.entry,
.ack,
.keybox button {
  display: flex;
  align-items: center;
  gap: 9px;
}
.backup-head > span {
  background: white;
  padding: 9px;
  border-radius: 13px;
  display: flex;
}
.backup h3 {
  font-size: 19px;
  margin-bottom: 3px;
}
.backup p {
  font-size: 14px;
  line-height: 1.55;
  color: #385f54;
}
.backup .note,
.choices,
.action,
.keybox,
.entry,
.ack {
  margin-top: 12px;
}
.action {
  border-radius: 11px;
  min-height: 46px;
  justify-content: center;
  width: 100%;
  color: white;
  background: #086354;
  font-size: 16px;
  font-weight: 600;
}
.choices .action {
  flex: 1;
  margin-top: 0;
}
.action.second {
  background: white;
  color: #106551;
  border: 1px solid #b8d9cb;
}
.wx {
  background: #087f47;
}
.backup button:disabled {
  opacity: 0.5;
}
.old-login,
.cancel {
  font-size: 14px;
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  color: #106351;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.cancel {
  display: block;
  margin: 6px auto 0;
}
.keybox,
.entry {
  background: white;
  padding: 12px;
  border-radius: 11px;
  border: 1px solid #c0dfd1;
}
.keybox output {
  display: block;
  font:
    600 18px/1.6 ui-monospace,
    monospace;
  word-break: normal;
  overflow-wrap: anywhere;
  user-select: all;
  -webkit-user-select: all;
}
.keybox button {
  justify-content: center;
  width: 100%;
  min-height: 40px;
  border-radius: 8px;
  margin-top: 8px;
  background: #e4f4ed;
  color: #125f50;
}
.entry input {
  flex: 1;
  min-width: 0;
  background: white;
  border: none;
  font-size: 16px;
  padding: 3px;
}
.ack {
  font-size: 15px;
  line-height: 1.5;
  cursor: pointer;
}
.ack input {
  width: 20px;
  height: 20px;
  flex: none;
  accent-color: #086354;
}
.backup [role='alert'] {
  margin-top: 10px;
  background: #fff2d8;
  color: #813616;
  border-radius: 9px;
  padding: 10px;
}
@media (max-width: 360px) {
  .backup-head > span {
    display: none;
  }
  .action {
    font-size: 15px;
  }
  .choices {
    gap: 6px;
  }
}
</style>
