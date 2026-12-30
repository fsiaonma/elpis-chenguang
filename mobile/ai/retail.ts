import { classes } from './writer'
import scenes from './scenes.json'
export const examples = [...classes, '郁金香', '可颂', '手袋']
export function retailCopy(name: string, tone: number, angle: number) {
  const rows = scenes as [string[], string, string, string, string][]
  const row =
    rows.find(([names]) => names.includes(name)) ||
    rows.find(([names]) => names.some((n) => name.includes(n))) ||
    rows[rows.length - 1]
  const [lead, scene] = row[angle + 1].toString().split('@')
  const detail = scene.includes('*')
    ? scene.replaceAll('*', () => name)
    : scene.replaceAll(row[0][0], () => name)
  const prefix =
    tone === 1 && angle !== 1
      ? ['想挑份礼物送给朋友，脑海里先有了这样一幕。', '', '送给熟悉的人，我会先想想平时的小习惯。'][angle]
      : ''
  const body = prefix + detail + (tone === 2 ? '\n' + row[4] : '')
  return { lead, body }
}
