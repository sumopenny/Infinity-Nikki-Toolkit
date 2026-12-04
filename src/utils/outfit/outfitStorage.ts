import { createSerialLock } from '../serialLock'
import { reportPartialFailure } from '../errorReporting/errorReporter'
import { markConfirmedDeletion } from '../directory-backup/changeJournal'
import { runDatabaseTransaction as outfitTransaction } from '../file-system/transaction'
import {
  runStoreRequest,
  OUTFITS_STORE,
  OUTFIT_IMAGES_STORE,
  OUTFIT_TAGS_STORE,
  OUTFIT_IGNORED_CODES_STORE
} from '../file-system/database'
import { convertImageForStorage, inspectStoredImage } from '../storedImage'
import { datePartsFromTimestamp } from '../photoGrouping'
import { formatFileSize } from '../file-system/photoUrl'
import { sha256Hex } from '../sha256'
import {
  createOutfitId,
  DEFAULT_OUTFIT_TAGS,
  DuplicateOutfitCodeError,
  normalizeOutfitCode,
  normalizeOutfitRecord,
  normalizeOutfitTagList,
  type OutfitRecord,
  type OutfitItem,
  type SaveOutfitInput,
  type OutfitDeleteResult
} from './outfitTypes'

export interface OutfitImage {
  id: string
  blob: Blob
  size: number
  sha256: string
  extension?: string
}
/** 新校验结果必有真实扩展名；旧数据库记录继续允许缺少该字段。 */
export interface PreparedOutfitImage extends OutfitImage {
  extension: string
}
export interface OutfitSnapshot {
  records: OutfitRecord[]
  images: Map<string, OutfitImage>
  tags: string[]
  ignoredCodes: string[]
}
export { runDatabaseTransaction as outfitTransaction } from '../file-system/transaction'

/** File-system handles never enter the global collection display model. */
function displayOutfit(record: OutfitRecord, size: number): OutfitItem {
  return {
    ...record,
    ...datePartsFromTimestamp(Date.parse(record.createdAt))!,
    name: record.image,
    url: null,
    fileSize: size,
    fileSizeText: size ? formatFileSize(size) : '--',
    loadImageBlob: () => readOutfitImage(record.id)
  }
}
export async function hashOutfitBlob(blob: Blob): Promise<string> {
  return sha256Hex(await blob.arrayBuffer())
}
export async function prepareOutfitImage(
  blob: Blob,
  id: string,
  decode = true
): Promise<PreparedOutfitImage> {
  const checked = await inspectStoredImage(blob, decode)
  return {
    id,
    blob: checked.blob,
    size: checked.bytes.byteLength,
    sha256: await sha256Hex(checked.bytes),
    extension: checked.extension
  }
}

/** 搭配上传复用通用的 WebP 优先与原图兜底策略。 */
export async function prepareOutfitUpload(file: File, id: string): Promise<PreparedOutfitImage> {
  return prepareOutfitImage(await convertImageForStorage(file), id, false)
}

