import { onBeforeUnmount, watch, type Ref } from 'vue'
import type { MeowSession } from '../utils/meowStarSession'

export function useMeowEvents(options: { session: Ref<MeowSession | null>; onChange: () => void }) {
  let stop = () => {}
  watch(
    options.session,
    (session) => {
      stop()
      if (!session) return
      let stopped = false
      let socket: WebSocket | undefined
      let reconnectTimer: ReturnType<typeof setTimeout> | undefined
      let heartbeat: ReturnType<typeof setInterval> | undefined
      let retryDelay = 1000,
        lastMessage = 0
      function retry() {
        if (stopped || reconnectTimer) return
        reconnectTimer = setTimeout(() => {
          reconnectTimer = undefined
          void connect()
        }, retryDelay)
        retryDelay = Math.min(retryDelay * 2, 30000)
      }
      function connect() {
        try {
          if (stopped || typeof WebSocket === 'undefined') return
          const current = new WebSocket(session!.eventsUrl)
          socket = current
          lastMessage = Date.now()
          heartbeat = setInterval(() => {
            if (Date.now() - lastMessage > 45000) current.close()
            else if (current.readyState === WebSocket.OPEN) current.send('ping')
          }, 20000)
          current.onmessage = (event) => {
            if (stopped || socket !== current) return
            let type: unknown
            try {
              type = JSON.parse(event.data).type
            } catch {
              return
            }
            if (!['ready', 'pong', 'media:updated', 'scanner:complete'].includes(type as string))
              return
            lastMessage = Date.now()
            retryDelay = 1000
            if (type === 'scanner:complete') session!.notifyScanComplete()
            if (type !== 'pong') options.onChange()
          }
          current.onerror = () => current.close()
          current.onclose = () => {
            clearInterval(heartbeat)
            if (socket === current) socket = undefined
            retry()
          }
        } catch {
          retry()
        }
      }
      stop = () => {
        stopped = true
        clearTimeout(reconnectTimer)
        clearInterval(heartbeat)
        if (socket) {
          socket.onclose = null
          socket.onerror = null
          socket.onmessage = null
          socket.close()
        }
      }
      void connect()
    },
    { immediate: true, flush: 'sync' }
  )
  onBeforeUnmount(() => stop())
}
