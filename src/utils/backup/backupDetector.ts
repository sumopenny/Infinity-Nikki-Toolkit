import { Inflate } from 'fflate'
import {
  ALL_DATA_BACKUP_LIMITS,
  CAMERA_BACKUP_LIMITS,
  HOME_BACKUP_LIMITS,
  OUTFIT_BACKUP_LIMITS
} from './backupLimits'

export type BackupKind = 'all' | 'outfits' | 'home' | 'camera'
export type BackupInputReason =
  | 'not_zip'
  | 'unreadable_zip'
  | 'too_large'
  | 'missing_manifest'
  | 'nested_manifest'
  | 'unsafe_path'
  | 'invalid_manifest'
  | 'unsupported_version'
  | 'unsupported_format'
  | 'type_mismatch'
  | 'duplicate_entry'
  | 'unsupported_entry'
  | 'too_many_entries'
  | 'expanded_too_large'
  | 'incomplete'
  | 'verification_failed'

export class BackupInputError extends Error {
  constructor(
    readonly reason: BackupInputReason,
    readonly actual?: BackupKind,
    options?: ErrorOptions,
    readonly diagnostics: Record<string, string | number> = {}
  ) {
    // Preserve legacy error text; UI uses the stable reason instead.
    super(
      reason === 'not_zip'
        ? 'backup_file_not_zip'
        : reason === 'verification_failed'
          ? '总备份文件缺失或校验失败 / Backup file verification failed'
          : reason,
      options
    )
    this.name = 'BackupInputError'
  }
}

/** Log structure only: never retain user-provided directory or file names. */
export function backupEntryError(
  reason: BackupInputReason,
  name: string,
  actual?: BackupKind
): BackupInputError {
  const parts = name.replace(/\\/g, '/').split('/').filter(Boolean)
  const fixed = new Set([
    'backup.json',
    'manifest.json',
    'favorites.json',
    'outfits',
    'home',
    'camera',
    'resonance',
    'wardrobe'
  ])
  const path = parts
    .slice(0, 6)
    .map((part) =>
      fixed.has(part)
        ? part
        : /^[1-9]\d*\.(zip|json)$/.test(part)
          ? part.replace(/\d+/, '*')
          : '<entry>'
    )
    .join('/')
  return new BackupInputError(reason, actual, undefined, {
    rule: reason,
    entryType: name.endsWith('/') ? 'directory' : 'file',
    entryPath: path,
    pathDepth: parts.length
  })
}

export function isUnsafeBackupPath(name: string): boolean {
  return (
    name.startsWith('/') ||
    name.includes('\\') ||
    name.includes(':') ||
    /[\x00-\x1f\x7f]/.test(name) ||
    name.split('/').some((part) => part === '..' || part === '.')
  )
}

const definitions = {
  all: {
    name: 'backup.json',
    format: 'infinity-nikki-all-data-backup',
    versions: [1, 2],
    limits: ALL_DATA_BACKUP_LIMITS
  },
  outfits: {
    name: 'manifest.json',
    format: 'infinity-nikki-outfit-backup',
    versions: [1, 2, 3, 4],
    limits: OUTFIT_BACKUP_LIMITS
  },
  home: {
    name: 'manifest.json',
    format: 'infinity-nikki-home-scheme-backup',
    versions: [1, 2],
    limits: HOME_BACKUP_LIMITS
  },
  camera: {
    name: 'favorites.json',
    format: 'nikki-camera-favorites',
    versions: [2],
    limits: CAMERA_BACKUP_LIMITS
  }
} as const

const labels = {
  zh: { all: '全部数据', outfits: '搭配码', home: '家园方案', camera: '相机参数' },
  en: { all: 'all-data', outfits: 'outfit', home: 'home-scheme', camera: 'camera-favorites' }
}
const manifestNames = new Set<string>(Object.values(definitions).map(({ name }) => name))
const manifestLimit = (name: string) =>
  Math.max(
    ...Object.values(definitions)
      .filter((definition) => definition.name === name)
      .map(({ limits }) => limits.manifest)
  )
const MAX_FILE_BYTES = Math.max(...Object.values(definitions).map(({ limits }) => limits.bytes))
const MAX_ENTRIES = Math.max(...Object.values(definitions).map(({ limits }) => limits.entries))
const MAX_DIRECTORY_BYTES = 16 * 1024 ** 2

const read16 = (data: DataView, at: number) => data.getUint16(at, true)
const read32 = (data: DataView, at: number) => data.getUint32(at, true)

