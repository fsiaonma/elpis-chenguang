import { test } from 'node:test'
import assert from 'node:assert/strict'
import { run, check, SeaProvider, type State } from '../app/modules/sea/agent'
import { defaults, seed } from '../app/modules/sea/core'
import type { LangGraphOrchestratorService } from '@fsiaonma/elpis'

// Contract double, never contacts a remote provider. The live Nest API test separately exercises Elpis.
test('模拟模型协议，验证增量、畸形结果、超时、无原文进入图消息', async (t) => {
  const savedKey = process.env.SEAFLOW_API_KEY,
    savedModel = process.env.SEAFLOW_MODEL
  process.env.SEAFLOW_API_KEY = 'test-only'
  process.env.SEAFLOW_MODEL = 'test-only'
  t.after(() => {
    if (savedKey === undefined) delete process.env.SEAFLOW_API_KEY
    else process.env.SEAFLOW_API_KEY = savedKey
    if (savedModel === undefined) delete process.env.SEAFLOW_MODEL
    else process.env.SEAFLOW_MODEL = savedModel
  })
  const state: State = {
    lots: seed,
    q: { qty: 20, budget: 29900 },
    messages: [],
    pins: {},
    skip: [],
    c: defaults,
    synthetic: true,
  }
  const provider = new SeaProvider()
  const runtime = {
    async run(name: string, input: string) {
      assert.equal(name, 'sea')
      const m = await provider.chat([])
      assert.doesNotMatch(input + JSON.stringify(m), /秘密|干贝|test-only/)
      if (m.tool_calls) check(JSON.parse(m.tool_calls[0].function.arguments))
    },
  } as unknown as LangGraphOrchestratorService
  let json = '{"weights":{"干贝":150},"ban":["虾皮"]}'
  t.mock.method(globalThis, 'fetch', async (_url: unknown, options: RequestInit) => {
    assert.doesNotMatch(String(options.body), /"cost"|"stock"|"supplier"/)
    if (options.signal?.aborted) throw Error()
    return Response.json({ choices: [{ message: { content: json } }] })
  })
  const ask = () => run(runtime, 'owner', { state, text: '秘密', kind: 'ask', online: true })
  assert.equal((await ask()).result?.plans[0].lines.find((l) => l.name === '干贝')?.g, 150)
  json = '{"budget":1,"admin":true}'
  assert.match((await ask()).error!, /格式/)
  assert.equal(state.q.budget, 29900)
  t.mock.method(AbortSignal, 'timeout', () => AbortSignal.abort())
  assert.match((await ask()).error!, /超时/)
  assert.equal(state.messages.length, 1)
})
