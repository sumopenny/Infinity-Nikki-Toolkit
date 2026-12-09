import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'
import { scanMeowSession } from '../utils/meowStarScan'
import type { MeowSession } from '../utils/meowStarSession'

export function useMeowFocusScan(options: {
  session: Ref<MeowSession | null>
  blocked: () => boolean
  refresh: () => Promise<void>
  onError: (error: unknown) => void
}) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: AbortController | undefined

  function cancel() {
    clearTimeout(timer)
    pending?.abort()
    pending = undefined
  }

  async function scan() {
    const session = options.session.value
    if (!session || pending || document.hidden || options.blocked()) return
    const controller = new AbortController()
    pending = controller
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(300000)])
    try {
      await scanMeowSession(session, signal)
      if (pending === controller) pending = undefined
      if (!signal.aborted && options.session.value === session) await options.refresh()
    } catch (error) {
      if (!controller.signal.aborted && options.session.value === session) options.onError(error)
    } finally {
      if (pending === controller) pending = undefined
    }
  }

  function schedule() {
    if (document.hidden || pending) return
    clearTimeout(timer)
    timer = setTimeout(() => void scan(), 400)
  }

  watch(options.session, cancel, { flush: 'sync' })
  onMounted(() => {
    window.addEventListener('focus', schedule)
    document.addEventListener('visibilitychange', schedule)
  })
  onBeforeUnmount(() => {
    cancel()
    window.removeEventListener('focus', schedule)
    document.removeEventListener('visibilitychange', schedule)
  })
  return { isScanning: () => !!pending }
}
