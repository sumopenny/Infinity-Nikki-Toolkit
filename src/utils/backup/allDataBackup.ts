import { backupBaseName } from './backupName'
import { ALL_DATA_BACKUP_LIMITS } from './backupLimits'
import {
  createWardrobeBackup,
  loadWardrobe,
  mergeWardrobe,
  parseWardrobeBackup,
  readWardrobeSnapshot,
  type WardrobeSnapshot
} from '../wardrobe/wardrobeStorage'
import { wardrobeRegionScope, type WardrobeRegionScope } from '../wardrobe/wardrobeRegion'
import { hasWardrobeSnapshot } from '../wardrobe/wardrobeOwnership'
import { strToU8 } from 'fflate'
import {
  BackupInputError,
  backupEntryError,
  readBackupZipDirectory,
  readBackupZipEntry
} from './backupDetector'
import { backupPartBlob, downloadBackupBlob, type BackupDownload } from './zipBackup'
import {
  exportOutfitBackup,
  prepareOutfitBackup,
  type PreparedOutfitBackup
} from '../outfit/outfitBackup'
import { sha256Blob } from '../sha256'
import {
  exportHomeSchemeBackup,
  prepareHomeSchemeBackup,
  type PreparedHomeSchemeBackup
} from '../homeBuild/homeSchemeBackup'
import { exportCameraBackup, readCameraBackup } from '../photo-params/favoritesBackup'
import {
  readCameraFavorites,
  planCameraImport,
  applyCameraImport,
  type ImportPlan,
  type FavoriteLibrary
} from '../photo-params/favorites'
import { createResonanceExport, parseResonanceFile } from '../resonance/resonanceFile'
import { loadResonanceRecords, mergeResonanceRecords } from '../resonance/resonanceStorage'
import type { ResonanceRecord } from '../resonance/resonanceTypes'

const FORMAT = 'infinity-nikki-all-data-backup'
const { bytes: MAX_BYTES, manifest: MAX_MANIFEST } = ALL_DATA_BACKUP_LIMITS
const MODULES = ['outfits', 'home', 'camera', 'resonance', 'wardrobe'] as const
export type BackupModule = (typeof MODULES)[number]
interface BundleEntry {
  module: BackupModule
  path: string
  size: number
  sha256: string
}
interface BundleManifest {
  format: typeof FORMAT
  version: 1 | 2
  exportedAt: string
  entries: BundleEntry[]
}
export interface AllDataPlan {
  outfits: PreparedOutfitBackup[]
  home: PreparedHomeSchemeBackup[]
  camera: FavoriteLibrary
  resonance: ResonanceRecord[]
  wardrobe: WardrobeSnapshot | null
}
export interface ModuleImportResult {
  module: BackupModule
  saved: number
  skipped: number
  failed: number
  rejectedTags?: number
  error?: string
}
export type CameraChoices = Record<string, 'local' | 'incoming'>
export type ResolveCameraConflict = (plan: ImportPlan) => Promise<CameraChoices | null>
export interface WardrobeRegionConflict {
  local: WardrobeRegionScope
  incoming: WardrobeRegionScope
}
export type ResolveWardrobeRegion = (
  conflict: WardrobeRegionConflict
) => Promise<WardrobeRegionScope | null>

/** Keep the original module archives intact so they can also be restored separately. */
export async function exportAllDataBackup(
  download: BackupDownload = (name, blob) => downloadBackupBlob(name, blob, 'all-data')
): Promise<string> {
  const files: Array<{ name: string; blob: Blob }> = []
  const entries: BundleEntry[] = []
  let total = 0
  async function collect(module: BackupModule, blob: Blob) {
    total += blob.size
    if (!blob.size || total > MAX_BYTES - MAX_MANIFEST)
      throw new Error(
        '总备份过大，请使用各模块单独导出 / Backup too large; export modules separately'
      )
    const path =
      module +
      '/' +
      (entries.filter((entry) => entry.module === module).length + 1) +
      (module === 'resonance' || module === 'wardrobe' ? '.json' : '.zip')
    files.push({ name: path, blob })
    entries.push({ module, path, size: blob.size, sha256: await sha256Blob(blob) })
  }
  await exportOutfitBackup((_name, blob) => collect('outfits', blob))
  await exportHomeSchemeBackup((_name, blob) => collect('home', blob))
  for await (const part of exportCameraBackup(await readCameraFavorites()))
    await collect('camera', part.blob)
  const resonance = createResonanceExport(await loadResonanceRecords())
  await parseResonanceFile(resonance, true)
  await collect('resonance', new Blob([JSON.stringify(resonance)], { type: 'application/json' }))
  await collect(
    'wardrobe',
    new Blob([createWardrobeBackup(await loadWardrobe())], { type: 'application/json' })
  )
  const manifest: BundleManifest = {
    format: FORMAT,
    version: 2,
    exportedAt: new Date().toISOString(),
    entries
  }
  const blob = await backupPartBlob(
    { manifest: strToU8(JSON.stringify(manifest)), files, count: entries.length },
    'backup.json',
    ALL_DATA_BACKUP_LIMITS
  )
  const name = backupBaseName('全部数据') + '.zip'
  await download(name, blob)
  return name
}

