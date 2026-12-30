import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'node:path'
import fs from 'node:fs'
import { createRequire } from 'node:module'
const deps = createRequire(import.meta.url)
const sharp = deps('sharp'),
  qrcode = deps('qrcode')
const dist = path.resolve('.cache/v06/client')
const office = path.resolve('app/public')
const official = 'https://seaflow-h5.active-moth-0679.chatgpt.site/'
const landing = new URL(process.env.CHENGUANG_ORIGIN || official).href
if (!/^https:\/\/[a-z0-9.-]+\/$/.test(landing)) throw Error('Expected an HTTPS origin without a path')
await build({
  root: path.resolve('mobile'),
  publicDir: false,
  configFile: false,
  plugins: [
    {
      name: 'seaflow-images',
      transformIndexHtml(html) { return html.replaceAll(official, landing) },
      enforce: 'pre',
      transform(src, id) {
        if (id.includes('studio.css'))
          return src.replaceAll('../public/studio/', '/studio/').replace(/(catalog|coast)\.png/g, '$1.webp')
        if (id.endsWith('/poster.ts')) return src.replace(/(catalog|coast|gift)\.png/g, '$1.webp')
      },
    },
    vue({ template: { transformAssetUrls: { includeAbsolute: false } } }),
  ],
  define: { __SEAFLOW_MOBILE__: 'true' },
  resolve: { alias: { $elpisCurl: path.resolve('mobile/engine.ts') } },
  build: {
    outDir: dist,
    emptyOutDir: true,
    target: ['safari14', 'chrome87'],
    assetsInlineLimit: 3000,
    cssCodeSplit: false,
  },
})
fs.mkdirSync(dist + '/studio', { recursive: true })
await sharp('mobile/light.png')
  .resize(480)
  .webp({ quality: 94 })
  .toFile(dist + '/light.webp')
for (let i = 0; i < 6; i++) {
  await sharp(office + '/studio/catalog.png')
    .extract({ left: (i % 2) * 627 + 3, top: Math.floor(i / 2) * 418 + 3, width: 621, height: 412 })
    .jpeg({ quality: 89 })
    .toFile(dist + '/demo-' + i + '.jpg')
}
for (const name of ['coast', 'catalog', 'gift']) {
  await sharp(office + '/studio/' + name + '.png')
    .webp({ quality: name === 'coast' ? 74 : 83 })
    .toFile(dist + '/studio/' + name + '.webp')
}
for (let i = 0; i < 3; i++) {
  await sharp('mobile/products.png')
    .extract({ left: i * 512 + 3, top: [165, 268, 198][i], width: 506, height: [730, 560, 630][i] })
    .jpeg({ quality: 93 })
    .toFile(dist + '/demo-' + (i + 6) + '.jpg')
}
await sharp('mobile/light.png')
  .resize(480, 480, { fit: 'contain' })
  .flatten({ background: '#f6f7ff' })
  .jpeg({ quality: 92 })
  .toFile(dist + '/chenguang.jpg')
fs.cpSync('mobile/inference', dist + '/inference', { recursive: true })
await sharp('mobile/ai/samples.png')
  .extract({ left: 684, top: 2, width: 338, height: 251 })
  .jpeg({ quality: 94 })
  .toFile(dist + '/sample.jpg')
fs.cpSync(office + '/art', dist + '/art', { recursive: true })
fs.copyFileSync(office + '/fish.svg', dist + '/fish.svg')
await qrcode.toFile(dist + '/invite.png', landing, {
  margin: 4,
  width: 720,
  errorCorrectionLevel: 'M',
  color: { dark: '#073c34', light: '#FFFFFF' },
})
for (const { id } of JSON.parse(fs.readFileSync('mobile/channels.json', 'utf8'))) {
  await qrcode.toFile(dist + '/via-' + id + '.png', landing + '?via=' + id, {
    margin: 4,
    width: 720,
    errorCorrectionLevel: 'Q',
    color: { dark: '#073c34', light: '#ffffff' },
  })
}
const html = fs.readFileSync(dist + '/index.html', 'utf8')
if (!html.includes(landing)) throw Error('Check sharing URL')
for (const name of fs.readdirSync(dist + '/assets')) {
  const text = fs.readFileSync(dist + '/assets/' + name, 'utf8')
  if (
    /WX_APP_SECRET|WX_BACKUP_ROOT|SEAFLOW_API_KEY|SEAFLOW_REPORT|SEAFLOW_GLM|node-llama-cpp|\.gguf|localhost:8041|\/Users\/|\/studio\/\w+\.png/.test(
      text,
    )
  )
    throw Error('Check release assets ' + name)
}
// Keep the layout and the entry document atomic on intermittent mobile connections.
const page = html.replace(/<link rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/, (_, file) => {
  const css = fs.readFileSync(dist + file, 'utf8')
  if (/<\/style/i.test(css)) throw Error('unexpected style end')
  return '<style>' + css + '</style>'
})
if (page === html) throw Error('Missing mobile stylesheet')
fs.writeFileSync(dist + '/index.html', page)
await import('./server/build.mjs')
