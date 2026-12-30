// The Pages build resolves this module to demo/service.ts at build time.
export const requestService = (path: string, options: RequestInit) => fetch(path, options)
