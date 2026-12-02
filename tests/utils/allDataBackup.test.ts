import { seedResonanceRecords } from '../helpers/storageFixtures'
import { useLegacyJsonClone } from '../helpers/legacyJsonClone'
// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { readFile } from 'node:fs/promises'
import { assertBackupKind } from '../../src/utils/backup/backupDetector'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { setupOutfitDatabaseTests, resetOutfitDatabase, webp } from '../helpers/outfitDatabase'
import { createEmptyHomeSchemeMetadata } from '../helpers/homeSchemeMetadata'
import {
  exportAllDataBackup,
  prepareAllDataBackup,
  applyAllDataBackup
} from '../../src/utils/backup/allDataBackup'
import { hasAllBackupData } from '../../src/utils/backup/backupAvailability'
import {
  saveOutfit,
  deleteOutfit,
  readOutfitSnapshot,
  hashOutfitBlob
} from '../../src/utils/outfit/outfitStorage'
import {
  saveHomeScheme,
  addHomeSchemeTag,
  readHomeSchemeSnapshot
} from '../../src/utils/homeBuild/homeSchemeStorage'
import {
  saveCameraFavorite,
  coverMetadata,
  readCameraFavorites,
  type CameraFavorite
} from '../../src/utils/photo-params/favorites'
import { parseResonanceFile } from '../../src/utils/resonance/resonanceFile'
import {
  loadResonanceRecords,
  mergeResonanceRecords
} from '../../src/utils/resonance/resonanceStorage'
import { runStoreRequest } from '../../src/utils/file-system/database'
import { CAMERA_BACKUP_LIMITS, OUTFIT_BACKUP_LIMITS } from '../../src/utils/backup/zipBackup'
import {
  emptyWardrobe,
  updateWardrobe,
  loadWardrobe
} from '../../src/utils/wardrobe/wardrobeStorage'
setupOutfitDatabaseTests()

it('preserves a concurrent resonance import while restoring a full backup', async () => {
  await seed()
  const plan = await prepareAllDataBackup(await exported())
  await resetOutfitDatabase()
  const incoming = { ...plan.resonance[0]!, id: 'other-window:outfit', bannerId: 'other-window' }
  let concurrent: Promise<unknown> = Promise.resolve()
  const result = await applyAllDataBackup(
    plan,
    async () => ({}),
    (module) => {
      if (module === 'resonance') concurrent = mergeResonanceRecords([incoming])
    }
  )
  await concurrent
  expect(result?.find((item) => item.module === 'resonance')).toMatchObject({ saved: 1, failed: 0 })
  expect((await loadResonanceRecords()).map((record) => record.id).sort()).toEqual(
    [incoming.id, plan.resonance[0]!.id].sort()
  )
})
const camera = (id = 'camera-one', code = 'CAMERA'): CameraFavorite => ({
  id,
  code,
  version: 1,
  name: '参数',
  tag: '人像',
  source: 'manual',
  cover: null,
  createdAt: '2026-10-12T00:00:00.000Z',
  updatedAt: '2026-10-12T00:00:00.000Z',
  result: {
    rawCameraParams: code,
    environmentFields: [],
    cameraFields: [],
    imageFields: [],
    resourceGroups: []
  }
})
const outfit = (code: string, note = '备份备注') => ({ code, note, tag: null, imageFile: webp() })
async function seed() {
  await updateWardrobe(() => ({
    ...emptyWardrobe(),
    imported: true,
    entries: { '1020100347': { owned: true, source: 'pearpal' } }
  }))
  await saveOutfit(outfit('OUTFIT'))
  await deleteOutfit(await saveOutfit(outfit('IGNORED')))
  await addHomeSchemeTag('庭院')
  await saveHomeScheme({
    code: 'HOME',
    name: '家园',
    schemeType: 'home',
    tags: ['庭院'],
    note: '备注',
    metadata: createEmptyHomeSchemeMetadata(),
    imageFile: webp()
  })
  const cover = webp('cover.webp')
  await saveCameraFavorite({ ...camera(), cover: await coverMetadata(cover, 'cover.webp') }, cover)
  await seedResonanceRecords(
    (await parseResonanceFile({ pulls: {}, edits: { 77: [['2026-01-01', '1020100347']] } })).records
  )
}
async function exported() {
  let file!: File
  await exportAllDataBackup((name, blob) => {
    file = new File([blob], name)
  })
  return file
}
async function repack(
  file: File,
  mutate: (files: Record<string, Uint8Array>) => void,
  resign = false
) {
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()))
  mutate(files)
  if (resign) {
    const manifest = JSON.parse(strFromU8(files['backup.json']))
    for (const entry of manifest.entries) {
      entry.size = files[entry.path].length
      entry.sha256 = await hashOutfitBlob(new Blob([files[entry.path]]))
    }
    files['backup.json'] = strToU8(JSON.stringify(manifest))
  }
  return new File([zipSync(files)], 'changed.zip')
}

