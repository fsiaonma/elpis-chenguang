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
    const image = (path, type = 'png') =>
      'data:image/' + type + ';base64,' + fs.readFileSync(path).toString('base64')
    await page.setContent(`<!doctype html><meta charset="utf-8">
 <style>
 body{margin:0;text-align:center;color:#fff4d9;font-family:"PingFang SC";background:radial-gradient(ellipse at 90% 38%,#23675b,transparent 70%),#053c37}
 header{display:flex;margin:30px 45px 0;align-items:center;gap:8px;font:bold 24px "Songti SC"} header img{width:40px}header small{font:700 11px Arial;letter-spacing:2px;color:#f5cd85}header span{margin-left:auto;font:500 14px "PingFang SC";letter-spacing:2px}
 h1{font:900 48px "Songti SC";margin:31px auto 11px;letter-spacing:1px}
 p{margin:0;color:#f3d6a3;font-size:20px;letter-spacing:2px}
 main{height:418px;position:relative;margin-top:22px} main img{position:absolute;top:23px;width:272px;left:164px;box-shadow:0 10px 45px #031d1899;border-radius:6px}
 main img:first-child{transform:translate(-117px,7px) rotate(-11deg)} main img:nth-child(2){transform:translate(117px,7px) rotate(11deg)}
 footer{border-top:1px solid #fbde993d;display:flex;margin:6px 40px 0;padding:22px 6px 0;align-items:center;justify-content:space-between;gap:12px;text-align:left;font-size:16px;color:#c1d9cf;line-height:1.95}
 footer b{display:block;color:#ffe2a6;font-size:23px;letter-spacing:.8px}
 footer img{width:152px;height:152px;border-radius:10px}
 footer small{display:block;color:#accbc0;margin-top:8px;font-size:13px}
 </style>
 <header><img src="${image('app/public/fish.svg', 'svg+xml')}">鲜潮<small>SEAFLOW</small><span>海产干货商家 · 手机版</span></header>
 <h1>今天想推哪款商品？</h1>
 <p>选好货，算好价，做张朋友圈海报</p>
 <main>${[3, 6, 1].map((i) => '<img src="' + image('promo/poster-' + i + '.png') + '">').join('')}</main>
 <footer><div><b>微信长按识别，马上试一盒</b>
 免安装 · 免登录 · 手机直接做图<br>六种海报版式，配好朋友圈和群聊文案
 <small>鲜潮手机试用版　/　商品及价格为合成示例</small></div>
 <img src="${image('.cache/v06/client/invite.png')}"></footer>`)
    await page.evaluate(() => Promise.all(Array.from(document.images, (i) => i.decode())))
    await page.screenshot({ path: 'promo/v04/鲜潮手机试用海报.png' })
    await page.screenshot({ path: '.cache/phonecard.png', scale: 'css' })
    const sharp = require('sharp')
    const jsqr = require('jsqr')
    for (const path of [
      'promo/v04/鲜潮手机试用海报.png',
      'promo/v04/鲜潮试用二维码.png',
      '.cache/phonecard.png',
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
