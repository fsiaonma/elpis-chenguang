import { demo } from '../app/pages/runtime'
import './compat'
import { prepare } from './access'
async function mount() {
  if ((!demo && location.pathname !== '/') || (await prepare())) await import('./main')
}
void mount()