// Historical exporters: total v1 has no wardrobe; outfit v1 has no ignores;
// home v1 uses WebP or no image. Keep the outer checksums valid when constructing fixtures.
async function legacyBundle(
  file: File,
  totalVersion: number,
  outfitVersion: number,
  homeVersion: number
) {
  return repack(
    file,
    (files) => {
      const manifest = JSON.parse(strFromU8(files['backup.json']))
      manifest.version = totalVersion
      if (totalVersion === 1) {
        delete files['wardrobe/1.json']
        manifest.entries = manifest.entries.filter(
          (entry: { module: string }) => entry.module !== 'wardrobe'
        )
      }
      for (const [path, bytes] of Object.entries(files)) {
        if (!/^(outfits|home)\//.test(path)) continue
        const nested = unzipSync(bytes)
        const inner = JSON.parse(strFromU8(nested['manifest.json']))
        inner.version = path.startsWith('outfits/') ? outfitVersion : homeVersion
        if (path.startsWith('outfits/') && outfitVersion === 1) delete inner.ignoredCodes
        nested['manifest.json'] = strToU8(JSON.stringify(inner))
        nested['images/'] = new Uint8Array()
        files[path] = zipSync(nested, { level: 6 })
      }
      files['backup.json'] = strToU8(JSON.stringify(manifest))
    },
    true
  )
}

it.each(
  [1, 2].flatMap((total) =>
    [1, 2, 3, 4].flatMap((outfit) => [1, 2].map((home) => [total, outfit, home]))
  )
)(
  'restores all modules for total v%s / outfit v%s / home v%s and safely imports again',
  async (totalVersion, outfitVersion, homeVersion) => {
    await seed()
    await saveHomeScheme({
      code: 'NOIMAGE',
      name: '无图',
      schemeType: 'combo',
      tags: [],
      note: '',
      metadata: createEmptyHomeSchemeMetadata()
    })
    const file = await legacyBundle(await exported(), totalVersion, outfitVersion, homeVersion)
    await resetOutfitDatabase()
    await assertBackupKind(file, 'all')
    const plan = await prepareAllDataBackup(file)
    expect((await readOutfitSnapshot()).records).toHaveLength(0)
    const result = await applyAllDataBackup(plan, async () => ({}))
    expect(result).toHaveLength(totalVersion === 1 ? 4 : 5)
    expect(result?.every((row) => !row.error && !row.failed)).toBe(true)
    const outfits = await readOutfitSnapshot()
    expect(outfits.records).toHaveLength(1)
    expect(outfits.images.size).toBe(1)
    expect(outfits.ignoredCodes).toEqual(outfitVersion === 1 ? [] : ['IGNORED'])
    const home = await readHomeSchemeSnapshot()
    expect(home.records).toHaveLength(2)
    expect(home.images.size).toBe(1)
    expect(home.tags).toContain('庭院')
    expect((await readCameraFavorites()).covers.size).toBe(1)
    expect(await loadResonanceRecords()).toHaveLength(1)
    expect(Object.keys((await loadWardrobe()).entries)).toHaveLength(totalVersion === 1 ? 0 : 1)
    const again = await applyAllDataBackup(await prepareAllDataBackup(file), async () => ({}))
    expect(again?.every((row) => !row.error && !row.failed)).toBe(true)
    expect(again?.find((row) => row.module === 'outfits')).toMatchObject({ saved: 0, skipped: 1 })
    expect(again?.find((row) => row.module === 'home')).toMatchObject({ saved: 0, skipped: 2 })
  }
)

it('restores the earliest optional fields and mixed historical module parts', async () => {
  await seed()
  const original = await legacyBundle(await exported(), 1, 1, 1)
  const file = await repack(
    original,
    (files) => {
      const outfits = unzipSync(files['outfits/1.zip'])
      const outfitManifest = JSON.parse(strFromU8(outfits['manifest.json']))
      // The original directory-backed exporter omitted record version/updatedAt;
      // note was optional, and ignoredCodes did not exist until ZIP v2.
      for (const record of outfitManifest.outfits) {
        delete record.version
        delete record.updatedAt
        delete record.note
      }
      outfits['manifest.json'] = strToU8(JSON.stringify(outfitManifest))
      files['outfits/1.zip'] = zipSync(outfits, { level: 0 })
      files['outfits/2.zip'] = zipSync({
        'manifest.json': strToU8(
          JSON.stringify({
            format: 'infinity-nikki-outfit-backup',
            version: 4,
            tags: [],
            ignoredCodes: [],
            outfits: [
              {
                id: 'code-only',
                image: '',
                code: 'ONLYCODE',
                tags: [],
                note: '',
                createdAt: '2026-01-01T00:00:00.000Z'
              }
            ]
          })
        )
      })
      const home = unzipSync(files['home/1.zip'])
      const homeManifest = JSON.parse(strFromU8(home['manifest.json']))
      for (const record of homeManifest.homeSchemes) delete record.metadata
      home['manifest.json'] = strToU8(JSON.stringify(homeManifest))
      files['home/1.zip'] = zipSync(home)
      const manifest = JSON.parse(strFromU8(files['backup.json']))
      manifest.entries.push({ module: 'outfits', path: 'outfits/2.zip' })
      files['backup.json'] = strToU8(JSON.stringify(manifest))
    },
    true
  )
  await resetOutfitDatabase()
  await assertBackupKind(file, 'all')
  const results = await applyAllDataBackup(await prepareAllDataBackup(file), async () => ({}))
  expect(results?.every((row) => !row.failed && !row.error)).toBe(true)
  const outfits = await readOutfitSnapshot()
  expect(outfits.records).toHaveLength(2)
  const earliest = outfits.records.find((row) => row.code === 'OUTFIT')!
  expect(earliest.note).toBe('')
  expect(earliest.updatedAt).toBe(earliest.createdAt)
  expect(outfits.records.find((row) => row.code === 'ONLYCODE')?.image).toBe('')
  expect(outfits.images.size).toBe(1)
  expect((await readHomeSchemeSnapshot()).records[0].metadata).toEqual(
    createEmptyHomeSchemeMetadata()
  )
})

// Optional local regression against an original archive; never check private user data into Git.
it.skipIf(!process.env.LEGACY_BACKUP_ZIP)(
  'restores the original user ZIP into isolated IndexedDB',
  async () => {
    const file = new File([await readFile(process.env.LEGACY_BACKUP_ZIP!)], 'original.zip')
    await assertBackupKind(file, 'all')
    const outer = unzipSync(new Uint8Array(await file.arrayBuffer()))
    const outfitManifest = JSON.parse(strFromU8(unzipSync(outer['outfits/1.zip'])['manifest.json']))
    const homeManifest = JSON.parse(strFromU8(unzipSync(outer['home/1.zip'])['manifest.json']))
    const plan = await prepareAllDataBackup(file)
    const result = await applyAllDataBackup(plan, async () => ({}))
    expect(result?.every((row) => !row.error && !row.failed)).toBe(true)
    const outfits = await readOutfitSnapshot()
    expect(outfits.records).toHaveLength(outfitManifest.outfits.length)
    expect(outfits.images.size).toBe(
      outfitManifest.outfits.filter((row: { image: string }) => row.image).length
    )
    expect(outfits.ignoredCodes.sort()).toEqual(outfitManifest.ignoredCodes.sort())
    const homes = await readHomeSchemeSnapshot()
    expect(homes.records).toHaveLength(homeManifest.homeSchemes.length)
    expect(homes.images.size).toBe(
      homeManifest.homeSchemes.filter((row: { image: string | null }) => row.image).length
    )
    expect((await readCameraFavorites()).records).toEqual(plan.camera.records)
    expect((await readCameraFavorites()).covers.size).toBe(plan.camera.covers.size)
    expect(await loadResonanceRecords()).toHaveLength(plan.resonance.length)
    expect((await loadWardrobe()).entries).toEqual(plan.wardrobe!.entries)
    const again = await applyAllDataBackup(await prepareAllDataBackup(file), async () => ({}))
    expect(again?.every((row) => !row.error && !row.failed)).toBe(true)
    expect((await readOutfitSnapshot()).records).toHaveLength(outfits.records.length)
    expect((await readHomeSchemeSnapshot()).records).toHaveLength(homes.records.length)
  }
)
it.each([false, true])(
  'round-trips all five modules, covers, tags and ignores without portable directory authorization (network HTTP: %s)',
  async (networkHttp) => {
    const legacyClone = networkHttp ? useLegacyJsonClone() : null
    expect(await hasAllBackupData()).toBe(false)
    await seed()
    await runStoreRequest('local-state', 'readwrite', (store) =>
      store.put({ secret: 'authorization' }, 'current')
    )
    expect(await hasAllBackupData()).toBe(true)
    const file = await exported()
    expect(
      await (await import('../../src/utils/backup/backupDetector')).detectBackupKind(file)
    ).toEqual({ kind: 'all', version: 2 })
    const names = Object.keys(unzipSync(new Uint8Array(await file.arrayBuffer())))
    expect(names.sort()).toEqual([
      'backup.json',
      'camera/1.zip',
      'home/1.zip',
      'outfits/1.zip',
      'resonance/1.json',
      'wardrobe/1.json'
    ])
    await resetOutfitDatabase()
    if (networkHttp)
      vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
    const plan = await prepareAllDataBackup(file)
    expect(await runStoreRequest('outfits', 'readonly', (store) => store.count())).toBe(0)
    const result = await applyAllDataBackup(plan, async () => ({}))
    expect(result?.every((item) => item.saved === 1 && item.failed === 0 && !item.error)).toBe(true)
    const outfits = await readOutfitSnapshot()
    expect(outfits.images.size).toBe(1)
    expect(outfits.ignoredCodes).toEqual(['IGNORED'])
    expect((await readHomeSchemeSnapshot()).images.size).toBe(1)
    expect((await readHomeSchemeSnapshot()).tags).toEqual(['庭院'])
    expect(await (await readCameraFavorites()).covers.get('camera-one')!.text()).toBe(
      await webp('cover.webp').text()
    )
    expect((await loadResonanceRecords()).length).toBe(1)
    expect(await runStoreRequest('local-state', 'readonly', (store) => store.count())).toBe(0)
    if (networkHttp)
      expect((await prepareAllDataBackup(await exported())).camera.records).toHaveLength(1)
    if (legacyClone) {
      expect(legacyClone).toHaveBeenCalled()
      legacyClone.mockRestore()
    }
  }
)
it('accepts a valid all-data backup with explicit empty ZIP directory records', async () => {
  await seed()
  const original = await exported()
  const withDirectories = await repack(original, (files) => {
    for (const directory of ['outfits/', 'home/', 'camera/', 'resonance/', 'wardrobe/'])
      files[directory] = new Uint8Array()
  })
  const plan = await prepareAllDataBackup(withDirectories)
  expect(plan.outfits).toHaveLength(1)
  expect(plan.home).toHaveLength(1)
  expect(plan.camera.records).toHaveLength(1)
  expect(plan.wardrobe).not.toBeNull()
})

it('regenerates colliding outfit and home IDs on network HTTP', async () => {
  await seed()
  const file = await exported()
  const oldOutfit = (await readOutfitSnapshot()).records[0]
  const oldHome = (await readHomeSchemeSnapshot()).records[0]
  // 保留原 ID 并修改本地分享码，触发导入时的 ID 冲突重建。
  await runStoreRequest('outfits', 'readwrite', (store) =>
    store.put({ ...oldOutfit, code: 'LOCAL', codeKey: 'LOCAL' })
  )
  await runStoreRequest('home-schemes', 'readwrite', (store) =>
    store.put({ ...oldHome, code: 'LOCAL' })
  )
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
  const results = await applyAllDataBackup(await prepareAllDataBackup(file), async () => ({}))
  expect(results?.find((item) => item.module === 'outfits')).toMatchObject({ saved: 1, failed: 0 })
  expect(results?.find((item) => item.module === 'home')).toMatchObject({ saved: 1, failed: 0 })
  const outfits = (await readOutfitSnapshot()).records
  const homes = (await readHomeSchemeSnapshot()).records
  expect(outfits).toHaveLength(2)
  expect(homes).toHaveLength(2)
  expect(outfits.find((record) => record.code === 'OUTFIT')!.id).not.toBe(oldOutfit.id)
  expect(homes.find((record) => record.code === 'HOME')!.id).not.toBe(oldHome.id)
})
it.each([false, true])(
  'validates checksums and every nested module before any restoration writes (network HTTP: %s)',
  async (networkHttp) => {
    await seed()
    const file = await exported()
    await resetOutfitDatabase()
    if (networkHttp)
      vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
    const badChecksum = await repack(file, (files) => {
      files['resonance/1.json'] = strToU8('{}')
    })
    await expect(prepareAllDataBackup(badChecksum)).rejects.toThrow('校验失败')
    const badNested = await repack(
      file,
      (files) => {
        files['home/1.zip'] = zipSync({ 'manifest.json': strToU8('{}') })
      },
      true
    )
    await expect(prepareAllDataBackup(badNested)).rejects.toThrow()
    expect(await runStoreRequest('outfits', 'readonly', (store) => store.count())).toBe(0)
    expect((await readCameraFavorites()).records).toHaveLength(0)
    expect(await loadResonanceRecords()).toEqual([])
  }
)
it('cancels camera conflicts before writing any other module', async () => {
  await seed()
  const file = await exported()
  await resetOutfitDatabase()
  await saveCameraFavorite({ ...camera(), name: '本地' }, null)
  const choose = vi.fn(async () => null)
  expect(await applyAllDataBackup(await prepareAllDataBackup(file), choose)).toBeNull()
  expect(choose.mock.calls).toHaveLength(1)
  expect(await runStoreRequest('outfits', 'readonly', (store) => store.count())).toBe(0)
  expect(await runStoreRequest('home-schemes', 'readonly', (store) => store.count())).toBe(0)
  expect((await readCameraFavorites()).records[0].name).toBe('本地')
})
it('keeps duplicate outfit/home codes, uses camera conflict choices and overwrites matching resonance IDs', async () => {
  await seed()
  const file = await exported()
  await resetOutfitDatabase()
  await saveOutfit(outfit('OUTFIT', '本地备注'))
  await saveHomeScheme({
    code: 'HOME',
    name: '本地家园',
    schemeType: 'home',
    tags: [],
    note: '',
    metadata: createEmptyHomeSchemeMetadata()
  })
  await saveCameraFavorite({ ...camera(), name: '本地参数' }, null)
  const results = await applyAllDataBackup(await prepareAllDataBackup(file), async () => ({
    'camera-one': 'incoming'
  }))
  expect(results?.find((item) => item.module === 'outfits')).toMatchObject({ saved: 0, skipped: 1 })
  expect(results?.find((item) => item.module === 'home')).toMatchObject({ saved: 0, skipped: 1 })
  expect((await readOutfitSnapshot()).records[0].note).toBe('本地备注')
  expect((await readHomeSchemeSnapshot()).records[0].name).toBe('本地家园')
  expect((await readCameraFavorites()).records[0].name).toBe('参数')
  const local = await loadResonanceRecords()
  await seedResonanceRecords(
    local.map((record) => ({ ...record, outfitName: { zh: '本地', en: 'Local' } }))
  )
  await applyAllDataBackup(await prepareAllDataBackup(file), async () => ({}))
  expect((await loadResonanceRecords())[0].outfitName).toEqual(local[0].outfitName)
})
it('continues other modules and reports an incomplete module without rolling back successful imports', async () => {
  await seed()
  const file = await exported()
  await resetOutfitDatabase()
  const plan = await prepareAllDataBackup(file)
  plan.home[0] = { apply: vi.fn().mockRejectedValueOnce(new Error('QuotaExceeded')) }
  const results = await applyAllDataBackup(plan, async () => ({}))
  expect(results?.find((item) => item.module === 'home')?.error).toBe('QuotaExceeded')
  expect((await readOutfitSnapshot()).records).toHaveLength(1)
  expect((await readCameraFavorites()).records).toHaveLength(1)
  expect(await loadResonanceRecords()).toHaveLength(1)
})
it.each([1, 2])(
  'restores split v%s bundles and empty modules without clearing existing data',
  async (version) => {
    await saveOutfit(outfit('ONE'))
    await saveOutfit(outfit('TWO'))
    await saveCameraFavorite(camera(), null)
    await saveCameraFavorite(camera('camera-two', 'CAMERA2'), null)
    const oldOutfit = OUTFIT_BACKUP_LIMITS.records,
      oldCamera = CAMERA_BACKUP_LIMITS.records
    OUTFIT_BACKUP_LIMITS.records = 1
    CAMERA_BACKUP_LIMITS.records = 1
    let file!: File
    try {
      file = await exported()
    } finally {
      OUTFIT_BACKUP_LIMITS.records = oldOutfit
      CAMERA_BACKUP_LIMITS.records = oldCamera
    }
    file = await legacyBundle(file, version, 2, 1)
    await resetOutfitDatabase()
    await saveHomeScheme({
      code: 'KEEP',
      name: '保留',
      schemeType: 'home',
      tags: [],
      note: '',
      metadata: createEmptyHomeSchemeMetadata()
    })
    const resonance = (await parseResonanceFile({ 77: [['2026-01-01', '1020100347']] })).records
    await seedResonanceRecords(resonance)
    const plan = await prepareAllDataBackup(file)
    expect(plan.outfits).toHaveLength(2)
    expect(plan.camera.records).toHaveLength(2)
    await applyAllDataBackup(plan, async () => ({}))
    expect((await readOutfitSnapshot()).records).toHaveLength(2)
    expect((await readCameraFavorites()).records).toHaveLength(2)
    expect((await readHomeSchemeSnapshot()).records[0].code).toBe('KEEP')
    expect(await loadResonanceRecords()).toEqual(resonance)
  }
)

it.each([1, 2])(
  'restores an empty v%s bundle without clearing existing records',
  async (version) => {
    const file = await legacyBundle(await exported(), version, 1, 1)
    await seed()
    const before = await loadWardrobe()
    const results = await applyAllDataBackup(await prepareAllDataBackup(file), async () => ({}))
    expect(results?.every((row) => !row.error && !row.failed && !row.saved)).toBe(true)
    expect((await readOutfitSnapshot()).records).toHaveLength(1)
    expect((await readHomeSchemeSnapshot()).records).toHaveLength(1)
    expect((await readCameraFavorites()).records).toHaveLength(1)
    expect(await loadResonanceRecords()).toHaveLength(1)
    expect((await loadWardrobe()).entries).toEqual(before.entries)
  }
)

it.each([1, 2])('rejects incomplete or corrupted v%s bundles before writes', async (version) => {
  await seed()
  const file = await legacyBundle(await exported(), version, 1, 1)
  await resetOutfitDatabase()
  for (const module of [
    'outfits',
    'home',
    'camera',
    'resonance',
    ...(version === 2 ? ['wardrobe'] : [])
  ]) {
    const missing = await repack(file, (files) => {
      const manifest = JSON.parse(strFromU8(files['backup.json']))
      for (const entry of manifest.entries.filter(
        (row: { module: string }) => row.module === module
      ))
        delete files[entry.path]
      manifest.entries = manifest.entries.filter((row: { module: string }) => row.module !== module)
      files['backup.json'] = strToU8(JSON.stringify(manifest))
    })
    await expect(prepareAllDataBackup(missing)).rejects.toMatchObject({ reason: 'incomplete' })
  }
  const corrupted = await repack(file, (files) => {
    files['resonance/1.json'] = strToU8('{}')
  })
  await expect(prepareAllDataBackup(corrupted)).rejects.toMatchObject({
    reason: 'verification_failed'
  })
  expect((await readOutfitSnapshot()).records).toHaveLength(0)
  expect((await readHomeSchemeSnapshot()).records).toHaveLength(0)
})

it('detects wardrobe-only data and merges ownership without revoking local pieces', async () => {
  expect(await hasAllBackupData()).toBe(false)
  await updateWardrobe(() => ({
    ...emptyWardrobe(),
    imported: true,
    entries: {
      '1020100347': { owned: true, source: 'pearpal' },
      '1020100399': { owned: false, source: 'manual' }
    }
  }))
  expect(await hasAllBackupData()).toBe(true)
  const plan = await prepareAllDataBackup(await exported())
  await resetOutfitDatabase()
  await updateWardrobe(() => ({
    ...emptyWardrobe(),
    entries: {
      '1020100399': { owned: true, source: 'pearpal' },
      '1020100001': { owned: true, source: 'pearpal' }
    }
  }))
  const results = await applyAllDataBackup(plan, async () => ({}))
  const restored = await loadWardrobe()
  expect(Object.values(restored.entries).every((entry) => entry.owned)).toBe(true)
  expect(Object.keys(restored.entries)).toHaveLength(3)
  expect(results?.find((r) => r.module === 'wardrobe')).toMatchObject({
    saved: 1,
    skipped: 1,
    failed: 0
  })
})

it.each([
  ['cn', 'global', 'cn'],
  ['cn', 'global', 'global'],
  ['global', 'cn', 'cn'],
  ['global', 'cn', 'global']
] as const)(
  'restores %s wardrobe over %s with explicitly chosen %s display region',
  async (incoming, local, chosen) => {
    const id = (scope: string) => (scope === 'cn' ? '1021720039' : '1021720040')
    await updateWardrobe(() => ({
      ...emptyWardrobe(),
      imported: true,
      regionScope: incoming,
      entries: { [id(incoming)]: { owned: true, source: 'pearpal' } }
    }))
    const plan = await prepareAllDataBackup(await exported())
    await resetOutfitDatabase()
    await updateWardrobe(() => ({
      ...emptyWardrobe(),
      imported: true,
      regionScope: local,
      entries: { [id(local)]: { owned: true, source: 'pearpal' } }
    }))
    const choose = vi.fn(async () => chosen)
    const results = await applyAllDataBackup(plan, async () => ({}), undefined, choose)
    expect(choose).toHaveBeenCalledTimes(1)
    expect(choose).toHaveBeenCalledWith({ local, incoming })
    expect(results?.every((result) => !result.error && !result.failed)).toBe(true)
    const saved = await loadWardrobe()
    expect(saved.regionScope).toBe(chosen)
    expect(saved.entries[id(local)]?.owned).toBe(true)
    expect(saved.entries[id(incoming)]?.owned).toBe(true)
    // 最终展示和导出的备份元数据都使用用户确认的区服。
    const { wardrobeCatalogForRegion } = await import('../../src/utils/wardrobe/wardrobeRegion')
    const { loadWardrobeCatalog } = await import('../../src/utils/wardrobe/wardrobeCatalog')
    const view = wardrobeCatalogForRegion(await loadWardrobeCatalog(), saved.regionScope!)
    expect(view.byId.has(id(chosen))).toBe(true)
    expect(view.byId.has(id(chosen === 'cn' ? 'global' : 'cn'))).toBe(false)
    expect((await prepareAllDataBackup(await exported())).wardrobe?.regionScope).toBe(chosen)
  }
)

it.each(['cn', 'global'] as const)(
  'does not prompt for same-region %s restore or empty-store restore',
  async (scope) => {
    await updateWardrobe(() => ({ ...emptyWardrobe(), imported: true, regionScope: scope }))
    const plan = await prepareAllDataBackup(await exported())
    const choose = vi.fn(async () => null)
    await applyAllDataBackup(plan, async () => ({}), undefined, choose)
    expect(choose).not.toHaveBeenCalled()
    await resetOutfitDatabase()
    await applyAllDataBackup(plan, async () => ({}), undefined, choose)
    expect(choose).not.toHaveBeenCalled()
    expect((await loadWardrobe()).regionScope).toBe(scope)
  }
)

it('cancels a region conflict before writing any module, and rejects conflict without a resolver', async () => {
  await seed()
  await updateWardrobe((latest) => ({ ...latest, regionScope: 'global' }))
  const plan = await prepareAllDataBackup(await exported())
  await resetOutfitDatabase()
  await updateWardrobe(() => ({ ...emptyWardrobe(), imported: true, regionScope: 'cn' }))
  const before = await loadWardrobe()
  const put = vi.spyOn(IDBObjectStore.prototype, 'put')
  const onModule = vi.fn()
  try {
    expect(
      await applyAllDataBackup(
        plan,
        async () => ({}),
        onModule,
        async () => null
      )
    ).toBeNull()
    await expect(applyAllDataBackup(plan, async () => ({}), onModule)).rejects.toThrow(
      'WARDROBE_REGION_CONFIRMATION_REQUIRED'
    )
    expect(onModule).not.toHaveBeenCalled()
    expect(put).not.toHaveBeenCalled()
    expect(await loadWardrobe()).toEqual(before)
    expect((await readOutfitSnapshot()).records).toHaveLength(0)
    expect((await readCameraFavorites()).records).toHaveLength(0)
    expect(await loadResonanceRecords()).toEqual([])
  } finally {
    put.mockRestore()
  }
})

it('rejects a stale region decision before restoring any module', async () => {
  await updateWardrobe(() => ({ ...emptyWardrobe(), imported: true, regionScope: 'global' }))
  const plan = await prepareAllDataBackup(await exported())
  await updateWardrobe((latest) => ({ ...latest, regionScope: 'cn' }))
  const onModule = vi.fn()
  await expect(
    applyAllDataBackup(
      plan,
      async () => ({}),
      onModule,
      async () => {
        await updateWardrobe((latest) => ({ ...latest, regionScope: 'global' }))
        return 'cn'
      }
    )
  ).rejects.toThrow('WARDROBE_CHANGED')
  expect(onModule).not.toHaveBeenCalled()
  expect((await loadWardrobe()).regionScope).toBe('global')
})

it('keeps the local scope when the backup has no wardrobe data', async () => {
  const plan = await prepareAllDataBackup(await exported())
  await updateWardrobe(() => ({ ...emptyWardrobe(), imported: true, regionScope: 'global' }))
  const choose = vi.fn(async () => null)
  await applyAllDataBackup(plan, async () => ({}), undefined, choose)
  expect(choose).not.toHaveBeenCalled()
  expect((await loadWardrobe()).regionScope).toBe('global')
})

it('does not write accepted camera choices if the later wardrobe confirmation is cancelled', async () => {
  await seed()
  await updateWardrobe((latest) => ({ ...latest, regionScope: 'global' }))
  const plan = await prepareAllDataBackup(await exported())
  await resetOutfitDatabase()
  await updateWardrobe(() => ({ ...emptyWardrobe(), imported: true, regionScope: 'cn' }))
  await saveCameraFavorite({ ...camera(), name: 'LOCAL' }, null)
  const before = await readCameraFavorites()
  const chooseCamera = vi.fn(async () => ({ 'camera-one': 'incoming' as const }))
  const onModule = vi.fn()
  expect(await applyAllDataBackup(plan, chooseCamera, onModule, async () => null)).toBeNull()
  expect(chooseCamera).toHaveBeenCalledTimes(1)
  expect(onModule).not.toHaveBeenCalled()
  expect(await readCameraFavorites()).toEqual(before)
  expect((await loadWardrobe()).regionScope).toBe('cn')
})

it('uses legacy backup scope inference in the conflict dialog', async () => {
  await updateWardrobe(() => ({
    ...emptyWardrobe(),
    imported: true,
    entries: { '1021720039': { owned: true, source: 'pearpal' } }
  }))
  const plan = await prepareAllDataBackup(await exported())
  expect(plan.wardrobe?.regionScope).toBeUndefined()
  await updateWardrobe((latest) => ({ ...latest, regionScope: 'global' }))
  const choose = vi.fn(async () => 'cn' as const)
  await applyAllDataBackup(plan, async () => ({}), undefined, choose)
  expect(choose).toHaveBeenCalledWith({ local: 'global', incoming: 'cn' })
  expect((await loadWardrobe()).regionScope).toBe('cn')
})

it.each(['invalid', 'unreadable'] as const)(
  'restores a v1 bundle even when the unrelated local wardrobe is %s',
  async (state) => {
    await seed()
    const file = await legacyBundle(await exported(), 1, 1, 1)
    await resetOutfitDatabase()
    const invalid = { broken: true }
    await runStoreRequest('wardrobe', 'readwrite', (store) => store.put(invalid, 'current'))
    const originalGet = IDBObjectStore.prototype.get
    let wardrobeReads = 0
    const get = vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementation(function (
      this: IDBObjectStore,
      key
    ) {
      if (this.name === 'wardrobe') {
        wardrobeReads++
        if (state === 'unreadable') throw new DOMException('Wardrobe unavailable', 'UnknownError')
      }
      return originalGet.call(this, key)
    })
    const chooseRegion = vi.fn(async () => null)
    const onModule = vi.fn()
    try {
      const plan = await prepareAllDataBackup(file)
      expect(plan.wardrobe).toBeNull()
      const results = await applyAllDataBackup(plan, async () => ({}), onModule, chooseRegion)
      expect(results).toHaveLength(4)
      expect(results?.every((row) => row.saved === 1 && !row.failed && !row.error)).toBe(true)
      expect(chooseRegion).not.toHaveBeenCalled()
      expect(onModule.mock.calls.flat()).not.toContain('wardrobe')
      expect(wardrobeReads).toBe(0)
      expect((await readOutfitSnapshot()).records).toHaveLength(1)
      expect((await readHomeSchemeSnapshot()).records).toHaveLength(1)
      expect((await readCameraFavorites()).records).toHaveLength(1)
      expect(await loadResonanceRecords()).toHaveLength(1)
    } finally {
      get.mockRestore()
    }
    expect(await runStoreRequest('wardrobe', 'readonly', (store) => store.get('current'))).toEqual(
      invalid
    )
  }
)

it('restores legacy full backups without touching local wardrobe and rejects invalid wardrobe', async () => {
  await seed()
  const file = await exported()
  const legacy = await repack(file, (files) => {
    delete files['wardrobe/1.json']
    const manifest = JSON.parse(strFromU8(files['backup.json']))
    manifest.version = 1
    manifest.entries = manifest.entries.filter(
      (entry: { module: string }) => entry.module !== 'wardrobe'
    )
    files['backup.json'] = strToU8(JSON.stringify(manifest))
  })
  const plan = await prepareAllDataBackup(legacy)
  expect(plan.wardrobe).toBeNull()
  const localWardrobe = await loadWardrobe()
  const chooseRegion = vi.fn(async () => null)
  const results = await applyAllDataBackup(plan, async () => ({}), undefined, chooseRegion)
  expect(results).toHaveLength(4)
  expect(results?.every((result) => !result.error && !result.failed)).toBe(true)
  expect(chooseRegion).not.toHaveBeenCalled()
  expect(await loadWardrobe()).toEqual(localWardrobe)
  const invalid = await repack(
    file,
    (files) => {
      files['wardrobe/1.json'] = strToU8('{}')
    },
    true
  )
  const before = await loadWardrobe()
  await expect(prepareAllDataBackup(invalid)).rejects.toThrow('INVALID_WARDROBE')
  expect(await loadWardrobe()).toEqual(before)
})

it.each([
  ['photo.jpg', 'image/jpeg', [255, 216, 255, 224]],
  ['renamed.zip', 'application/zip', [77, 90, 0, 0]],
  ['short.zip', '', [80, 75]]
])('rejects non-ZIP content before inspecting modules (%s)', async (name, type, bytes) => {
  const file = new File([new Uint8Array(bytes as number[])], name as string, {
    type: type as string
  })
  await expect(prepareAllDataBackup(file)).rejects.toThrow('backup_file_not_zip')
})
it('recognizes backup content despite an incorrect extension and MIME type', async () => {
  const zip = await exported()
  const file = new File([zip], 'renamed.jpg', { type: 'image/jpeg' })
  expect((await prepareAllDataBackup(file)).outfits).toHaveLength(1)
})

it('reuses validated images and checks current records when applying a prepared backup', async () => {
  await seed()
  const file = await exported()
  await resetOutfitDatabase()
  const plan = await prepareAllDataBackup(file)
  // A local edit after preview must survive the merge.
  await saveOutfit(outfit('OUTFIT', 'new local note'))
  await saveHomeScheme({
    code: 'HOME',
    name: 'new local home',
    schemeType: 'home',
    tags: [],
    note: '',
    metadata: createEmptyHomeSchemeMetadata()
  })
  vi.mocked(createImageBitmap).mockClear()
  const result = await applyAllDataBackup(plan, async () => ({}))
  expect(result?.find((row) => row.module === 'outfits')).toMatchObject({
    saved: 0,
    skipped: 1,
    failed: 0
  })
  expect(result?.find((row) => row.module === 'home')).toMatchObject({
    saved: 0,
    skipped: 1,
    failed: 0
  })
  expect((await readOutfitSnapshot()).records[0].note).toBe('new local note')
  expect((await readHomeSchemeSnapshot()).records[0].name).toBe('new local home')
  expect(createImageBitmap).not.toHaveBeenCalled()
})

it.each([
  ['private-user-name.txt', 'unsupported_entry'],
  ['../private-user-name.txt', 'unsafe_path']
])('rejects %s with structural diagnostics before writing', async (path, reason) => {
  await seed()
  const file = await exported()
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()))
  files[path!] = strToU8('private file contents')
  const error = await prepareAllDataBackup(new File([zipSync(files)], 'changed.zip')).catch(
    (error) => error
  )
  expect(error).toMatchObject({
    reason,
    actual: 'all',
    diagnostics: { rule: reason, entryType: 'file' }
  })
  expect(JSON.stringify(error)).not.toContain('private-user-name')
  expect(JSON.stringify(error)).not.toContain('private file contents')
  expect(await loadResonanceRecords()).toHaveLength(1)
})

it('prepares a full backup without reading the outer archive into an ArrayBuffer', async () => {
  await seed()
  const file = await exported()
  vi.spyOn(file, 'arrayBuffer').mockRejectedValue(new Error('Whole archive allocation forbidden'))
  const plan = await prepareAllDataBackup(file)
  expect(plan.outfits.length).toBeGreaterThan(0)
  expect(plan.camera.records).toHaveLength(1)
})
