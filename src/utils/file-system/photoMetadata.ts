import { directoryTimeout, readDirectoryStep } from './directoryRead'
// 相片元数据：负责 album-metadata.json 的读取、校验及备注和收藏保存。
import { reportError } from '../errorReporting/errorReporter'

export const PHOTO_NOTE_LIMIT = 15
const ALBUM_METADATA_FILE_NAME = 'album-metadata.json'
const METADATA_WRITE_LOCK = 'infinity-nikki-album-metadata-write'

export class PhotoMetadataError extends Error {
  constructor(
    public readonly code: 'invalid' | 'changed' | 'lockUnavailable' | 'verificationFailed'
  ) {
    super(`photo_metadata_${code}`)
  }
}

export interface AlbumMetadata {
  version: 1
  photos: Record<string, { note: string; favorite?: boolean }>
}

export function normalizePhotoNote(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, PHOTO_NOTE_LIMIT) : ''
}

const PENDING = 'album-metadata.pending.json'
const SWAP = ALBUM_METADATA_FILE_NAME + '.crswap'
type State = 'missing' | 'valid' | 'partial' | 'invalid' | 'unsupported' | 'unreadable'
interface NoteFile {
  name: string
  state: State
  text: string | null
  modified: number
  metadata: AlbumMetadata
  badEntries: number
}
export interface AlbumNoteSnapshot {
  main: NoteFile
  candidates: NoteFile[]
  metadata: AlbumMetadata
  blocked: boolean
  previewName?: string
}
type GetFile = (name: string) => Promise<File | undefined>
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
async function inspect(name: string, get: GetFile): Promise<NoteFile> {
  const result: NoteFile = {
    name,
    state: 'missing',
    text: null,
    modified: 0,
    metadata: { version: 1, photos: Object.create(null) },
    badEntries: 0
  }
  try {
    const file = await get(name)
    if (!file) return result
    result.text = await readDirectoryStep(file.text(), 'file-text')
    result.modified = file.lastModified
  } catch (error) {
    if (directoryTimeout(error)) throw error
    result.state = 'unreadable'
    return result
  }
  return { ...result, ...decodeNotes(result.text) }
}

function decodeNotes(text: string) {
  const metadata: AlbumMetadata = { version: 1, photos: Object.create(null) }
  const result: Pick<NoteFile, 'state' | 'metadata' | 'badEntries'> = {
    state: 'invalid',
    metadata,
    badEntries: 0
  }
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return result
  }
  if (!object(data)) return result
  if (data.version !== undefined && data.version !== 1) {
    result.state = 'unsupported'
    return result
  }
  if (!object(data.photos)) return result
  for (const [key, value] of Object.entries(data.photos)) {
    if (
      object(value) &&
      typeof value.note === 'string' &&
      (value.favorite === undefined || typeof value.favorite === 'boolean')
    )
      result.metadata.photos[key] = { ...value, note: value.note }
    else result.badEntries++
  }
  result.state = result.badEntries ? 'partial' : 'valid'
  return result
}
export function parseAlbumMetadata(text: string): AlbumMetadata {
  const parsed = decodeNotes(text)
  if (parsed.state !== 'valid') throw new PhotoMetadataError('invalid')
  return parsed.metadata
}

