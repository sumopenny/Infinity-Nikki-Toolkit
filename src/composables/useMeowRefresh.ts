import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'
import type { MeowSession } from '../utils/meowStarSession'

// All callers share the queued refresh. Changes arriving during a read request
// one subsequent read, since the first response may not contain those changes.
export function useMeowRefresh(options: {
  session: Ref<MeowSession | null>
  blocked: (afterOperation: boolean) => boolean
  refresh: (session: MeowSession, afterOperation: boolean) => Promise<boolean>
}) {
  type Batch = { promise: Promise<void>; finish: () => void; afterOperation: boolean }
  let queued: Batch | undefined
  let running: Batch | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let fallback: ReturnType<typeof setInterval> | undefined
  let generation = 0

  function schedule() {
    if (!queued || running || timer || document.hidden) return
    timer = setTimeout(() => {
      timer = undefined
      void flush()
    }, 400)
  }
  function request(afterOperation = false): Promise<void> {
    if (!options.session.value) return Promise.resolve()
    if (!queued) {
      let finish!: () => void
      const promise = new Promise<void>((resolve) => {
        finish = resolve
      })
      queued = { promise, finish, afterOperation }
    } else queued.afterOperation ||= afterOperation
    schedule()
    return queued.promise
  }
  async function flush() {
    const session = options.session.value
    if (!queued || running || !session || document.hidden) return
    if (options.blocked(queued.afterOperation)) {
      schedule()
      return
    }
    const batch = queued,
      run = generation
    queued = undefined
    running = batch
    try {
      const applied = await options.refresh(session, batch.afterOperation)
      // Editing can begin while a request is in flight. Keep the request pending.
      if (!applied && run === generation) {
        const next = queued as Batch | undefined
        if (next) batch.promise.then(next.finish)
        batch.afterOperation ||= next?.afterOperation ?? false
        queued = batch
      } else batch.finish()
    } catch {
      // The reader reports errors. A later event or fallback can try again.
      batch.finish()
    } finally {
      if (run === generation) {
        running = undefined
        schedule()
      }
    }
  }
  function cancel() {
    generation++
    clearTimeout(timer)
    timer = undefined
    queued?.finish()
    running?.finish()
    queued = running = undefined
  }
  watch(options.session, cancel, { flush: 'sync' })
  onMounted(() => {
    fallback = setInterval(() => {
      void request()
    }, 30000)
    document.addEventListener('visibilitychange', schedule)
  })
  onBeforeUnmount(() => {
    cancel()
    clearInterval(fallback)
    document.removeEventListener('visibilitychange', schedule)
  })
  return { request, isReading: () => !!running }
}
