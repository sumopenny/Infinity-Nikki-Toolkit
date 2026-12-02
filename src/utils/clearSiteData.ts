import { clearAllBrowserData } from './file-system/database'

export interface CleanupFailure {
  target: 'localStorage' | 'sessionStorage' | 'cache' | 'serviceWorker'
  error: unknown
}

/** 数据库提交后逐项尽力清理；调用方必须结束旧页面的使用，即使附加清理失败。 */
export async function clearSiteData(
  onBusinessCleared: () => void = () => {}
): Promise<CleanupFailure[]> {
  await clearAllBrowserData()
  onBusinessCleared()
  const failures: CleanupFailure[] = []
  async function attempt(target: CleanupFailure['target'], action: () => unknown) {
    try {
      await action()
    } catch (error) {
      failures.push({ target, error })
    }
  }
  await attempt('localStorage', () => localStorage.clear())
  await attempt('sessionStorage', () => sessionStorage.clear())
  await attempt('cache', async () => {
    if ('caches' in globalThis)
      for (const name of await caches.keys()) await attempt('cache', () => caches.delete(name))
  })
  await attempt('serviceWorker', async () => {
    if ('serviceWorker' in navigator)
      for (const registration of await navigator.serviceWorker.getRegistrations())
        await attempt('serviceWorker', () => registration.unregister())
  })
  return failures
}
