import { meowRequest, parseMeowPage, type MeowPhoto, type MeowTransport } from './meowStarClient'
import { formatFileSize } from './file-system/photoUrl'
import type { AlbumDeletedPhoto as RecentlyDeletedPhoto } from './photoGrouping'
import { createMeowSnapshot } from './meowStarAlbum'
export type MeowScope = {
  accountUid: string
  albumKey: string
  directory?: { id: string; name: string }
}
export function createMeowSession(
  base: string,
  transport?: MeowTransport,
  scope: MeowScope = { accountUid: '', albumKey: '' }
) {
  scope = Object.freeze({ ...scope })
  const request = (path: string, body?: object, signal = new AbortController().signal) =>
    meowRequest(
      base,
      scope.directory
        ? `${path}${path.includes('?') ? '&' : '?'}directory=${encodeURIComponent(scope.directory.id)}`
        : path,
      signal,
      body,
      transport
    )
  const operation = async (
    action: string,
    ids: number[] = [],
    value?: string | boolean,
    baseline?: string,
    signal = new AbortController().signal
  ) => {
    const response = await request('operation', { action, ids, value, baseline }, signal)
    const initial = await response.json()
    if (response.status !== 202) return initial
    if (typeof initial.jobId !== 'string' || !/^[a-f0-9]{32}$/.test(initial.jobId))
      throw new Error('无效操作编号')
    const deadline = Date.now() + 310000
    while (Date.now() < deadline) {
      signal.throwIfAborted()
      const job = await (await request(`jobs/${initial.jobId}`, undefined, signal)).json()
      if (job.state === 'done') return job.result
      if (job.state === 'failed') throw new Error(job.error || '宿主操作失败')
      if (job.state !== 'pending') throw new Error('无效操作状态')
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
    throw new Error('操作结果未知，请在喵星图确认，不要重复提交')
  }
  const scanEvents = new EventTarget()
  const session = {
    base,
    eventsUrl: base.replace(/^https:/, 'wss:') + '/nikkicube/v1/events',
    scope,
    operation,
    scanStatus: async (signal: AbortSignal) =>
      (await request('scan-status', undefined, signal)).json(),
    notifyScanComplete() {
      scanEvents.dispatchEvent(new Event('complete'))
    },
    waitForScan(signal: AbortSignal) {
      return new Promise<void>((resolve, reject) => {
        const finish = () => {
          cleanup()
          resolve()
        }
        const abort = () => {
          cleanup()
          reject(signal.reason)
        }
        const timer = setTimeout(finish, 5000)
        const cleanup = () => {
          clearTimeout(timer)
          scanEvents.removeEventListener('complete', finish)
          signal.removeEventListener('abort', abort)
        }
        scanEvents.addEventListener('complete', finish, { once: true })
        signal.addEventListener('abort', abort, { once: true })
        if (signal.aborted) abort()
      })
    },
    catalogue: [] as { accountUid: string; albumKey: string }[],
    withScope(next: MeowScope) {
      return createMeowSession(base, transport, next)
    },
    async batch(
      action: 'trash' | 'restore' | 'permanent-delete',
      ids: number[],
      progress?: (done: number, total: number) => void,
      signal?: AbortSignal
    ) {
      const unique = [...new Set(ids)]
      let done = 0
      for (let i = 0; i < unique.length; i += 100) {
        if (signal?.aborted)
          throw new Error(`已停止后续批次，已确认完成 ${done}/${unique.length} 项`)
        const chunk = unique.slice(i, i + 100)
        try {
          const result =
            action === 'trash'
              ? await (await request('photos/trash', { ids: chunk })).json()
              : await operation(action, chunk)
          if (
            result.failedCount ||
            result.failed?.length ||
            result.aborted ||
            (action === 'permanent-delete' &&
              (!Number.isInteger(result.recordsDeleted) || result.recordsDeleted < chunk.length)) ||
            (action !== 'permanent-delete' && result.affected !== chunk.length)
          )
            throw new Error('部分操作未完成')
          done += chunk.length
          progress?.(done, unique.length)
        } catch (error) {
          throw new Error(
            `已确认完成 ${done}/${unique.length} 项；当前批次结果请刷新核对，不要重复提交。${error instanceof Error ? error.message : String(error)}`
          )
        }
      }
    },
    trashSnapshots(rows: MeowPhoto[]): RecentlyDeletedPhoto[] {
      return rows
        .map((photo) => ({
          ...session.snapshot(photo),
          trashName: String(photo.id),
          originalName: photo.fileName,
          deletedAt: Date.parse(photo.deletedAt ?? '') || 0,
          wasFavorite: photo.favorite ?? false,
          size: photo.fileSize
        }))
        .sort((a, b) => b.deletedAt - a.deletedAt)
    },
    async list(trash: boolean | 'all' = 'all', signal?: AbortSignal) {
      const items = new Map<number, MeowPhoto>(),
        seen = new Set<string>()
      let cursor: string | null = null
      do {
        const page = parseMeowPage(
          await (
            await request(
              `photos?trash=${trash}${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}`,
              undefined,
              signal
            )
          ).json()
        )
        for (const item of page.items) items.set(item.id, item)
        cursor = page.nextCursor ? JSON.stringify(page.nextCursor) : null
        if (cursor && seen.has(cursor)) throw new Error('重复分页游标')
        if (cursor) seen.add(cursor)
      } while (cursor)
      session.catalogue = [
        ...new Map(
          [...items.values()].map((p) => [
            JSON.stringify([p.accountUid, p.albumKey]),
            { accountUid: p.accountUid, albumKey: p.albumKey }
          ])
        ).values()
      ]
      return [...items.values()].filter(
        (p) =>
          (!scope.accountUid || p.accountUid === scope.accountUid) &&
          (!scope.albumKey || p.albumKey === scope.albumKey)
      )
    },
    snapshot(photo: MeowPhoto) {
      const item = createMeowSnapshot(
        scope.directory ? { ...photo, accountUid: '' } : photo,
        new Blob()
      )
      item.fileSize = photo.fileSize
      item.fileSizeText = formatFileSize(photo.fileSize)
      let pending: Promise<Blob> | undefined
      item.loadThumbnailBlob = () => request(`photos/${photo.id}/thumbnail`).then((r) => r.blob())
      item.loadImageBlob = () => {
        if (!pending)
          pending = request(`photos/${photo.id}/original`)
            .then((r) => r.blob())
            .finally(() => {
              pending = undefined
            })
        return pending
      }
      item.trashViaMeowStar = async () => {
        const result = await (await request('photos/trash', { ids: [photo.id] })).json()
        if (result.affected !== 1) throw new Error('删除结果不符，请刷新确认')
      }
      item.saveMeowFavorite = async (value) => {
        await operation('favorite', [photo.id], value)
      }
      item.saveMeowNote = async (value, baseline = item.note ?? '') => {
        await operation('notes', [photo.id], value, baseline)
      }
      return item
    }
  }
  return session
}
export type MeowSession = ReturnType<typeof createMeowSession>
