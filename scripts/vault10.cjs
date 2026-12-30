const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const origin = 'http://127.0.0.1:9041'
const folder = 'evidence/v10/local-'
async function main() {
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  const errors = [],
    writes = []
  let current
  try {
    const newDevice = async (w) => {
      const p = await b.newPage({ viewport: { width: w, height: 860 }, isMobile: w < 600, hasTouch: w < 600 })
      p.setDefaultTimeout(8500)
      p.on('pageerror', (e) => {
        errors.push(e.message)
        console.log(e.message)
      })
      p.on('request', (r) => {
        if (!r.url().startsWith('http')) return
        if (!r.url().startsWith(origin + '/')) errors.push('external')
        if (r.method() === 'POST') {
          const payload = r.postData()
          if (!r.url().endsWith('/api/vault') || /private|GB-01|"cost"|"prompt"|询单|supplier/.test(payload))
            errors.push('unexpected post')
          const { base, media } = JSON.parse(payload)
          writes.push({ base, assets: Object.keys(media).length })
        }
      })
      p.on('response', (r) => {
        if (r.status() >= 400) console.log('response', r.status(), r.url().slice(0, 34))
      })
      return p
    }
    const snap = async (p, name) => {
      await p.evaluate(() => window.scrollTo(0, 0))
      await p.waitForTimeout(['offline', 'conflict'].includes(name) ? 2700 : 230)
      await p.screenshot({ path: folder + name + '.png' })
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'overflow ' + name,
      )
    }
    const btn = (p, t) => p.getByRole('button', { name: t, exact: true })
    const click = async (p, t) => {
      current = p
      if (['我的店铺', '礼盒配货'].includes(t)) await p.locator('.sea-more').click()
      await btn(p, t).click()
    }
    const login = async (p, who = 'alice') => {
      await p.context().clearCookies()
      await p.context().addCookies([{ url: origin, name: 'sf_fixture', value: who }])
      await p.goto(origin + '/?merchant=1', { waitUntil: 'networkidle' })
      assert.equal(new URL(p.url()).hash, '#shop')
      await p.locator('.manage-cloud').waitFor()
    }
    const done = async (p, shop) => {
      current = p
      await p.locator('.merchant h3').filter({ hasText: '已同步' }).waitFor()
      if (shop) await p.locator('.cloud-info b').filter({ hasText: shop }).waitFor()
    }
    const edit = async (p, name, extra = false) => {
      await click(p, '编辑资料')
      await p.locator('.sf-profile input[type=text]').first().fill(name)
      if (extra) {
        await p.locator('.sf-profile input[type=text]').last().fill('联系小渔')
        await p.locator('.sf-profile input[type=file]').setInputFiles('.cache/v06/client/invite.png')
        await p.locator('.sf-profile img').waitFor()
      }
      await click(p, '保存资料')
      await p.locator('.sf-profile h3').filter({ hasText: name }).waitFor()
    }
    const a = (current = await newDevice(390)),
      c = await newDevice(320)
    await a.goto(origin + '/#shop', { waitUntil: 'networkidle' })
    await snap(a, 'guest')
    assert.ok((await a.locator('.merchant a').getAttribute('href')).startsWith('/signin-with-chatgpt?'))
    await edit(a, '西湾海味铺', true)
    await click(a, '返回创作')
    await a.locator('.sea-box input').last().setInputFiles('.cache/learn/test-0.png')
    await a.locator('.ai-local,.ai-name').first().waitFor()
    if (await a.locator('.ai-local').isVisible()) await a.locator('.ai-local').click()
    await a.locator('.ai-name').fill('干贝')
    await a.locator('.ai-form .sea-adjust summary').click()
    await a.locator('.ai-price').fill('89')
    await a.locator('.ai-spec').fill('半斤装')
    await a.locator('.archive-choice input').check()
    await a.locator('.ai-create').click()
    await a.locator('.save-tip').filter({ hasText: '商品和海报已存' }).waitFor()
    const first = await a.locator('.ai-copy').inputValue()
    await click(a, '历史作品')
    await click(a, '收藏海报')
    await a.locator('.fav-work[aria-pressed=true]').waitFor()
    await login(a)
    assert.equal(writes.length, 0)
    await a.locator('.import-local').click()
    await snap(a, 'import')
    await click(a, '确认导入并开启同步')
    await done(a, '西湾海味铺')
    assert.equal(writes[0].assets, 3)
    await snap(a, 'synced')
    console.log('PASS explicit guest import, QR, unique photo + thumbnail')
    await login(c)
    await snap(c, 'restore')
    await click(c, '恢复店铺并开启同步')
    await done(c, '西湾海味铺')
    assert.equal(writes.length, 1)
    await click(c, '历史作品')
    await c.locator('.fav-work[aria-pressed=true]').waitFor()
    await c.locator('.work-list article>button').first().click()
    await c.locator('.ai-export:enabled').waitFor()
    assert.equal(await c.locator('.ai-copy').inputValue(), first)
    assert.match(await c.locator('.ai-info').innerText(), /联系小渔/)
    await click(c, '返回创作')
    await c.locator('.daily-make').click()
    await c.locator('.save-tip').filter({ hasText: '已保存到历史海报' }).waitFor()
    await click(c, '我的店铺')
    await c.locator('.cloud-info').filter({ hasText: '2 份海报' }).waitFor()
    await done(c)
    assert.equal(writes.at(-1).assets, 1)
    await click(a, '立即同步')
    await done(a)
    await click(a, '历史作品')
    await a.locator('.work-list article').nth(1).waitFor()
    await click(a, '我的店铺')
    console.log('PASS device B restore and remake, incremental upload, device A pulls')
    await c.context().setOffline(true)
    await edit(c, '南湾离线铺')
    await c.locator('.cloud-warning').waitFor()
    await snap(c, 'offline')
    await edit(a, '东湾海味铺')
    await done(a, '东湾海味铺')
    assert.equal(writes.at(-1).assets, 0)
    await c.context().setOffline(false)
    await c.locator('.shop-pick').waitFor()
    await snap(c, 'conflict')
    await click(c, '合并并同步')
    await done(c, '东湾海味铺')
    assert.equal(await c.locator('.sf-profile h3').innerText(), '东湾海味铺')
    console.log('PASS offline persistence and review before merge')
    await click(c, '管理')
    await click(c, '暂停此设备同步')
    await c.locator('.merchant-top p').filter({ hasText: '仅本机' }).waitFor()
    const prior = writes.length
    await edit(c, '暂停后修改')
    await c.waitForTimeout(900)
    assert.equal(writes.length, prior)
    await c.locator('.merchant .cloud-primary').click()
    await done(c, '暂停后修改')
    await login(c, 'bob')
    assert.equal(await c.locator('.work-list article').count(), 0)
    assert.equal(await c.locator('.sf-profile h3').innerText(), '设置你的店铺')
    assert.equal(await c.locator('.cloud-info').count(), 0)
    await snap(c, 'isolated')
    console.log('PASS pause, resume, switched account is isolated')
    const fresh = (current = await newDevice(1220))
    await login(fresh)
    await click(fresh, '恢复店铺并开启同步')
    await done(fresh, '暂停后修改')
    await snap(fresh, 'desktop')
    await click(fresh, '清除本机数据')
    await Promise.all([fresh.waitForEvent('load'), click(fresh, '确认删除')])
    await click(fresh, '我的店铺')
    await click(fresh, '恢复店铺并开启同步')
    await done(fresh, '暂停后修改')
    await click(fresh, '历史作品')
    assert.equal(await fresh.locator('.work-list article').count(), 2)
    await fresh.locator('[aria-label="删除作品"]').first().click()
    await click(fresh, '确认删除')
    await click(fresh, '我的店铺')
    await fresh.locator('.cloud-info').filter({ hasText: '1 份海报' }).waitFor()
    await click(a, '立即同步')
    await done(a, '暂停后修改')
    await click(a, '历史作品')
    await a.locator('.work-list article').nth(1).waitFor({ state: 'detached' })
    console.log('PASS clear, recover and synchronize deletion')
    await click(a, '返回创作')
    await click(a, '礼盒配货')
    await a.locator('.sf-composer-panel .sf-btn').click()
    await a.locator('.sf-preview .sf-btn:enabled').waitFor()
    await a.locator('.sf-preview .sf-plain').click()
    await click(a, '我的店铺')
    await a.locator('.cloud-info').filter({ hasText: '2 份海报' }).waitFor()
    await done(a)
    await click(fresh, '立即同步')
    await done(fresh)
    await click(fresh, '历史作品')
    await fresh.locator('.work-list article').nth(1).waitFor()
    await fresh.locator('.work-list article>button').first().click()
    await fresh.locator('.restored-gift img').evaluate((i) => i.decode())
    await snap(fresh, 'gift')
    console.log('PASS cross-device gift poster with saved artwork')
    assert.deepEqual(errors, [])
    console.log('writes', JSON.stringify(writes))
  } catch (e) {
    await current?.screenshot({ path: folder + 'error.png' })
    console.log(
      'merchant',
      await current
        ?.locator('.merchant')
        .innerText({ timeout: 500 })
        .catch(() => ''),
    )
    throw e
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(
    e.message.slice(0, 340),
    e.stack.split('\n').filter((t) => t.includes('vault10.cjs')),
  )
  process.exitCode = 1
})
