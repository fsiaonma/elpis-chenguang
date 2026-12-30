const { execFileSync } = require('node:child_process')
const fs = require('node:fs'),
  assert = require('node:assert/strict')
const qr = require('jsqr'),
  sharp = require('sharp')
const ff = '.cache/tools/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg'
const master = 'releases/鲜潮-拍照做海报发朋友圈-30秒.mp4',
  small = 'releases/鲜潮-商家试用-30秒-微信轻量版.mp4'
async function main() {
  execFileSync(ff, [
    '-loglevel',
    'error',
    '-y',
    '-i',
    master,
    '-vf',
    'scale=720:1280:flags=lanczos',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-profile:v',
    'main',
    '-level',
    '3.1',
    '-threads',
    '5',
    '-preset',
    'fast',
    '-crf',
    '21',
    '-maxrate',
    '2400k',
    '-bufsize',
    '4800k',
    '-c:a',
    'aac',
    '-b:a',
    '112k',
    '-movflags',
    '+faststart',
    '-t',
    '30',
    small,
  ])
  for (const src of [master, small]) {
    const { status, stderr } = require('node:child_process').spawnSync(
      ff,
      ['-hide_banner', '-i', src, '-f', 'null', '-'],
      { encoding: 'utf8' },
    )
    assert.equal(status, 0)
    assert.match(stderr, /Duration: 00:00:30.00/)
    assert.match(stderr, /frame=\s*900\s/)
    assert.ok(stderr.includes('Video: h264') && stderr.includes('Audio: aac') && stderr.includes('yuv420p'))
    const buffer = fs.readFileSync(src)
    assert.ok(buffer.indexOf('moov') < buffer.indexOf('mdat'))
    console.log(
      src,
      buffer.length,
      stderr
        .split('\n')
        .filter((s) => s.includes('Duration:') || s.includes('Video: h264') || s.includes('Audio: aac'))
        .join(' '),
    )
    for (const ss of [25.5, 27.5, 29.9]) {
      const frame = execFileSync(
        ff,
        [
          '-loglevel',
          'error',
          '-ss',
          String(ss),
          '-i',
          src,
          '-frames:v',
          '1',
          '-f',
          'image2pipe',
          '-vcodec',
          'png',
          '-',
        ],
        { maxBuffer: 1e7 },
      )
      for (const w of [540, 360]) {
        const { data, info } = await sharp(frame)
          .resize({ width: w })
          .jpeg({ quality: 68 })
          .toBuffer()
          .then((b) => sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true }))
        const u = qr(new Uint8ClampedArray(data), info.width, info.height)?.data
        assert.equal(u, 'https://seaflow-h5.active-moth-0679.chatgpt.site/?via=chat')
      }
    }
    console.log('PASS 900 frames, fast start, audio, QR at 25.5, 27.5 and 29.9 s at 540 and 360px')
  }
  const shots = [1.7, 3.2, 4.8, 6.4, 8.5, 10.4, 12.7, 13.7, 15.75, 17.32, 18.48, 19.31, 21.03, 23.1, 24.7, 27]
  const entries = []
  for (const [i, t] of shots.entries()) {
    const input = execFileSync(ff, [
      '-loglevel',
      'error',
      '-ss',
      String(t),
      '-i',
      master,
      '-frames:v',
      '1',
      '-vf',
      'scale=225:400',
      '-f',
      'image2pipe',
      '-vcodec',
      'png',
      '-',
    ])
    entries.push({ input, left: (i % 4) * 228, top: Math.floor(i / 4) * 403 })
  }
  await sharp({ create: { width: 909, height: 1609, channels: 3, background: '#333' } })
    .composite(entries)
    .jpeg({ quality: 92 })
    .toFile('evidence/demo30/final.jpg')
}
main().catch((e) => {
  console.log(e.message.slice(0, 450))
  process.exitCode = 1
})
