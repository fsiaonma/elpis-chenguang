// Inference for torch.nn.GRU with reset, update and candidate gates.
// A product and a voice are clamped throughout; only the previous sampled word is fed back.
type Dictionary = { D: number; H: number; vocab: string[]; dishes: number[][] }
export const classes = ['干贝', '鱿鱼干', '海带干', '花胶', '虾皮', '紫菜']
export const voices = ['日常分享', '送礼灵感', '好物推荐']
const sigmoid = (n: number) => 1 / (1 + Math.exp(-n))
function affine(input: Float32Array, weights: Float32Array, bias: Float32Array) {
  const y = bias.slice()
  for (let i = 0, p = 0; i < y.length; i++) {
    let v = y[i]
    for (let j = 0; j < input.length; j++) v += weights[p++] * input[j]
    y[i] = v
  }
  return y
}
export function languageModel({ D, H, vocab, dishes }: Dictionary, params: Float32Array) {
  const N = vocab.length
  let cursor = 0
  function take(n: number) {
    const part = params.subarray(cursor, cursor + n)
    cursor += n
    return part
  }
  const emb = take(N * D),
    input = take(3 * H * (D + 10)),
    recur = take(3 * H * H),
    b = take(3 * H),
    c = take(3 * H),
    out = take(H * N),
    end = take(N)
  if (cursor !== params.length || N < 80) throw Error('模型不完整')
  function step(prev: number, h: Float32Array, k: number, tone: number) {
    const x = new Float32Array(D + 10)
    x.set(emb.subarray(prev * D, prev * D + D))
    x[D + k] = 2
    x[D + 7 + tone] = 2
    const a = affine(x, input, b),
      r = affine(h, recur, c)
    for (let i = 0; i < H; i++) {
      const reset = sigmoid(a[i] + r[i]),
        update = sigmoid(a[i + H] + r[i + H])
      const n = Math.tanh(a[i + H * 2] + reset * r[i + H * 2])
      h[i] = n + update * (h[i] - n)
    }
    return affine(h, out, end)
  }
  function generate(product: string, tone: number, previous = '', random = Math.random) {
    const alias: Record<string, string> = { 瑶柱: '干贝', 海带: '海带干', 鱼胶: '花胶', 干鱿鱼: '鱿鱼干' }
    const index = classes.indexOf(alias[product] || product)
    const k = index < 0 ? 6 : index
    const invalid = new Set(dishes.flatMap((v, i) => (i === k ? [] : v)))
    for (let tryNo = 0; tryNo < 9; tryNo++) {
      const state = new Float32Array(H)
      let token = 1,
        words: number[] = [],
        done = false
      for (let n = 0; n < 64; n++) {
        const logits = step(token, state, k, tone)
        let high = -Infinity
        for (let i = 2; i < N; i++) if (!invalid.has(i)) high = Math.max(high, logits[i])
        const probs = logits.map((v, i) =>
          i < 2 || invalid.has(i) || v < high - 2.75 ? 0 : Math.exp((v - high) / 0.84),
        )
        let ticket = random() * probs.reduce((s, v) => s + v, 0)
        token = probs.findIndex((v) => (ticket -= v) < 0)
        if (token === 2) {
          done = true
          break
        }
        if (token < 0) break
        words.push(token)
      }
      const text = words.map((i) => vocab[i]).join('')
      if (
        !done ||
        !text.includes('@') ||
        !/[。！？]$/.test(text) ||
        text.length > 112 ||
        text.length < 24 ||
        words.filter((i) => dishes[k].includes(i)).length !== 1
      )
        continue
      const sentences = text.match(/[^。！？]+[。！？]/g) || []
      if (
        sentences.length < 3 ||
        sentences.some((x) => x.length < 4) ||
        /(今天.*今天|想给家里.*想给家里|[，。！？]{2})/.test(text)
      )
        continue
      const lead = sentences[0]!.split('@').join(product)
      if (previous.startsWith(lead) && tryNo < 7) continue
      return { lead, body: text.split('@').join(product) }
    }
    throw Error('这次没有写完整，请再试一次')
  }
  return { step, generate }
}
let pending: Promise<ReturnType<typeof languageModel>> | undefined
export function writer() {
  if (typeof __CHENGUANG_DEMO__ !== 'undefined' && __CHENGUANG_DEMO__) throw Error('Model disabled in demo')
  if (!pending)
    pending = (async () => {
      const ctrl = new AbortController(),
        timer = setTimeout(() => ctrl.abort(), 22000)
      try {
        const [a, b] = await Promise.all(
          ['writer.json', 'writer.bin'].map((p) => fetch('/inference/' + p, { signal: ctrl.signal })),
        )
        if (!a.ok || !b.ok) throw Error()
        return languageModel(await a.json(), new Float32Array(await b.arrayBuffer()))
      } finally {
        clearTimeout(timer)
      }
    })().catch(() => {
      pending = undefined
      throw Error('中文模型加载失败，请检查网络后重试')
    })
  return pending
}
