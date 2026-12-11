import { expect, it, vi } from 'vitest'
import { onRequest } from '../../functions/api/_middleware'

it.each(['/api/plugin/download', '/api/plugin/download/extra', '/api/plugin/other'])(
  'requires Referer for plugin routes: %s',
  async (path) => {
    const next = vi.fn()
    const response = await onRequest({
      request: new Request(`https://example.test${path}`),
      env: {},
      data: {},
      next,
      waitUntil() {}
    })
    expect(response.status).toBe(403)
    expect(next).not.toHaveBeenCalled()
  }
)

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

it.each([
  ['https://nikkicube.pages.dev', false],
  ['https://nikkicube.pages.dev/', false],
  ['https://nikkicube.pages.dev/album?tab=photos', false],
  ['https://other.test/album', true],
  ['http://localhost:5173/album', true],
  ['https://nikkicube.pages.dev.other.test/album', true],
  ['https://nikkicube.pages.dev@other.test/album', true],
  ['not-a-url', true]
])('filters audit by exact Referer origin: %s', async (referer, audited) => {
  const run = vi.fn(async () => ({}))
  const prepare = vi.fn(() => ({ bind: () => ({ run }) }))
  const tasks: Promise<unknown>[] = []
  const next = vi.fn(async () => new Response('', { status: 500 }))
  const response = await onRequest({
    request: new Request('https://nikkicube.pages.dev/api/like', {
      headers: { Referer: String(referer) }
    }),
    env: { ACCESS_AUDIT_DB: { prepare } as any },
    data: {},
    next,
    waitUntil: (task) => tasks.push(task)
  })
  await Promise.all(tasks)
  expect(response.status).toBe(500)
  expect(next).toHaveBeenCalledOnce()
  expect(prepare).toHaveBeenCalledTimes(audited ? 1 : 0)
  expect(run).toHaveBeenCalledTimes(audited ? 1 : 0)
})
