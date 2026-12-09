import type { MeowSession } from './meowStarSession'

export async function scanMeowSession(session: MeowSession, signal: AbortSignal) {
  const busy = (status: string) => status === 'running' || status === 'stopping'
  const operation = async (action: string) => {
    signal.throwIfAborted()
    const result = await session.operation(action, [], undefined, undefined, signal)
    signal.throwIfAborted()
    return result
  }
  const status = async () => {
    const result = await session.scanStatus(signal)
    signal.throwIfAborted()
    if (!['idle', 'running', 'stopping', 'done', 'error'].includes(result?.status))
      throw new Error('喵星图返回了无效的扫描状态')
    return result as { status: string; message?: string }
  }
  let current = await status()
  if (!busy(current.status)) {
    try {
      const result = await operation('scan')
      if (!result?.started) throw new Error('喵星图未能启动扫描')
    } catch (error) {
      // 其他窗口可能已抢先启动扫描，只等待，不重复提交。
      signal.throwIfAborted()
      current = await status()
      if (!busy(current.status)) throw error
    }
    current = await status()
  }
  while (busy(current.status)) {
    await session.waitForScan(signal)
    signal.throwIfAborted()
    current = await status()
  }
  signal.throwIfAborted()
  if (current.status !== 'done') throw new Error(current.message || '喵星图扫描未完成')
}
