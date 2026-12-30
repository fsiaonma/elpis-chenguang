// Read-only owner summary. Never accept an arbitrary destination or put the credential in a URL.
import { readFileSync } from 'node:fs'
const origin = 'https://seaflow-h5.active-moth-0679.chatgpt.site'
const key = readFileSync(new URL('../data/private/看板口令.txt', import.meta.url), 'utf8').trim()
for (const scope of ['photo', 'demo', 'all', 'qa']) {
  const response = await fetch(origin + '/api/report', {
    method: 'POST',
    redirect: 'error',
    headers: { Origin: origin, 'Content-Type': 'application/json', 'X-Seaflow': '7', 'X-Report-Key': key },
    body: JSON.stringify({ days: 30, scope }),
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw Error('report status ' + response.status)
  const { total } = await response.json()
  const fields = ['visitors', 'trials', 'made', 'good', 'bad', 'votes', 'willing', 'posted']
  if (!fields.every((k) => Number.isSafeInteger(total[k]))) throw Error('invalid report')
  console.log(scope, Object.fromEntries(fields.map((k) => [k, total[k]])))
}
