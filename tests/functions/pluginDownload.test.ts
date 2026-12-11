import { afterEach, describe, expect, it, vi } from 'vitest'
import { onRequest, onRequestGet } from '../../functions/api/plugin/download'
import { onRequest as middleware } from '../../functions/api/_middleware'

const origin = 'https://plugin.qianqianlulu.cn'
const plugin = 'nikkicube.album-reader'
const path = (version: string) => `/api/plugins/${plugin}/versions/${version}/download`
const latest = (version = '1.0.0') => ({
  plugin: { name: plugin },
  latestVersion: version,
  version: {
    version,
    status: 'published',
    signed: true,
    signatureKid: 'market-test-key',
    sha256: 'a'.repeat(64),
    signedSha256: 'a'.repeat(64),
    sizeBytes: 71843,
    signedSizeBytes: 71843
  },
  downloadUrl: path(version)
})

function market(data: unknown, status = 200) {
  const fetcher = vi.fn().mockResolvedValue(Response.json(data, { status }))
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}

async function expectFailure(response: Response, status: number, message: string) {
  expect(response.status).toBe(status)
  expect(response.headers.get('location')).toBeNull()
  expect(response.headers.get('cache-control')).toBe('no-store')
  const html = await response.text()
  expect(html).toContain(message)
  expect(html).toContain(`href="${origin}/"`)
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('fixed official plugin download', () => {
  it('queries the fixed plugin and resolves relative signed download URLs without caching', async () => {
    const fetcher = market(latest('1.0.1'))
    const response = await onRequestGet()
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe(origin + path('1.0.1'))
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(fetcher).toHaveBeenCalledOnce()
    expect(fetcher).toHaveBeenCalledWith(
      `${origin}/api/plugins/${plugin}/versions/latest`,
      expect.objectContaining({
        redirect: 'manual',
        cache: 'no-store',
        signal: expect.any(AbortSignal)
      })
    )
  })

  it('uses the new published version on the next request to the same endpoint', async () => {
    const fetcher = market(latest())
    fetcher.mockResolvedValueOnce(Response.json(latest()))
    fetcher.mockResolvedValueOnce(Response.json(latest('1.0.1')))
    expect((await onRequestGet()).headers.get('location')).toBe(origin + path('1.0.0'))
    expect((await onRequestGet()).headers.get('location')).toBe(origin + path('1.0.1'))
    expect(fetcher.mock.calls[0][0]).toBe(fetcher.mock.calls[1][0])
  })

  it('accepts an absolute URL on the official HTTPS origin', async () => {
    market({ ...latest(), downloadUrl: origin + path('1.0.0') })
    expect((await onRequestGet()).status).toBe(302)
  })

  it.each([404, 204])('explains that no version is available for HTTP %s', async (status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status })))
    await expectFailure(await onRequestGet(), 404, '官方市场暂未提供可下载的插件版本')
  })

  it('handles an explicit empty latest version', async () => {
    market({ plugin: { name: plugin }, latestVersion: null, version: null })
    await expectFailure(await onRequestGet(), 404, '官方市场暂未提供可下载的插件版本')
  })

  it.each([429, 500, 503, 302])(
    'offers retry and the market for upstream HTTP %s',
    async (status) => {
      market({}, status)
      await expectFailure(await onRequestGet(), 502, '暂时无法获取插件，请稍后重试')
    }
  )

  it('handles network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')))
    await expectFailure(await onRequestGet(), 502, '暂时无法获取插件，请稍后重试')
  })

  it('aborts a stalled query after eight seconds', async () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url, options: RequestInit) =>
          new Promise((_resolve, reject) => {
            options.signal!.addEventListener('abort', () => reject(new Error('aborted')), {
              once: true
            })
          })
      )
    )
    const pending = onRequestGet()
    await vi.advanceTimersByTimeAsync(8_000)
    await expectFailure(await pending, 504, '暂时无法获取插件，请稍后重试')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('keeps the deadline active while reading the JSON body', async () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url, options: RequestInit) => ({
        ok: true,
        status: 200,
        json: () =>
          new Promise((_resolve, reject) => {
            options.signal!.addEventListener('abort', () => reject(new Error('aborted')), {
              once: true
            })
          })
      }))
    )
    const pending = onRequestGet()
    await vi.advanceTimersByTimeAsync(8_000)
    await expectFailure(await pending, 504, '暂时无法获取插件，请稍后重试')
  })

  it.each([
    'https://external.test/file.zip',
    '//external.test/file.zip',
    `http://plugin.qianqianlulu.cn${path('1.0.0')}`,
    `https://plugin.qianqianlulu.cn.external.test${path('1.0.0')}`,
    `https://plugin.qianqianlulu.cn@external.test${path('1.0.0')}`,
    `https://user:password@plugin.qianqianlulu.cn${path('1.0.0')}`,
    `https://plugin.qianqianlulu.cn:8443${path('1.0.0')}`,
    '/api/plugins/other.plugin/versions/1.0.0/download',
    path('1.0.1'),
    path('1.0.0') + '?redirect=https://external.test',
    path('1.0.0') + '#fragment',
    '',
    'https://['
  ])('rejects an invalid download address: %s', async (downloadUrl) => {
    market({ ...latest(), downloadUrl })
    await expectFailure(await onRequestGet(), 502, '暂时无法获取插件，请稍后重试')
  })

  it.each([
    null,
    {},
    [],
    { ...latest(), plugin: { name: 'other.plugin' } },
    { ...latest(), latestVersion: 'latest' },
    { ...latest(), latestVersion: '1.0.1' },
    { ...latest(), downloadUrl: undefined },
    ...[
      { status: 'pending' },
      { signed: false },
      { signatureKid: '' },
      { signatureKid: undefined },
      { sha256: 'invalid' },
      { signedSha256: 'b'.repeat(64) },
      { sizeBytes: 0 },
      { signedSizeBytes: 1 },
      { version: undefined }
    ].map((fields) => ({ ...latest(), version: { ...latest().version, ...fields } }))
  ])('refuses incomplete, mismatched or unsigned metadata: %#', async (data) => {
    market(data)
    await expectFailure(await onRequestGet(), 502, '暂时无法获取插件，请稍后重试')
  })

  it('refuses malformed JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>error</html>')))
    await expectFailure(await onRequestGet(), 502, '暂时无法获取插件，请稍后重试')
  })

  it('works through middleware with website Referer and ignores caller plugin or URL parameters', async () => {
    const fetcher = market(latest())
    const response = await middleware({
      request: new Request(
        'https://example.test/api/plugin/download?plugin=other&url=https://external.test',
        { headers: { Referer: 'https://nikkicube.pages.dev/' } }
      ),
      env: {},
      data: {},
      next: onRequestGet,
      waitUntil() {}
    })
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe(origin + path('1.0.0'))
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(fetcher.mock.calls[0][0]).toBe(`${origin}/api/plugins/${plugin}/versions/latest`)
  })

  it('rejects unsupported methods without querying the market', async () => {
    const fetcher = market(latest())
    const response = onRequest()
    expect(response.status).toBe(405)
    expect(response.headers.get('allow')).toBe('GET')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(fetcher).not.toHaveBeenCalled()
  })
})
