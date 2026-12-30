// Public weights only. The source photograph and its features never leave this worker's origin.
importScripts('./tf.js')
let models
async function load() {
  await tf.setBackend('cpu')
  await tf.ready()
  return Promise.all([
    tf.loadLayersModel(new URL('vision.json', self.location.href).href),
    fetch('./refs.json').then((r) => r.json()),
  ])
}
onmessage = async ({ data: { pixels } }) => {
  try {
    const [net, refs] = await (models ??= load())
    const embedding = tf.tidy(() => {
      const x = tf
        .tensor3d(pixels, [160, 160, 4], 'int32')
        .slice([0, 0, 0], [160, 160, 3])
        .toFloat()
        .div(127.5)
        .sub(1)
      const y = net.predict(x.expandDims(0))
      return y.div(tf.norm(y).maximum(1e-6)).dataSync()
    })
    const scores = new Array(6).fill(0)
    for (const ref of refs) {
      let score = 0
      for (let i = 0; i < embedding.length; i++) score += (embedding[i] * ref.v[i]) / 10000
      scores[ref.id] = Math.max(scores[ref.id], score)
    }
    const rank = scores.map((s, i) => ({ i, s })).sort((a, b) => b.s - a.s)
    postMessage({ rank })
  } catch (e) {
    models = null
    postMessage({ failed: true })
  }
}