/** Read the ZIP directory so nested module ZIP headers are never treated as outer entries. */
async function readBundle(file: File): Promise<Map<string, Blob>> {
  if (!file.size || file.size > MAX_BYTES)
    throw new Error('总备份为空或过大 / Backup is empty or too large')
  const { entries, directoryOffset } = await readBackupZipDirectory(file, 'all')
  if (entries.length > ALL_DATA_BACKUP_LIMITS.entries)
    throw new BackupInputError('too_many_entries')
  let expanded = 0
  // Validate every name and declared size before decompressing members.
  for (const entry of entries) {
    const directory = /^(outfits|home|camera|resonance|wardrobe)\/$/.test(entry.name)
    const allowed =
      /^(backup\.json|(outfits|home|camera)\/[1-9]\d*\.zip|(resonance|wardrobe)\/1\.json)$/.test(
        entry.name
      )
    if ((!directory && !allowed) || (directory && entry.originalSize !== 0))
      throw backupEntryError('unsupported_entry', entry.name, 'all')
    expanded += entry.originalSize
    if (
      entry.originalSize > (entry.name === 'backup.json' ? MAX_MANIFEST : 1024 ** 3) ||
      expanded > MAX_BYTES
    )
      throw new BackupInputError('expanded_too_large')
  }
  const files = new Map<string, Blob>()
  for (const entry of entries) {
    if (entry.name.endsWith('/')) continue
    files.set(entry.name, await readBackupZipEntry(file, entry, directoryOffset))
  }
  return files
}

/** No database writes: every module is inspected before restoration can start. */
export async function prepareAllDataBackup(file: File): Promise<AllDataPlan> {
  const blobs = await readBundle(file),
    manifestBlob = blobs.get('backup.json')
  if (!manifestBlob) throw new BackupInputError('missing_manifest')
  let manifest: BundleManifest
  try {
    manifest = JSON.parse(await manifestBlob.text()) as BundleManifest
  } catch {
    // JSON parser messages may contain fragments of the user's manifest.
    throw new BackupInputError('invalid_manifest', 'all')
  }
  if (
    !manifest ||
    manifest.format !== FORMAT ||
    ![1, 2].includes(manifest.version) ||
    !Array.isArray(manifest.entries) ||
    manifest.entries.length !== blobs.size - 1
  )
    throw new BackupInputError('unsupported_format')
  const files = new Map<BackupModule, File[]>(MODULES.map((module) => [module, []]))
  const used = new Set<string>()
  for (const entry of manifest.entries) {
    if (
      !entry ||
      !MODULES.includes(entry.module) ||
      typeof entry.path !== 'string' ||
      used.has(entry.path) ||
      !entry.path.startsWith(entry.module + '/') ||
      !Number.isSafeInteger(entry.size) ||
      !/^[a-f0-9]{64}$/.test(entry.sha256)
    )
      throw new BackupInputError('invalid_manifest')
    const blob = blobs.get(entry.path)
    if (!blob || blob.size !== entry.size || (await sha256Blob(blob)) !== entry.sha256)
      throw new BackupInputError('verification_failed')
    used.add(entry.path)
    blobs.delete(entry.path)
    files.get(entry.module)!.push(new File([blob], entry.path, { type: blob.type }))
  }
  if (
    // Total backups before v2 did not include the personal wardrobe.
    MODULES.some(
      (module) => !(module === 'wardrobe' && manifest.version === 1) && !files.get(module)!.length
    ) ||
    files.get('resonance')!.length !== 1 ||
    files.get('wardrobe')!.length > 1
  )
    throw new BackupInputError('incomplete')
  const outfits: PreparedOutfitBackup[] = []
  const home: PreparedHomeSchemeBackup[] = []
  while (files.get('outfits')!.length)
    outfits.push(await prepareOutfitBackup(files.get('outfits')!.shift()!))
  while (files.get('home')!.length)
    home.push(await prepareHomeSchemeBackup(files.get('home')!.shift()!))
  const camera: FavoriteLibrary = { records: [], covers: new Map(), tags: [] }
  const ids = new Set<string>()
  while (files.get('camera')!.length) {
    const part = await readCameraBackup(files.get('camera')!.shift()!)
    for (const record of part.records) {
      if (ids.has(record.id)) throw new Error('总备份包含重复参数记录 / Duplicate camera record')
      ids.add(record.id)
      camera.records.push(record)
    }
    for (const [id, blob] of part.covers) camera.covers.set(id, blob)
    camera.tags = [...new Set([...camera.tags!, ...part.tags!])]
  }
  const resonance = (
    await parseResonanceFile(JSON.parse(await files.get('resonance')![0].text()), true)
  ).records
  const wardrobeFile = files.get('wardrobe')![0]
  const wardrobe = wardrobeFile ? parseWardrobeBackup(await wardrobeFile.text()) : null
  return { outfits, home, camera, resonance, wardrobe }
}

