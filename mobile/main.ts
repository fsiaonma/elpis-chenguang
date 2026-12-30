import './compat'
import { updateLanguage } from '../app/pages/locale'
import { createApp } from 'vue'
import App from '../app/pages/App.vue'
import './phone.css'
import Nav from './Nav.vue'
import Account from './Account.vue'
import PhotoMaker from './PhotoMaker.vue'
if (location.pathname === '/' && new URLSearchParams(location.search).get('merchant') === '1')
  history.replaceState(null, '', '/#shop')
if (!__CHENGUANG_DEMO__ && ['/report', '/report/'].includes(location.pathname)) {
  document.title = '呈光 AI · 商家试用看板'
  import('./Report.vue').then(({ default: Report }) => createApp(Report).mount('#root'))
} else {
  updateLanguage()
  document.documentElement.classList.add('sea')
  createApp(App)
    .provide('mobileNav', Nav)
    .provide('merchantAccount', Account)
    .provide('photoMaker', PhotoMaker)
    .mount('#root')
}
import './photo.css'
import './daily.css'
import './flow.css'
import './atelier.css'
import './language.css'
