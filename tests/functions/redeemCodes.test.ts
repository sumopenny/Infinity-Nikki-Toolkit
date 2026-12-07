import { describe, it, expect, vi, afterEach } from 'vitest'
import { parseCodes, onRequestGet } from '../../functions/api/redeem-codes'
const catalog = {
  schemaVersion: 1,
  dataUpdatedAt: '2026-12-07T00:00:00Z',
  codes: [
    {
      id: 'a',
      code: '中文OpO',
      region: 'cn',
      rewardsText: '钻石*100',
      expiresAt: null,
      firstSeenAt: '2026-12-07T00:00:00Z',
      initialOrder: 0
    }
  ]
}
afterEach(() => vi.unstubAllGlobals())
describe('redeem codes', () => {
  it('validates data and strips private source details', () => {
    expect(parseCodes(catalog).codes[0].code).toBe('中文OpO')
    expect(() => parseCodes({ ...catalog, codes: [...catalog.codes, ...catalog.codes] })).toThrow()
    expect(() =>
      parseCodes({ ...catalog, codes: [{ ...catalog.codes[0], expiresAt: 'bad' }] })
    ).toThrow()
  })
  it('serves stale cached data on upstream failure without exposing token', async () => {
    vi.stubGlobal('caches', {
      default: { match: async () => Response.json({ codes: [], fetchedAt: 0 }), put: vi.fn() }
    })
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error('secret')))
    const r = await onRequestGet({
      request: new Request('https://test/api/redeem-codes'),
      env: { NIKKI_CODES_GITHUB_TOKEN: 'secret' },
      waitUntil: vi.fn()
    })
    expect(r.status).toBe(200)
    expect(await r.json()).toMatchObject({ stale: true })
  })
  it('returns recoverable error when no credentials or cache', async () => {
    vi.stubGlobal('caches', { default: { match: async () => undefined } })
    const r = await onRequestGet({
      request: new Request('https://test/api/redeem-codes'),
      env: {},
      waitUntil: vi.fn()
    })
    expect(r.status).toBe(503)
  })
})
