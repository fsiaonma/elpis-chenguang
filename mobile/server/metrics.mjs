import catalog from '../ai/catalog.json' with { type: 'json' }
// One snapshot per photo. Fixed enums only. No model output, free text or image content.
const dimensions = [
  'trial',
  'visitor',
  'scope',
  'rev',
  'mode',
  'guess',
  'verdict',
  'changed',
  'made',
  'copied',
  'opened',
  'art',
  'words',
  'intent',
  'reason',
]
const scopes = ['photo', 'demo', 'qa']
const ratings = ['', 'yes', 'edit', 'no']
const causes = ['', 'crop', 'design', 'robot', 'facts', 'name', 'timing', 'other']
const validTrial = (d) =>
  Object.keys(d).length === dimensions.length &&
  dimensions.every((k) => Object.hasOwn(d, k)) &&
  [d.trial, d.visitor].every((s) => typeof s === 'string' && /^[a-f0-9]{32}$/.test(s)) &&
  scopes.includes(d.scope) &&
  Number.isInteger(d.rev) &&
  d.rev >= 1 &&
  d.rev <= 100000 &&
  ['local', 'cloud'].includes(d.mode) &&
  Number.isInteger(d.guess) &&
  d.guess >= -2 &&
  d.guess < catalog.food.length + catalog.retail.length &&
  ['', 'yes', 'no', 'unsure'].includes(d.verdict) &&
  (d.guess >= 0 || !d.verdict) &&
  [d.changed, d.made, d.copied, d.opened].every((n) => n === 0 || n === 1) &&
  ratings.includes(d.art) &&
  ratings.includes(d.words) &&
  (ratings.includes(d.intent) || d.intent === 'posted') &&
  causes.includes(d.reason) &&
  (!d.reason || ['edit', 'no'].includes(d.intent)) &&
  (d.made || !(d.copied || d.changed || d.opened || d.art || d.words || d.intent || d.reason))
const storeTrial =
  'INSERT INTO trials (day,' +
  dimensions.join(',') +
  ') VALUES (?,' +
  dimensions.map(() => '?').join(',') +
  ') ON CONFLICT(trial) DO UPDATE SET ' +
  dimensions
    .slice(3)
    .map((k) => k + '=excluded.' + k)
    .join(',') +
  ' WHERE excluded.visitor=trials.visitor AND excluded.scope=trials.scope AND excluded.rev>trials.rev'
const tally =
  `count(*) AS trials,count(DISTINCT visitor) AS visitors,
 count(DISTINCT CASE WHEN made=1 THEN visitor END) AS creators,
 count(DISTINCT CASE WHEN intent IN ('yes','edit','posted') THEN visitor END) AS advocates,
 count(DISTINCT CASE WHEN intent='posted' THEN visitor END) AS posters,
 count(DISTINCT CASE WHEN intent<>'' THEN visitor END) AS voters,
 count(CASE WHEN made=1 THEN 1 END) AS made,count(CASE WHEN copied=1 THEN 1 END) AS copied,
 count(CASE WHEN opened=1 THEN 1 END) AS opened,count(CASE WHEN changed=1 THEN 1 END) AS changed,
 count(CASE WHEN guess<0 THEN 1 END) AS unresolved,count(CASE WHEN guess=-2 THEN 1 END) AS conflict,
 count(CASE WHEN verdict='yes' THEN 1 END) AS good,count(CASE WHEN verdict='no' THEN 1 END) AS bad,
 count(CASE WHEN verdict='unsure' THEN 1 END) AS unsure,count(CASE WHEN intent<>'' THEN 1 END) AS votes,
 count(CASE WHEN intent IN ('yes','edit','posted') THEN 1 END) AS willing,
 count(CASE WHEN intent='yes' THEN 1 END) AS direct,count(CASE WHEN intent='edit' THEN 1 END) AS edited,
 count(CASE WHEN intent='no' THEN 1 END) AS skip,count(CASE WHEN intent='posted' THEN 1 END) AS posted,
 ` +
  ['art', 'words']
    .flatMap((k) =>
      ['Yes', 'Edit', 'No'].map(
        (v) => 'count(CASE WHEN ' + k + "='" + v.toLowerCase() + "' THEN 1 END) AS " + k + v,
      ),
    )
    .join(',')
