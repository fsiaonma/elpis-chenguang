const fs = require('node:fs')
const { chromium } = require('playwright-core')
async function main() {
  const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--disable-background-networking'],
  })
  try {
    const page = await b.newPage({ viewport: { width: 600, height: 850 }, deviceScaleFactor: 2 })
    fs.mkdirSync('promo/v06', { recursive: true })
    fs.copyFileSync('.cache/v06/client/invite.png', 'promo/v06/鲜潮试用二维码.png')
    const studio = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    const el = (s) => studio.locator(s)
    await studio.goto(process.env.TRIAL_URL || 'http://127.0.0.1:9041/')
    await el('.sea-box input').last().setInputFiles('.cache/v06/client/sample.jpg')
    await el('.ai-local, .ai-name').first().waitFor()
    if (await el('.ai-local').isVisible()) await el('.ai-local').click()
    await el('.ai-name').waitFor()
    require('node:assert/strict').equal(await el('.ai-name').inputValue(), '干贝')
    await el('.ai-create').click()
    await el('.ai-export:enabled').waitFor()
    await el('.sea-looks summary').click()
    for (const i of [0, 2, 1, 3, 4, 5]) {
      await el('.ai-picker button').nth(i).click()
      await el('.ai-export:enabled').waitFor()
      const data = await el('.ai-preview canvas[data-ready=true]').evaluate(
        (c) => c.toDataURL('image/png').split(',')[1],
      )
      fs.writeFileSync('promo/v06/poster-' + i + '.png', Buffer.from(data, 'base64'))
    }
    fs.writeFileSync(
      'promo/v06/干贝示例文案.txt',
      (await el('.ai-copy').inputValue()) + '\n\n图片为合成示例，仅供体验。\n',
    )
    await studio.close()
    const image = (path, type = 'png') =>
      'data:image/' + type + ';base64,' + fs.readFileSync(path).toString('base64')
    await page.setContent(`<!doctype html><meta charset="utf-8">
 <style>
 body{margin:0;min-height:100vh;display:flow-root;text-align:center;color:#fff4d9;font-family:"PingFang SC";background:radial-gradient(ellipse at 90% 38%,#23675b,transparent 70%),#053c37}
 header{display:flex;margin:30px 45px 0;align-items:center;gap:8px;font:bold 24px "Songti SC"} header img{width:40px}header small{font:700 11px Arial;letter-spacing:2px;color:#f5cd85}header span{margin-left:auto;font:500 14px "PingFang SC";letter-spacing:2px}
 h1{font:900 45px "Songti SC";margin:31px auto 11px;letter-spacing:1px}
 p{margin:0;color:#f3d6a3;font-size:20px;letter-spacing:2px}
 main{height:418px;position:relative;margin-top:22px} main img{position:absolute;top:23px;width:272px;left:164px;box-shadow:0 10px 45px #031d1899;border-radius:6px}
 main img:first-child{transform:translate(-117px,7px) rotate(-11deg)} main img:nth-child(2){transform:translate(117px,7px) rotate(11deg)}
 footer{border-top:1px solid #fbde993d;display:flex;margin:6px 40px 0;padding:22px 6px 0;align-items:center;justify-content:space-between;gap:12px;text-align:left;font-size:16px;color:#c1d9cf;line-height:1.95}
 footer b{display:block;color:#ffe2a6;font-size:23px;letter-spacing:.8px}
 footer img{width:152px;height:152px;border-radius:10px}
 footer small{display:block;color:#accbc0;margin-top:8px;font-size:13px}
 </style>
 <header><img src="${image('app/public/fish.svg', 'svg+xml')}">鲜潮<small>SEAFLOW</small><span>海产干货商家 · 手机版</span></header>
 <h1>拍张商品照，配好朋友圈</h1>
 <p>选一张实拍图，做海报、写文案</p>
 <main>${[0, 2, 1].map((i) => '<img src="' + image('promo/v06/poster-' + i + '.png') + '">').join('')}</main>
 <footer><div><b>微信长按识别，免费试做</b>
 免安装 · 免登录 · 用自己的照片<br>长按存图，复制文案就能发朋友圈
 <small>鲜潮 V0.6　/　图中干贝为合成示例</small></div>
 <img src="${image('.cache/v06/client/invite.png')}"></footer>`)
    await page.evaluate(() => Promise.all(Array.from(document.images, (i) => i.decode())))
    await page.screenshot({ path: 'promo/v06/鲜潮拍照做海报.png' })
    await page.screenshot({ path: '.cache/aicard.png', scale: 'css' })
    const sharp = require('sharp')
    const jsqr = require('jsqr')
    for (const path of [
      'promo/v06/鲜潮拍照做海报.png',
      'promo/v06/鲜潮试用二维码.png',
      '.cache/aicard.png',
    ]) {
      const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
      const result = jsqr(new Uint8ClampedArray(data), info.width, info.height)
      require('node:assert/strict').equal(result?.data, 'https://seaflow-h5.active-moth-0679.chatgpt.site/')
      console.log(path, info.width, info.height, result.data)
    }
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(e.message.slice(0, 250))
  process.exitCode = 1
})
