import { afterEach, expect, it, vi } from 'vitest'
import { jsonResource } from '../../src/utils/resourceRecovery'
import { diagnosticMetadata } from '../../src/utils/errorReporting/errorReporter'
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
it('rejects HTML and retries with a fresh request', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response('<html/>', { headers: { 'content-type': 'text/html' } }))
    .mockResolvedValueOnce(Response.json({ ok: true }))
  vi.stubGlobal('fetch', fetcher)
  const load = jsonResource('/assets/catalog.json')
  const error = await load().catch((e) => e)
  expect(diagnosticMetadata(error)).toMatchObject({
    type: 'resource',
    context: { resourcePath: '/assets/catalog.json' }
  })
  expect(await load()).toEqual({ ok: true })
  expect(fetcher).toHaveBeenCalledTimes(2)
})

it('allows a slow successful body beyond twelve seconds and shares the result', async () => {
  vi.useFakeTimers()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: () => new Promise((resolve) => setTimeout(() => resolve([1]), 20000))
    }))
  )
  const load = jsonResource('/assets/catalog.json')
  const request = load()
  expect(load()).toBe(request)
  await vi.advanceTimersByTimeAsync(20000)
  expect(await request).toEqual([1])
  expect(load()).toBe(request)
})

it('aborts stalled attempts, retries once, then permits a fresh manual retry', async () => {
  vi.useFakeTimers()
  const signals: AbortSignal[] = []
  const stalled = (_url: unknown, init: RequestInit) =>
    new Promise((_, reject) => {
      signals.push(init.signal!)
      init.signal!.addEventListener('abort', () => reject(init.signal!.reason))
    })
  const fetcher = vi
    .fn()
    .mockImplementationOnce(stalled)
    .mockImplementationOnce(stalled)
    .mockResolvedValueOnce(Response.json([1]))
  vi.stubGlobal('fetch', fetcher)
  const load = jsonResource('/assets/catalog.json')
  const failed = load().catch((e) => e)
  await vi.advanceTimersByTimeAsync(90500)
  expect(diagnosticMetadata(await failed).context).toMatchObject({ timedOut: true, attempts: 2 })
  expect(signals).toHaveLength(2)
  expect(signals[0]).not.toBe(signals[1])
  expect(signals.every((signal) => signal.aborted)).toBe(true)
  expect(await load()).toEqual([1])
})

it.each([new TypeError('network'), 503, 429])(
  'recovers a transient failure: %s',
  async (failure) => {
    vi.useFakeTimers()
    const fetcher = vi.fn()
    if (typeof failure === 'number')
      fetcher.mockResolvedValueOnce(new Response('', { status: failure }))
    else fetcher.mockRejectedValueOnce(failure)
    fetcher.mockResolvedValueOnce(Response.json({ ok: true }))
    vi.stubGlobal('fetch', fetcher)
    const load = jsonResource('/assets/catalog.json')
    const task = load()
    expect(load()).toBe(task)
    await vi.advanceTimersByTimeAsync(500)
    expect(await task).toEqual({ ok: true })
    expect(fetcher).toHaveBeenCalledTimes(2)
  }
)

it.each([404, 'html', 'malformed'])(
  'does not automatically retry invalid resources: %s',
  async (kind) => {
    const response =
      kind === 404
        ? new Response('', { status: 404 })
        : new Response(kind === 'html' ? '<html/>' : '{invalid', {
            headers: { 'content-type': kind === 'html' ? 'text/html' : 'application/json' }
          })
    const fetcher = vi.fn().mockResolvedValue(response)
    vi.stubGlobal('fetch', fetcher)
    await expect(jsonResource('/assets/catalog.json')()).rejects.toThrow(
      'Catalog resource failed to load'
    )
    expect(fetcher).toHaveBeenCalledTimes(1)
  }
)

it('retries a network failure while reading a successful response body', async () => {
  vi.useFakeTimers()
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => {
        throw new TypeError('body connection lost')
      }
    })
    .mockResolvedValueOnce(Response.json([2]))
  vi.stubGlobal('fetch', fetcher)
  const task = jsonResource('/assets/catalog.json')()
  await vi.advanceTimersByTimeAsync(500)
  expect(await task).toEqual([2])
  expect(fetcher).toHaveBeenCalledTimes(2)
})
