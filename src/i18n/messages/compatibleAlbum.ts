export const compatibleAlbumMessages = {
  zh: {
    firstOpenTitle: '第一次使用，应该选择哪种打开方式？',
    separateFolderTitle: '照片单独存放在其他文件夹，怎么打开？',
    gameFolderTitle: '手动选择游戏相册时，应该选哪个文件夹？',
    hiddenFolderTitle: '找不到 GamePlayPhotos 文件夹怎么办？',
    reloadTitle: '为什么兼容打开后，刷新网页需要重新选文件夹？',
    systemFolderTitle: '显示文件夹包含系统文件，无法正常打开怎么办？',
    systemFolderHint:
      '这是因为照片位于系统文件夹等浏览器无法正常读取的位置，建议尝试「兼容打开（只读）」，也可以使用「喵星图相册」连接照片。',
    meowStarAccessHint:
      '使用喵星图需要下载电脑端喵星图软件，并安装暖立方连接插件。此方式不受浏览器文件夹选择限制，可以访问系统文件夹。',
    meowStarOutfitLimitation: '喵星图相册模式不支持自动更新游戏搭配码。',
    open: '兼容打开（只读）',
    reselect: '重新选择文件夹',
    readOnly: '只读',
    openingHint: (authorization: string) =>
      `优先使用「${authorization}」，授权游戏目录后会自动定位游戏相册。`,
    reloadHint: '只读模式刷新网页后需重新选择文件夹，无法自动恢复读取。',
    hint: '无法修改原文件；查看新照片或刷新网页后，需重新选择文件夹。照片仅在本地读取。',
    writeDisabled: '兼容只读模式无法修改原文件',
    empty: '所选文件夹根目录没有可读取的图片，请选择直接存放照片的文件夹。',
    restore: '上次使用兼容只读模式，请重新选择文件夹。普通模式的目录授权仍保留。',
    cancelled: '已取消选择文件夹。',
    exporting: '正在准备照片下载…',
    exported: '照片已准备好，请保存下载文件。',
    trash: '兼容只读模式不加载最近删除，无法删除或恢复原文件。'
  },
  en: {
    firstOpenTitle: 'Which opening method should I use first?',
    separateFolderTitle: 'How do I open photos stored in another folder?',
    gameFolderTitle: 'Which folder should I choose for the game album?',
    hiddenFolderTitle: 'What if I cannot find the GamePlayPhotos folder?',
    reloadTitle: 'Why must I select the folder again after reloading in compatibility mode?',
    systemFolderTitle: 'What if the browser says the folder contains system files and cannot open it?',
    systemFolderHint:
      'This happens because your photos are in a system folder or another location the browser cannot read normally. Try “Compatibility open (read-only)” or connect through “MeowStar album”.',
    meowStarAccessHint:
      'Download the MeowStar desktop app and install the NikkiCube connector plugin. This method is not subject to browser folder-selection restrictions and can access system folders.',
    meowStarOutfitLimitation:
      'MeowStar album mode does not support automatic game outfit code updates.',
    open: 'Compatibility open (read-only)',
    reselect: 'Select folder again',
    readOnly: 'Read-only',
    openingHint: (authorization: string) =>
      `Use “${authorization}” first. Authorizing the game directory automatically locates the game album.`,
    reloadHint:
      'In read-only mode, reloading the page requires selecting the folder again. Access cannot be restored automatically.',
    hint: 'Original files cannot be changed. Select the folder again for new photos or after reloading the page. Photos are read locally.',
    writeDisabled: 'Original files cannot be changed in compatibility mode',
    empty:
      'No readable images in the selected folder root. Select the folder containing your photos directly.',
    restore:
      'Select your folder again to resume compatibility mode. Your normal directory authorization is retained.',
    cancelled: 'Folder selection canceled.',
    exporting: 'Preparing photo downloads…',
    exported: 'Photos are ready. Save the download files.',
    trash:
      'Recently deleted items are unavailable in compatibility mode. Original files cannot be deleted or restored.'
  }
}

export const ALBUM_ACCESS_MODE_KEY = 'infinity-nikki-album-access-mode'
