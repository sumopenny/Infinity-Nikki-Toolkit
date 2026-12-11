import { methodNotAllowed } from '../../_lib/http'

const MARKET_ORIGIN = 'https://plugin.qianqianlulu.cn'
const PLUGIN = 'nikkicube.album-reader'
const LATEST_URL = `${MARKET_ORIGIN}/api/plugins/${PLUGIN}/versions/latest`
const TIMEOUT_MS = 8_000
const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/
const SHA256_PATTERN = /^[0-9a-f]{64}$/i

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function unavailable(status: number, empty = false): Response {
  const message = empty ? '官方市场暂未提供可下载的插件版本' : '暂时无法获取插件，请稍后重试'
  return new Response(
    `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>获取插件</title><body><main><h1>${message}</h1><p><a href="${MARKET_ORIGIN}/" rel="noopener noreferrer">前往官方市场</a></p></main></body></html>`,
    {
      status,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'"
      }
    }
  )
}

/** 固定查询官方市场；只跳转到已发布且带市场签名的同插件、同版本下载入口。 */
export async function onRequestGet(): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const upstream = await fetch(LATEST_URL, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
      // workerd 不支持 redirect: error；手动模式保留 3xx，交给下方状态检查拒绝。
      redirect: 'manual',
      cache: 'no-store'
    })
    if (upstream.status === 404 || upstream.status === 204) return unavailable(404, true)
    if (!upstream.ok) return unavailable(502)

    const data = record(await upstream.json())
    if (record(data.plugin).name !== PLUGIN) return unavailable(502)
    if (data.latestVersion === null && data.version === null) return unavailable(404, true)

    const version = record(data.version)
    if (
      typeof data.latestVersion !== 'string' ||
      !VERSION_PATTERN.test(data.latestVersion) ||
      version.version !== data.latestVersion ||
      version.status !== 'published' ||
      version.signed !== true ||
      typeof version.signatureKid !== 'string' ||
      !version.signatureKid.trim() ||
      typeof version.sha256 !== 'string' ||
      !SHA256_PATTERN.test(version.sha256) ||
      version.signedSha256 !== version.sha256 ||
      !Number.isSafeInteger(version.sizeBytes) ||
      Number(version.sizeBytes) <= 0 ||
      version.signedSizeBytes !== version.sizeBytes ||
      typeof data.downloadUrl !== 'string' ||
      !data.downloadUrl.trim()
    ) {
      return unavailable(502)
    }

    // 市场返回相对路径；解析后同时限制 origin 和版本路径，拒绝任意市场页面或外部地址。
    const download = new URL(data.downloadUrl, MARKET_ORIGIN)
    const expectedPath = `/api/plugins/${PLUGIN}/versions/${data.latestVersion}/download`
    if (
      download.origin !== MARKET_ORIGIN ||
      download.username ||
      download.password ||
      download.pathname !== expectedPath ||
      download.search ||
      download.hash
    ) {
      return unavailable(502)
    }
    return new Response(null, {
      status: 302,
      headers: { Location: download.href, 'cache-control': 'no-store' }
    })
  } catch {
    return unavailable(controller.signal.aborted ? 504 : 502)
  } finally {
    clearTimeout(timer)
  }
}

export const onRequest = methodNotAllowed('GET')