function filesIn(directory: FileSystemDirectoryHandle): GetFile {
  return async (name) => {
    try {
      const handle = await readDirectoryStep(directory.getFileHandle(name), 'file-open')
      return await readDirectoryStep(handle.getFile(), 'file-read')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotFoundError') return undefined
      throw error
    }
  }
}
export async function inspectAlbumNotes(
  source: FileSystemDirectoryHandle | GetFile,
  scan?: 'open' | 'refresh' | 'compatible'
): Promise<AlbumNoteSnapshot> {
  const get = typeof source === 'function' ? source : filesIn(source)
  const [main, pending] = await Promise.all([
    inspect(ALBUM_METADATA_FILE_NAME, get),
    inspect(PENDING, get)
  ])
  const candidates = pending.state === 'missing' ? [] : [pending]
  if (main.state !== 'valid') {
    const swap = await inspect(SWAP, get)
    if (swap.state !== 'missing') candidates.push(swap)
  }
  const valid = candidates.filter((file) => file.state === 'valid')
  const preview =
    !['valid', 'partial', 'unsupported'].includes(main.state) && valid.length === 1
      ? valid[0]
      : undefined
  const blocked = !['valid', 'missing'].includes(main.state) || candidates.length > 0
  if (scan && blocked) {
    reportError(new Error('Album notes need attention'), {
      module: 'album',
      action: 'read-notes',
      stage: scan,
      code: 'ALBUM_NOTES_BLOCKED',
      severity: 'warning',
      context: {
        mainState: main.text === '' ? 'empty' : main.state,
        invalidEntryCount: main.badEntries,
        pendingState: pending.state,
        swapState:
          main.state === 'valid'
            ? 'unchecked'
            : (candidates.find((f) => f.name === SWAP)?.state ?? 'missing')
      }
    })
  }
  return {
    main,
    candidates,
    metadata: preview?.metadata ?? main.metadata,
    previewName: preview?.name,
    blocked
  }
}
async function writableSnapshot(directory: FileSystemDirectoryHandle) {
  const snapshot = await inspectAlbumNotes(directory)
  if (snapshot.blocked) throw new PhotoMetadataError('invalid')
  return snapshot
}
export async function readAlbumMetadata(
  directory: FileSystemDirectoryHandle
): Promise<AlbumMetadata> {
  const { metadata } = await writableSnapshot(directory)
  return {
    version: 1,
    photos: Object.fromEntries(
      Object.entries(metadata.photos)
        .map(([key, value]) => [key, { ...value, note: normalizePhotoNote(value.note) }] as const)
        .filter(([, value]) => value.note || value.favorite !== undefined)
    )
  }
}
async function writeVerified(directory: FileSystemDirectoryHandle, name: string, text: string) {
  const handle = await directory.getFileHandle(name, { create: true })
  const writer = await handle.createWritable()
  try {
    await writer.write(text)
    await writer.close()
  } catch (error) {
    await writer.abort(error).catch(() => undefined)
    throw error
  }
  if ((await (await handle.getFile()).text()) !== text)
    throw new PhotoMetadataError('verificationFailed')
}
async function assertText(
  directory: FileSystemDirectoryHandle,
  name: string,
  expected: string | null
) {
  const file = await filesIn(directory)(name)
  if ((file ? await file.text() : null) !== expected) throw new PhotoMetadataError('changed')
}
function reportNoteFailure(error: unknown, action: 'save-notes' | 'recover-notes', stage: string) {
  const reason =
    error instanceof PhotoMetadataError
      ? error.code
      : error instanceof DOMException
        ? error.name
        : 'unknown'
  reportError(new Error('Album note file operation failed'), {
    module: 'album',
    action,
    stage,
    code: 'ALBUM_NOTE_FILE_FAILED',
    severity: stage === 'cleanup' ? 'warning' : 'error',
    context: { reason }
  })
}

