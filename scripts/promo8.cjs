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
    const root = 'promo/v08'
    fs.mkdirSync(root, { recursive: true })
    const sharp = require('sharp')
    const jsqr = require('jsqr')
    const links = []
    for (const { name, id, copy } of require('../mobile/channels.json')) {
      const link = 'https://seaflow-h5.active-moth-0679.chatgpt.site/?via=' + id
      links.push(name + '  ' + link)
      const dir = root + '/' + name
      fs.mkdirSync(dir, { recursive: true })
      const code = '.cache/v06/client/via-' + id + '.png'
      fs.copyFileSync(code, dir + '/二维码.png')
      fs.writeFileSync(
        dir + '/邀请文案.txt',
        copy +
          '\n\n' +
          link +
          '\n\n如果愿意帮忙改进，可以勾选「参与匿名试用统计」，告诉我们认得准不准、成品愿不愿意发。\n',
      )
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
 <p>选店里的一张照片，做海报、写文案</p>
 <main>${[0, 2, 1].map((i) => '<img src="' + image('promo/v06/poster-' + i + '.png') + '">').join('')}</main>
 <footer><div><b>${id === 'store' ? '微信扫一扫，现场试做' : '微信长按识别，试做一张'}</b>
 免安装 · 免登录 · 用自己的照片<br>长按存图，复制文案就能发朋友圈
 <small>鲜潮 · ${name}邀请　/　图中干贝为合成示例</small></div>
 <img src="${image(code)}"></footer>`)
      await page.evaluate(() => Promise.all(Array.from(document.images, (i) => i.decode())))

      await page.screenshot({ path: dir + '/试用邀请.png' })
      const thumb = '.cache/v08-' + id + '.png'
      await page.screenshot({ path: thumb, scale: 'css' })
      for (const path of [dir + '/二维码.png', dir + '/试用邀请.png', thumb]) {
        const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
        require('node:assert/strict').equal(
          jsqr(new Uint8ClampedArray(data), info.width, info.height)?.data,
          link,
        )
      }
      console.log('PASS', name, link)
    }
    fs.writeFileSync(
      root + '/渠道链接.txt',
      '每个渠道使用对应的图片或链接，转发时会保留原标记。请勿混发。\n\n' + links.join('\n') + '\n',
    )
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
