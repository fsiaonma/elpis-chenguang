// One-time build. Min/max quantize each convolution tensor, discard the ImageNet class head.
const fs = require('node:fs')
const tf = require('@tensorflow/tfjs')
const sharp = require('sharp')
const prefix = '.cache/tf/',
  out = 'mobile/inference/'
const { modelTopology: t, weightsManifest: groups } = JSON.parse(fs.readFileSync(prefix + 'model.json'))
const cfg = t.model_config.config
cfg.layers = cfg.layers.slice(0, cfg.layers.findIndex((l) => l.name === 'global_average_pooling2d_1') + 1)
cfg.layers[0].config.batch_input_shape = [null, 160, 160, 3]
cfg.output_layers = [['global_average_pooling2d_1', 0, 0]]
let shards = [],
  specs = []
for (const group of groups) {
  const bytes = fs.readFileSync(prefix + group.paths[0])
  let p = 0
  for (const w of group.weights) {
    const size = w.shape.reduce((p, n) => p * n, 1)
    const arr = Float32Array.from({ length: size }, (_, i) => bytes.readFloatLE(p + i * 4))
    p += size * 4
    if (w.name.includes('conv_preds')) continue
    if (size > 800) {
      let min = Infinity,
        max = -Infinity
      for (const v of arr) {
        min = Math.min(v, min)
        max = Math.max(v, max)
      }
      const scale = (max - min) / 255 || 1
      w.quantization = { dtype: 'uint8', min, scale }
      shards.push(Buffer.from(arr.map((v) => Math.round((v - min) / scale))))
    } else shards.push(Buffer.from(arr.buffer))
    specs.push(w)
  }
  if (p !== bytes.length) throw Error(group.paths[0])
}
const buf = Buffer.concat(shards)
fs.writeFileSync(out + 'vision.bin', buf)
fs.writeFileSync(
  out + 'vision.json',
  JSON.stringify({ modelTopology: t, weightsManifest: [{ paths: ['vision.bin'], weights: specs }] }),
)
const script = fs.readFileSync(
  'node_modules/@tensorflow/tfjs/dist/tf.es2017.min.js',
  'utf8',
)
fs.writeFileSync(out + 'tf.js', script.replace(/\/\/# sourceMappingURL=.*$/gm, '').trimEnd() + '\n')
fs.copyFileSync(prefix + 'LICENSE', out + 'LICENSE.txt')
async function main() {
  fs.mkdirSync('.cache/learn', { recursive: true })
  const net = await tf.loadLayersModel(
    tf.io.fromMemory({
      modelTopology: t,
      weightSpecs: specs,
      weightData: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length),
    }),
  )
  const refs = [],
    test = []
  for (const [src, rows, cols] of [
    ['mobile/ai/samples.png', 6, 3],
    ['app/public/studio/catalog.png', 3, 2],
  ]) {
    const { width, height } = await sharp(src).metadata()
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const id = cols === 3 ? y : 2 * y + x
        const tile = await sharp(src)
          .extract({
            top: Math.round((y * height) / rows) + 3,
            left: Math.round((x * width) / cols) + 3,
            width: Math.floor(width / cols) - 6,
            height: Math.floor(height / rows) - 6,
          })
          .removeAlpha()
          .png()
          .toBuffer()
        const check = cols === 3 && x === 2
        if (check) fs.writeFileSync('.cache/learn/test-' + id + '.png', tile)
        for (const crop of check ? [1] : [1, 0.72]) {
          const raw = await sharp(tile)
            .resize(Math.round(160 / crop), Math.round(160 / crop))
            .extract({
              left: Math.floor((160 / crop - 160) / 2),
              top: Math.floor((160 / crop - 160) / 2),
              width: 160,
              height: 160,
            })
            .raw()
            .toBuffer()
          const v = tf.tidy(() => {
            const out = net.predict(tf.tensor4d(new Uint8Array(raw), [1, 160, 160, 3]).div(127.5).sub(1))
            return Array.from(out.div(tf.norm(out)).mul(10000).round().dataSync())
          })
          ;(check ? test : refs).push({ id, v })
        }
      }
  }
  fs.writeFileSync(out + 'refs.json', JSON.stringify(refs))
  for (const item of test) {
    const scores = refs
      .map((r) => [r.id, r.v.reduce((sum, x, i) => sum + (x * item.v[i]) / 1e8, 0)])
      .sort((a, b) => b[1] - a[1])
    console.log(item.id, scores.slice(0, 3))
  }
}
main().catch((e) => {
  console.log(e.message.slice(0, 650))
  process.exitCode = 1
})
