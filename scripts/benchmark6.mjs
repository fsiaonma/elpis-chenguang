import { api } from '../mobile/server/api.mjs'
import { createRequire } from 'node:module'
const sharp = createRequire(import.meta.url)('sharp')
const base = 'http://127.0.0.1:9041'
async function run(action, values) {
  const req = new Request(base + '/api/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seaflow': '6', Origin: base },
    body: JSON.stringify({ ...values, agree: true }),
  })
  const t = Date.now()
  const result = await api(req, { SEAFLOW_GLM: process.env.ZHIPU_API_KEY })
  console.log(action, result.status, Date.now() - t, JSON.stringify(await result.json()))
}
for (const i of process.argv.slice(2)) {
  if (i.startsWith('w')) {
    await run('copy', {
      name: ['干贝', '鱿鱼干', '海带干', '花胶', '虾皮', '紫菜'][+i[1]],
      tone: +i[2],
      angle: +i[2],
    })
    continue
  }
  const jpg = await sharp(
    i.startsWith('c') ? '.cache/learn/commons' + i.slice(1) + '.jpg' : '.cache/learn/test-' + i + '.png',
  )
    .rotate()
    .resize(550, 550, { fit: 'cover', withoutEnlargement: true })
    .jpeg({ quality: 86 })
    .toBuffer()
  console.log(i)
  await run('look', { image: 'data:image/jpeg;base64,' + jpg.toString('base64') })
}