/**
 * Read the ZIP central directory from the end of the file and retain
 * metadata only. Payloads are read separately after caller-specific validation.
 */
export async function readBackupZipDirectory(file: Blob, actual?: BackupKind) {
  if (!file.size || file.size > MAX_FILE_BYTES) throw new BackupInputError('too_large')
  const header = new Uint8Array(await file.slice(0, 4).arrayBuffer())
  if (
    header[0] !== 0x50 ||
    header[1] !== 0x4b ||
    !((header[2] === 3 && header[3] === 4) || (header[2] === 5 && header[3] === 6))
  )
    throw new BackupInputError('not_zip')

  // The EOCD record is at most 65,557 bytes from the end (22-byte header + comment).
  const tailStart = Math.max(0, file.size - 65557)
  const tail = new Uint8Array(await file.slice(tailStart).arrayBuffer())
  const tailView = new DataView(tail.buffer, tail.byteOffset, tail.byteLength)
  let endRecord = -1
  for (let i = tail.length - 22; i >= 0; i--) {
    if (read32(tailView, i) === 0x06054b50 && i + 22 + read16(tailView, i + 20) === tail.length) {
      endRecord = i
      break
    }
  }
  if (
    endRecord < 0 ||
    read16(tailView, endRecord + 4) !== 0 ||
    read16(tailView, endRecord + 6) !== 0 ||
    read16(tailView, endRecord + 8) !== read16(tailView, endRecord + 10)
  )
    throw new BackupInputError('unreadable_zip')

  const count = read16(tailView, endRecord + 10)
  const directorySize = read32(tailView, endRecord + 12)
  const directoryOffset = read32(tailView, endRecord + 16)
  if (count > MAX_ENTRIES) throw new BackupInputError('too_many_entries')
  if (directorySize > MAX_DIRECTORY_BYTES) throw new BackupInputError('too_large')
  // Reject ZIP64 and invalid offsets rather than guessing positions.
  if (
    count === 0xffff ||
    directorySize === 0xffffffff ||
    directoryOffset === 0xffffffff ||
    directoryOffset + directorySize > tailStart + endRecord
  )
    throw new BackupInputError('unreadable_zip')

  const central = new Uint8Array(
    await file.slice(directoryOffset, directoryOffset + directorySize).arrayBuffer()
  )
  const view = new DataView(central.buffer, central.byteOffset, central.byteLength)
  const decode = new TextDecoder()
  const entries: Array<{
    name: string
    method: number
    originalSize: number
    compressedSize: number
    localOffset: number
  }> = []
  const seen = new Set<string>()
  let offset = 0
  for (let i = 0; i < count; i++) {
    if (offset + 46 > central.length || read32(view, offset) !== 0x02014b50)
      throw new BackupInputError('unreadable_zip')
    const flags = read16(view, offset + 8)
    const method = read16(view, offset + 10)
    const compressedSize = read32(view, offset + 20)
    const originalSize = read32(view, offset + 24)
    const nameLength = read16(view, offset + 28)
    const extraLength = read16(view, offset + 30)
    const commentLength = read16(view, offset + 32)
    const localOffset = read32(view, offset + 42)
    const next = offset + 46 + nameLength + extraLength + commentLength
    if (next > central.length) throw new BackupInputError('unreadable_zip')
    const name = decode.decode(central.subarray(offset + 46, offset + 46 + nameLength))
    offset = next
    if (isUnsafeBackupPath(name)) throw backupEntryError('unsafe_path', name, actual)
    if (seen.has(name)) throw backupEntryError('duplicate_entry', name, actual)
    seen.add(name)
    if (flags & 1 || ![0, 8].includes(method) || localOffset >= directoryOffset)
      throw new BackupInputError('unreadable_zip')
    entries.push({ name, method, originalSize, compressedSize, localOffset })
  }
  if (offset !== central.length) throw new BackupInputError('unreadable_zip')
  return { entries, directoryOffset }
}

