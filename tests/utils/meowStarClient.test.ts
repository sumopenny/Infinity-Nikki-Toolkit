import { describe, expect, it, vi, afterEach } from 'vitest'
import {
  discoverMeowService,
  meowEndpoint,
  meowRequest,
  parseMeowPage
} from '../../src/utils/meowStarClient'
afterEach(() => vi.unstubAllGlobals())
describe('MeowStar browser connection', () => {
  const service = {
    plugin: 'nikkicube.album-reader',
    listenerId: 'web',
    auth: 'plugin',
    transports: ['https'],
    url: 'https://127.0.0.1:27125'
  }
  it('discovers only the matching local listener without credentials', async () => {
    const transport = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ version: 1, services: [{ ...service, plugin: 'other' }, service] })
        )
      )
    await expect(discoverMeowService(new AbortController().signal, transport)).resolves.toBe(
      service.url
    )
    expect(transport.mock.calls[0][0]).toBe(
      'https://127.0.0.1:27126/.well-known/meowstarmap/services'
    )
    expect(transport.mock.calls[0][1]).toMatchObject({ credentials: 'omit', redirect: 'error' })
    expect(transport.mock.calls[0][1].headers).toBeUndefined()
  })
  it('rejects missing, malformed, ambiguous and unsafe discovery results', async () => {
    for (const data of [
      { version: 2, services: [service] },
      { version: 1, services: [] },
      { version: 1, services: [service, { ...service, url: 'https://127.0.0.1:27127' }] },
      { version: 1, services: [{ ...service, url: 'https://example.com:27124' }] }
    ]) {
      await expect(
        discoverMeowService(
          new AbortController().signal,
          vi.fn().mockResolvedValue(new Response(JSON.stringify(data)))
        )
      ).rejects.toThrow()
    }
  })
  it('restricts endpoints to explicit HTTPS loopback ports', () => {
    expect(meowEndpoint('https://127.0.0.1:27124')).toBe('https://127.0.0.1:27124')
    for (const url of [
      'http://127.0.0.1:27124',
      'https://example.com:27124',
      'https://user:pass@127.0.0.1:27124',
      'https://127.0.0.1:27124/path'
    ])
      expect(() => meowEndpoint(url)).toThrow()
  })
  it('validates pages and rejects invalid media identifiers', () => {
    expect(parseMeowPage({ items: [], nextCursor: null })).toEqual({ items: [], nextCursor: null })
    expect(() => parseMeowPage({ items: [{ id: '1' }], nextCursor: null })).toThrow()
    expect(() => parseMeowPage({ items: [], nextCursor: { id: '1' } })).toThrow()
  })
  it('sends authorization as a header and disallows redirects', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetch)
    await meowRequest('https://127.0.0.1:27124', 'photos', 'secret', new AbortController().signal)
    expect(fetch.mock.calls[0][0]).not.toContain('secret')
    expect(fetch.mock.calls[0][1]).toMatchObject({
      headers: { Authorization: 'Bearer secret' },
      credentials: 'omit',
      redirect: 'error'
    })
  })
  it('reports revoked sessions and network failures without claiming a certificate diagnosis', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }))
    await expect(
      meowRequest('https://127.0.0.1:27124', 'photos', 'x', new AbortController().signal)
    ).rejects.toThrow('连接被拒绝')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(
      meowRequest('https://127.0.0.1:27124', 'photos', 'x', new AbortController().signal)
    ).rejects.toThrow('无法连接')
  })
})
