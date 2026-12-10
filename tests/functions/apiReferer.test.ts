import { expect, it, vi } from 'vitest'
import { onRequest } from '../../functions/api/_middleware'

it.each([undefined, '', '   '])(
  'rejects empty Referer without invoking the handler: %s',
  async (referer) => {
    const next = vi.fn(async () => new Response('ok'))
    const response = await onRequest({
      request: new Request('https://example.test/api/like', {
        headers: referer === undefined ? {} : { Referer: referer }
      }),
      env: {},
      data: {},
      next,
      waitUntil() {}
    })
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'REFERER_REQUIRED' })
    expect(next).not.toHaveBeenCalled()
  }
)

it.each(['https://other.test/page', 'not-a-url'])(
  'allows any nonempty Referer: %s',
  async (referer) => {
    const next = vi.fn(async () => new Response('ok'))
    const response = await onRequest({
      request: new Request('https://example.test/api/like', { headers: { Referer: referer } }),
      env: {},
      data: {},
      next,
      waitUntil() {}
    })
    expect(response.status).toBe(200)
    expect(next).toHaveBeenCalledOnce()
  }
)

it('audits rejected requests even when error reporting is disabled', async () => {
  const run = vi.fn(async () => ({}))
  const bind = vi.fn(() => ({ run }))
  const tasks: Promise<unknown>[] = []
  const response = await onRequest({
    request: new Request('https://example.test/api/errors?x=1'),
    env: { ACCESS_AUDIT_DB: { prepare: () => ({ bind }) } as any },
    data: {},
    next: vi.fn(),
    waitUntil: (p) => tasks.push(p)
  })
  await Promise.all(tasks)
  expect(response.status).toBe(403)
  expect(bind.mock.calls[0]).toEqual([
    expect.any(Number),
    '/api/errors?x=1',
    'GET',
    403,
    expect.any(Number),
    null,
    null
  ])
  expect(run).toHaveBeenCalledOnce()
})
