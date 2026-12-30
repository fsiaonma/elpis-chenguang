'use strict'
const samples = [
  {
    slug: 'tulips',
    name: ['郁金香', 'Tulips'],
    copy: [
      '餐桌上给花腾个位置吧。几枝郁金香插进玻璃瓶，早上坐下来喝粥，一抬头就能看见。',
      'Make a little room for tulips at the breakfast table. A few stems in a glass bottle are the first thing you see when you look up from your bowl.',
    ],
  },
  {
    slug: 'croissant',
    name: ['可颂', 'Croissant'],
    copy: [
      '吃可颂，我有个小习惯。盘里掉的几片酥皮也要用指尖一点，送进嘴里，再喝最后一口咖啡。',
      'I always pick up the last few flakes of croissant from the plate with my fingertip. Then comes the last sip of coffee.',
    ],
  },
  {
    slug: 'handbag',
    name: ['手袋', 'Handbag'],
    copy: [
      '白衬衫和牛仔裤穿惯了，出门前换只手袋，照照镜子。明明衣服没换，看起来却像特意打扮过。',
      'White shirt, jeans, and a different handbag on my way out. A glance in the mirror and my usual outfit looks dressed up.',
    ],
  },
]
const $ = (s) => document.querySelector(s)
const all = (s) => [...document.querySelectorAll(s)]
const dir = 'images/'
const url = new URL(location.href)
let index = samples.findIndex((x) => x.slug === url.searchParams.get('item'))
if (index < 0) index = 0
// Plain links always open in Chinese. English stays with the shared URL.
let en = url.searchParams.get('lang') === 'en',
  timer
const links = all('a[href]').filter((a) => a.origin === location.origin && !a.hasAttribute('download'))
const description = $('meta[name="description"]')
const chineseDescription = description.content
const tr = (values) => values[Number(en)]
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
  const image = $('#poster')
  image.src = dir + s.slug + '-preview.png'
  image.alt = tr(s.name) + tr(['海报', ' poster'])
  $('#source').src = dir + s.slug + '.jpg'
  $('#source').alt = tr(s.name)
  caption.textContent = tr(s.copy)
  $('#print-link').href = $('#example-link').href = 'demo/?item=' + s.slug + (en ? '&lang=en' : '')
}
function translate() {
  document.documentElement.lang = en ? 'en' : 'zh-CN'
  document.title = en ? 'Chenguang AI · Posters and WeChat captions' : title
  $('meta[property="og:title"]').content = document.title
  description.content = en
    ? 'Turn a product photo into a poster and caption for WeChat Moments. Explore examples for florists, bakeries and boutiques.'
    : chineseDescription
  const switchLabel = en ? '切换为中文' : 'Switch to English'
  $('#lang').setAttribute('aria-label', switchLabel)
  $('#lang').title = switchLabel
  for (const a of links) {
    const dest = new URL(a.href)
    if (en) dest.searchParams.set('lang', 'en')
    else dest.searchParams.delete('lang')
    a.href = dest.href
  }
  for (const img of all('[data-alt-en]')) {
    img.dataset.altZh ??= img.alt
    img.alt = en ? img.dataset.altEn : img.dataset.altZh
  }
  for (const el of all('[data-en]')) {
    el.dataset.zh ??= el.textContent
    el.textContent = en ? el.dataset.en : el.dataset.zh
  }
  $('#screen').alt = $('[data-step][aria-pressed="true"] strong').textContent
  show()
}
function syncUrl() {
  url.hash = location.hash
  if (en) url.searchParams.set('lang', 'en')
  else url.searchParams.delete('lang')
  history.replaceState(history.state, '', url)
}
$('#lang').onclick = () => {
  en = !en
  syncUrl()
  translate()
}
for (const btn of all('[data-show]'))
  btn.onclick = () => {
    index = Number(btn.dataset.show)
    syncUrl()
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
copyButton.onclick = async () => {
  try {
    await navigator.clipboard.writeText(caption.textContent)
    notify(tr(['文案已复制', 'Caption copied']))
  } catch {
    const range = document.createRange()
    range.selectNodeContents(caption)
    const selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    notify(tr(['已选中文案，请手动复制', 'Text selected. Copy it manually.']))
  }
}
translate()
