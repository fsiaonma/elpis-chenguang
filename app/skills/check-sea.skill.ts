import { loadCapabilityDefinition, type SkillDefinition } from '@fsiaonma/elpis'
import { check } from '../modules/sea/agent'
const skill: SkillDefinition = {
  name: 'check-sea',
  capability: { definition: loadCapabilityDefinition('sea.quote'), revision: 'seaflow-0.3.0' },
  description: '核对当前授权工作区的货单或询价，计算整单批次与贡献利润',
  inputSchema: {
    type: 'object',
    properties: { operation: { type: 'string', enum: ['ask', 'parse', 'campaign'] } },
    required: ['operation'],
  },
  async execute(input) {
    return check(input)
  },
}
export default skill