async function writeMetadata(
  directory: FileSystemDirectoryHandle,
  metadata: AlbumMetadata,
  baseline: string | null
) {
  const text = JSON.stringify(metadata, null, 2) + '\n'
  await assertText(directory, PENDING, null)
  await assertText(directory, ALBUM_METADATA_FILE_NAME, baseline)
  await writeVerified(directory, PENDING, text)
  parseAlbumMetadata(text)
  await assertText(directory, ALBUM_METADATA_FILE_NAME, baseline)
  await assertText(directory, PENDING, text)
  await writeVerified(directory, ALBUM_METADATA_FILE_NAME, text)
  // A leftover pending file is surfaced on the next scan. The verified save succeeded.
  try {
    await assertText(directory, PENDING, text)
    await directory.removeEntry(PENDING)
  } catch (error) {
    reportNoteFailure(error, 'save-notes', 'cleanup')
  }
  return text
}
async function backupOriginal(directory: FileSystemDirectoryHandle, name: string) {
  const source = await filesIn(directory)(name)
  if (!source) return
  const backup = name + '.' + crypto.randomUUID() + '.bak'
  await assertText(directory, backup, null)
  const handle = await directory.getFileHandle(backup, { create: true })
  const writer = await handle.createWritable()
  try {
    await writer.write(source)
    await writer.close()
  } catch (error) {
    await writer.abort(error).catch(() => undefined)
    throw error
  }
  const original = new Uint8Array(await source.arrayBuffer())
  const copy = new Uint8Array(await (await handle.getFile()).arrayBuffer())
  if (original.length !== copy.length || !original.every((byte, i) => byte === copy[i]))
    throw new PhotoMetadataError('verificationFailed')
}
/** null keeps the current valid version. Never delete a browser-owned swap file. */
export async function recoverAlbumNotes(
  directory: FileSystemDirectoryHandle,
  shown: AlbumNoteSnapshot,
  choice: string | null
) {
  let stage = 'lock'
  try {
    if (!navigator.locks?.request) throw new PhotoMetadataError('lockUnavailable')
    return await navigator.locks.request(METADATA_WRITE_LOCK, async () => {
      stage = 'check-files'
      const current = await inspectAlbumNotes(directory)
      const version = (s: AlbumNoteSnapshot) =>
        JSON.stringify([s.main, ...s.candidates].map((f) => [f.name, f.state, f.text]))
      if (version(current) !== version(shown)) throw new PhotoMetadataError('changed')
      if (current.main.state === 'unreadable') throw new PhotoMetadataError('invalid')
      const source = current.candidates.find((f) => f.name === choice && f.state === 'valid')
      if ((choice !== null && !source) || (choice === null && current.main.state !== 'valid'))
        throw new PhotoMetadataError('invalid')
      const pending = current.candidates.find((f) => f.name === PENDING)
      if (pending && pending.state === 'unreadable') throw new PhotoMetadataError('invalid')
      stage = 'backup'
      if (pending && pending.text !== (source?.text ?? current.main.text))
        await backupOriginal(directory, PENDING)
      if (source) {
        await backupOriginal(directory, ALBUM_METADATA_FILE_NAME)
        stage = 'verify-source'
        await assertText(directory, source.name, source.text)
        await assertText(directory, ALBUM_METADATA_FILE_NAME, current.main.text)
        stage = 'replace-and-verify'
        await writeVerified(directory, ALBUM_METADATA_FILE_NAME, source.text!)
      }
      if (pending) {
        stage = 'verify-before-cleanup'
        await assertText(directory, PENDING, pending.text)
        await assertText(directory, ALBUM_METADATA_FILE_NAME, source?.text ?? current.main.text)
        try {
          await directory.removeEntry(PENDING)
        } catch (error) {
          reportNoteFailure(error, 'recover-notes', 'cleanup')
          return { cleanupPending: true }
        }
      }
      return { cleanupPending: false }
    })
  } catch (error) {
    reportNoteFailure(error, 'recover-notes', stage)
    throw error
  }
}
/** 在共享写锁内迁移备注，再提交文件移动或源文件删除；失败恢复元数据，恢复失败则保留目标。 */
export async function transferPhotoNote(
  directory: FileSystemDirectoryHandle,
  from: string | string[],
  to: string | null,
  fallback: string,
  commitFileOperation: () => Promise<void>,
  fallbackFavorite?: boolean
): Promise<string> {
  const transfer = async () => {
    const baseline = await writableSnapshot(directory)
    const original = baseline.metadata
    const keys = Array.isArray(from) ? from : [from]
    const note = normalizePhotoNote(original.photos[keys[0]]?.note ?? fallback)
    const favorite = original.photos[keys[0]]?.favorite ?? fallbackFavorite
    const next: AlbumMetadata = { version: 1, photos: { ...original.photos } }
    for (const key of keys) delete next.photos[key]
    if (to) {
      delete next.photos[to]
      // 空备注也保留回收键，区分新回收记录与旧版按原名保存的备注。
      if (note || favorite !== undefined || to.startsWith('trash/'))
        next.photos[to] = {
          ...original.photos[keys[0]],
          note,
          ...(favorite === undefined ? {} : { favorite })
        }
    }
    const changed = JSON.stringify(next) !== JSON.stringify(original)
    if (changed && !navigator.locks?.request) throw new PhotoMetadataError('lockUnavailable')
    let committed: string | undefined
    try {
      if (changed) committed = await writeMetadata(directory, next, baseline.main.text)
      await commitFileOperation()
    } catch (error) {
      if (committed !== undefined) {
        try {
          await writeMetadata(directory, original, committed)
        } catch {
          throw Object.assign(new PhotoMetadataError('verificationFailed'), {
            preserveTarget: true
          })
        }
      }
      throw error
    }
    return note
  }
  return navigator.locks?.request
    ? navigator.locks.request(METADATA_WRITE_LOCK, transfer)
    : transfer()
}

