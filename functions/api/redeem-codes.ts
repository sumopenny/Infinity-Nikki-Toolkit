interface Code {
  id: string
  code: string
  rewardsText: string
  expiresAt: string | null
  firstSeenAt: string
  initialOrder: number
}
export function parseCodes(data: any): { codes: Code[]; dataUpdatedAt: string } {
  if (
    data?.schemaVersion !== 1 ||
    !Array.isArray(data.codes) ||
    data.codes.length > 2000 ||
    !Number.isFinite(Date.parse(data.dataUpdatedAt))
  )
    throw new Error('Invalid catalog')
  const ids = new Set<string>()
  const codes = data.codes.map((x: any) => {
    if (
      x.region !== 'cn' ||
      !['id', 'code', 'rewardsText', 'firstSeenAt'].every(
        (k) => typeof x[k] === 'string' && x[k].length > 0 && x[k].length < 2000
      ) ||
      ids.has(x.id) ||
      !Number.isFinite(Date.parse(x.firstSeenAt)) ||
      !Number.isInteger(x.initialOrder) ||
      (x.expiresAt !== null &&
        (typeof x.expiresAt !== 'string' || !Number.isFinite(Date.parse(x.expiresAt))))
    )
      throw new Error('Invalid code')
    ids.add(x.id)
    return {
      id: x.id,
      code: x.code,
      rewardsText: x.rewardsText,
      expiresAt: x.expiresAt,
      firstSeenAt: x.firstSeenAt,
      initialOrder: x.initialOrder
    }
  })
  codes.sort(
    (a: Code, b: Code) =>
      b.firstSeenAt.localeCompare(a.firstSeenAt) || a.initialOrder - b.initialOrder
  )
  return { codes, dataUpdatedAt: data.dataUpdatedAt }
}
export async function onRequestGet(context: {
  request: Request
  env: { NIKKI_CODES_GITHUB_TOKEN?: string }
  waitUntil(p: Promise<unknown>): void
}) {
  const cache = (caches as unknown as { default: Cache }).default
  const key = new Request(new URL('/api/redeem-codes', context.request.url))
  const cached = await cache.match(key)
  const old = cached ? ((await cached.json()) as any) : null
  if (old && Date.now() - old.fetchedAt < 1800000)
    return Response.json(old, { headers: { 'cache-control': 'no-store' } })
  try {
    if (!context.env.NIKKI_CODES_GITHUB_TOKEN) throw new Error('Not configured')
    const response = await fetch(
      'https://api.github.com/repos/sumopenny/nikki-codes/contents/data/codes.json?ref=main',
      {
        headers: {
          Authorization: `Bearer ${context.env.NIKKI_CODES_GITHUB_TOKEN}`,
          Accept: 'application/vnd.github.raw+json',
          'User-Agent': 'nikkicube',
          'X-GitHub-Api-Version': '2022-11-28'
        },
        signal: AbortSignal.timeout(10000)
      }
    )
    if (!response.ok) throw new Error('Upstream unavailable')
    const text = await response.text()
    if (text.length > 2000000) throw new Error('Catalog too large')
    const result = { ...parseCodes(JSON.parse(text)), fetchedAt: Date.now(), stale: false }
    context.waitUntil(
      cache.put(
        key,
        Response.json(result, { headers: { 'cache-control': 'public, max-age=86400' } })
      )
    )
    return Response.json(result, { headers: { 'cache-control': 'no-store' } })
  } catch {
    return Response.json(
      old ? { ...old, stale: true } : { error: '兑换码暂时无法加载，请稍后重试' },
      { status: old ? 200 : 503, headers: { 'cache-control': 'no-store' } }
    )
  }
}
