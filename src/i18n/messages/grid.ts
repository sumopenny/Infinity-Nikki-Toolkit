// 网格内容文案：照片卡片、空状态、备注、日期分组和图片操作相关文字。
import type { LocaleMessages } from '../types'

export const gridZh: LocaleMessages['grid'] = {
  emptyTitle: '打开你的暖暖相册',
  emptyDescription: '选择高画质相册文件夹后，照片会按拍摄日期自动整理。',
  gameDirectoryTitle: '授权游戏目录',
  recommended: '推荐',
  gameDirectoryHint: '自动找到游戏内的大喵相册，即NikkiPhotos_HighQuality。',
  separateDirectoryHint: '打开你单独存放照片的文件夹',
  compatibleDirectoryHint: '在无法访问游戏目录时使用',
  meowStarTitle: '喵星图相册（需下载软件）',
  meowStarHint: '通过喵星图连接游戏相册，在暖立方浏览和管理照片。',
  meowStarSetup: '先在喵星图的暖立方插件中启动连接服务。',
  meowStarConnect: '连接喵星图',
  albumOpeningHelp: '相册打开帮助',
  emptyFavoritesTitle: '收藏夹还是空的',
  emptyFavoritesDescription: '点击照片右上角的爱心，即可加入收藏夹。',
  manualAlbumRecommendation: '强烈建议优先选择 NikkiPhotos_HighQuality 文件夹。',
  manualAlbumPath: '游戏内的「大喵相册」只读取这个文件夹里的照片。',
  separateAlbumHint:
    '如果你的照片存放在其他文件夹，可以使用「打开独立相册」，选择实际存放照片的文件夹。',
  hiddenFolderTip: '在文件资源管理器上方依次点击「查看 → 显示 → 隐藏的项目」，勾选后再查找。',
  selectDay: '选择这一天',
  addFavorite: '加入收藏夹',
  removeFavorite: '取消收藏',
  imageLoadFailed: '图片读取失败',
  editNote: '编辑备注',
  noteSaved: '照片备注已保存。',
  noteSaveErrors: {
    invalid: '相册备注文件损坏或格式不受支持，已停止写入。请先备份并修复 album-metadata.json。',
    changed:
      '这张照片的备注已被其他窗口修改。当前输入已保留，请复制需要的内容后关闭并重新打开编辑器。',
    lockUnavailable:
      '当前浏览器无法安全协调多个窗口的备注写入，请使用支持 Web Locks 的安全连接浏览器。',
    verificationFailed: '备注写入后的内容校验失败，请检查相册备注文件后重试。'
  },
  noteLabel: '备注',
  noteTitle: '编辑照片备注',
  notePlaceholder: '请输入备注',
  noteSave: '保存备注',
  noteCancel: '取消',
  noteClose: '关闭备注编辑',
  parsePhoto: '解析照片参数',
  autoParseActions: '自动解析动作',
  autoParseActionsHint:
    '使用按拍照动作分类的功能需打开此开关，关闭后重新开启可手动重试失败照片，注意照片多时解析网页会卡顿。',
  photoCount: (count) => `${count} 张照片`
}
export const gridEn: LocaleMessages['grid'] = {
  emptyTitle: 'Open your Infinity Nikki album',
  emptyDescription:
    'Choose the high-quality album folder to organize photos automatically by capture date.',
  gameDirectoryTitle: 'Authorize game folder',
  recommended: 'Recommended',
  gameDirectoryHint: 'Automatically find Momo’s Album (NikkiPhotos_HighQuality).',
  separateDirectoryHint: 'Open the folder where you store your photos separately',
  compatibleDirectoryHint: 'Use when the game folder is inaccessible',
  meowStarTitle: 'MeowStar album (software download required)',
  meowStarHint:
    'Connect your game album through MeowStar to browse and manage photos in NikkiCube.',
  meowStarSetup: 'Start the connection service in MeowStar’s NikkiCube plugin first.',
  meowStarConnect: 'Connect MeowStar',
  albumOpeningHelp: 'Album opening help',
  emptyFavoritesTitle: 'No favorites yet',
  emptyFavoritesDescription: 'Click the heart at the top right of a photo to add it to Favorites.',
  manualAlbumRecommendation: 'We strongly recommend choosing the NikkiPhotos_HighQuality folder.',
  manualAlbumPath: 'The in-game Momo’s Album only reads photos from this folder.',
  separateAlbumHint:
    'If your photos are stored elsewhere, use “Open a separate album” and select the folder where they’re stored.',
  hiddenFolderTip:
    'In File Explorer, enable “View → Show → Hidden items”, then look for the folder again.',
  selectDay: 'Select this day',
  addFavorite: 'Add to Favorites',
  removeFavorite: 'Remove from Favorites',
  imageLoadFailed: 'Failed to load image',
  editNote: 'Edit note',
  noteSaved: 'Photo note saved.',
  noteSaveErrors: {
    invalid:
      'The album metadata file is damaged or unsupported. No write was made. Back up and repair album-metadata.json first.',
    changed:
      'Another window changed this photo note. Your input is preserved. Copy anything you need, then close and reopen the editor.',
    lockUnavailable:
      'This browser cannot safely coordinate note writes across windows. Use a browser supporting Web Locks in a secure context.',
    verificationFailed:
      'The saved note content could not be verified. Check the album metadata file before retrying.'
  },
  noteLabel: 'Note',
  noteTitle: 'Edit photo note',
  notePlaceholder: 'Enter a note',
  noteSave: 'Save note',
  noteCancel: 'Cancel',
  noteClose: 'Close note editor',
  parsePhoto: 'Parse photo parameters',
  autoParseActions: 'Auto-parse actions',
  autoParseActionsHint:
    'Enable this switch to classify photos by capture action. Turn it off and on again to retry failed photos. Note that parsing many photos may slow down the page.',
  photoCount: (count) => `${count} photos`
}
