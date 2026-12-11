import {
  isMobileNavStyle,
  type MobileNavStyle,
  isSurfaceStyle,
  type SurfaceStyle
} from '../types/mobileNavigation'
import { readLocalStorage, writeLocalStorage } from '../utils/localStorage'
import { computed, ref, watch, onBeforeUnmount, type Ref } from 'vue'
import { DEFAULT_LANGUAGE, messages, type Language } from '../i18n'
import {
  isThumbnailMode,
  isThumbnailSize,
  type ThumbnailMode,
  type ThumbnailSize,
  type ThumbnailRatioKind,
  type ThumbnailKind
} from '../types/thumbnail'
import { isThemeMode, type ThemeMode } from '../types/theme'
import type { StatusState } from './useOperationNotice'
const THUMBNAIL_STORAGE_KEY = 'infinity-nikki-thumbnail-mode'
const OUTFIT_THUMBNAIL_STORAGE_KEY = 'infinity-nikki-outfit-thumbnail-mode'
const HOME_THUMBNAIL_STORAGE_KEY = 'infinity-nikki-home-thumbnail-mode'
const SURFACE_STYLE_KEY = 'infinity-nikki-surface-style'
const MOBILE_NAV_STYLE_KEY = 'infinity-nikki-mobile-nav-style'
const THEME_STORAGE_KEY = 'infinity-nikki-theme-mode'
const LANGUAGE_STORAGE_KEY = 'infinity-nikki-language'
const HOME_WATER_EFFECT_KEY = 'infinity-nikki-home-water-effect'
const AUTO_PARSE_ACTIONS_STORAGE_KEY = 'infinity-nikki-auto-parse-actions'

function isLanguage(value: string | null): value is Language {
  return value === 'zh' || value === 'en'
}

