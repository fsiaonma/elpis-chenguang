import { ref } from 'vue'
import { labels } from './english'
import { demo } from './runtime'

export const english = ref(
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('lang') === 'en',
)
const dynamic: Record<string, string> = {
  '试试「干贝加到 150 克」': 'Try 150 g of scallops',
  '给老客户配 20 盒，单盒含运费不超 299 元，每盒至少 3 样，要有干贝，不要虾皮。商家要求贡献利润率至少 25%。':
    '20 boxes for a regular customer. Up to ¥299 each with shipping. Include at least three items, with scallops and no dried shrimp. Minimum margin 25%.',
  '中秋送礼，干贝礼盒 299 元一盒，帮我做张朋友圈海报': 'Mid-Autumn gift · Scallop box at ¥299 for Moments',
  '中秋送礼，每盒 299 元，生成一套朋友圈推广素材': 'Gift box at ¥299 for Moments',
  '先发礼盒海报，再把每样克数和交付方式发到群里，方便顾客核对。':
    'Share the poster, then confirm weights and delivery in your group.',
  '发朋友圈时配一张商品近照，邀请顾客私信确认规格。': 'Add a close-up and invite questions about size.',
  '先在群里收集盒数，按本次核算的数量确认运费后再收款。':
    'Confirm the number of boxes and shipping before taking payment.',
  老客户: 'Repeat customer',
  特级: 'Premium',
  大号: 'Large',
  厚片: 'Thick cut',
  小号: 'Small',
  淡干: 'Lightly salted',
  头水: 'First harvest',
  市斤: '500 g',
  公斤: 'kg',
  包: 'pack',
  各批次库存充足: 'All batches in stock',
  微信直销: 'WeChat',
  电商平台: 'Marketplace',
  线下批发: 'Wholesale',
  手提礼盒: 'Gift box',
  牛皮纸盒: 'Kraft box',
  简装袋: 'Bag',
  自提: 'Pickup',
  必选: 'Required',
  不含: 'Exclude',
  偏好: 'Prefer',
  '追加客户要求，保留其他条件…': 'Add requirements in Chinese…',
  '已复制试用链接，可粘贴到微信': 'Demo link copied',
  已复制报价: 'Quote copied',
  已加入收藏: 'Added to favorites',
  已取消收藏: 'Removed from favorites',
  商品已更新: 'Product updated',
  商品已移除: 'Product removed',
  商品已保存: 'Product saved',
  店铺资料已更新: 'Shop profile updated',
  '作品已保存到「我的店铺」': 'Saved to My shop',
  '演示样图，请核对': 'Sample match · Check name',
  请填写商品名称: 'Enter the product name',
  '体验版仅匹配内置样图。你的照片不会上传，填写品名即可试做。':
    'Only sample images can be matched. Enter a name to use your photo. Nothing is uploaded.',
  日常分享: 'Everyday',
  送礼灵感: 'Gift idea',
  好物推荐: 'Recommend',
  拱廊: 'Arch',
  留白: 'Space',
  暮色: 'Dusk',
  花影: 'Bloom',
  封面: 'Cover',
  原图: 'Original',
  郁金香: 'Tulips',
  手袋: 'Handbag',
  可颂: 'Croissant',
  花胶: 'Fish maw',
  干贝: 'Scallops',
  鱿鱼干: 'Dried squid',
  海带干: 'Dried kelp',
  虾皮: 'Dried shrimp',
  紫菜: 'Laver',
  示例商品: 'Sample product',
  '本机文案 ·': 'Local copy · ',
  '本机 AI ·': 'Local AI · ',
  '正在读取照片…': 'Reading photo…',
  'AI 正在写朋友圈…': 'Writing your caption…',
  没有看清具体商品: 'Please enter a name',
  '图片可能是图表或截图。请换一张商品实拍照，或手动填写名称。':
    'This looks like a chart or screenshot. Choose another photo or enter a name.',
  '没有把握，请填写': 'Enter the product name',
  '本机 AI 建议，请核对': 'Check this suggestion',
  '识别失败，请填品名': 'Enter a product name',
  '本机 AI 正在看图…': 'Checking photo…',
  手写: 'Manual',
  历史版本: 'Saved version',
  已保存的品名: 'Saved product name',
  请放入一张商品照片: 'Drop a product photo here',
  '请选择 20 MB 以内的 JPG、PNG、WebP 或手机支持的 HEIC': 'Choose a JPG, PNG, WebP or HEIC up to 20 MB.',
  '照片无法读取，请换一张 JPG 或 PNG': 'Try a different JPG or PNG.',
  朋友圈文案已复制: 'Caption copied',
  请长按选中文案复制: 'Hold to select and copy.',
  已保存到历史海报: 'Saved to history',
  商品和海报已存到本机: 'Saved product and poster',
  '商品已存到本机，下次从首页直接生成': 'Saved. Reuse this product from Home.',
  '规格最多 16 字': 'Up to 16 characters',
  '请填写 1 至 14 字商品名': 'Use 1 to 14 characters.',
  '售价须大于零，最多保留两位小数': 'Enter a positive amount with up to two decimal places.',
  来自我的商品: 'From your library',
  '已带入这款商品的照片、规格和价格。': 'Using the saved photo, size and price.',
  收藏海报: 'Favorite',
  取消收藏: 'Unfavorite',
  退出: 'Sign out',
  换机与云备份: 'Backup and recovery',
  认对了: 'Correct',
  认错了: 'Incorrect',
  不确定: 'Unsure',
  直接发: 'Yes',
  改改再发: 'After edits',
  暂时不发: 'No',
  已经发了: 'Posted',
  照片裁切: 'Crop',
  海报排版: 'Layout',
  文案不像我: 'Voice',
  信息不准: 'Details',
  认错商品: 'Product',
  时机不合适: 'Timing',
  其他: 'Other',
  海报: 'Poster',
  文案: 'Caption',
  能直接用: 'Ready',
  要修改: 'Edit',
  不合适: 'Unusable',
  已同步: 'Synced',
  '提交中…': 'Submitting…',
  反馈已更新: 'Feedback saved',
  等待上传: 'Waiting',
  分享呈光: 'Share Chenguang',
  请输入商品名称: 'Enter a name',
  '本机 AI': 'Local AI',
  店铺信息已保存: 'Shop saved',
  店铺资料已保存: 'Shop saved',
  工作模式: 'Mode',
  询单记录: 'Requests',
  核算说明: 'Calculation',
  库存核验: 'Stock check',
  批次详情: 'Batch details',
  局部换货: 'Replace item',
  录入批次: 'Add inventory',
  批次管理: 'Manage batches',
  全部: 'All',
  全部商品: 'All products',
  合成示例: 'Sample',
  'AI 辅助创作': 'AI assisted',
  '图片为合成示例，仅供体验': 'Synthetic sample for demo use only',
  月满人家: 'Moonlight',
  海风小集: 'Breeze',
  山海珍礼: 'Gift',
  周末鲜报: 'Weekend',
  一席家宴: 'Dinner',
  渔港手记: 'Harbor',
  请重新登录: 'Sign in again',
  同步未完成: 'Not synced',
  两边都有修改: 'Changes on both sides',
  找到云端店铺: 'Backup found',
  店铺资料: 'Shop profile',
  恢复码店铺: 'Backup',
  访客资料: 'Guest',
  未命名店铺: 'Untitled shop',
}
Object.assign(labels, dynamic)
export function tr(value: unknown): string {
  const s = String(value ?? '')
  if (!english.value || !/[\u4e00-\u9fff]/.test(s)) return s
  const key = s.trim()
  if (Object.hasOwn(labels, key)) return labels[key]
  if (/^\d+ 盒$/.test(key)) return key.replace(' 盒', ' boxes')
  if (/^至少 \d+ 样$/.test(key)) return 'At least ' + key.split(' ')[1] + ' items'
  if (key.startsWith('利润率 ≥')) return key.replace('利润率', 'Margin')
  if (key.endsWith('/盒')) return key.replace('/盒', '/box')
  if (/^(必选|不含|偏好) /.test(key)) return tr(key.slice(0, 2)) + ' ' + tr(key.slice(3))
  if (key.includes('每盒内含') || key.includes('组合礼盒 ×'))
    return key
      .replace(/组合礼盒 × (\d+) 盒/g, 'Gift boxes × $1')
      .replace('每盒内含', 'Per box:')
      .replace(/、/g, ', ')
      .replace('含运费', 'Shipping included')
      .replace('自提', 'Pickup')
      .replace('每盒 ¥', 'Per box ¥')
      .replace('，合计', ' · Total ')
      .replace(/(\d+)克/g, '$1 g')
      .replace(/干贝|鱿鱼干|海带干|花胶|虾皮|紫菜|手提礼盒|牛皮纸盒|简装袋/g, (n) => labels[n])
  const match = /^(体验|预览|展示)(.+?)(海报)?$/.exec(s)
  if (match) return (match[1] === '体验' ? 'Try ' : 'Show ') + tr(match[2])
  if (key.endsWith('海报')) return tr(key.slice(0, -2)) + ' poster'
  return s.replace(/(\d+) 款商品 · (\d+) 份海报/g, '$1 products · $2 posters')
}
export const localize = (zh: string, en: string) => (english.value ? en : zh)
export function updateLanguage() {
  document.documentElement.lang = english.value ? 'en' : 'zh-CN'
  document.title =
    localize('呈光 AI · 商品海报与朋友圈文案', 'Chenguang AI · Posters and captions') +
    (demo ? localize(' · 在线体验', ' · Demo') : '')
}
export function switchLanguage() {
  english.value = !english.value
  const url = new URL(location.href)
  if (english.value) url.searchParams.set('lang', 'en')
  else url.searchParams.delete('lang')
  history.replaceState(history.state, '', url)
  updateLanguage()
}
