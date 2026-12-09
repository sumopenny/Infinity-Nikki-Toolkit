export interface MeowPhoto {
  id: number
  fileName: string
  accountUid: string
  albumKey: string
  fileSize: number
  favorite?: boolean
  notes?: string
  deletedAt?: string | null
  deleted?: boolean
  missing: boolean
  corrupted: boolean
  width?: number | null
  height?: number | null
  createdAt?: string
  modifiedAt?: string
  updatedAt?: string
}
export type MeowTransport = (url: string, init: RequestInit) => Promise<Response>
export async function discoverMeowService(
  signal: AbortSignal,
  transport: MeowTransport = fetch
): Promise<string> {
  let response: Response
  try {
    response = await transport('https://127.0.0.1:27126/.well-known/meowstarmap/services', {
      method: 'GET',
      signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store'
    })
  } catch (error) {
    if (signal.aborted) throw error
    throw new Error(
      '未能发现喵星图服务。请启动插件连接服务，检查浏览器证书和本地网络权限，或手动填写地址。'
    )
  }
  if (!response.ok) throw new Error(`服务发现失败（HTTP ${response.status}），可手动填写地址。`)
  const data = await response.json()
  if (data?.version !== 1 || !Array.isArray(data.services))
    throw new Error('喵星图返回了无效的服务发现信息，可手动填写地址。')
  const addresses = new Set<string>()
  for (const service of data.services) {
    if (
      service?.plugin !== 'nikkicube.album-reader' ||
      service.listenerId !== 'web' ||
      service.auth !== 'plugin' ||
      !Array.isArray(service.transports) ||
      !service.transports.includes('https') ||
      typeof service.url !== 'string'
    )
      continue
    try {
      addresses.add(meowEndpoint(service.url))
    } catch {
      /* Ignore unsafe service addresses. */
    }
  }
  if (addresses.size !== 1)
    throw new Error(
      addresses.size
        ? '发现多个暖立方服务地址，请手动填写插件显示的地址。'
        : '未找到暖立方连接服务。请在喵星图中安装并启动暖立方插件，或手动填写地址。'
    )
  return [...addresses][0]!
}
export function meowEndpoint(value: string): string {
  const url = new URL(value)
  if (
    url.protocol !== 'https:' ||
    url.hostname !== '127.0.0.1' ||
    !url.port ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== '/'
  ) {
    throw new Error('请输入插件显示的 https://127.0.0.1:端口 地址')
  }
  return url.origin
}
export async function meowRequest(
  base: string,
  path: string,
  token: string,
  signal: AbortSignal,
  body?: object,
  transport: MeowTransport = fetch
): Promise<Response> {
  let response: Response
  try {
    response = await transport(`${meowEndpoint(base)}/nikkicube/v1/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store'
    })
  } catch (error) {
    if (signal.aborted) throw error
    throw new Error(
      '无法连接喵星图。请检查服务地址、客户端是否运行、浏览器证书及本地网络权限。网页无法自动跳过证书校验。'
    )
  }
  if (response.status === 503 && (path === 'photos/trash' || path === 'operation')) {
    const detail = await response.json().catch(() => null)
    throw new Error(
      typeof detail?.error === 'string' ? detail.error : '删除结果未知，请刷新确认，不要重复删除'
    )
  }
  if (response.status === 409) throw new Error('备注已被其他窗口修改，请刷新相册后重新编辑。')
  if (!response.ok)
    throw new Error(
      response.status === 401
        ? '连接被拒绝，请更新暖立方插件并重新启动连接服务。'
        : `喵星图请求失败（HTTP ${response.status}）`
    )
  return response
}
export function parseMeowPage(value: unknown): {
  items: MeowPhoto[]
  nextCursor: { id: number; updatedAt: string } | null
} {
  const page = value as {
    items?: MeowPhoto[]
    nextCursor?: { id: number; updatedAt: string } | null
  }
  if (
    !page ||
    !Array.isArray(page.items) ||
    !page.items.every(
      (x) =>
        x &&
        Number.isSafeInteger(x.id) &&
        x.id > 0 &&
        typeof x.fileName === 'string' &&
        typeof x.accountUid === 'string' &&
        typeof x.albumKey === 'string' &&
        Number.isFinite(x.fileSize)
    )
  )
    throw new Error('喵星图返回了无效的照片列表')
  const cursor = page.nextCursor
  if (
    cursor !== null &&
    (!cursor || !Number.isSafeInteger(cursor.id) || typeof cursor.updatedAt !== 'string')
  )
    throw new Error('无效分页游标')
  return { items: page.items, nextCursor: cursor }
}
