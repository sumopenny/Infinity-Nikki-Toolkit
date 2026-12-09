import { datePartsFromTimestamp, parsePhotoDate, type FilePhotoItem } from './photoGrouping'
import { formatFileSize } from './file-system/photoUrl'
import type { MeowPhoto } from './meowStarClient'

export function createMeowSnapshot(photo: MeowPhoto, blob: Blob): FilePhotoItem {
  const modified = Date.parse(photo.modifiedAt ?? photo.createdAt ?? '')
  const date = parsePhotoDate(photo.fileName) ?? datePartsFromTimestamp(modified)
  if (!date) throw new Error(`照片缺少有效时间：${photo.fileName}`)
  const file = new File([blob], photo.fileName, {
    type: blob.type,
    lastModified: Number.isFinite(modified) ? modified : date.timestamp
  })
  return {
    source: 'file',
    favorite: photo.favorite ?? false,
    note: photo.notes ?? '',
    file,
    meowStar: { mediaId: photo.id, accountUid: photo.accountUid, albumKey: photo.albumKey },
    id: `meow:real:${photo.accountUid}:${photo.id}`,
    name: photo.fileName,
    url: null,
    fileSize: file.size,
    fileSizeText: formatFileSize(file.size),
    lastModified: file.lastModified,
    ...date
  }
}