/** 回收站须保留空备注键，以识别已迁移的新记录。 */
export async function readTrashNotes(
  directory: FileSystemDirectoryHandle
): Promise<AlbumMetadata['photos']> {
  return (await inspectAlbumNotes(directory)).metadata.photos
}

/** 同站点窗口共用写锁；不同目录也短暂串行，避免同名或不同句柄导致锁身份冲突。 */
export async function savePhotoNote(
  directory: FileSystemDirectoryHandle,
  photoName: string,
  note: string,
  expectedNote?: string
): Promise<string> {
  // 不用仅限当前页面的队列冒充跨窗口保护；缺少锁能力时停止写入。
  if (typeof navigator === 'undefined' || !navigator.locks?.request)
    throw new PhotoMetadataError('lockUnavailable')
  return navigator.locks.request(METADATA_WRITE_LOCK, async () => {
    const snapshot = await writableSnapshot(directory)
    const metadata = snapshot.metadata
    const currentNote = Object.hasOwn(metadata.photos, photoName)
      ? metadata.photos[photoName].note
      : ''
    if (
      expectedNote !== undefined &&
      normalizePhotoNote(currentNote) !== normalizePhotoNote(expectedNote)
    ) {
      throw new PhotoMetadataError('changed')
    }
    const normalized = normalizePhotoNote(note)
    // 保留其他照片的原始备注，只修改本次目标，避免顺手清洗造成数据损失。
    metadata.photos = {
      ...metadata.photos,
      [photoName]: { ...metadata.photos[photoName], note: normalized }
    }
    if (!normalized && metadata.photos[photoName].favorite === undefined)
      delete metadata.photos[photoName]
    await writeMetadata(directory, metadata, snapshot.main.text)
    return normalized
  })
}

/** 批量收藏共用备注的锁、冲突检查及可恢复写入。 */
export async function savePhotoFavorites(
  directory: FileSystemDirectoryHandle,
  changes: { name: string; favorite: boolean; expected?: boolean; note?: string }[]
): Promise<AlbumMetadata> {
  if (!navigator.locks?.request) throw new PhotoMetadataError('lockUnavailable')
  return navigator.locks.request(METADATA_WRITE_LOCK, async () => {
    const snapshot = await writableSnapshot(directory)
    const metadata = snapshot.metadata
    let changed = false
    for (const change of changes) {
      const current = metadata.photos[change.name]
      if (current?.favorite !== change.expected) throw new PhotoMetadataError('changed')
      if (current?.favorite === change.favorite && change.note === undefined) continue
      metadata.photos[change.name] = {
        ...current,
        favorite: change.favorite,
        note: change.note === undefined ? (current?.note ?? '') : normalizePhotoNote(change.note)
      }
      changed = true
    }
    if (changed) await writeMetadata(directory, metadata, snapshot.main.text)
    return metadata
  })
}
