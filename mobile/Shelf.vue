<script setup lang="ts">
import { tr } from '../app/pages/locale'
import { asset, demo } from '../app/pages/runtime'
import { ref, computed } from 'vue'
import { Plus, Sparkles, Search, Pencil, Trash2, ImagePlus, X } from 'lucide-vue-next'
import { photo, type Shop, type Product, type LibraryChange } from '../app/pages/library'
import { remember, productError } from './daily'
const p = defineProps<{
  products: Product[]
  shop: Shop
  updateLibrary: (c: LibraryChange) => Promise<void>
  busy: boolean
}>()
const emit = defineEmits<{ go: [string]; toast: [string]; make: [Product, number]; add: [] }>()
const query = ref(''),
  draft = ref<Product>(),
  remove = ref(false),
  message = ref(''),
  pending = ref(false)
const matches = computed(() => p.products.filter((v) => (v.name + ' ' + v.spec).includes(query.value.trim())))
const description = (v: Product) => [v.spec, v.price ? '¥' + v.price : '欢迎询价'].filter(Boolean).join(' · ')
function edit(item: Product) {
  draft.value = { ...item }
  message.value = ''
  remove.value = false
}
async function changeImage(e: Event) {
  const input = e.target as HTMLInputElement,
    file = input.files?.[0],
    item = draft.value
  input.value = ''
  if (!file || !item) return
  pending.value = true
  try {
    item.image = await photo(file)
    message.value = ''
  } catch {
    message.value = '照片读取失败，请改用 20 MB 以内的 JPG 或 PNG'
  } finally {
    pending.value = false
  }
}
async function commit() {
  if (!draft.value || pending.value) return
  const item = { ...draft.value },
    deleting = remove.value
  message.value = deleting ? '' : productError(item)
  if (message.value) return
  pending.value = true
  try {
    await p.updateLibrary((data) => {
      if (!data.products.some((v) => v.id === item.id)) throw Error('missing')
      data.products = deleting ? data.products.filter((v) => v.id !== item.id) : remember(data.products, item)
    })
    emit('toast', deleting ? '已移除商品，历史海报仍保留' : '已更新商品，旧海报保持原样')
    draft.value = undefined
    query.value = ''
  } catch (e) {
    message.value =
      e instanceof Error && e.message === 'missing'
        ? '商品已移除，请刷新页面'
        : '未保存，请检查本机存储空间后重试'
  } finally {
    pending.value = false
  }
}
</script>
<template>
  <section class="shelf">
    <div class="sf-heading">
      <h2>{{ tr('我的商品') }}</h2>
      <span class="grow" /><button class="sf-btn" @click="emit('add')" :disabled="busy">
        <Plus />{{ tr('添加商品') }}
      </button>
    </div>
    <p class="shelf-hint">
      {{ tr('保存后，回到首页就能做新海报。')
      }}<button class="text" @click="emit('go', 'stock')">{{ tr('管理报价库存') }}</button>
    </p>
    <div v-if="products.length" class="sf-search">
      <Search /><input
        v-model="query"
        :aria-label="tr('搜索我的商品')"
        :placeholder="tr('搜商品名或规格')"
      /><button v-if="query" :aria-label="tr('清空搜索')" @click="query = ''">
        <X />
      </button>
    </div>
    <div v-if="!products.length" class="shelf-empty">
      <img :src="asset('/demo-6.jpg')" :alt="tr('郁金香示例图')" />
      <div>
        <b>{{ tr('添加常卖的商品') }}</b>
        <p>{{ tr('下次打开首页，不用再选照片。') }}</p>
        <button class="text" @click="emit('add')" :disabled="busy">
          <ImagePlus />{{ tr('添加第一款商品') }}
        </button>
      </div>
    </div>
    <div class="shelf-grid">
      <article v-for="item in matches" :key="item.id">
        <img :src="item.image" :alt="tr(item.name)" loading="lazy" />
        <div>
          <h3>{{ item.name }}</h3>
          <p>{{ tr(description(item)) }}</p>
          <div class="shelf-buttons">
            <button @click="edit(item)" :disabled="busy"><Pencil />{{ tr('编辑') }}</button>
            <button class="sf-plain" :disabled="busy" @click="emit('make', item, shop.tone ?? 0)">
              <Sparkles />{{ tr('做朋友圈') }}
            </button>
          </div>
        </div>
      </article>
    </div>
    <p class="empty-hits" v-if="products.length && !matches.length">
      {{ tr('没找到商品，试试其他品名或规格。') }}
    </p>
    <div class="back" v-if="draft" @click.self="!pending && (draft = undefined)">
      <form class="dialog ai-form" role="dialog" :aria-label="tr('编辑商品')" @submit.prevent="commit">
        <div class="sf-row">
          <h2>{{ tr(remove ? '移除这款商品？' : '编辑商品') }}</h2>
          <div class="grow" />
          <button type="button" :aria-label="tr('关闭编辑')" @click="draft = undefined" :disabled="pending">
            <X />
          </button>
        </div>
        <template v-if="!remove">
          <label class="replace-pic"
            ><img :src="draft.image" :alt="tr('现有商品照片')" /><span><ImagePlus />{{ tr('更换照片') }}</span
            ><input type="file" accept="image/*" hidden @change="changeImage" :disabled="pending"
          /></label>
          <label
            >{{ tr('商品名称')
            }}<input maxlength="14" class="edit-name" v-model.trim="draft.name" @input="message = ''"
          /></label>
          <div class="ai-fields">
            <label>{{ tr('规格') }}<input maxlength="16" v-model.trim="draft.spec" /></label
            ><label
              >{{ tr('售价（元）')
              }}<input
                class="edit-price"
                inputmode="decimal"
                v-model.trim="draft.price"
                @input="message = ''"
                :placeholder="tr('留空询价')"
            /></label>
          </div>
        </template>
        <p v-else>
          「{{ draft.name
          }}{{ tr('」会从我的商品中移除，历史海报和其中的照片会保留。开启同步后，其他设备也会移除商品。') }}
        </p>
        <p v-if="message" class="sf-warning" role="alert">{{ tr(message) }}</p>
        <div class="sf-row">
          <button
            type="button"
            :disabled="pending"
            @click="
              () => {
                remove = !remove
                message = ''
              }
            "
            :class="{ danger: !remove }"
          >
            <Trash2 v-if="!remove" />{{ tr(remove ? '取消' : '移除商品') }}
          </button>
          <div class="grow" />
          <button type="submit" class="sf-btn" :class="{ erase: remove }" :disabled="pending">
            {{ tr(remove ? '确认移除' : '保存修改') }}
          </button>
        </div>
      </form>
    </div>
  </section>
</template>
