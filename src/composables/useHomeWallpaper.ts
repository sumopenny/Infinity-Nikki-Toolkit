import { reportError, trackDiagnostic } from '../utils/errorReporting/errorReporter'
import { computed, onMounted, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import { defaultWallpaperId, homeWallpapers, wallpaperUrl } from '../data/homeWallpapers'
import { MAX_CUSTOM_WALLPAPERS } from '../data/homeWallpaperLimits'
import {
  readCustomWallpaper,
  writeCustomWallpaper,
  listCustomWallpapers,
  removeCustomWallpaper,
  WallpaperLimitError,
  type CustomWallpaper
} from '../utils/homeWallpaperStorage'
import { readLocalStorage, writeLocalStorage } from '../utils/localStorage'
import { MAX_IMAGE_BYTES, snapshotImageFile, convertWallpaperImages } from '../utils/image'
import { inspectImageHeader } from '../utils/storedImage'
import { useLatestRequest } from './useLatestRequest'

const key = 'infinity-nikki-home-wallpaper'
const defaultLightness = 100
const formats = new Set(['jpg', 'jpeg', 'png', 'webp', 'avif'])
type WallpaperId = string | null
type Failure = 'load' | 'upload' | 'storage' | 'limit'
export const wallpaperIntervals = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const
type Settings = {
  wallpaperId: WallpaperId
  textLightness: number
  backgroundBlur: number
  rotationIds: string[]
  interval: number
}

function normalizeLightness(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(100, Math.round(value)))
    : defaultLightness
}

function normalizeBlur(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(20, Math.round(value)))
    : 0
}

function readSettings(): Settings {
  const defaults = {
    wallpaperId: defaultWallpaperId(),
    textLightness: defaultLightness,
    backgroundBlur: 0,
    rotationIds: [] as string[],
    interval: 3
  }
  try {
    const stored = readLocalStorage(key)
    if (!stored) return defaults
    const value = JSON.parse(stored)
    if (!value || typeof value !== 'object') return defaults
    return {
      wallpaperId:
        (typeof value.wallpaperId === 'string' && /^custom(?:-[\w-]+)?$/.test(value.wallpaperId)) ||
        homeWallpapers.some((item) => item.id === value.wallpaperId)
          ? value.wallpaperId
          : defaults.wallpaperId,
      textLightness: normalizeLightness(value.textLightness),
      backgroundBlur: normalizeBlur(value.backgroundBlur),
      rotationIds: Array.isArray(value.rotationIds)
        ? ([
            ...new Set(
              value.rotationIds.filter(
                (id: unknown): id is string =>
                  typeof id === 'string' &&
                  (/^custom(?:-[\w-]+)?$/.test(id) || homeWallpapers.some((item) => item.id === id))
              )
            )
          ] as string[])
        : [],
      interval: wallpaperIntervals.includes(value.interval) ? value.interval : defaults.interval
    }
  } catch {
    return defaults
  }
}

/** 加载成功才交给 CSS；取消或超时会释放临时图片及监听。 */
export function preloadWallpaper(url: string, signal: AbortSignal): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    if (/^https?:\/\//.test(url)) image.crossOrigin = 'anonymous'
    const finish = (error?: Error) => {
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      image.onload = image.onerror = null
      if (error) {
        image.removeAttribute('src')
        reject(error)
      } else resolve(image)
    }
    const abort = () => finish(new DOMException('Aborted', 'AbortError'))
    const timer = setTimeout(() => finish(new Error('Wallpaper load timed out')), 15000)
    image.onload = () =>
      image.naturalWidth && image.naturalHeight
        ? finish()
        : finish(new Error('Invalid wallpaper dimensions'))
    const load = () => {
      try {
        image.src = url
      } catch (error) {
        finish(error instanceof Error ? error : new Error(String(error)))
      }
    }
    image.onerror = () => {
      // 不支持 CORS 的图片仍可用作普通背景；水波纹理失败时自行回退。
      if (image.crossOrigin === 'anonymous') {
        image.crossOrigin = null
        load()
      } else finish(new Error('Wallpaper load failed'))
    }
    if (signal.aborted) abort()
    else {
      signal.addEventListener('abort', abort, { once: true })
      load()
    }
  })
}