const statsTraffic = new Map()
function trialLimit(req, kind) {
  const now = Math.floor(Date.now() / 60000)
  if (statsTraffic.get('minute') !== now) {
    statsTraffic.clear()
    statsTraffic.set('minute', now)
  }
  const ip = kind + (req.headers.get('CF-Connecting-IP') || 'local')
  const used = statsTraffic.get(ip) || 0
  if (used >= (kind === 'trial' ? 160 : 40) || statsTraffic.size > 8000) return false
  statsTraffic.set(ip, used + 1)
  return true
}
function statJSON(value, status = 200) {
  return Response.json(value, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  })
}
async function reportAuth(req, key) {
  if (typeof key !== 'string' || key.length < 32) return false
  const s = req.headers.get('X-Report-Key')
  if (!s || s.length !== key.length) return false
  const digest = async (v) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))
  const [a, b] = await Promise.all([digest(s), digest(key)])
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}
const isSampleFlag = (v) => v === 0 || v === 1
function validJourney(d) {
  return (
    Object.keys(d).length === 6 &&
    [d.visitor, d.flow].every((v) => typeof v === 'string' && /^[a-f0-9]{32}$/.test(v)) &&
    isSampleFlag(d.qa) &&
    ['group', 'moments', 'store', 'chat', 'share', 'direct'].includes(d.channel) &&
    (d.kind === 'entry'
      ? d.step === 0
      : Number.isInteger(d.step) &&
        d.step <= 6 &&
        (d.kind === 'reuse' ? d.step >= 4 : ['photo', 'demo'].includes(d.kind) && d.step >= 1))
  )
}
// No timestamp or referrer from the client. A later export of an existing card stays on its creation attempt.
const writeJourney = `INSERT INTO journeys(flow,visitor,day,channel,kind,step,qa) VALUES(?,?,?,?,?,?,?)
 ON CONFLICT(flow) DO UPDATE SET step=excluded.step
 WHERE excluded.step>journeys.step AND excluded.visitor=journeys.visitor
 AND excluded.kind=journeys.kind AND excluded.qa=journeys.qa`
// First observed channel is stable across all reporting windows. Only completed calendar days qualify.
const growthQuery = `WITH args AS (SELECT ? AS start,? AS today),
 activity AS (
 SELECT visitor,day,kind,step,
 first_value(channel) OVER (PARTITION BY visitor ORDER BY id) AS source,
 min(CASE WHEN kind IN ('photo','reuse') AND step>=5 THEN day END) OVER (PARTITION BY visitor) AS firstMade
 FROM journeys,args WHERE qa=? AND day BETWEEN today-29 AND today
 ), people AS (
 SELECT visitor, source,firstMade,start,today,min(day) AS firstDay,max(day) AS lastDay,
 count(CASE WHEN day>=start AND kind IN ('photo','reuse') AND step>=5 THEN 1 END) AS makes,
 max(CASE WHEN day>=start AND kind='photo' THEN step ELSE 0 END) AS topStep,
 max(CASE WHEN day>=start AND kind='reuse' THEN step ELSE 0 END) AS savedStep,
 max(CASE WHEN day>=start AND kind='demo' THEN step ELSE 0 END) AS sampleStep,
 max(CASE WHEN kind IN ('photo','reuse') AND step>=5 THEN day END) AS lastMade,
 max(CASE WHEN kind IN ('photo','reuse') AND step>=5 AND day=firstMade+1 THEN 1 ELSE 0 END) AS d1,
 max(CASE WHEN kind IN ('photo','reuse') AND step>=5 AND day BETWEEN firstMade+1 AND firstMade+7 THEN 1 ELSE 0 END) AS d7
 FROM activity,args GROUP BY visitor,source,firstMade,start,today HAVING max(day)>=start
 )
 SELECT source AS channel,count(*) AS visitors,sum(firstDay>=start) AS newcomers,
 sum(topStep>=1) AS picked,sum(topStep>=2) AS loaded,sum(topStep>=3) AS checked,
 sum(topStep>=4) AS submitted,sum(topStep>=5) AS made,sum(topStep>=6) AS used,
 sum(sampleStep>=5) AS demo,sum(sampleStep>=5 AND topStep<5 AND savedStep<5) AS demoOnly,
 sum(savedStep>=5) AS savedMade,sum(savedStep>=6) AS savedUsed,
 sum(makes>=2) AS multiple,sum(lastDay>firstDay) AS returned,
 count(CASE WHEN lastMade>=start AND firstMade<lastMade THEN 1 END) AS reused,
 count(CASE WHEN firstMade BETWEEN start AND today-2 THEN 1 END) AS base1,
 count(CASE WHEN firstMade BETWEEN start AND today-2 AND d1=1 THEN 1 END) AS nextDay,
 count(CASE WHEN firstMade BETWEEN start AND today-8 THEN 1 END) AS base7,
 count(CASE WHEN firstMade BETWEEN start AND today-8 AND d7=1 THEN 1 END) AS week
 FROM people GROUP BY source ORDER BY visitors DESC,source`

