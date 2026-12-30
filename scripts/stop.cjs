// For macOS development. Never stop another application's listener.
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
if (fs.existsSync('.env')) process.loadEnvFile('.env')
const port = process.env.PORT || '8041'
if (!/^\d{1,5}$/.test(port)) throw Error('无效端口')
const list = (args) => execFileSync('lsof', args, { encoding: 'utf8' }).trim().split('\n')
const matches = list(['-nP', '-a', '-iTCP@127.0.0.1:' + port, '-sTCP:LISTEN', '-Fpc']).filter(
  (line) => !line.startsWith('f'),
)
if (matches.length !== 2 || !/^p\d+$/.test(matches[0]) || matches[1] !== 'cnode')
  throw Error('无法确认本项目的 Node 进程')
const pid = Number(matches[0].slice(1))
const paths = list(['-a', '-p', String(pid), '-d', 'cwd', '-Fn'])
if (!paths.includes('n' + fs.realpathSync(process.cwd()))) throw Error('监听进程属于其他目录，已取消')
console.log('elpis-seaflow', pid, port)
if (!process.argv.includes('--check')) process.kill(pid, 'SIGINT')
