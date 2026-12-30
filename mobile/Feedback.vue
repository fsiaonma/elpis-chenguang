<script setup lang="ts">
import { demo } from '../app/pages/runtime'
import { tr, localize } from '../app/pages/locale'
import { ref } from 'vue'
import { MessageCircle, Check } from 'lucide-vue-next'
import { waiting, retrySteps, visitor, trial, status, message, vote, sync, enableStats } from './trial'
import { visionNames } from './ai/compose'
defineProps<{ step: 'scan' | 'post' | 'settings' }>()
const details = ref(false)
const verdicts = [
  ['yes', '认对了'],
  ['no', '认错了'],
  ['unsure', '不确定'],
]
const intents = [
  ['yes', '直接发'],
  ['edit', '改改再发'],
  ['no', '暂时不发'],
  ['posted', '已经发了'],
]
const causes = [
  ['crop', '照片裁切'],
  ['design', '海报排版'],
  ['robot', '文案不像我'],
  ['facts', '信息不准'],
  ['name', '认错商品'],
  ['timing', '时机不合适'],
  ['other', '其他'],
]
const items = [
  ['art', '海报'],
  ['words', '文案'],
] as const
const ratings = [
  ['yes', '能直接用'],
  ['edit', '要修改'],
  ['no', '不合适'],
]
</script>
<template>
  <section
    v-if="step === 'settings' || trial"
    class="trial-box"
    :class="{ 'is-on': visitor }"
    :aria-label="tr('试用反馈')"
  >
    <div class="trial-head">
      <button
        type="button"
        role="switch"
        :aria-checked="!!visitor"
        class="trial-toggle"
        @click="enableStats(step === 'settings')"
      >
        <span><Check v-if="visitor" /></span
        >{{
          demo
            ? visitor
              ? localize('已开启演示反馈', 'Demo feedback on')
              : localize('体验反馈', 'Try feedback')
            : tr(visitor ? '已参与匿名统计' : '参与匿名试用统计')
        }}
      </button>
      <button
        type="button"
        v-if="!demo"
        class="trial-how"
        :aria-expanded="details"
        @click="details = !details"
      >
        {{ tr('统计说明') }}
      </button>
    </div>
    <p v-if="demo" class="trial-info">
      {{ localize('演示反馈仅模拟提交，不会发送。', 'Demo feedback stays in this browser.') }}
    </p>
    <p v-if="!demo && step === 'settings' && !details" class="trial-info">
      {{ tr(visitor ? '已开启，可随时关闭。' : '自愿参加 30 天。')
      }}{{ tr('统计入口渠道、创作步骤、跨天复用和反馈，不收照片和文案。') }}
    </p>
    <p v-if="visitor && waiting" class="trial-info">
      {{ tr('部分步骤未同步')
      }}<button class="trial-how" type="button" @click="retrySteps">{{ tr('重试同步') }}</button>
    </p>
    <p v-if="!demo && details" class="trial-info">
      {{
        tr(
          '自愿参加，选择在此浏览器记住 30 天。发送随机浏览器和试用编号、渠道标签、日期、创作步骤、示例或自选、已有照片做新版、识别方式与标准品类、改名、生成、复制、打开海报和下方选项。用同一随机编号判断有没有跨天再用。统计不含照片、手填内容、价格和联系方式。仅在本机处理时也会发送已同意的统计。可随时关闭，之前提交的记录仍计入近 30 天。再次点选可撤销回答。',
        )
      }}
    </p>
    <p v-if="message" class="trial-info">{{ tr(message) }}</p>
    <p v-if="!demo && !visitor && step !== 'settings' && !details" class="trial-info">
      {{ tr(step === 'scan' ? '认得准吗？' : '这版你会发吗？')
      }}{{
        tr('可选，记住 30 天。统计匿名编号、入口渠道、识图类别、使用步骤、跨天复用和反馈，不含照片和文案。')
      }}
    </p>
    <template v-if="visitor && trial && step !== 'settings'">
      <template v-if="step === 'scan'">
        <template v-if="trial.guess >= 0">
          <h3>{{ tr('认成「') }}{{ tr(visionNames[trial.guess]) }}{{ tr('」对吗？') }}</h3>
          <div class="trial-votes">
            <button
              type="button"
              v-for="[k, v] in verdicts"
              :key="k"
              :aria-pressed="trial.verdict === k"
              @click="vote('verdict', k)"
            >
              {{ tr(v) }}
            </button>
          </div>
          <p v-if="trial.verdict === 'no'" class="trial-info">
            {{ tr('谢谢指正，请在商品名称里改成实际品名。') }}
          </p>
        </template>
        <p v-else class="trial-info">
          {{ tr('已标记为') }}{{ tr(trial.guess === -2 ? '识别有分歧' : '未认出')
          }}{{ tr('，请核对后填写品名。') }}
        </p>
      </template>
      <template v-else>
        <h3><MessageCircle />{{ tr('这版你会发朋友圈吗？') }}</h3>
        <div class="trial-votes trial-intents">
          <button
            type="button"
            v-for="[k, v] in intents"
            :key="k"
            :aria-pressed="trial.intent === k"
            @click="vote('intent', k)"
          >
            {{ tr(v) }}
          </button>
        </div>
        <p class="trial-info">{{ tr('只记录你的选择，不会代发朋友圈。') }}</p>
        <template v-if="['edit', 'no'].includes(trial.intent)">
          <b>{{ tr('最想改进哪一点？') }}</b>
          <div class="trial-votes trial-causes">
            <button
              type="button"
              v-for="[k, v] in causes"
              :key="k"
              :aria-pressed="trial.reason === k"
              @click="vote('reason', k)"
            >
              {{ tr(v) }}
            </button>
          </div>
        </template>
        <div
          class="trial-votes trial-rating"
          v-for="[key, title] in items"
          :key="key"
          role="group"
          :aria-label="tr(title + '评价')"
        >
          <b>{{ tr(title) }}</b>
          <button
            type="button"
            v-for="[k, v] in ratings"
            :key="k"
            :aria-pressed="trial[key] === k"
            @click="vote(key, k)"
          >
            {{ tr(v) }}
          </button>
        </div>
      </template>
      <div role="status" class="trial-status">
        {{ tr(status)
        }}<button v-if="status === '未提交'" type="button" @click="sync(true)">{{ tr('重新提交') }}</button
        ><span>{{ tr('选填 · 可改选') }}</span>
      </div>
    </template>
  </section>
