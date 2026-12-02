/** 每个实例拥有独立队列；失败不阻塞下一次操作，支持时再取得跨标签页锁。 */
export function createSerialLock(name: string) {
  let pending: Promise<unknown> = Promise.resolve()
  return <T>(action: () => Promise<T>): Promise<T> => {
    const run = () =>
      typeof navigator !== 'undefined' && navigator.locks?.request
        ? navigator.locks.request(name, action)
        : action()
    const next = pending.then(run, run)
    pending = next.catch(() => undefined)
    return next
  }
}
