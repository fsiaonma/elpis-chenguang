// The model only receives a private stdin payload. Native diagnostics stay out of application logs.
import { getLlama, LlamaChatSession } from 'node-llama-cpp'
let body = ''
for await (const piece of process.stdin) body += piece
const { kind, prompt } = JSON.parse(body)
const llama = await getLlama({ build: 'never', gpu: 'auto' })
const model = await llama.loadModel({ modelPath: 'models/qwen.gguf' })
const context = await model.createContext({ contextSize: 4096 })
const systemPrompt =
  kind === 'copy'
    ? '你是一位店主。只写一句有画面感、自然的中文朋友圈开场白，12到23个字。围绕主题描述使用商品或赠送礼物的场景，不写商品名称、数字、折扣、功效、产地、品牌、表情、引号和话题标签。直接输出这句话。'
    : kind === 'ask'
      ? '你是订单解析员。把最后一条客户要求改写成一句简短明确的中文订货要求。指代词根据已知条件替换为商品名。只写最后一轮改变的部分。禁止虚构、推算或补数量。不喜欢用“不要”，替换用“把甲换成乙”，金额写每盒XX元。不要解释。'
      : '整理货单，一行一批。输出“品名 批号 散装或固定 XX克 XX元/市斤 可售XX克”的原文信息。严禁改变计价单位。不要猜测，缺失留空。'
const session = new LlamaChatSession({ contextSequence: context.getSequence(), systemPrompt })
const result = await session.prompt(prompt, {
  temperature: kind === 'copy' ? 0.55 : 0,
  maxTokens: kind === 'copy' ? 60 : 280,
})
process.stdout.write(JSON.stringify(result))
await llama.dispose()