</template>
<style>
.sf .trial-box {
  border: 1px solid #dce6dc;
  border-radius: 16px;
  background: #fffefa;
  padding: 13px 14px;
  margin: 12px 0;
  color: #123f36;
  font-size: 15px;
  line-height: 1.55;
  min-width: 0;
}
.sf .trial-box.is-on {
  background: #f2f8f3;
  border-color: #c7e1d6;
}
.sf .trial-head,
.sf .trial-toggle,
.sf .trial-box h3,
.sf .trial-status {
  display: flex;
  align-items: center;
  gap: 7px;
}
.sf .trial-toggle,
.sf .trial-how,
.sf .trial-status button {
  background: none;
  padding: 3px 0;
  color: #075d50;
  font-size: 14px;
  font-weight: 600;
}
.sf .trial-toggle span {
  width: 20px;
  height: 20px;
  border-radius: 6px;
  border: 1px solid #86a79c;
  background: white;
  display: grid;
  place-items: center;
}
.sf .is-on .trial-toggle span {
  background: #086956;
  border-color: #086956;
  color: white;
}
.sf .trial-toggle svg,
.sf .trial-box h3 svg {
  width: 16px;
  height: 16px;
}
.sf .trial-how,
.sf .trial-status span {
  margin-left: auto;
  font-weight: 400;
}
.sf .trial-box h3 {
  font-size: 17px;
  margin: 12px 0 9px;
}
.sf .trial-info,
.sf .trial-status {
  margin: 7px 0 0;
  font-size: 14px;
  color: #4a675c;
}
.sf .trial-info + b {
  display: block;
  margin: 12px 0 6px;
}
.sf .trial-votes {
  display: grid;
  gap: 6px;
  grid-template-columns: repeat(3, 1fr);
  align-items: center;
}
.sf .trial-votes button {
  transition: none;
  background: white;
  border: 1px solid #b9d3ca;
  border-radius: 10px;
  font-size: 14px;
  min-height: 41px;
  padding: 7px 2px;
  color: #17483f;
}
.sf .trial-votes button[aria-pressed='true'] {
  background: #096357;
  color: white;
  border-color: #096357;
}
.sf .trial-intents {
  grid-template-columns: repeat(2, 1fr);
}
.sf .trial-rating {
  grid-template-columns: 34px repeat(3, 1fr);
  margin-top: 10px;
}
.sf .trial-causes {
  display: flex;
  flex-wrap: wrap;
}
.sf .trial-causes button {
  padding: 7px 10px;
  min-height: 37px;
}
.sf .trial-status button {
  text-decoration: underline;
}
.sf .ai-art .trial-box {
  width: 100%;
  text-align: left;
  margin-bottom: 0;
}
@media (max-width: 360px) {
  .sf .trial-box {
    padding: 10px;
  }
  .sf .trial-votes {
    gap: 4px;
  }
  .sf .trial-rating {
    grid-template-columns: 30px repeat(3, 1fr);
  }
}
</style>
