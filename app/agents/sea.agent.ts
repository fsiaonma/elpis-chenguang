import type { AgentDefinition } from '@fsiaonma/elpis'
const agent: AgentDefinition = {
  name: 'sea',
  skills: ['check-sea'],
  tools: [],
  prompt: '把当前商家的货单或客户变更交给 check-sea 校验。只根据本轮授权工作区执行，不发消息。',
}
export default agent