export function useHomeWallpaper(
  notify: (failure: Failure) => void,
  paused: Ref<boolean> = ref(false)
) {
  const settings = readSettings()
  const selected = ref<WallpaperId>(null)
  const lightness = ref(settings.textLightness)
  const blur = ref(settings.backgroundBlur)
  const loadedImage = shallowRef<HTMLImageElement | null>(null)
  const source = computed(() => loadedImage.value?.src ?? '')
  const customPhotos = shallowRef<{ id: string; name: string; url: string }[]>([])
  const pending = ref<WallpaperId>(null)
  const uploading = ref(false)
  const rotationIds = ref(settings.rotationIds)
  const rotating = ref(settings.rotationIds.length >= 2)
  const interval = ref(settings.interval)
  const hidden = ref(document.hidden)
  const request = useLatestRequest()
  let manualId = settings.wallpaperId
  let disposed = false
  let libraryRead: Promise<CustomWallpaper[]> | undefined
  const retiringSources = new Set<string>()

  function releaseSource(url: string) {
    if (retiringSources.delete(url)) URL.revokeObjectURL(url)
  }

  function replaceSource(image: HTMLImageElement | null) {
    const old = source.value
    loadedImage.value = image
    if (old !== source.value && old.startsWith('blob:')) retiringSources.add(old)
  }

  function persist() {
    if (!disposed)
      writeLocalStorage(
        key,
        JSON.stringify({
          wallpaperId: manualId,
          textLightness: lightness.value,
          backgroundBlur: blur.value,
          rotationIds: rotationIds.value,
          interval: interval.value
        })
      )
  }

  /** 所有切换共用预加载与回退；自动切换不覆盖固定壁纸。 */
  async function applySelection(
    ids: WallpaperId[],
    automatic = false,
    saved?: { id: string; blob: Blob }
  ) {
    if (disposed) return false
    if (ids[0] === selected.value && source.value && !pending.value) {
      if (!automatic) {
        manualId = selected.value
        persist()
      }
      return true
    }
    const task = request.begin()
    try {
      for (const [index, id] of ids.entries()) {
        pending.value = id
        let candidate = ''
        try {
          const preset = homeWallpapers.find((item) => item.id === id)
          let url = preset ? wallpaperUrl(preset) : ''
          if (id?.startsWith('custom')) {
            const blob = saved?.id === id ? saved.blob : await readCustomWallpaper(id)
            if (!task.isCurrent()) return false
            if (!blob) throw new Error('Wallpaper unavailable')
            const checked =
              saved?.id === id ? { blob, extension: 'webp' } : await inspectImageHeader(blob)
            if (!task.isCurrent()) return false
            if (!formats.has(checked.extension)) throw new Error('Unsupported wallpaper')
            candidate = URL.createObjectURL(checked.blob)
            url = candidate
          }
          if (id !== null && !url) throw new Error('Wallpaper unavailable')
          const image = url ? await preloadWallpaper(url, task.signal) : null
          if (!task.isCurrent() || (automatic && (paused.value || hidden.value || !rotating.value)))
            return false
          replaceSource(image)
          selected.value = id
          candidate = ''
          if (!automatic) {
            manualId = id
            persist()
          }
          return true
        } catch (error) {
          if (!task.isCurrent()) return false
          if (automatic && (paused.value || hidden.value || !rotating.value)) return false
          if (index === ids.length - 1) {
            reportError(error, { module: 'home-wallpaper', action: 'load' })
            notify('load')
            // 全部失败时停止轮换，保留当前画面；重新勾选照片可重试。
            if (automatic) {
              rotating.value = false
              persist()
            }
          } else {
            if (id?.startsWith('custom'))
              reportError(error, { module: 'home-wallpaper', action: 'load-custom' })
            trackDiagnostic('home-wallpaper', 'fallback')
          }
        } finally {
          if (candidate) URL.revokeObjectURL(candidate)
        }
      }
      return false
    } finally {
      if (task.isCurrent()) pending.value = null
    }
  }

  async function select(id: WallpaperId) {
    if (disposed || uploading.value) return false
    return applySelection([id])
  }

  /** 记录 ID 在添加后不变；刷新列表时复用已有缩略图 URL，只释放已移除的照片。 */
  function updatePhotos(entries: CustomWallpaper[]) {
    if (disposed) return
    const previous = new Map(customPhotos.value.map((photo) => [photo.id, photo]))
    const created: string[] = []
    try {
      const photos = entries.map((entry) => {
        const old = previous.get(entry.id)
        if (old) return old
        const url = URL.createObjectURL(entry.thumbnail)
        created.push(url)
        return { id: entry.id, name: entry.name, url }
      })
      const ids = new Set(entries.map((entry) => entry.id))
      customPhotos.value.forEach((photo) => {
        if (!ids.has(photo.id)) URL.revokeObjectURL(photo.url)
      })
      customPhotos.value = photos
      const available = new Set([...ids, ...homeWallpapers.map((item) => item.id)])
      const rotation = rotationIds.value.filter((id) => available.has(id))
      if (rotation.length !== rotationIds.value.length) {
        rotationIds.value = rotation
        if (rotation.length < 2) rotating.value = false
        persist()
      }
    } catch (error) {
      created.forEach((url) => URL.revokeObjectURL(url))
      throw error
    }
  }

  // 仅合并进行中的读取；再次打开抽屉能读到其他标签页的添加和删除。
  function loadLibrary(): Promise<CustomWallpaper[]> {
    libraryRead ??= listCustomWallpapers()
      .then((entries) => {
        updatePhotos(entries)
        return entries
      })
      .finally(() => {
        libraryRead = undefined
      })
    return libraryRead
  }

  async function prepareCustom() {
    if (disposed || uploading.value) return
    try {
      await loadLibrary()
      // 别的标签页移除轮换照片后，恢复固定壁纸；不打断此时新发起的选择或上传。
      if (
        !disposed &&
        !uploading.value &&
        !pending.value &&
        !rotating.value &&
        selected.value !== manualId
      )
        await restoreManual()
    } catch (error) {
      if (!disposed) {
        reportError(error, { module: 'home-wallpaper', action: 'load-custom' })
        notify('load')
      }
    }
  }

  function restoreManual() {
    return applySelection([...new Set([manualId, defaultWallpaperId()])])
  }

  /** 顺序处理多图，限制解码峰值；一张失败不丢弃同批次已保存的照片。 */
  async function upload(files: Iterable<File>) {
    if (disposed || uploading.value) return
    uploading.value = true
    request.invalidate()
    pending.value = null
    const failures = new Set<Failure>()
    let lastSaved: { id: string; blob: Blob } | undefined
    try {
      // 批次开始读取实际数量；仅成功保存占用名额，事务仍负责跨标签页兜底。
      let entries = await loadLibrary()
      for (const file of files) {
        if (disposed) break
        if (entries.length >= MAX_CUSTOM_WALLPAPERS) {
          failures.add('limit')
          break
        }
        let saving = false
        try {
          if (!file.size || file.size > MAX_IMAGE_BYTES) throw new Error('Invalid size')
          const checked = await inspectImageHeader(await snapshotImageFile(file))
          if (!formats.has(checked.extension)) throw new Error('Unsupported wallpaper format')
          const normalized = new File([checked.blob], 'wallpaper.' + checked.extension, {
            type: checked.blob.type
          })
          const { blob, thumbnail } = await convertWallpaperImages(normalized)
          if (disposed) break
          const id = 'custom-' + crypto.randomUUID()
          saving = true
          entries = await writeCustomWallpaper(blob, { id, name: file.name, thumbnail })
          lastSaved = { id, blob }
          updatePhotos(entries)
        } catch (error) {
          if (error instanceof WallpaperLimitError) {
            failures.add('limit')
            // 刷新失败不跳过本批次已成功保存的照片，也不丢失满额提示。
            try {
              await loadLibrary()
            } catch (refreshError) {
              failures.add('load')
              if (!disposed)
                reportError(refreshError, { module: 'home-wallpaper', action: 'load-custom' })
            }
            break
          }
          failures.add(saving ? 'storage' : 'upload')
          if (saving) reportError(error, { module: 'home-wallpaper', action: 'save' })
        }
      }
      if (lastSaved && !disposed) await applySelection([lastSaved.id], false, lastSaved)
      if (!disposed) failures.forEach((failure) => notify(failure))
    } catch (error) {
      if (!disposed) {
        reportError(error, { module: 'home-wallpaper', action: 'load-custom' })
        notify('load')
      }
    } finally {
      uploading.value = false
    }
  }

  async function remove(id: string) {
    if (disposed || uploading.value) return
    uploading.value = true
    request.invalidate()
    pending.value = null
    try {
      // 列表读取失败不阻止删除：写入事务会读取实际记录。
      await libraryRead?.catch(() => undefined)
      if (disposed) return
      const entries = await removeCustomWallpaper(id)
      if (disposed) return
      updatePhotos(entries)
      if (manualId === id) manualId = defaultWallpaperId()
      persist()
      if (selected.value === id) {
        // 删除已提交，不能继续持有已删除图片；即使默认图失败也清理旧资源。
        replaceSource(null)
        selected.value = null
      }
      if (selected.value === null || (!rotating.value && selected.value !== manualId))
        await restoreManual()
    } catch (error) {
      if (!disposed) {
        reportError(error, { module: 'home-wallpaper', action: 'remove' })
        notify('storage')
      }
    } finally {
      uploading.value = false
    }
  }

  async function toggleRotation(id: string) {
    if (uploading.value || disposed) return
    rotationIds.value = rotationIds.value.includes(id)
      ? rotationIds.value.filter((value) => value !== id)
      : [...rotationIds.value, id]
    rotating.value = rotationIds.value.length >= 2
    persist()
    if (!rotating.value && selected.value !== manualId) await restoreManual()
  }
  function setIntervalSeconds(value: number) {
    if (wallpaperIntervals.some((seconds) => seconds === value)) interval.value = value
    persist()
  }
  function setLightness(value: number) {
    lightness.value = normalizeLightness(value)
  }
  function setBlur(value: number) {
    blur.value = normalizeBlur(value)
  }
  async function reset() {
    if (uploading.value) return
    rotating.value = false
    rotationIds.value = []
    persist()
    if (await applySelection([defaultWallpaperId()])) {
      lightness.value = defaultLightness
      blur.value = 0
      persist()
    }
  }

  // 唯一计时器：加载完成后才重新计时，暂停、改间隔和卸载自动清理。
  watch(
    [rotating, rotationIds, interval, paused, hidden, uploading, pending, selected],
    (_, __, onCleanup) => {
      if (
        !rotating.value ||
        rotationIds.value.length < 2 ||
        paused.value ||
        hidden.value ||
        uploading.value ||
        pending.value
      )
        return
      const timer = setTimeout(() => {
        const ids = rotationIds.value
        const start = (ids.indexOf(selected.value ?? '') + 1) % ids.length
        void applySelection(
          [...ids.slice(start), ...ids.slice(0, start)].filter((id) => id !== selected.value),
          true
        )
      }, interval.value * 1000)
      onCleanup(() => clearTimeout(timer))
    },
    { immediate: true }
  )
  const visibilityChanged = () => {
    hidden.value = document.hidden
  }
  onMounted(() => {
    document.addEventListener('visibilitychange', visibilityChanged)
    if (manualId !== null) void restoreManual()
  })
  onScopeDispose(() => {
    disposed = true
    document.removeEventListener('visibilitychange', visibilityChanged)
    if (source.value.startsWith('blob:')) URL.revokeObjectURL(source.value)
    retiringSources.forEach(releaseSource)
    loadedImage.value = null
    customPhotos.value.forEach((photo) => URL.revokeObjectURL(photo.url))
  })
  const style = computed(() => ({
    '--home-wallpaper': source.value ? 'url(' + JSON.stringify(source.value) + ')' : 'none',
    '--home-text-lightness': lightness.value + '%',
    '--home-background-blur': blur.value + 'px'
  }))
  return {
    selected,
    lightness,
    blur,
    source,
    loadedImage,
    releaseSource,
    customPhotos,
    pending,
    uploading,
    rotationIds,
    rotating,
    interval,
    style,
    select,
    upload,
    remove,
    prepareCustom,
    toggleRotation,
    setIntervalSeconds,
    setLightness,
    setBlur,
    persist,
    reset
  }
}
