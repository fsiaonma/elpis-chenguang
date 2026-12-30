const assert = require('node:assert/strict')
module.exports = async function exercise(page, name, snap) {
  const el = (css) => page.locator(css)
  const click = (css) => el(css).first().click()
  const see = async (text) => page.getByText(text, { exact: false }).first().waitFor()
  const work = async (fn) => {
    const wait = page.waitForResponse((r) => r.url().endsWith('/api/sea/work'))
    await fn()
    const res = await wait
    const data = (await res.json()).data
    await page.waitForTimeout(120)
    return data
  }
  const go = (css) => work(() => click(css))
  const ask = async (text) => {
    await el('.entry textarea').fill(text)
    return go('.entry .primary')
  }

  const safe = async () => {
    await click(name === 'desktop' ? '.copy' : '.mobilebar .primary')
    const customer = await page.evaluate(() => window.testCopy)
    assert.equal(customer, await el('.customer').innerText())
    assert.doesNotMatch(customer, /成本|利润|佣金|供应|进价|备注|GB-01/)
  }
  await go('.ask .quiet')
  await click('.tabs button:last-child')
  assert.equal(await el('.portion').count(), 3)
  await click('.tabs button:first-child')
  const a = await go('.follow')
  assert.equal(a.plans[0].lines.find((l) => l.name === '干贝').g, 150)
  await see('恰好用完')
  await see('100 → 150')
  await click('.evidence button')
  await see('3000 克 / 可售 3000 克')
  await snap(page, name + '-proof')
  await click('[aria-label="关闭"]')
  await safe()
  await page.reload({ waitUntil: 'networkidle' })
  await see('恰好用完')
  const bad = await go('.sample')
  assert.equal(bad.plans.length, 0)
  await see('缺 1 克')
  await page.evaluate(() => window.scrollTo(0, 0))
  await snap(page, name + '-short')
  const fixed = await go('.blank .outline:nth-of-type(2)')
  assert.equal(fixed.plans[0].lines.find((l) => l.name === '干贝').g, 100)
  await go('.undo')
  await go('.undo')
  await see('恰好用完')
  await go('[aria-label="锁定干贝"]')
  await go('[aria-label="解锁干贝"]')
  await go('[aria-label="锁定干贝"]')
  await click('[aria-label="替换花胶"]')
  const swapped = await go('.dialog .choice')
  assert.ok(swapped.state.pins['GB-01'] === 150 && swapped.plans[0].lines.some((l) => l.name === '紫菜'))
  const channel = await work(() => el('[aria-label="销售渠道"]').selectOption('1'))
  assert.equal(channel.plans[0].calc.fee, 11960)
  const pack = await work(() => el('[aria-label="包装"]').selectOption('1'))
  assert.equal(pack.plans[0].calc.box, 12000)
  await safe()
  await go('.new')
  await see('等待客户询单')
  const casual = await ask('帮我凑八份伴手礼吧，每盒一百八十块，至少三样，最好有花胶，别来虾皮，我自己来拿')
  assert.equal(casual.state.q.qty, 8)
  assert.equal(casual.plans[0].calc.shipping, 0)
  assert.ok(casual.plans[0].lines.some((l) => l.name === '花胶'))
  const revised = await ask('又改主意了，把花胶换成紫菜，改成快递')
  assert.equal(revised.state.q.budget, 18000)
  assert.ok(
    revised.plans[0].lines.some((l) => l.name === '紫菜') &&
      !revised.plans[0].lines.some((l) => l.name === '花胶'),
  )
  assert.equal(revised.plans[0].calc.shipping, 1800)
  await page.evaluate(() => window.scrollTo(0, 0))
  await el('.toast').waitFor({ state: 'hidden' })
  await snap(page, name + '-revision')
  await safe()
  if (!revised.configured) {
    await click('.mode')
    await click('.dialog .choice:nth-child(2)')
    const failed = await ask('再换成十盒')
    assert.match(failed.error, /缺少模型配置/)
    assert.equal(await el('.entry textarea').inputValue(), '再换成十盒')
    await page.reload({ waitUntil: 'networkidle' })
    assert.equal(await el('.entry textarea').inputValue(), '再换成十盒')
    await click('.mode')
    await click('.dialog .choice:first-child')
    assert.equal((await go('.entry .primary')).state.q.qty, 10)
  }
  await click('.stock .head .text')
  await el('.dialog textarea').fill('干贝 S1 散装 100克 120元 可售5斤')
  await go('.dialog .primary')
  await see('请明确进价单位')
  await click('[aria-label="关闭"]')
  await click('.stock .head .text')
  await click('.dialog .text')
  await go('.dialog .primary')
  await see('确认入库并重算')
  const saved = await go('.dialog .primary')
  assert.equal(saved.state.lots.length, 2)
  assert.equal(saved.state.lots[1].stock, 1000)
  await go('.new')
  await ask('只要1盒，每盒50元，干贝100克，含运')
  await click('.bill .head .quiet')
  for (const [label, value] of [
    ['佣金（%）', '2'],
    ['每盒包装（元）', '3'],
    ['整单运费（元）', '8'],
  ]) {
    await page.getByLabel(label, { exact: true }).fill(value)
  }
  const single = await go('.dialog .primary')
  assert.deepEqual(single.plans[0].calc, {
    goods: 2400,
    total: 5000,
    fee: 100,
    box: 300,
    shipping: 800,
    profit: 1400,
    margin: 28,
  })
  await safe()
  await page.evaluate(() => (sessionStorage.seaToken = 'forged-session'))
  const denied = page.waitForResponse((r) => r.url().endsWith('/api/sea/work') && r.status() === 403)
  await page.reload({ waitUntil: 'networkidle' })
  await denied
  assert.equal(await el('.portion').count(), 1)
  assert.equal(await el('.lot').count(), 2)
  console.log(
    'PASS',
    name,
    'follow-up, copy payload, proof, reload, short stock, undo, pins, swap, fees, free text revision, error and import',
  )
}
