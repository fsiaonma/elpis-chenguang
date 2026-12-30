import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
export const localAvailable = () =>
  process.env.SEAFLOW_LOCAL !== '0' &&
  process.platform === 'darwin' &&
  process.arch === 'arm64' &&
  existsSync('models/qwen.gguf')
let active = false
export function infer(kind: 'ask' | 'parse' | 'copy', prompt: string) {
  if (active) throw Error('本机模型忙，请稍后重试')
  active = true
  return new Promise<string>((resolve, reject) => {
    const child = execFile(
      process.execPath,
      ['scripts/infer.mjs'],
      {
        timeout: 19000,
        maxBuffer: 65536,
        env: { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR },
      },
      (error, out) => {
        active = false
        if (error) {
          reject(
            Error(error.killed ? '本机模型超时，请重试或切换离线规则' : '本机模型暂不可用，请切换离线规则'),
          )
          return
        }
        try {
          const value = JSON.parse(out)
          if (typeof value !== 'string' || !value.trim()) throw Error()
          resolve(value.trim())
        } catch {
          reject(Error('模型输出不完整，请重试'))
        }
      },
    )
    child.stdin?.on('error', () => {})
    child.stdin?.end(JSON.stringify({ kind, prompt }))
  })
}
