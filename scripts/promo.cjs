const fs = require('node:fs')
const { chromium } = require('playwright-core')
async function main() {
  const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--disable-background-networking'],
  })
  try {
    const page = await b.newPage({ viewport: { width: 600, height: 800 }, deviceScaleFactor: 2 })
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
 footer{font-size:14px;color:#c1d9cf;line-height:2.1}footer b{display:block;margin:7px auto 13px;width:370px;border-radius:32px;background:#ffe2a6;color:#173d32;font-size:19px;line-height:2.85}
 </style>
 <header><img src="${image('app/public/fish.svg', 'svg+xml')}">鲜潮<small>SEAFLOW</small><span>海产干货商家体验版</span></header>
 <h1>今天想推哪款商品？</h1>
 <p>一句话配好礼盒，算好价，做出海报</p>
 <main>${[3, 6, 1].map((i) => '<img src="' + image('promo/poster-' + i + '.png') + '">').join('')}</main>
 <footer>六种版式　 /　 朋友圈文案　 /　 微信群话术
 <b>私信「鲜潮」，试试你店里的货</b>
 Apple 芯片 Mac 本机运行　·　商品与价格为合成示例</footer>`)
    await page.evaluate(() => Promise.all(Array.from(document.images, (i) => i.decode())))
    await page.screenshot({ path: 'promo/鲜潮招募海报.png' })
    await page.screenshot({ path: '.cache/preview.png', scale: 'css' })
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(e.message.slice(0, 250))
  process.exitCode = 1
})
