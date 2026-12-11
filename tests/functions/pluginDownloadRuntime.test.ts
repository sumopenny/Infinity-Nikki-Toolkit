import { Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { pagesBundle } from '../fixtures/pagesBundle'
import { compatibilityDate } from '../fixtures/runtimeConfig'

/** 验证实际 Pages 路由和 workerd 请求选项；不绑定或访问 D1。 */
it('redirects the actual Pages route to each latest signed version with website Referer', async () => {
  const script =
    `
    let calls = 0;
    globalThis.fetch = async (input, init) => {
      const request = new Request(input, init);
      if (request.url !== 'https://plugin.qianqianlulu.cn/api/plugins/nikkicube.album-reader/versions/latest')
        throw new Error('Unexpected upstream');
      if (request.redirect !== 'manual' || init.cache !== 'no-store')
        throw new Error('Unexpected request options');
      const version = calls++ === 0 ? '1.0.0' : '1.0.1';
      return Response.json({
        plugin: { name: 'nikkicube.album-reader' }, latestVersion: version,
        version: { version, status: 'published', signed: true, signatureKid: 'market-test-key',
          sha256: 'a'.repeat(64), signedSha256: 'a'.repeat(64), sizeBytes: 10, signedSizeBytes: 10 },
        downloadUrl: '/api/plugins/nikkicube.album-reader/versions/' + version + '/download'
      });
    };
  ` + pagesBundle()
  const runtime = new Miniflare({
    workers: [
      {
        config: {
          name: 'plugin-download-runtime-test',
          compatibilityDate,
          manifest: {
            mainModule: 'index.js',
            modules: { 'index.js': { type: 'esm', contents: script } }
          }
        }
      }
    ]
  })
  try {
    const url = 'http://localhost/api/plugin/download?plugin=ignored&url=https://external.test'
    for (const version of ['1.0.0', '1.0.1']) {
      const response = await runtime.dispatchFetch(url, {
        redirect: 'manual',
        headers: { Referer: 'https://nikkicube.pages.dev/' }
      })
      expect(response.status).toBe(302)
      expect(response.headers.get('location')).toBe(
        `https://plugin.qianqianlulu.cn/api/plugins/nikkicube.album-reader/versions/${version}/download`
      )
      expect(response.headers.get('cache-control')).toBe('no-store')
    }
    const post = await runtime.dispatchFetch(url, {
      method: 'POST',
      headers: { Referer: 'https://nikkicube.pages.dev/' }
    })
    expect(post.status).toBe(405)
    expect(post.headers.get('cache-control')).toBe('no-store')
  } finally {
    await runtime.dispose()
  }
}, 60_000)