/** Stored members stay file slices; compressed members use bounded input chunks. */
export async function readBackupZipEntry(
  file: Blob,
  entry: Awaited<ReturnType<typeof readBackupZipDirectory>>['entries'][number],
  directoryOffset: number
): Promise<Blob> {
  const header = await file.slice(entry.localOffset, entry.localOffset + 30).arrayBuffer()
  if (header.byteLength !== 30) throw new BackupInputError('unreadable_zip')
  const local = new DataView(header)
  if (read32(local, 0) !== 0x04034b50 || read16(local, 8) !== entry.method || read16(local, 6) & 1)
    throw new BackupInputError('unreadable_zip')
  const nameSize = read16(local, 26)
  const name = await file.slice(entry.localOffset + 30, entry.localOffset + 30 + nameSize).text()
  const contentAt = entry.localOffset + 30 + nameSize + read16(local, 28)
  if (name !== entry.name || contentAt + entry.compressedSize > directoryOffset)
    throw new BackupInputError('unreadable_zip')
  const compressed = file.slice(contentAt, contentAt + entry.compressedSize)
  if (entry.method === 0) {
    if (compressed.size !== entry.originalSize) throw new BackupInputError('unreadable_zip')
    return compressed
  }
  const chunks: Blob[] = []
  let size = 0
  const inflate = new Inflate((chunk) => {
    size += chunk.length
    if (size > entry.originalSize) throw new BackupInputError('expanded_too_large')
    chunks.push(new Blob([chunk]))
  })
  try {
    const chunkSize = 64 * 1024
    for (let offset = 0; offset < compressed.size; offset += chunkSize) {
      const end = Math.min(offset + chunkSize, compressed.size)
      inflate.push(
        new Uint8Array(await compressed.slice(offset, end).arrayBuffer()),
        end === compressed.size
      )
    }
    if (!compressed.size) inflate.push(new Uint8Array(), true)
  } catch (cause) {
    if (cause instanceof BackupInputError) throw cause
    throw new BackupInputError('unreadable_zip')
  }
  if (size !== entry.originalSize) throw new BackupInputError('unreadable_zip')
  return new Blob(chunks)
}

export async function detectBackupKind(file: Blob): Promise<{ kind: BackupKind; version: number }> {
  const { entries, directoryOffset } = await readBackupZipDirectory(file)
  const manifestEntries = entries.filter((entry) => manifestNames.has(entry.name))
  if (!manifestEntries.length) {
    const nested = entries.find((entry) => manifestNames.has(entry.name.split('/').at(-1) ?? ''))
    if (nested) throw backupEntryError('nested_manifest', nested.name)
    throw new BackupInputError('missing_manifest')
  }
  let matched: { kind: BackupKind; version: number } | undefined
  for (const entry of manifestEntries) {
    if (
      entry.originalSize > manifestLimit(entry.name) ||
      entry.compressedSize > manifestLimit(entry.name) + 65536
    )
      throw new BackupInputError('invalid_manifest')
    let manifest: { format?: unknown; version?: unknown }
    try {
      const data = await readBackupZipEntry(file, entry, directoryOffset)
      manifest = JSON.parse(await data.text()) as { format?: unknown; version?: unknown }
    } catch {
      // Do not attach parser errors: their messages may contain manifest contents.
      throw new BackupInputError('invalid_manifest')
    }
    for (const kind of Object.keys(definitions) as BackupKind[]) {
      const definition = definitions[kind]
      if (definition.name !== entry.name || manifest?.format !== definition.format) continue
      if (!definition.versions.includes(manifest.version as never))
        throw new BackupInputError('unsupported_version', kind)
      if (matched) throw new BackupInputError('invalid_manifest')
      matched = { kind, version: manifest.version as number }
    }
  }
  if (!matched) throw new BackupInputError('unsupported_format')
  return matched
}

/** Do not import any data until the selected ZIP has the expected type. */
export async function assertBackupKind(file: File, expected: BackupKind): Promise<void> {
  const detected = await detectBackupKind(file)
  if (detected.kind !== expected) throw new BackupInputError('type_mismatch', detected.kind)
}

export function isBackupInputError(error: unknown): error is BackupInputError {
  return error instanceof BackupInputError
}

// Normalize errors from older module-specific ZIP parsers without exposing file paths.
const legacyReasons: Record<string, BackupInputReason> = {
  home_scheme_backup_manifest_missing: 'missing_manifest',
  home_scheme_backup_format_unsupported: 'unsupported_format',
  home_scheme_backup_entry_invalid: 'unsupported_entry',
  home_scheme_backup_path_invalid: 'unsafe_path',
  home_scheme_backup_duplicate_entry: 'duplicate_entry',
  home_scheme_backup_size_invalid: 'too_large',
  home_scheme_backup_expanded_size_invalid: 'expanded_too_large',
  home_scheme_backup_record_invalid: 'invalid_manifest',
  home_scheme_backup_image_missing: 'incomplete',
  'invalid length/literal': 'unreadable_zip',
  'Backup manifest is missing': 'missing_manifest',
  'Unsupported backup format': 'unsupported_format',
  'Backup contains duplicate entries': 'duplicate_entry',
  'Backup contains an unsupported file': 'unsupported_entry',
  'Backup is missing an outfit image': 'incomplete',
  备份格式无效: 'unsupported_format',
  '无法读取 ZIP 备份': 'unreadable_zip',
  备份解压后的体积过大: 'expanded_too_large'
}

