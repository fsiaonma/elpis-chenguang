import fs from 'node:fs'
import path from 'node:path'
const site = 'mobile-site',
  root = '.cache/v06/client'
const types = {
  js: 'text/javascript',
  css: 'text/css',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  html: 'text/html; charset=utf-8',
  json: 'application/json',
  bin: 'application/octet-stream',
  txt: 'text/plain',
}
const files = {}
for (const file of fs.readdirSync(root, { recursive: true })) {
  const p = path.join(root, file)
  if (!fs.statSync(p).isFile()) continue
  const type = types[file.split('.').pop()]
  if (!type || file.startsWith('.') || /server\//.test(file)) throw Error('Unexpected asset ' + file)
  files['/' + file] = [type, fs.readFileSync(p).toString('base64')]
}
const catalog = fs.readFileSync('mobile/ai/catalog.json', 'utf8')
const scenes = fs.readFileSync('mobile/ai/scenes.json', 'utf8')
const source =
  'const scenes = ' +
  scenes +
  ';\n' +
  'const catalog = ' +
  catalog +
  ';\n' +
  fs
    .readFileSync('mobile/server/handler.mjs', 'utf8')
    .replace(
      /^import .*from '\.\/(api|metrics|vault)\.mjs'\n/gm,
      (_, name) => fs.readFileSync('mobile/server/' + name + '.mjs', 'utf8') + '\n',
    )
    .replace(/^import (catalog|scenes) from .*$/gm, '')
    .replace(/\/\* STATIC_MAP \*\/\s*\{\}/, () => JSON.stringify(files))
if (
  !source.includes('"/index.html"') ||
  /^import /m.test(source) ||
  /process\.env|ZHIPU_API_KEY|sf_fixture|SF_TEST|@example\.test/.test(source)
)
  throw Error('Worker bundle invalid')
fs.mkdirSync(site + '/worker', { recursive: true })
fs.writeFileSync(site + '/worker/index.js', source)
console.log('Worker assets', Object.keys(files).length)
