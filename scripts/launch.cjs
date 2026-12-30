const { existsSync } = require('node:fs')
const { spawn, execFileSync } = require('node:child_process')
const { setTimeout: delay } = require('node:timers/promises')
if (existsSync('.env')) process.loadEnvFile('.env')
const port = process.env.PORT || '8041'
if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) throw Error('端口无效')
const url = 'http://localhost:' + port + '/'
const view = 'http://127.0.0.1:' + port + '/view/sea'
async function ready() {
  try {
    const response = await fetch(view, { redirect: 'manual', signal: AbortSignal.timeout(800) })
    if (response.status !== 200 || !response.headers.get('content-type')?.startsWith('text/html'))
      return false
    const html = await response.text()
    return html.includes('<title>呈光 AI · 经营助手</title>') && html.includes('/dist/prod/js/entry.sea-')
  } catch {
    return false
  }
}
function display() {
  console.log('呈光 AI 经营助手  ' + url)
  if (process.env.SEAFLOW_NO_OPEN !== '1') {
    try {
      execFileSync('/usr/bin/open', [url])
    } catch {
      console.log('请用浏览器打开上述地址。')
    }
  }
}
async function main() {
  if (await ready()) {
    console.log('呈光已经在运行，保留当前工作区。')
    return display()
  }
  if (
    !existsSync('dist/modules/sea/sea.module.js') ||
    !existsSync('app/public/dist/entry.sea.tpl') ||
    !existsSync('node_modules/@fsiaonma/elpis/index.js')
  )
    throw Error('缺少构建文件或依赖，请完整解压呈光运行包。')
  const child = spawn(process.execPath, ['server.js'], {
    stdio: 'inherit',
    env: { ...process.env, PORT: port },
  })
  let done = false
  child.once('exit', (code, signal) => {
    done = true
    if (code && signal !== 'SIGINT') {
      console.error('启动失败，请核对端口是否被占用。')
      process.exitCode = code
    }
  })
  for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP'])
    process.once(signal, () => {
      if (!done) child.kill(signal)
    })
  for (let n = 0; n < 100 && !done; n++) {
    await delay(200)
    if (!done && (await ready())) {
      console.log('保持此窗口打开，按 Ctrl+C 可停止呈光。')
      display()
      return
    }
  }
  if (!done) {
    child.kill('SIGTERM')
    throw Error('启动超时，已停止本次启动的进程。')
  }
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
