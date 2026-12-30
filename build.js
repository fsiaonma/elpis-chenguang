// Use the packaged Elpis Vite pipeline, limiting the entry set to this app.
const fs = require('node:fs')
const { allEntries } = require('./node_modules/@fsiaonma/elpis/app/vite/config/vite.base.js')
for (const key of Object.keys(allEntries)) if (key !== 'entry.sea') delete allEntries[key]
require('@fsiaonma/elpis').frontendBuild('production')
process.once('beforeExit', () => {
  const file = 'app/public/dist/entry.sea.tpl'
  if (!process.exitCode)
    fs.writeFileSync(
      file,
      fs
        .readFileSync(file, 'utf8')
        .replace('<html class="dark">', '<html lang="zh-CN">')
        .replace(
          '<head>',
          '<head><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
        )
        .replace('/static/logo.png', '/fish.svg')
        .replace('image/x-icon', 'image/svg+xml'),
    )
})