interface AppPreferencesOptions {
  compactLayout: Readonly<Ref<boolean>>
  canPersist: () => boolean
  onStatus: (status: StatusState) => void
}
/** 管理显示偏好及其持久化；比例独立于大小，两端分别记忆大小。 */
export function useAppPreferences({ compactLayout, canPersist, onStatus }: AppPreferencesOptions) {
  const storedThumbnailMode = readLocalStorage(THUMBNAIL_STORAGE_KEY)
  const storedOutfitThumbnailMode = readLocalStorage(OUTFIT_THUMBNAIL_STORAGE_KEY)
  const storedHomeThumbnailMode = readLocalStorage(HOME_THUMBNAIL_STORAGE_KEY)
  const storedSurface = readLocalStorage(SURFACE_STYLE_KEY)
  const surfaceStyle = ref<SurfaceStyle>(isSurfaceStyle(storedSurface) ? storedSurface : 'frosted')
  watch(
    surfaceStyle,
    (value) => {
      document.documentElement.dataset.surfaceStyle = value
      if (canPersist()) writeLocalStorage(SURFACE_STYLE_KEY, value)
    },
    { immediate: true }
  )
  const storedNavStyle = readLocalStorage(MOBILE_NAV_STYLE_KEY)
  const mobileNavStyle = ref<MobileNavStyle>(
    isMobileNavStyle(storedNavStyle) ? storedNavStyle : 'docked'
  )
  watch(
    mobileNavStyle,
    (value) => {
      document.documentElement.dataset.mobileNavStyle = value
      if (canPersist()) writeLocalStorage(MOBILE_NAV_STYLE_KEY, value)
    },
    { immediate: true }
  )
  const storedThemeMode = readLocalStorage(THEME_STORAGE_KEY)
  const storedLanguage = readLocalStorage(LANGUAGE_STORAGE_KEY)
  const storedAutoParseActions = readLocalStorage(AUTO_PARSE_ACTIONS_STORAGE_KEY)

  const language = ref<Language>(isLanguage(storedLanguage) ? storedLanguage : DEFAULT_LANGUAGE)
  const locale = computed(() => messages[language.value])
  const autoParseActionsEnabled = ref(storedAutoParseActions === 'true')
  function homeDisplayPreference(key: string) {
    const enabled = ref(readLocalStorage(key) !== 'false')
    watch(enabled, value => {
      if (canPersist()) writeLocalStorage(key, String(value))
    })
    return enabled
  }
  const homeWaterEffectEnabled = homeDisplayPreference(HOME_WATER_EFFECT_KEY)
  const showHomeBottomPanels = homeDisplayPreference('infinity-nikki-home-bottom-panels')
  function waterPreference(key: string, fallback: number, maximum: number) {
    const stored = readLocalStorage(key)
    const parsed = stored?.trim() ? Number(stored) : NaN
    const value = ref(
      Number.isFinite(parsed) ? Math.max(0, Math.min(maximum, Math.round(parsed))) : fallback
    )
    watch(value, (next) => {
      if (canPersist()) writeLocalStorage(key, String(next))
    })
    return value
  }
  const homeWaterStrength = waterPreference('infinity-nikki-home-water-strength', 100, 200)
  const homeWaterDecay = waterPreference('infinity-nikki-home-water-decay', 50, 100)
  let themeSwitchFrame: number | undefined
  const thumbnailMode = ref<ThumbnailMode>(
    isThumbnailMode(storedThumbnailMode) ? storedThumbnailMode : 'default'
  )
  const outfitThumbnailMode = ref<ThumbnailMode>(
    isThumbnailMode(storedOutfitThumbnailMode) ? storedOutfitThumbnailMode : 'portrait-standard'
  )
  const homeThumbnailMode = ref<ThumbnailMode>(
    isThumbnailMode(storedHomeThumbnailMode) ? storedHomeThumbnailMode : 'wide'
  )
  const legacyModes = {
    photo: storedThumbnailMode,
    outfit: storedOutfitThumbnailMode,
    home: storedHomeThumbnailMode
  }
  const modeStates = { photo: thumbnailMode, outfit: outfitThumbnailMode, home: homeThumbnailMode }
  const modeKeys = {
    photo: THUMBNAIL_STORAGE_KEY,
    outfit: OUTFIT_THUMBNAIL_STORAGE_KEY,
    home: HOME_THUMBNAIL_STORAGE_KEY
  }

  function sizeKey(kind: ThumbnailKind, compact: boolean) {
    return `infinity-nikki-${kind}-thumbnail-size-${compact ? 'mobile' : 'desktop'}`
  }

  // 旧 half 只影响桌面大小；优先保留已保存的新设置，迁移后比例统一为 1:1。
  function readSizes(compact: boolean): Record<ThumbnailKind, ThumbnailSize> {
    return Object.fromEntries(
      (['photo', 'outfit', 'home', 'camera'] as const).map((kind) => {
        const stored = readLocalStorage(sizeKey(kind, compact))
        const size = isThumbnailSize(stored)
          ? stored
          : !compact && kind !== 'camera' && legacyModes[kind] === 'half'
            ? 'small'
            : 'medium'
        return [kind, size]
      })
    ) as Record<ThumbnailKind, ThumbnailSize>
  }
  const desktopSizes = ref(readSizes(false))
  const mobileSizes = ref(readSizes(true))
  for (const kind of ['photo', 'outfit', 'home'] as const) {
    if (legacyModes[kind] !== 'half') continue
    modeStates[kind].value = 'default'
    if (canPersist()) {
      writeLocalStorage(sizeKey(kind, false), desktopSizes.value[kind])
      writeLocalStorage(modeKeys[kind], 'default')
    }
  }
  const thumbnailSizes = computed(() =>
    compactLayout.value ? mobileSizes.value : desktopSizes.value
  )

  function saveThumbnailSize(kind: ThumbnailKind, size: ThumbnailSize) {
    if (!isThumbnailSize(size)) return
    const compact = compactLayout.value
    const sizes = compact ? mobileSizes : desktopSizes
    sizes.value[kind] = size
    if (canPersist()) writeLocalStorage(sizeKey(kind, compact), size)
  }
  const themeMode = ref<ThemeMode>(isThemeMode(storedThemeMode) ? storedThemeMode : 'system')
  const systemTheme = window.matchMedia?.('(prefers-color-scheme: dark)')
  const systemDark = ref(systemTheme?.matches ?? false)
  const resolvedTheme = computed(() =>
    themeMode.value === 'system' ? (systemDark.value ? 'dark' : 'light') : themeMode.value
  )
  function updateSystemTheme(event: MediaQueryListEvent) {
    systemDark.value = event.matches
  }
  systemTheme?.addEventListener?.('change', updateSystemTheme)

  watch(
    language,
    (value) => {
      document.documentElement.lang = value === 'zh' ? 'zh-CN' : 'en'
      if (canPersist()) writeLocalStorage(LANGUAGE_STORAGE_KEY, value)
    },
    { immediate: true }
  )
  watch(
    resolvedTheme,
    (value) => {
      const root = document.documentElement
      const isThemeChange = Boolean(root.dataset.theme && root.dataset.theme !== value)

      if (themeSwitchFrame !== undefined) window.cancelAnimationFrame(themeSwitchFrame)
      if (isThemeChange) root.classList.add('is-theme-switching')
      root.dataset.theme = value

      if (isThemeChange) {
        themeSwitchFrame = window.requestAnimationFrame(() => {
          themeSwitchFrame = window.requestAnimationFrame(() => {
            root.classList.remove('is-theme-switching')
            themeSwitchFrame = undefined
          })
        })
      }
    },
    { immediate: true }
  )
  watch(autoParseActionsEnabled, (value) => {
    if (canPersist()) writeLocalStorage(AUTO_PARSE_ACTIONS_STORAGE_KEY, String(value))
  })

  /** 语言只有一个切换入口；lang 和持久化由上面的监听统一同步。 */
  function toggleLanguage() {
    language.value = language.value === 'zh' ? 'en' : 'zh'
    onStatus({ type: 'custom', message: locale.value.app.languageUpdated, tone: 'success' })
  }

  /** 应用指定主题偏好；省略参数时切换当前实际显示的亮暗主题。 */
  function toggleTheme(mode?: ThemeMode) {
    if (mode !== undefined && !isThemeMode(mode)) return
    themeMode.value = mode ?? (resolvedTheme.value === 'light' ? 'dark' : 'light')
    if (canPersist()) writeLocalStorage(THEME_STORAGE_KEY, themeMode.value)
    onStatus({
      type: 'custom',
      message: locale.value.app.themeUpdated[themeMode.value],
      tone: 'success'
    })
  }

  function setSurfaceStyle(style: SurfaceStyle) {
    if (isSurfaceStyle(style)) surfaceStyle.value = style
  }

  function setMobileNavStyle(style: MobileNavStyle) {
    if (isMobileNavStyle(style)) mobileNavStyle.value = style
  }

  function saveThumbnailMode(kind: ThumbnailRatioKind, mode: ThumbnailMode) {
    if (!isThumbnailMode(mode)) return
    modeStates[kind].value = mode
    if (canPersist()) writeLocalStorage(modeKeys[kind], mode)
  }
  onBeforeUnmount(() => {
    systemTheme?.removeEventListener?.('change', updateSystemTheme)
    if (themeSwitchFrame !== undefined) window.cancelAnimationFrame(themeSwitchFrame)
    document.documentElement.classList.remove('is-theme-switching')
  })
  return {
    surfaceStyle,
    setSurfaceStyle,
    mobileNavStyle,
    setMobileNavStyle,
    language,
    locale,
    themeMode,
    autoParseActionsEnabled,
    homeWaterEffectEnabled,
    showHomeBottomPanels,
    homeWaterStrength,
    homeWaterDecay,
    thumbnailMode,
    outfitThumbnailMode,
    homeThumbnailMode,
    thumbnailSizes,
    saveThumbnailSize,
    toggleLanguage,
    toggleTheme,
    saveThumbnailMode
  }
}