export function backupInputMessage(
  error: unknown,
  language: 'zh' | 'en',
  expected: BackupKind
): string | null {
  const known =
    error instanceof BackupInputError
      ? error
      : error instanceof Error && Object.hasOwn(legacyReasons, error.message)
        ? new BackupInputError(legacyReasons[error.message])
        : null
  if (!known) return null
  const name = labels[language][expected]
  const actual = known.actual ? labels[language][known.actual] : ''
  if (language === 'zh') {
    switch (known.reason) {
      case 'type_mismatch':
        return (
          '检测到的是「' +
          actual +
          '」备份，不是「' +
          name +
          '」备份。请到对应模块导入，或重新选择正确文件。'
        )
      case 'not_zip':
        return '所选文件不是 ZIP 备份，请选择暖立方导出的 ZIP 文件。'
      case 'unreadable_zip':
        return 'ZIP 文件无法正常解压，可能已损坏或未下载完整，请检查原文件。'
      case 'too_large':
      case 'expanded_too_large':
        return '备份文件或解压后的内容超过安全限制，请使用模块分包备份。'
      case 'nested_manifest':
        return '备份清单位于额外的文件夹内，请选择原样导出的 ZIP，不要解压后重新打包。'
      case 'unsafe_path':
        return '备份文件结构异常，已停止导入。'
      case 'missing_manifest':
        return '未找到备份清单，请选择由暖立方导出的原始 ZIP 文件。'
      case 'invalid_manifest':
        return '备份清单无效或已损坏，已停止导入以保护原有数据。'
      case 'unsupported_format':
        return '无法识别该 ZIP 的备份类型，请选择暖立方生成的备份文件。'
      case 'unsupported_version':
        return '此「' + (actual || name) + '」备份的版本暂不受当前网页支持。'
      case 'duplicate_entry':
        return '备份内存在重复文件，无法导入，请重新导出备份。'
      case 'unsupported_entry':
        return '备份目录结构不符合要求，请选择原样导出的 ZIP。'
      case 'too_many_entries':
        return '备份内文件数量超过安全限制，无法导入。'
      case 'incomplete':
        return '备份文件不完整，缺少必要内容，已停止导入。'
      case 'verification_failed':
        return '备份文件与清单校验不一致，已停止导入以保护原有数据。'
    }
  }
  switch (known.reason) {
    case 'type_mismatch':
      return (
        'This is a ' +
        actual +
        ' backup, not a ' +
        name +
        ' backup. Use the matching module or select another file.'
      )
    case 'not_zip':
      return 'This is not a ZIP backup. Select a ZIP exported by the app.'
    case 'unreadable_zip':
      return 'The ZIP could not be opened. It may be damaged or incomplete.'
    case 'too_large':
    case 'expanded_too_large':
      return 'The archive exceeds the safe size limit. Export smaller module backups.'
    case 'nested_manifest':
      return 'The backup manifest is inside an extra folder. Select the original exported ZIP without repackaging it.'
    case 'unsafe_path':
      return 'The backup contains an unsafe path. Nothing was imported.'
    case 'missing_manifest':
      return 'No backup manifest was found. Select the original app-exported ZIP.'
    case 'invalid_manifest':
      return 'The backup manifest is invalid. Nothing was imported.'
    case 'unsupported_format':
      return 'The ZIP is not a recognized app backup.'
    case 'unsupported_version':
      return 'This ' + (actual || name) + ' backup version is not supported by this app.'
    case 'duplicate_entry':
      return 'The ZIP contains duplicate file entries. Nothing was imported.'
    case 'unsupported_entry':
      return 'The ZIP contains unsupported files. Check whether it was repackaged.'
    case 'too_many_entries':
      return 'The ZIP contains too many entries to import safely.'
    case 'incomplete':
      return 'The backup is incomplete. Nothing was imported.'
    case 'verification_failed':
      return 'Backup checksums do not match. Nothing was imported.'
  }
}
