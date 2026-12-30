// Only the public Pages build enables the isolated demo adapters.
export const demo = typeof __CHENGUANG_DEMO__ !== 'undefined' && __CHENGUANG_DEMO__
export const storageKey = (key: string) => (demo ? 'chenguang-pages-v1:' + key : key)
export const asset = (path: string) => (demo ? '.' + path : path)
export const appPath = () =>
  demo ? location.pathname + (location.search.includes('lang=en') ? '?lang=en' : '') : '/'
