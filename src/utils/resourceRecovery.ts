import { annotateDiagnosticError, diagnosticMetadata } from './errorReporting/errorReporter'

export function isResourceFailure(error: unknown): boolean {
  return (
    diagnosticMetadata(error).type === 'resource' ||
    (error instanceof Error &&
      /dynamically imported module|Importing a module script failed|Unable to preload CSS|JavaScript MIME type/i.test(
        error.message
      ))
  )
}

const ATTEMPT_TIMEOUT_MS = 45000
const RETRY_DELAY_MS = 500
// 页面等待覆盖两次请求及重试间隔，避免资源仍在恢复时页面先宣告失败。
export const CATALOG_LOAD_TIMEOUT_MS = ATTEMPT_TIMEOUT_MS * 2 + RETRY_DELAY_MS + 5000
const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504])

/** 同一资源共用请求；仅超时、网络及临时服务错误重试一次，失败后允许手动重试。 */
export function jsonResource<T>(url: string): () => Promise<T> {
  let pending: Promise<T> | undefined
  return () => {
    if (pending) return pending
    const task = (async () => {
      const started = performance.now()
      for (let attempt = 0; ; attempt++) {
        const controller = new AbortController()
        let response: Response | undefined
        const timer = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS)
        try {
          response = await fetch(url, { signal: controller.signal })
          if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
            await response.body?.cancel()
            throw new Error('Catalog resource unavailable')
          }
          return (await response.json()) as T
        } catch (cause) {
          clearTimeout(timer)
          const retryable =
            controller.signal.aborted ||
            (cause instanceof TypeError && (!response || response.ok)) ||
            (response !== undefined && RETRYABLE_STATUSES.has(response.status))
          if (attempt === 0 && retryable) {
            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS))
            continue
          }
          throw annotateDiagnosticError(
            new Error(
              controller.signal.aborted
                ? 'Catalog resource timed out'
                : 'Catalog resource failed to load'
            ),
            {
              type: 'resource',
              code: 'CATALOG_RESOURCE_FAILED',
              stage: 'catalog-resource',
              context: {
                resourcePath: url.startsWith('data:')
                  ? 'inline-catalog'
                  : new URL(url, 'https://local.invalid').pathname,
                timedOut: controller.signal.aborted,
                httpStatus: response?.status ?? null,
                contentType: response?.headers.get('content-type') ?? null,
                durationMs: Math.round(performance.now() - started),
                attempts: attempt + 1
              }
            }
          )
        } finally {
          clearTimeout(timer)
        }
      }
    })()
    pending = task
    void task.catch(() => {
      if (pending === task) pending = undefined
    })
    return task
  }
}
