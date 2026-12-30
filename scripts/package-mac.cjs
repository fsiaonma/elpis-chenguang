const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
fs.mkdirSync('.cache', { recursive: true })
const base = fs.mkdtempSync(path.resolve('.cache/release-'))
const dir = path.join(base, 'elpis-chenguang')
fs.mkdirSync(dir, { recursive: true })
// Only copy the explicit application files. Install clean runtime dependencies from the lock.
const files = [
  'app',
  'dist',
  'config',
  'scripts',
  'tests',
  'sdd',
  '启动呈光.command',
  'README.md',
  'README.zh-CN.md',
  'guides',
  'package.json',
  'package-lock.json',
  'server.js',
  'build.js',
  'tsconfig.json',
  'tsconfig.ui.json',
  '.env.example',
  'elpis.capabilities.json',
  'elpis.impact.json',
  '.gitignore',
  '.prettierrc',
]
for (const file of files)
  fs.cpSync(file, path.join(dir, file), { recursive: true, filter: (f) => !f.endsWith('.DS_Store') })
if (!process.argv.includes('--staged'))
  execFileSync(
    'npm',
    ['ci', '--omit=dev', '--prefer-offline', '--no-audit', '--no-fund', '--ignore-scripts'],
    { cwd: dir, stdio: 'inherit' },
  )
for (const privateName of ['.env', 'logs', 'data', '.elpis', '.cache'])
  if (fs.existsSync(path.join(dir, privateName))) throw Error('运行包内出现私有目录或文件')
const output = path.resolve('releases')
fs.mkdirSync(output, { recursive: true })
const file = path.join(output, 'elpis-chenguang-0.3.0-mac-arm64.zip')
const fresh = path.join(base, 'bundle-' + Date.now() + '.zip')
execFileSync('/usr/bin/zip', ['-qry', '-1', '-n', '.gguf:.mp4:.png', fresh, 'elpis-chenguang'], { cwd: base })
fs.renameSync(fresh, file)
console.log(file, Math.round(fs.statSync(file).size / 1024 / 1024) + ' MiB')