export async function initializeOutfitTags(): Promise<void> {
  await outfitTransaction([OUTFIT_TAGS_STORE], 'readwrite', async (tx) => {
    const store = tx.objectStore(OUTFIT_TAGS_STORE)
    if ((await store.get('default')) === undefined)
      await store.put([...DEFAULT_OUTFIT_TAGS], 'default')
  })
}
export async function readOutfitImage(id: string): Promise<Blob> {
  const image = await runStoreRequest<OutfitImage | undefined>(
    OUTFIT_IMAGES_STORE,
    'readonly',
    (store) => store.get(id)
  )
  if (!image?.blob || !image.size || image.blob.size !== image.size)
    throw new Error('outfit_image_missing')
  return image.blob
}
export async function readOutfitRecords(summaryOnly = false): Promise<{
  count: number
  records: OutfitRecord[]
  tags: string[]
  sizes: Map<string, number>
  unreadableCount: number
}> {
  await initializeOutfitTags()
  const skipped = { invalidRecord: 0, missingTag: 0, missingImage: 0 }
  const result = await outfitTransaction(
    [OUTFITS_STORE, OUTFIT_IMAGES_STORE, OUTFIT_TAGS_STORE],
    'readonly',
    async (tx) => {
      const [rawRecords, rawTags, imageKeys] = await Promise.all([
        tx.objectStore(OUTFITS_STORE).getAll(),
        tx.objectStore(OUTFIT_TAGS_STORE).get('default'),
        tx.objectStore(OUTFIT_IMAGES_STORE).getAllKeys()
      ])
      const records: OutfitRecord[] = []
      let count = 0
      const tags = normalizeOutfitTagList(rawTags)
      const sizes = new Map<string, number>()
      const availableImages = new Set(imageKeys)
      for (const raw of rawRecords) {
        let record: OutfitRecord
        try {
          record = normalizeOutfitRecord(raw)
        } catch (error) {
          if (error instanceof Error && error.message.startsWith('outfit_')) {
            skipped.invalidRecord++
            continue
          }
          throw error
        }
        if (record.tags.some((tag) => !tags.includes(tag))) {
          skipped.missingTag++
          continue
        }
        if (record.image && !availableImages.has(record.id)) {
          skipped.missingImage++
          continue
        }
        count++
        if (!summaryOnly) {
          records.push(record)
          sizes.set(record.id, record.imageSize ?? 0)
        }
      }
      records.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      return { records, tags, sizes, count, unreadableCount: rawRecords.length - count }
    }
  )
  if (result.unreadableCount) {
    reportPartialFailure('outfits', 'read-collection', result.unreadableCount, skipped)
  }
  return result
}
/** 首页采用同一有效记录校验，不排序或创建列表、日期字段和图片读取闭包。 */
export async function readOutfitCount(): Promise<number> {
  return (await readOutfitRecords(true)).count
}
export async function readOutfitCollection(): Promise<{
  outfits: OutfitItem[]
  tags: string[]
  unreadableCount: number
}> {
  const { records, tags, sizes, unreadableCount } = await readOutfitRecords()
  return {
    outfits: records.map((record) => displayOutfit(record, sizes.get(record.id)!)),
    tags,
    unreadableCount
  }
}
export async function readOutfitSnapshot(): Promise<OutfitSnapshot> {
  await initializeOutfitTags()
  return outfitTransaction(
    [OUTFITS_STORE, OUTFIT_IMAGES_STORE, OUTFIT_TAGS_STORE, OUTFIT_IGNORED_CODES_STORE],
    'readonly',
    async (tx) => {
      const [raw, images, tags, ignored] = await Promise.all([
        tx.objectStore(OUTFITS_STORE).getAll(),
        tx.objectStore(OUTFIT_IMAGES_STORE).getAll(),
        tx.objectStore(OUTFIT_TAGS_STORE).get('default'),
        tx.objectStore(OUTFIT_IGNORED_CODES_STORE).getAllKeys()
      ])
      const records = raw
        .map(normalizeOutfitRecord)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      const imageMap = new Map<string, OutfitImage>(
        images.map((image: OutfitImage) => [image.id, image])
      )
      const normalizedTags = normalizeOutfitTagList(tags)
      for (const record of records) {
        const image = imageMap.get(record.id)
        if (record.image && (!image?.blob || !image.size || image.size !== image.blob.size))
          throw new Error('outfit_image_missing')
        if (record.tags.some((tag) => !normalizedTags.includes(tag)))
          throw new Error('outfit_tag_missing')
      }
      return { records, images: imageMap, tags: normalizedTags, ignoredCodes: ignored.map(String) }
    }
  )
}
export async function saveOutfit(input: SaveOutfitInput): Promise<OutfitItem> {
  const code = normalizeOutfitCode(input.code)
  if (!input.outfit?.image && !input.imageFile && !code) throw new Error('outfit_image_required')
  const prepared = input.imageFile
    ? await prepareOutfitUpload(input.imageFile, input.outfit?.id ?? createOutfitId())
    : null
  await initializeOutfitTags()
  const saved = await outfitTransaction(
    [OUTFITS_STORE, OUTFIT_IMAGES_STORE, OUTFIT_TAGS_STORE, OUTFIT_IGNORED_CODES_STORE],
    'readwrite',
    async (tx) => {
      const records = tx.objectStore(OUTFITS_STORE),
        images = tx.objectStore(OUTFIT_IMAGES_STORE)
      const previous = input.outfit
        ? ((await records.get(input.outfit.id)) as OutfitRecord | undefined)
        : undefined
      if (
        input.outfit &&
        (!previous ||
          JSON.stringify(normalizeOutfitRecord(previous)) !==
            JSON.stringify(normalizeOutfitRecord(input.outfit)))
      )
        throw new Error('outfit_record_changed')
      const id = previous?.id ?? prepared?.id ?? createOutfitId()
      const duplicate = code
        ? ((await records.index('code').get(code)) as OutfitRecord | undefined)
        : undefined
      if (duplicate && duplicate.id !== id) throw new DuplicateOutfitCodeError()
      const tags = normalizeOutfitTagList(await tx.objectStore(OUTFIT_TAGS_STORE).get('default'))
      const tag = input.tag?.trim()
      if (tag && !tags.includes(tag)) throw new Error('outfit_tag_missing')
      const record = normalizeOutfitRecord({
        ...previous,
        version: 1,
        id,
        image: prepared ? `${id}.${prepared.extension}` : (previous?.image ?? ''),
        imageSize: prepared?.size ?? previous?.imageSize,
        code,
        tags: tag ? [tag] : [],
        note: input.note?.trim() ?? '',
        sourceUrl: input.sourceUrl === undefined ? previous?.sourceUrl : input.sourceUrl,
        createdAt: previous?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString()
      })
      // 只改备注、搭配码或标签时绝不读取或重写图片二进制。
      if (
        record.image &&
        !prepared &&
        (!previous?.image || (await images.getKey(id)) === undefined)
      )
        throw new Error('outfit_image_missing')
      await records.put(record)
      if (prepared) await images.put({ ...prepared, id })
      if (code) await tx.objectStore(OUTFIT_IGNORED_CODES_STORE).delete(code)
      return { record, size: prepared?.size ?? previous?.imageSize ?? 0 }
    }
  )
  return displayOutfit(saved.record, saved.size)
}
export async function saveOutfitTags(values: string[], expected?: string[]): Promise<string[]> {
  const tags = normalizeOutfitTagList(values)
  return outfitTransaction([OUTFITS_STORE, OUTFIT_TAGS_STORE], 'readwrite', async (tx) => {
    if (
      expected &&
      JSON.stringify(await tx.objectStore(OUTFIT_TAGS_STORE).get('default')) !==
        JSON.stringify(expected)
    )
      throw new Error('outfit_tags_changed')
    const records = (await tx.objectStore(OUTFITS_STORE).getAll()) as OutfitRecord[]
    if (records.some((record) => record.tags.some((tag) => !tags.includes(tag))))
      throw new Error('outfit_tag_in_use')
    await tx.objectStore(OUTFIT_TAGS_STORE).put(tags, 'default')
    return tags
  })
}
export async function deleteOutfitTag(removedTag: string) {
  return outfitTransaction([OUTFITS_STORE, OUTFIT_TAGS_STORE], 'readwrite', async (tx) => {
    const store = tx.objectStore(OUTFITS_STORE)
    const [records, rawTags] = await Promise.all([
      store.getAll(),
      tx.objectStore(OUTFIT_TAGS_STORE).get('default')
    ])
    const tags = normalizeOutfitTagList(rawTags).filter((tag) => tag !== removedTag)
    const previousRecords = records.map(normalizeOutfitRecord)
    const updatedRecords = previousRecords
      .filter((record) => record.tags.includes(removedTag))
      .map((record) => ({ ...record, tags: [], updatedAt: new Date().toISOString() }))
    for (const record of updatedRecords) await store.put(record)
    await tx.objectStore(OUTFIT_TAGS_STORE).put(tags, 'default')
    return { tags, previousRecords, updatedRecords }
  })
}
export async function deleteOutfits(
  outfits: OutfitItem[],
  confirmed = false
): Promise<OutfitDeleteResult> {
  return outfitTransaction(
    [OUTFITS_STORE, OUTFIT_IMAGES_STORE, OUTFIT_IGNORED_CODES_STORE],
    'readwrite',
    async (tx) => {
      if (confirmed) markConfirmedDeletion(tx, 'outfits')
      const records = tx.objectStore(OUTFITS_STORE),
        deleted: OutfitItem[] = [],
        failedNames: string[] = []
      for (const item of outfits) {
        const current = (await records.get(item.id)) as OutfitRecord | undefined
        if (
          !current ||
          JSON.stringify(normalizeOutfitRecord(current)) !==
            JSON.stringify(normalizeOutfitRecord(item))
        ) {
          failedNames.push(item.code || item.name)
          continue
        }
        await records.delete(item.id)
        await tx.objectStore(OUTFIT_IMAGES_STORE).delete(item.id)
        if (current.code)
          await tx.objectStore(OUTFIT_IGNORED_CODES_STORE).put({
            code: current.code,
            deletedAt: new Date().toISOString()
          })
        deleted.push(item)
      }
      return { deleted, failedNames }
    }
  )
}
export async function deleteOutfit(item: OutfitItem, confirmed = false): Promise<void> {
  const result = await deleteOutfits([item], confirmed)
  if (result.failedNames.length) throw new Error('outfit_record_changed')
}

export const withOutfitImportLock = createSerialLock('infinity-nikki-outfit-import')
