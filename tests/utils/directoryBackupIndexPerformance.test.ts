import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { BACKUP_SETTINGS_STORE, runStoreRequest } from '../../src/utils/file-system/database'
import { saveOutfitTags } from '../../src/utils/outfit/outfitStorage'
import { rebuildBackupDirectory } from '../../src/utils/directory-backup/rebuild'
import { verifyModule } from '../../src/utils/directory-backup/restore'
import { INDEX_PATH, readModuleManifest, readBytes } from '../../src/utils/directory-backup/disk'
import {
  setup,
  resetDatabase,
  sync,
  putOutfit,
  moduleDir,
  asHandle,
  saveConfig
} from '../helpers/directoryBackupFs'

beforeEach(resetDatabase)

// Count actual JSON work without retaining every argument in a mock call history.
function measureIndexWork() {
  const parse = JSON.parse
  const stringify = JSON.stringify
  const counts = { parses: 0, serializations: 0, serializedBytes: 0 }
  function isIndex(value: unknown): boolean {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false
    for (const key in value) {
      const item = (value as Record<string, any>)[key]
      return Boolean(
        item &&
        typeof item.path === 'string' &&
        item.path.startsWith('记录/') &&
        typeof item.sha256 === 'string'
      )
    }
    return false
  }
  JSON.parse = (...args: Parameters<typeof parse>) => {
    const value = parse(...args)
    if (isIndex(value)) counts.parses++
    return value
  }
  JSON.stringify = ((...args: Parameters<typeof stringify>) => {
    const result = stringify(...args)
    if (isIndex(args[0])) {
      counts.serializations++
      counts.serializedBytes += Buffer.byteLength(result, 'utf8')
    }
    return result
  }) as typeof stringify
  return {
    counts,
    stop: () => {
      JSON.parse = parse
      JSON.stringify = stringify
    }
  }
}
async function populate(count: number, note = '') {
  for (let i = 0; i < count; i++) await putOutfit(`INDEX${String(i).padStart(6, '0')}`, note)
}

it('reuses the verified index across batches and still produces a fully valid backup', async () => {
  const { config, directory } = await setup()
  await populate(49)
  expect((await sync(config)).state).toBe('synced')
  await populate(49, 'updated')
  const measurement = measureIndexWork()
  try {
    expect((await sync(config)).state).toBe('synced')
    expect(measurement.counts.parses).toBe(1)
    expect(measurement.counts.serializations).toBe(3)
  } finally {
    measurement.stop()
  }
  const verified = await verifyModule(asHandle(directory), 'outfits')
  expect(verified.manifest.count).toBe(49)
})

it('does not serialize the record index for tag changes or an unchanged full scan', async () => {
  const { config, directory, disk } = await setup()
  await populate(49)
  expect((await sync(config)).state).toBe('synced')
  const dir = await moduleDir(directory)
  const original = await readBytes(dir, INDEX_PATH)
  await saveOutfitTags(['tag'])
  disk.events = []
  const measurement = measureIndexWork()
  try {
    expect((await sync(config)).state).toBe('synced')
    config.initialized.outfits = false
    await saveConfig(config)
    await runStoreRequest(BACKUP_SETTINGS_STORE, 'readwrite', (store) =>
      store.delete('scan:outfits')
    )
    expect((await sync(config)).state).toBe('synced')
    expect(measurement.counts.serializations).toBe(0)
    expect(
      disk.events.filter((e) => e.kind === 'write' && e.path.endsWith(INDEX_PATH))
    ).toHaveLength(0)
  } finally {
    measurement.stop()
  }
  expect(await readBytes(dir, INDEX_PATH)).toEqual(original)
  expect((await verifyModule(asHandle(directory), 'outfits')).manifest.count).toBe(49)
})

