import './compat'
import { prepare } from './access'
async function mount() {
  if (location.pathname !== '/' || (await prepare())) await import('./main')
}
void mount()
