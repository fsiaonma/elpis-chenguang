'use strict'
const samples = [
  {
    slug: 'tulips',
    name: ['郁金香', 'Tulips'],
    title: ['给郁金香做张海报', 'A poster for tulips'],
    brief: [
      '花店想让客人看到鲜花摆在家里的样子。选一张插瓶照，确认品名为「郁金香」，用「花影」版式把花朵留在画面上方。',
      'For a flower shop, start with tulips in a vase. Confirm the name and pick 花影 to keep the blooms above the title.',
    ],
    copy: [
      '餐桌上给花腾个位置吧。几枝郁金香插进玻璃瓶，早上坐下来喝粥，一抬头就能看见。',
      'Make a little room for tulips at the breakfast table. A few stems in a glass bottle are the first thing you see when you look up from your bowl.',
    ],
  },
  {
    slug: 'croissant',
    name: ['可颂', 'Croissant'],
    title: ['给可颂做张海报', 'A poster for croissants'],
    brief: [
      '早上准备开店，想给熟客推荐一份配咖啡的早餐。选一张可颂近照，确认品名为「可颂」，选「日常分享」语气和「封面」版式。',
      'Show regulars what to pair with their morning coffee. Choose a close-up of a croissant, confirm the name, select 日常分享 for a casual caption and 封面 for the layout.',
    ],
    copy: [
      '吃可颂，我有个小习惯。盘里掉的几片酥皮也要用指尖一点，送进嘴里，再喝最后一口咖啡。',
      'I always pick up the last few flakes of croissant from the plate with my fingertip. Then comes the last sip of coffee.',
    ],
  },
  {
    slug: 'handbag',
    name: ['手袋', 'Handbag'],
    title: ['给手袋做张海报', 'A poster for a handbag'],
    brief: [
      '想让顾客看清手袋的整体轮廓，又能想到怎么搭配。拍下完整的包身和提手，确认品名为「手袋」，用「留白」版式把文字放在照片下方。',
      'Show how a bag can change an outfit. Include the handles in the photo and confirm the name. Choose 留白 to place the text underneath.',
    ],
    copy: [
      '白衬衫和牛仔裤穿惯了，出门前换只手袋，照照镜子。明明衣服没换，看起来却像特意打扮过。',
      'White shirt, jeans, and a different handbag on my way out. A glance in the mirror and my usual outfit looks dressed up.',
    ],
  },
]
const $ = (s) => document.querySelector(s)
const all = (s) => [...document.querySelectorAll(s)]
const demo = document.body.dataset.page === 'demo'
const dir = demo ? '../images/' : 'images/'
const url = new URL(location.href)
let index = samples.findIndex((x) => x.slug === url.searchParams.get('item'))
if (index < 0) index = demo ? 1 : 0
let en = false,
  mode = 'after',
  timer
try {
  en = localStorage.getItem('cg-site-lang') === 'en'
} catch {}
if (['zh', 'en'].includes(url.searchParams.get('lang'))) en = url.searchParams.get('lang') === 'en'
const tr = (values) => values[Number(en)]
const drafts = new Map()
const key = () => index + '-' + en
const caption = $('#caption')
const copyButton = $('[data-copy]')
const title = document.title
function notify(text) {
  clearTimeout(timer)
  $('#status').textContent = text
  timer = setTimeout(() => {
    $('#status').textContent = ''
  }, 2400)
}
function toggle(set, value) {
  set.forEach((btn) => btn.setAttribute('aria-pressed', String(value(btn))))
}
function show() {
  const s = samples[index]
  toggle(all('[data-show]'), (btn) => Number(btn.dataset.show) === index)
  toggle(all('[data-mode]'), (btn) => btn.dataset.mode === mode)
  const image = $('#poster')
  image.src = dir + s.slug + (mode === 'after' ? (demo ? '.png' : '-preview.png') : '.jpg')
  image.alt = tr(s.name) + (mode === 'after' ? tr(['海报', ' poster']) : tr(['原图', ' source']))
  if (demo) {
    $('#demo-title').textContent = tr(s.title)
    $('#brief').textContent = tr(s.brief)
    caption.value = drafts.get(key()) ?? tr(s.copy)
    copyButton.disabled = !caption.value.trim()
    $('#save').href = dir + s.slug + '.png'
    $('#save').download = 'chenguang-' + s.slug + '.png'
  } else {
    $('#source').src = dir + s.slug + '.jpg'
    $('#source').alt = tr(s.name)
    caption.textContent = tr(s.copy)
    $('#print-link').href = $('#example-link').href = 'demo/?item=' + s.slug + '&lang=' + (en ? 'en' : 'zh')
  }
}
function translate() {
  document.documentElement.lang = en ? 'en' : 'zh-CN'
  document.title = en
    ? demo
      ? 'Examples · Chenguang AI'
      : 'Chenguang AI · Posters and WeChat captions'
    : title
  $('#lang').textContent = en ? '中文' : 'EN'
  for (const el of all('[data-en]')) {
    el.dataset.zh ??= el.textContent
    el.textContent = en ? el.dataset.en : el.dataset.zh
  }
  show()
}
function syncUrl() {
  if (demo) url.searchParams.set('item', samples[index].slug)
  url.hash = location.hash
  if (url.searchParams.has('lang')) url.searchParams.set('lang', en ? 'en' : 'zh')
  if (demo || url.searchParams.has('lang')) history.replaceState(null, '', url)
}
$('#lang').onclick = () => {
  en = !en
  try {
    localStorage.setItem('cg-site-lang', en ? 'en' : 'zh')
  } catch {}
  syncUrl()
  translate()
}
for (const btn of all('[data-show]'))
  btn.onclick = () => {
    index = Number(btn.dataset.show)
    mode = 'after'
    syncUrl()
    show()
  }
for (const btn of all('[data-mode]'))
  btn.onclick = () => {
    mode = btn.dataset.mode
    show()
  }
for (const btn of all('[data-step]'))
  btn.onclick = () => {
    toggle(all('[data-step]'), (other) => other === btn)
    const step = Number(btn.dataset.step)
    const screen = $('#screen')
    screen.src = dir + ['start', 'finish', 'save'][step] + '.png'
    screen.alt = btn.querySelector('strong').textContent
  }
if (demo) {
  caption.oninput = () => {
    drafts.set(key(), caption.value)
    copyButton.disabled = !caption.value.trim()
  }
  $('#reset').onclick = () => {
    drafts.delete(key())
    show()
    notify(tr(['已还原示例', 'Sample restored']))
  }
}
copyButton.onclick = async () => {
  const text = demo ? caption.value.trim() : caption.textContent
  try {
    await navigator.clipboard.writeText(text)
    notify(tr(['文案已复制', 'Caption copied']))
  } catch {
    if (demo) {
      caption.focus()
      caption.select()
    } else {
      const range = document.createRange()
      range.selectNodeContents(caption)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
    }
    notify(tr(['已选中文案，请手动复制', 'Text selected. Copy it manually.']))
  }
}
translate()
