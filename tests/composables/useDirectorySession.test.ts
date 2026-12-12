import { useOperationNotice } from '../../src/composables/useOperationNotice'
// @vitest-environment jsdom
import { computed, ref, shallowRef } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  useDirectorySession,
  type DirectoryState,
  type GameAlbumBinding
} from '../../src/composables/useDirectorySession'
import type { ActiveOperation } from '../../src/composables/useOperationNotice'
import { DirectoryAccessError } from '../../src/utils/file-system/directoryErrors'
import { messages } from '../../src/i18n'
import { gameAlbumMessages } from '../../src/i18n/messages/gameAlbum'
import {
  getSavedAlbumDirectoryHandle,
  pickAlbumDirectory,
  readAlbumDirectory
} from '../../src/utils/file-system/albumFileSystem'
import {
  getSavedGameAlbumUid,
  getSavedX6GameDirectoryHandle
} from '../../src/utils/file-system/directoryStorage'

vi.mock('../../src/utils/file-system/albumFileSystem', () => ({
  getSavedAlbumDirectoryHandle: vi.fn(),
  readAlbumDirectory: vi.fn(),
  pickAlbumDirectory: vi.fn()
}))
vi.mock('../../src/utils/file-system/directoryStorage', () => ({
  getSavedGameAlbumUid: vi.fn(),
  getSavedX6GameDirectoryHandle: vi.fn()
}))

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers()
  localStorage.clear()
  vi.mocked(getSavedX6GameDirectoryHandle).mockResolvedValue(null)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function setup(language: 'zh' | 'en' = 'zh') {
  const activeOperation = ref<ActiveOperation | null>(null)
  const busy = computed(() => activeOperation.value !== null)
  const locale = computed(() => messages[language])
  const notice = useOperationNotice(locale)
  const publishStatus = vi.fn<typeof notice.publishStatus>()
  const replaceAlbum = vi.fn(async () => {})
  const session = useDirectorySession({
    language: ref(language),
    activeOperation,
    isAnyFileOperationBusy: busy,
    publishStatus,
    locale,
    updateLoadingNotice: notice.updateLoadingNotice,
    directoryState: ref<DirectoryState>({ type: 'none' }),
    gameAlbum: shallowRef<GameAlbumBinding | null>(null),
    authorizedGameDirectory: shallowRef<FileSystemDirectoryHandle | null>(null),
    replaceAlbum,
    createErrorStatus: notice.createErrorStatus
  })
  return { session, busy, publishStatus, replaceAlbum, notice }
}

it.each(['cancelled', 'read-failed', 'success'] as const)(
  'closes only the standalone album loading notice after %s',
  async (result) => {
    const { session, busy, notice, replaceAlbum, publishStatus } = setup()
    publishStatus.mockImplementation(notice.publishStatus)
    notice.updateLoadingNotice('other', 'Other task')
    if (result === 'success') {
      vi.mocked(pickAlbumDirectory).mockResolvedValue({
        directoryName: 'album',
        directoryHandle: {} as FileSystemDirectoryHandle,
        photos: []
      })
    } else {
      vi.mocked(pickAlbumDirectory).mockRejectedValue(new DirectoryAccessError(result, result))
    }
    const opening = session.chooseDirectory()
    expect(notice.notices.value.at(-1)?.message).toBe(messages.zh.app.readingStatus)
    await opening
    expect(busy.value).toBe(false)
    expect(notice.notices.value.filter((item) => item.loading).map((item) => item.source)).toEqual([
      'other'
    ])
    expect(replaceAlbum).toHaveBeenCalledTimes(result === 'success' ? 1 : 0)
    if (result === 'read-failed') expect(notice.notices.value.at(-1)?.tone).toBe('error')
    if (result === 'cancelled') expect(notice.notices.value).toHaveLength(1)
  }
)

it.each(['zh', 'en'] as const)(
  'guides a timed-out standalone album to reselection in %s and ignores late results',
  async (language) => {
    let finish!: (state: PermissionState) => void
    const requestPermission = vi.fn()
    const handle = {
      name: 'album',
      queryPermission: () =>
        new Promise<PermissionState>((resolve) => {
          finish = resolve
        }),
      requestPermission
    } as unknown as FileSystemDirectoryHandle
    vi.mocked(getSavedAlbumDirectoryHandle).mockResolvedValue(handle)
    const { session, busy, publishStatus, replaceAlbum } = setup(language)
    const restoring = session.restoreSavedDirectory()
    await vi.advanceTimersByTimeAsync(2999)
    expect(busy.value).toBe(true)
    expect(publishStatus).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    await restoring
    expect(busy.value).toBe(false)
    expect(publishStatus).toHaveBeenLastCalledWith({
      type: 'custom',
      message: gameAlbumMessages[language].restoreTimeout,
      tone: 'info'
    })
    expect(session.canRestoreDirectory.value).toBe(false)
    await session.restoreDirectoryAccess()
    expect(requestPermission).not.toHaveBeenCalled()
    finish('granted')
    await Promise.resolve()
    expect(readAlbumDirectory).not.toHaveBeenCalled()
    expect(replaceAlbum).not.toHaveBeenCalled()
  }
)

