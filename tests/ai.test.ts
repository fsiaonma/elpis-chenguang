import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { languageModel, classes, voices } from '../mobile/ai/writer'
const vocab = JSON.parse(fs.readFileSync('mobile/inference/writer.json', 'utf8'))
const params = fs.readFileSync('mobile/inference/writer.bin')
const model = languageModel(vocab, new Float32Array(params.buffer, params.byteOffset, params.length / 4))
test('GRU 首步与训练端 PyTorch 一致', () => {
  const logits = model.step(1, new Float32Array(vocab.H), 0, 0)
  const reference = JSON.parse(fs.readFileSync('mobile/ai/logits.json', 'utf8'))
  assert.ok(Math.max(...logits.map((x, i) => Math.abs(x - reference[i]))) < 1e-4)
  assert.throws(() => languageModel(vocab, new Float32Array(0)))
})
test('六品类和自填、三种语气生成且不编造价格属性', () => {
  let seed = 723
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (const item of [...classes, '海参干'])
    for (let i = 0; i < voices.length; i++) {
      const results = new Set<string>()
      for (let n = 0; n < 12; n++) {
        const { body } = model.generate(item, i, '', rng)
        assert.ok(body.includes(item))
        assert.doesNotMatch(body, /[¥￥%0-9]|认证|特级|成本|利润|保健|野生|产地|包邮|@/)
        results.add(body)
      }
      assert.ok(results.size > 4)
    }
})
