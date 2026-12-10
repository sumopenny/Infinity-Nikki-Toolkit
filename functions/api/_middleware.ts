import { recordServerError, type ErrorEnv } from '../_lib/errorReporting'
import { failure as httpFailure } from '../_lib/http'

interface Context {
  request: Request
  env: ErrorEnv & { ACCESS_AUDIT_DB?: NonNullable<ErrorEnv['ERROR_DB']> }
  data: Record<string, unknown>
  next(): Promise<Response>
  waitUntil(promise: Promise<unknown>): void
}
/** 访问审计独立于错误诊断；不读取正文或 Cookie。 */
export async function onRequest(context: Context): Promise<Response> {
  const url = new URL(context.request.url)
  const pathname = url.pathname
  const diagnostics = pathname !== '/api/errors' && context.env.ERROR_REPORTING_ENABLED === 'true'
  const referer = context.request.headers.get('Referer')
  const hasReferer = Boolean(referer?.trim())
  let isSiteReferer = false
  try {
    isSiteReferer = new URL(referer ?? '').origin === 'https://nikkicube.pages.dev'
  } catch {
    // 缺失或无效来源仍保留访问审计。
  }
  if (hasReferer && !diagnostics && !context.env.ACCESS_AUDIT_DB) return context.next()
  const started = Date.now()
  let requestId: string = crypto.randomUUID()
  let response: Response, failure: unknown
  const route = pathname.replace(/^(\/api\/(?:outfit-code|home-build))\/.*$/, '$1/:key')
  try {
    // 仅要求非空，不验证域名；拒绝请求也经过下方访问审计。
    response = hasReferer ? await context.next() : httpFailure(403, 'REFERER_REQUIRED')
    requestId = response.headers.get('X-Request-Id') || requestId
  } catch (error) {
    failure = error
    response = Response.json(
      { error: 'SERVER_ERROR' },
      { status: 500, headers: { 'cache-control': 'no-store' } }
    )
  }
  const durationMs = Date.now() - started
  if (context.env.ACCESS_AUDIT_DB && !isSiteReferer) {
    context.waitUntil(
      (async () => {
        try {
          await context.env
            .ACCESS_AUDIT_DB!.prepare(
              'INSERT INTO api_access_logs(created_at,route,method,status,duration_ms,origin,referer) VALUES(?,?,?,?,?,?,?)'
            )
            .bind(
              started,
              url.pathname + url.search,
              context.request.method,
              response.status,
              durationMs,
              context.request.headers.get('Origin'),
              referer
            )
            .run()
        } catch {
          console.warn('access-audit-write-failed')
        }
      })()
    )
  }
  if (diagnostics && response.status >= 500 && route !== '/api/outfit-code/:key') {
    const detail = context.data.diagnosticFailure as
      | {
          error?: unknown
          stage?: string
          operation?: string
          upstreamStatus?: number
          upstreamDurationMs?: number
          attempts?: number
          timedOut?: boolean
          upstreamErrorName?: string
        }
      | undefined
    context.waitUntil(
      recordServerError(
        context.env,
        detail?.error ?? failure ?? new Error(`HTTP ${response.status}: ${route}`),
        {
          route,
          method: context.request.method,
          status: response.status,
          requestId,
          durationMs,
          stage: detail?.stage,
          operation: detail?.operation,
          upstreamStatus: detail?.upstreamStatus,
          upstreamDurationMs: detail?.upstreamDurationMs,
          attempts: detail?.attempts,
          timedOut: detail?.timedOut,
          upstreamErrorName: detail?.upstreamErrorName
        }
      )
    )
  }
  const result = new Response(response.body, response)
  result.headers.set('X-Request-Id', requestId)
  return result
}
