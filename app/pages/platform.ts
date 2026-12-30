import { storageKey, demo } from './runtime'
export const mobile = typeof __SEAFLOW_MOBILE__ !== 'undefined' && __SEAFLOW_MOBILE__
// Some embedded browsers deny storage. Do not require storage to use the demo.
export const tabStore: Storage | Record<string, any> = (() => {
  try {
    const s = window.sessionStorage
    s.setItem('sf-test', '1')
    s.removeItem('sf-test')
    const account = storageKey(mobile ? document.documentElement.dataset.account || '' : '')
    if (account)
      return new Proxy({} as Record<string, any>, {
        get: (_, key: string) =>
          key === 'removeItem'
            ? (name: string) => s.removeItem(account + ':' + name)
            : (s.getItem(account + ':' + key) ?? undefined),
        set: (_, key: string, value) => {
          s.setItem(account + ':' + key, String(value))
          return true
        },
        deleteProperty: (_, key: string) => {
          s.removeItem(account + ':' + key)
          return true
        },
      })
    return s
  } catch {
    return {
      removeItem(key: string) {
        delete (this as any)[key]
      },
    }
  }
})()
