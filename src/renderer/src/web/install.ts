export const WEB_RUNTIME_FLAG = '__KEYSYS_WEB__'

export function isWebRuntime(): boolean {
  return Boolean((window as Window & { [WEB_RUNTIME_FLAG]?: boolean })[WEB_RUNTIME_FLAG])
}

export async function installBrowserKeysys(): Promise<void> {
  if (window.keysys) return

  const [{ createBrowserKeysysApi }, { createIndexedDbStore }] = await Promise.all([
    import('./browserApi'),
    import('./indexedDbStore')
  ])

  const version = import.meta.env.VITE_APP_VERSION ?? '1.0.0'
  window.keysys = createBrowserKeysysApi(createIndexedDbStore(), version)
  ;(window as Window & { [WEB_RUNTIME_FLAG]?: boolean })[WEB_RUNTIME_FLAG] = true
}
