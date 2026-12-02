import { expect, it } from 'vitest'
import { randomBytes } from 'node:crypto'
import { zipSync } from 'fflate'
import { readBackupZipDirectory, readBackupZipEntry } from '../../src/utils/backup/backupDetector'

it.each([0, 6] as const)(
  'reads stored and compressed members across chunk boundaries (level %s)',
  async (level) => {
    const bytes = randomBytes(160000)
    const file = new Blob([zipSync({ 'member.bin': bytes }, { level })])
    const { entries, directoryOffset } = await readBackupZipDirectory(file)
    const result = await readBackupZipEntry(file, entries[0], directoryOffset)
    expect(new Uint8Array(await result.arrayBuffer())).toEqual(new Uint8Array(bytes))
  }
)

it('rejects inflated data larger than its declared size and mismatching local names', async () => {
  const bytes = zipSync({ 'member.bin': new Uint8Array(200000) })
  const file = new Blob([bytes])
  const { entries, directoryOffset } = await readBackupZipDirectory(file)
  await expect(
    readBackupZipEntry(file, { ...entries[0], originalSize: 1 }, directoryOffset)
  ).rejects.toMatchObject({ reason: 'expanded_too_large' })
  bytes[30] = 120
  await expect(
    readBackupZipEntry(new Blob([bytes]), entries[0], directoryOffset)
  ).rejects.toMatchObject({ reason: 'unreadable_zip' })
})
