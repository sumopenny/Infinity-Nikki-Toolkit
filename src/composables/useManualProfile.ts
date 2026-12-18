import { shallowRef } from 'vue'
import { parseProfileUid, type GameAlbumProfile, type ProfileLoader } from './useGameAlbumProfiles'
import { readLocalStorage } from '../utils/localStorage'

export const manualProfileKey = 'nikki-manual-profile-uid'

export function readManualUid() {
  // 兼容曾经手动选区保存的 UID，后续仅写入数字。
  const stored = (readLocalStorage(manualProfileKey) ?? '').replace(/^(cn|global):/, '')
  return parseProfileUid(stored) === null ? '' : stored
}

export async function loadManualProfile(load: ProfileLoader, uid: string, refresh: boolean) {
  try {
    return await load(uid, refresh)
  } catch {
    return null
  }
}

export function useManualProfile(loadProfile: ProfileLoader) {
  const uid = readManualUid()
  const profile = shallowRef<GameAlbumProfile>()
  if (uid) {
    loadManualProfile(loadProfile, uid, false).then((result) => {
      profile.value = result ?? undefined
    })
  }
  return { uid, profile }
}
