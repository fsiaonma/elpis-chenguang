// Read-only owner summary. Never accept an arbitrary destination or put the credential in a URL.
import { readFileSync } from 'node:fs'
const origin = 'https://seaflow-h5.active-moth-0679.chatgpt.site'
const key = readFileSync(new URL('../data/private/看板口令.txt', import.meta.url), 'utf8').trim()
for (const qa of [0, 1]) {
  const response = await fetch(origin + '/api/growth', {
    method: 'POST',
    redirect: 'error',
    headers: { Origin: origin, 'Content-Type': 'application/json', 'X-Seaflow': '7', 'X-Report-Key': key },
    body: JSON.stringify({ days: 30, qa }),
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw Error('report status ' + response.status)
  const { rows } = await response.json()
  const fields = [
    'visitors',
    'picked',
    'loaded',
    'checked',
    'submitted',
    'made',
    'used',
    'demo',
    'returned',
    'multiple',
    'reused',
    'savedMade',
    'savedUsed',
  ]
  if (!rows.every((r) => fields.every((k) => Number.isSafeInteger(r[k])))) throw Error('invalid report')
  console.log(
    qa ? 'isolated tests' : 'merchant data',
    Object.fromEntries(fields.map((k) => [k, rows.reduce((acc, r) => acc + r[k], 0)])),
  )
}