it('retains case-collision protection across batch boundaries', async () => {
  const { config, disk } = await setup()
  await populate(24)
  await putOutfit('index000000')
  const failed = await sync(config)
  expect(failed.state).not.toBe('synced')
  expect(failed.error).toMatch(/大小写冲突/)
  expect([...disk.files.keys()].some((path) => path.endsWith('/记录/index000000.json'))).toBe(false)
})

it('rebuilds multiple batches and verifies the published copy', async () => {
  const { config, directory } = await setup()
  await populate(49)
  expect((await sync(config)).state).toBe('synced')
  await populate(49, 'rebuilt')
  await rebuildBackupDirectory(asHandle(directory), () => undefined)
  expect((await verifyModule(asHandle(directory), 'outfits')).manifest.count).toBe(49)
})

it.each(['changed', 'missing'])(
  'rejects an externally %s index between cached batches',
  async (damage) => {
    const { config, disk, directory } = await setup()
    await populate(49)
    expect((await sync(config)).state).toBe('synced')
    await populate(49, 'updated')
    const indexPath = [...disk.files.keys()].find((path) => path.endsWith(INDEX_PATH))!
    let saved: Uint8Array | undefined
    disk.hook = (event) => {
      if (event.kind !== 'deleted' || !/写入中\/[0-9a-f-]+$/.test(event.path)) return
      disk.hook = undefined
      saved = disk.files.get(indexPath)!.slice()
      if (damage === 'missing') disk.files.delete(indexPath)
      else disk.files.set(indexPath, new Uint8Array([...saved, 32]))
    }
    const failed = await sync(config)
    expect(saved).toBeDefined()
    expect(failed.state).not.toBe('synced')
    expect(failed.error).toMatch(/索引/)
    disk.files.set(indexPath, saved!)
    expect((await sync(config)).state).toBe('synced')
    expect((await verifyModule(asHandle(directory), 'outfits')).manifest.count).toBe(49)
  }
)

it('discards uncommitted memory after interruption and resumes the verified stage', async () => {
  const { config, directory, disk } = await setup()
  await populate(49)
  expect((await sync(config)).state).toBe('synced')
  await populate(49, 'updated')
  disk.failOnce((event) => event.kind === 'written' && event.path.endsWith(INDEX_PATH))
  expect((await sync(config)).state).not.toBe('synced')
  expect((await sync(config)).state).toBe('synced')
  expect((await verifyModule(asHandle(directory), 'outfits')).manifest.count).toBe(49)
})

// Opt-in larger samples: BACKUP_INDEX_BENCHMARK=1 npx vitest run <this file> -t benchmark
it.each(process.env.BACKUP_INDEX_BENCHMARK ? [100, 1000, 5000, 10000] : [100])(
  'benchmark index work for %i records',
  async (count) => {
    const { config, disk, directory } = await setup()
    await populate(count)
    for (const scenario of ['initial', 'single-update', 'tags', 'unchanged-scan']) {
      if (scenario === 'single-update') await putOutfit('INDEX000000', 'updated')
      if (scenario === 'tags') await saveOutfitTags(['tag'])
      if (scenario === 'unchanged-scan') {
        config.initialized.outfits = false
        await saveConfig(config)
        await runStoreRequest(BACKUP_SETTINGS_STORE, 'readwrite', (store) =>
          store.delete('scan:outfits')
        )
      }
      disk.events = []
      const measurement = measureIndexWork()
      try {
        expect((await sync(config)).state).toBe('synced')
        const events = disk.events.filter((e) => e.path.endsWith(INDEX_PATH))
        console.log(
          JSON.stringify({
            count,
            scenario,
            ...measurement.counts,
            indexReadBytes: events
              .filter((e) => e.kind === 'read')
              .reduce((n, e) => n + (e.bytes ?? 0), 0),
            indexWriteBytes: events
              .filter((e) => e.kind === 'write')
              .reduce((n, e) => n + (e.bytes ?? 0), 0)
          })
        )
      } finally {
        measurement.stop()
      }
    }
    expect((await readModuleManifest(await moduleDir(directory), 'outfits')).count).toBe(count)
  },
  300000
)
