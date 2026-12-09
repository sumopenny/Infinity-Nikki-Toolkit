import { describe, it, expect, vi } from 'vitest'
import { createMeowSession } from '../../src/utils/meowStarSession'
import type { MeowTransport } from '../../src/utils/meowStarClient'
import { readPhotoFile } from '../../src/utils/photoGrouping'

describe('MeowStar managed album', () => {
  it('aborts scan job polling without sending another request', async () => {
    const controller = new AbortController()
    const transport = vi.fn<MeowTransport>(async () => {
      controller.abort()
      return new Response(JSON.stringify({ jobId: 'a'.repeat(32) }), { status: 202 })
    })
    const session = createMeowSession('https://127.0.0.1:27124', transport)
    await expect(
      session.operation('scan', [], undefined, undefined, controller.signal)
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(transport).toHaveBeenCalledTimes(1)
    expect(transport.mock.calls[0]?.[1]?.signal?.aborted).toBe(true)
  })
  it('carries directory scope through reads and mutations without treating its inferred UID as a game account', async () => {
    const directory = { id: '12345678-1234-1234-1234-123456789abc', name: '照片' }
    const urls: URL[] = []
    const photo = {
      id: 1,
      fileName: 'picture.jpg',
      accountUid: 'default',
      albumKey: 'unknown',
      fileSize: 12,
      modifiedAt: '2026-12-09T00:00:00Z'
    }
    const session = createMeowSession(
      'https://127.0.0.1:27124',
      async (url) => {
        const parsed = new URL(url)
        urls.push(parsed)
        if (parsed.pathname.endsWith('/photos'))
          return new Response(JSON.stringify({ items: [photo], nextCursor: null }))
        return new Response(JSON.stringify({ affected: 1 }))
      },
      { accountUid: '', albumKey: '', directory }
    )
    const rows = await session.list()
    const snapshot = session.snapshot(rows[0])
    expect(snapshot.meowStar?.accountUid).toBe('')
    await snapshot.loadThumbnailBlob!()
    await snapshot.loadImageBlob!()
    await snapshot.saveMeowFavorite!(true)
    await session.batch('trash', [1])
    expect(urls).toHaveLength(5)
    expect(urls.every((url) => url.searchParams.get('directory') === directory.id)).toBe(true)
  })
  it('accepts host removal counts including derivative records and rejects retained records', async () => {
    let result = { recordsDeleted: 2, failedCount: 0, failed: [], aborted: false }
    const session = createMeowSession(
      'https://127.0.0.1:27124',
      async () => new Response(JSON.stringify(result))
    )
    await expect(session.batch('permanent-delete', [1])).resolves.toBeUndefined()
    result = { ...result, recordsDeleted: 0 }
    await expect(session.batch('permanent-delete', [1])).rejects.toThrow('0/1')
  })
  it('cancels unsent batches without interrupting or retrying the completed batch', async () => {
    let calls = 0
    const controller = new AbortController()
    const session = createMeowSession('https://127.0.0.1:27124', async (_url, init) => {
      calls++
      const body = JSON.parse(String(init.body))
      controller.abort()
      return new Response(JSON.stringify({ affected: body.ids.length }))
    })
    await expect(
      session.batch(
        'trash',
        Array.from({ length: 101 }, (_, i) => i + 1),
        undefined,
        controller.signal
      )
    ).rejects.toThrow('100/101')
    expect(calls).toBe(1)
  })
  it('keeps account and album scope for live and deleted records without directory handles', async () => {
    const row = {
      id: 1,
      fileName: '2026_12_09_12_00.jpg',
      accountUid: 'A',
      albumKey: 'high',
      fileSize: 12,
      deletedAt: '2026-12-09T05:00:00Z'
    }
    const transport = async () =>
      new Response(
        JSON.stringify({
          items: [row, { ...row, id: 2, accountUid: 'B' }, { ...row, id: 3, albumKey: 'other' }],
          nextCursor: null
        })
      )
    const session = createMeowSession('https://127.0.0.1:27124', transport, {
      accountUid: 'A',
      albumKey: 'high'
    })
    expect((await session.list()).map((p) => p.id)).toEqual([1])
    const deleted = session.trashSnapshots(await session.list(true))
    expect(deleted).toHaveLength(1)
    expect(deleted[0].deletedAt).toBe(Date.parse(row.deletedAt))
    expect(deleted[0]).not.toHaveProperty('fileHandle')
    expect(deleted[0].loadImageBlob).toBeTypeOf('function')
  })

  it('batches more than 100 IDs and stops on partial failure without retry', async () => {
    const batches: number[][] = []
    const session = createMeowSession('https://127.0.0.1:27124', async (_url, init) => {
      const body = JSON.parse(String(init.body))
      batches.push(body.ids)
      return new Response(JSON.stringify({ affected: batches.length === 2 ? 0 : body.ids.length }))
    })
    await expect(
      session.batch(
        'restore',
        Array.from({ length: 205 }, (_, i) => i + 1)
      )
    ).rejects.toThrow('100/205')
    expect(batches.map((ids) => ids.length)).toEqual([100, 100])
  })
  it('loads thumbnails and originals only on demand through the connection', async () => {
    const requests: string[] = []
    const session = createMeowSession('https://127.0.0.1:27124', async (url) => {
      requests.push(url)
      return new Response('image bytes', { headers: { 'Content-Type': 'image/jpeg' } })
    })
    const photo = session.snapshot({
      id: 1,
      fileName: '2026_12_09_12_00.jpg',
      accountUid: 'A',
      albumKey: 'high',
      fileSize: 100,
      missing: false,
      corrupted: false
    })
    expect(requests).toEqual([])
    expect((await photo.loadThumbnailBlob!()).size).toBeGreaterThan(0)
    expect(requests).toEqual(['https://127.0.0.1:27124/nikkicube/v1/photos/1/thumbnail'])
    expect(photo.fileSize).toBe(100)
    expect((await readPhotoFile(photo)).size).toBeGreaterThan(0)
    expect(requests[1]).toBe('https://127.0.0.1:27124/nikkicube/v1/photos/1/original')
    expect(photo.id).toBe('meow:real:A:1')
    expect(photo.meowStar).not.toHaveProperty('mock')
  })
})