it('preserves the timeout distinction for the shared X6Game permission promise', async () => {
  const root = {
    name: 'X6Game',
    queryPermission: () => new Promise(() => {})
  } as unknown as FileSystemDirectoryHandle
  vi.mocked(getSavedX6GameDirectoryHandle).mockResolvedValue(root)
  vi.mocked(getSavedGameAlbumUid).mockResolvedValue('123')
  vi.mocked(getSavedAlbumDirectoryHandle).mockResolvedValue({
    name: 'album'
  } as FileSystemDirectoryHandle)
  const { session, busy, publishStatus } = setup()
  const restoring = session.restoreSavedDirectory()
  await vi.advanceTimersByTimeAsync(3000)
  await restoring
  expect(busy.value).toBe(false)
  expect(session.canRestoreDirectory.value).toBe(false)
  expect(publishStatus).toHaveBeenCalledTimes(1)
  expect(publishStatus).toHaveBeenCalledWith({
    type: 'custom',
    message: gameAlbumMessages.zh.restoreTimeout,
    tone: 'info'
  })
})

it.each(['prompt', 'denied'] as const)(
  'keeps normal %s permissions on the manual restore path',
  async (state) => {
    vi.mocked(getSavedAlbumDirectoryHandle).mockResolvedValue({
      name: 'album',
      queryPermission: async () => state
    } as FileSystemDirectoryHandle)
    const { session, busy, publishStatus } = setup()
    await session.restoreSavedDirectory()
    expect(busy.value).toBe(false)
    expect(session.canRestoreDirectory.value).toBe(true)
    expect(publishStatus).toHaveBeenCalledTimes(1)
    expect(publishStatus).toHaveBeenCalledWith({
      type: 'custom',
      message: gameAlbumMessages.zh.restoreHint,
      tone: 'info'
    })
    expect(vi.getTimerCount()).toBe(0)
  }
)

it('releases loading if saved directory storage never responds', async () => {
  vi.mocked(getSavedX6GameDirectoryHandle).mockReturnValue(new Promise(() => {}))
  const { session, busy, publishStatus } = setup()
  const restoring = session.restoreSavedDirectory()
  await vi.advanceTimersByTimeAsync(10000)
  await restoring
  expect(busy.value).toBe(false)
  expect(publishStatus).toHaveBeenCalledWith({
    type: 'custom',
    message: messages.zh.fileSystem.directoryTimeout,
    tone: 'info'
  })
})

it.each(['wrong', 'cancel'] as const)(
  'releases loading after %s folder selection',
  async (kind) => {
    const picker = vi.fn(async () => {
      if (kind === 'cancel') throw new DOMException('cancelled', 'AbortError')
      return { name: 'Wrong', queryPermission: async () => 'granted' }
    })
    vi.stubGlobal('window', { showDirectoryPicker: picker })
    vi.stubGlobal('navigator', { userAgent: 'Chrome', platform: 'Win32', maxTouchPoints: 0 })
    const { session, busy, replaceAlbum, publishStatus } = setup()
    await session.chooseGameDirectory()
    expect(busy.value).toBe(false)
    expect(replaceAlbum).not.toHaveBeenCalled()
    expect(publishStatus).toHaveBeenCalledOnce()
  }
)

it('can select a fresh game directory after startup permission timed out', async () => {
  vi.mocked(getSavedX6GameDirectoryHandle).mockResolvedValue({
    name: 'X6Game',
    queryPermission: () => new Promise(() => {})
  } as unknown as FileSystemDirectoryHandle)
  const album = { name: 'NikkiPhotos_HighQuality' } as FileSystemDirectoryHandle
  const fresh = {
    name: 'X6Game',
    queryPermission: async () => 'granted',
    getDirectoryHandle: async () => ({
      getDirectoryHandle: async () => ({
        async *entries() {
          yield ['123', { kind: 'directory', getDirectoryHandle: async () => album }]
        }
      })
    })
  }
  vi.stubGlobal('window', { showDirectoryPicker: vi.fn(async () => fresh) })
  vi.stubGlobal('navigator', { userAgent: 'Chrome', platform: 'Win32', maxTouchPoints: 0 })
  const { session, busy, replaceAlbum } = setup()
  const restoring = session.restoreSavedDirectory()
  await vi.advanceTimersByTimeAsync(3000)
  await restoring
  expect(busy.value).toBe(false)
  await session.chooseGameDirectory()
  expect(replaceAlbum).toHaveBeenCalledOnce()
  expect(busy.value).toBe(false)
})

it('still opens an independent album when an unrelated game permission query times out', async () => {
  vi.mocked(getSavedX6GameDirectoryHandle).mockResolvedValue({
    name: 'X6Game',
    queryPermission: () => new Promise(() => {})
  } as unknown as FileSystemDirectoryHandle)
  vi.mocked(getSavedAlbumDirectoryHandle).mockResolvedValue({
    name: 'independent',
    queryPermission: async () => 'granted'
  } as unknown as FileSystemDirectoryHandle)
  const { session, busy, replaceAlbum } = setup()
  const restoring = session.restoreSavedDirectory()
  await vi.advanceTimersByTimeAsync(3000)
  await restoring
  expect(replaceAlbum).toHaveBeenCalledOnce()
  expect(busy.value).toBe(false)
})