export async function applyAllDataBackup(
  plan: AllDataPlan,
  resolveConflict: ResolveCameraConflict,
  onModule?: (module: BackupModule) => void,
  resolveWardrobeRegion?: ResolveWardrobeRegion
): Promise<ModuleImportResult[] | null> {
  // Resolve interactive choices before saving any module; cancel leaves all data unchanged.
  const cameraPlan = planCameraImport(await readCameraFavorites(false), plan.camera)
  const choices = cameraPlan.conflicts.length ? await resolveConflict(cameraPlan) : {}
  if (choices === null) return null
  // v1 bundles can omit wardrobe entirely; unrelated local data must not block restoration.
  const localWardrobe = plan.wardrobe ? await readWardrobeSnapshot() : null
  let finalRegion: WardrobeRegionScope | undefined
  if (plan.wardrobe && hasWardrobeSnapshot(plan.wardrobe)) {
    const incoming = wardrobeRegionScope(plan.wardrobe)
    const local = wardrobeRegionScope(localWardrobe!)
    finalRegion = hasWardrobeSnapshot(localWardrobe!) ? local : incoming
    if (hasWardrobeSnapshot(localWardrobe!) && local !== incoming) {
      if (!resolveWardrobeRegion) throw new Error('WARDROBE_REGION_CONFIRMATION_REQUIRED')
      const selected = await resolveWardrobeRegion({ local, incoming })
      if (selected === null) return null
      if (selected !== 'cn' && selected !== 'global') throw new Error('INVALID_WARDROBE_REGION')
      finalRegion = selected
    }
    // 等待选择期间其他标签页可能导入新衣橱；在任何模块写入前拒绝过期确认。
    if (JSON.stringify(await readWardrobeSnapshot()) !== JSON.stringify(localWardrobe))
      throw new Error('WARDROBE_CHANGED')
  }
  const results: ModuleImportResult[] = []
  for (const module of MODULES) {
    if (module === 'wardrobe' && !plan.wardrobe) continue
    onModule?.(module)
    const result: ModuleImportResult = { module, saved: 0, skipped: 0, failed: 0 }
    try {
      if (module === 'outfits') {
        for (const part of plan.outfits) {
          const imported = await part.apply()
          result.saved += imported.addedCount
          result.skipped += imported.duplicateCount
          result.failed += imported.failedCount
          result.rejectedTags = (result.rejectedTags ?? 0) + imported.rejectedTagCount
        }
      } else if (module === 'home') {
        for (const part of plan.home) {
          const imported = await part.apply()
          result.saved += imported.addedCount
          result.skipped += imported.duplicateCount
          result.failed += imported.failedCount
        }
      } else if (module === 'camera') {
        result.saved = await applyCameraImport(cameraPlan, choices)
        result.skipped = cameraPlan.incoming.records.length + cameraPlan.skipped - result.saved
      } else if (module === 'wardrobe') {
        Object.assign(
          result,
          await mergeWardrobe(
            plan.wardrobe!,
            finalRegion === undefined
              ? undefined
              : {
                  regionScope: finalRegion,
                  expectedRegionScope: wardrobeRegionScope(localWardrobe!)
                }
          )
        )
      } else {
        // 与普通导入共用事务合并，保留恢复期间其他窗口新增的共鸣记录。
        if (plan.resonance.length) await mergeResonanceRecords(plan.resonance)
        result.saved = plan.resonance.length
      }
    } catch (error) {
      result.error = error instanceof Error ? error.message : String(error)
    }
    results.push(result)
  }
  return results
}
