import { createSerialLock } from '../serialLock'

/** 导入、导出和恢复共用跨标签页写锁；批次内部仍并发处理。 */
export const withPhotoWriteLock = createSerialLock('nikki-photo-write')