export async function metrics(req, env) {
  const { origin, pathname } = new URL(req.url)
  const growth = pathname === '/api/growth'
  const journey = pathname === '/api/journey'
  const report = growth || pathname === '/api/report'
  if (req.method !== 'POST' || (!report && !journey && pathname !== '/api/trial')) return statJSON({}, 405)
  if (
    req.headers.get('origin') !== origin ||
    req.headers.get('x-seaflow') !== '7' ||
    req.headers.get('content-type') !== 'application/json'
  )
    return statJSON({}, 403)
  if (!trialLimit(req, report ? 'report' : 'trial')) return statJSON({}, 429)
  if (report && !(await reportAuth(req, env.SEAFLOW_REPORT))) return statJSON({}, 403)
  let d
  try {
    if (!req.body || Number(req.headers.get('content-length')) > 1024) return statJSON({}, 413)
    const reader = req.body.getReader(),
      buf = new Uint8Array(1024)
    let n = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      n += value.byteLength
      if (n > 1024) {
        await reader.cancel()
        return statJSON({}, 413)
      }
      buf.set(value, n - value.byteLength)
    }
    d = JSON.parse(new TextDecoder().decode(buf.slice(0, n)))
    if (
      !d ||
      typeof d !== 'object' ||
      Array.isArray(d) ||
      (journey
        ? !validJourney(d)
        : growth
          ? !(Object.keys(d).length === 2 && isSampleFlag(d.qa) && [1, 7, 30].includes(d.days))
          : report
            ? !(
                Object.keys(d).length === 2 &&
                [...scopes, 'all'].includes(d.scope) &&
                [1, 7, 30].includes(d.days)
              )
            : !validTrial(d))
    )
      return statJSON({}, 400)
  } catch {
    return statJSON({}, 400)
  }
  const db = env.DB,
    day = Math.floor((Date.now() + 28800000) / 86400000)
  try {
    if (journey) {
      await db.prepare(writeJourney).bind(d.flow, d.visitor, day, d.channel, d.kind, d.step, d.qa).run()
      if (d.step === 0 || d.step === 1)
        await db
          .prepare('DELETE FROM journeys WHERE day<?')
          .bind(day - 29)
          .run()
      return statJSON({ ok: true })
    }
    if (growth) {
      const result = await db
        .prepare(growthQuery)
        .bind(day - d.days + 1, day, d.qa)
        .all()
      return statJSON({ day, rows: result.results })
    }
    if (report) {
      const where = d.scope === 'all' ? "scope IN ('photo','demo')" : 'scope=?'
      const params = d.scope === 'all' ? [] : [d.scope]
      const select = (columns, group = '') =>
        db
          .prepare('SELECT ' + columns + ' FROM trials WHERE ' + where + ' AND day BETWEEN ? AND ? ' + group)
          .bind(...params, day - d.days + 1, day)
      const [total, trend, categories, modes, reasons] = await db.batch([
        select(tally),
        select('day,' + tally, 'GROUP BY day ORDER BY day'),
        select('guess,' + tally, 'AND guess>=0 GROUP BY guess ORDER BY trials DESC'),
        select('mode,' + tally, 'GROUP BY mode'),
        select('reason,count(*) AS n', "AND reason<>'' GROUP BY reason ORDER BY n DESC"),
      ])
      return statJSON({
        day,
        total: total.results[0],
        trend: trend.results,
        categories: categories.results,
        modes: modes.results,
        reasons: reasons.results,
      })
    }
    await db
      .prepare(storeTrial)
      .bind(day, ...dimensions.map((k) => d[k]))
      .run()
    if (d.rev === 1)
      await db
        .prepare('DELETE FROM trials WHERE day<?')
        .bind(day - 29)
        .run()
    return statJSON({ ok: true })
  } catch {
    return statJSON({}, 503)
  }
}
