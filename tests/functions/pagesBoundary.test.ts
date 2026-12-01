import { expect, it, vi } from 'vitest'
import { onRequest } from '../../functions/_middleware'

it.each(['/api/like', '/page', '/assets/app.js'])(
  'returns a safe uncached failure when the downstream throws at %s',
  async (path) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const response = await onRequest({
        request: new Request('https://example.test' + path),
        next: async () => {
          throw new Error('private database details')
        }
      })
      expect(response.status).toBe(500)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(await response.json()).toEqual({ error: 'SERVER_ERROR' })
      expect(log).toHaveBeenCalledWith('pages-request-failed')
    } finally {
      log.mockRestore()
    }
  }
)

it.each(['/backup', '/album/favorites', '/album/trash/'])(
  'marks private HTML responses without changing status or content at %s',
  async (path) => {
    const response = await onRequest({
      request: new Request('https://example.test' + path),
      next: async () =>
        new Response('<html>existing app</html>', {
          headers: { 'content-type': 'text/html', 'x-existing': 'retained' }
        })
    })
    expect(response.status).toBe(200)
    expect(response.headers.get('X-Robots-Tag')).toBe('noindex, follow')
    expect(response.headers.get('x-existing')).toBe('retained')
    expect(await response.text()).toBe('<html>existing app</html>')
  }
)
it('preserves the original deep-link fallback while marking private responses', async () => {
  const next = vi.fn(async (request?: Request | string) =>
    request ? new Response('existing shell') : new Response('missing', { status: 404 })
  )
  const response = await onRequest({
    request: new Request('https://example.test/backup?from=test'),
    next
  })
  expect(next).toHaveBeenCalledTimes(2)
  const fallback = next.mock.calls[1]![0] as Request
  expect(fallback.url).toBe('https://example.test/?from=test')
  expect(response.status).toBe(200)
  expect(response.headers.get('X-Robots-Tag')).toBe('noindex, follow')
  expect(await response.text()).toBe('existing shell')
})
it.each(['/', '/outfits', '/api/like'])(
  'does not change indexing for other responses at %s',
  async (path) => {
    const response = await onRequest({
      request: new Request('https://example.test' + path),
      next: async () => new Response('unchanged')
    })
    expect(response.headers.get('X-Robots-Tag')).toBeNull()
    expect(await response.text()).toBe('unchanged')
  }
)
