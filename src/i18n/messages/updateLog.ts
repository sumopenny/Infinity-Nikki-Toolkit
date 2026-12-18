import { currentVersion } from '../version'
// 更新记录文案：当前版本和历史版本保持结构化，便于发布时维护。
import type { FullLocaleMessages } from '../types'

export const updateLogZh: FullLocaleMessages['updateLog'] = {
  title: '更新记录',
  helpAbout: '使用帮助',
  currentVersion,
  currentDate: '2026.12.18 更新',
  currentItems: [
    {
      title: '全新手机端主页上线。',
      text: '重新设计手机端主页，调整角色资料、官方链接、使用帮助及新兑换码提醒的布局。新增参数解析快捷入口，与头像制作、抽卡吉时、兑换码集中展示。搭配码、家园方案、相机参数及暖暖档案可通过底部导航栏进入。'
    },
    {
      title: '手机端主页支持自定义背景。',
      text: '点击主页背景即可选择喜欢的图片作为封面，支持随时更换或恢复默认背景。'
    },
    {
      title: '新增独立角色资料页面。',
      text: '手机端点击主页或「更多」中的角色卡片即可进入角色资料页面。支持查看角色昵称、头像、等级、角色创建时间及更新时间，一键复制 UID、更换头像框，也可输入游戏 UID 切换角色或更新角色资料。'
    },
    {
      title: '全新主页点赞互动。',
      text: '手机端主页新增 6 张可自由切换的插画，点赞时伴随插画互动、爱心飘动及感谢提示。'
    },
    {
      title: '优化手机端「更多」菜单。',
      text: '重新设计角色资料卡片，将「回主页」按钮移至菜单顶部，方便随时返回主页。'
    }
  ],
  historyTitle: '历史版本记录',
  history: [
    {
      version: 'v3.0.5',
      date: '2026.12.12',
      items: [
        {
          title: '新增喵星图相册模式。',
          text: '电脑端支持通过喵星图打开游戏高画质相册及独立相册，解决部分浏览器无法直接访问系统文件夹的问题。支持切换游戏账号、自动刷新照片、收藏、备注、回收站管理及定位原图。\n使用前需安装喵星图软件及暖立方相册插件，并保持连接服务运行。可在暖立方左侧栏我的相册中的「喵星图相册」中查看安装与使用指引。该模式暂不支持自动更新游戏搭配码、导入照片及旋转保存原图。'
        },
        {
          title: '喵星图相册支持专项清理。',
          text: '喵星图相册模式支持清理当前游戏账号下的低画质图片和截图。\n请注意，清理的文件将直接删除，不会进入系统回收站，操作前请确认无需保留。'
        },
        {
          title: '优化云端账号登录与注册。',
          text: '重新设计云端账号登录与注册窗口样式。'
        },
        {
          title: '新增网站更新提醒。',
          text: '使用过程中检测到网站有更新时，页面顶部将显示更新提醒。请在保存当前内容后刷新页面，即可使用最新版本。'
        }
      ]
    },
    {
      version: 'v3.0.4',
      date: '2026.12.07',
      items: [
        {
          title: '新增兑换码功能。',
          text: '可从「工具」→「兑换码」打开。支持查看未过期的兑换码、奖励内容和有效期，一键复制，并按「全部」「未兑换」「已兑换」筛选。复制后会自动标记为已兑换，也可手动调整标记，方便记录使用情况。'
        },
        {
          title: '完善搭配解析的染色条件判断。',
          text: '染色条件现在会同时考虑染色盘要求与服装本身的进化形态，按更高的条件显示。例如，染色盘一进即可解锁，但搭配使用的是二进服装时，会显示「二进可染」。'
        },
        {
          title: '主页水波效果支持细调。',
          text: '新增水波强度和消退速度设置，可按喜好调整主页的水波反馈。'
        },
        {
          title: '优化手机端主页。',
          text: '调整主页布局与样式，补充官方链接入口，方便访问游戏相关官方页面。'
        },
        {
          title: '优化加载与操作体验。',
          text: '改善功能按需加载和跨页面操作体验，完善相册、搭配码与相机参数的选择状态管理。优化预设壁纸资源体积，并更新部分服装图鉴图片。'
        }
      ]
    },
    {
      version: 'v3.0.3',
      date: '2026.12.03',
      items: [
        {
          title: '手机端新增独立主页。',
          text: '手机打开网站首页时，可在主页查看角色资料，快速进入搭配码、家园方案、相机参数和暖暖档案。主页也提供解析工具、头像模拟器、抽卡吉时的快捷入口，以及跨设备数据迁移指引。'
        },
        {
          title: '电脑端主页壁纸支持多图轮换。',
          text: '支持多选、拖入或粘贴添加照片，最多保存 10 张自定义壁纸。勾选至少两张照片即可自动轮换，间隔可在 1–10 秒之间调整。'
        },
        {
          title: '搭配解析新增染色条件标签。',
          text: '部件卡片直接展示「集齐整套可染」「焕新可染」「一进可染」「二进可染」等条件，方便快速了解当前搭配的染色要求。'
        },
        {
          title: '头像框编辑支持直接应用和下载。',
          text: '账号头像的编辑窗口提供「下载」操作，方便将账号头像与头像框搭配保存到本地。'
        }
      ]
    },
    {
      version: 'v3.0.2',
      date: '2026.11.30',
      items: [
        {
          title: '支持查看自定义饰品参数。',
          text: '解析搭配码或照片后，点击对应自定义饰品即可查看各区域的缩放、位移和旋转等数值，但具体数值还以游戏内解析结果为准。如有参数字段不准确欢迎反馈帮助完善自定义饰品参数解析。'
        },
        {
          title: '各功能模块支持独立页面地址。',
          text: '各模块支持通过独立地址直接访问，刷新页面可保留当前位置，也可使用浏览器前进、后退切换。打开网站根地址 nikkicube.pages.dev 时，电脑端显示主页，手机端进入搭配码，不再恢复上次使用的模块。想要打开网站恢复上次使用模块，收藏对应模块的网址即可。'
        },
        {
          title: '新增暖暖档案背景。',
          text: '共鸣记录与个人衣橱新增「春曦」「云蓝」「桃雾」3 款背景。'
        },
        {
          title: '优化视图菜单与背景选择体验。',
          text: '手机端视图菜单改为底部抽屉，设置背景时为上方服装展示区留出空间，方便对比效果。电脑端拓宽背景选择菜单，背景图调整为每行 4 款。'
        },
        {
          title: '完善个人衣橱收集状态说明。',
          text: '明确衣橱收集情况由导入数据推算，可能存在遗漏或误判；「已拥有」和「未拥有」均可能与游戏内实际情况不一致，散件及进化、焕新形态也可能识别不完整，请以游戏内衣橱为准。'
        },
        {
          title: '补充美鸭梨数据导入指引。',
          text: '新增手机端 Chrome 运行书签的方法说明。'
        }
      ]
    },
    {
      version: 'v3.0.1',
      date: '2026.11.28',
      items: [
        {
          title: '完善星冕套装共鸣记录。',
          text: '修复赠送部件合并与星冕抽数统计，优化套装名称和专属卡片样式。请重新获取并导入美鸭梨手帐数据，以更新已保存的部件记录和抽数统计。'
        },
        {
          title: '搭配码支持识别自定义饰品。',
          text: '含自定义饰品的部分搭配码会在对应饰品卡片右上角显示圆形「自」标记，方便辨认。'
        },
        {
          title: '美鸭梨脚本新增登录信息清理。',
          text: '新增「登录信息过期时点我清理登录信息」按钮，遇到凭据过期或登录异常时，可点击清理页面的旧信息并重新登录，省去前往无痕浏览器重新获取凭据的步骤。'
        },
        {
          title: '个人衣橱无需导入即可浏览。',
          text: '未导入衣橱数据时，也可浏览、搜索和筛选套装与部件。收集状态显示为「未知」，导入后即可查看自己的拥有情况和收集进度。'
        },
        {
          title: '补充游戏 3.0 资源。',
          text: '更新服装、套装、妆容、拍照动作及头像框相关资源，完善新增服装的部件分类和进化形态识别。'
        },
        {
          title: '完善跨设备、跨浏览器数据迁移指引。',
          text: '手机端模块为空时，新增数据迁移说明。可在原设备或浏览器中通过「更多」→「导出全部数据」导出备份，再在新浏览器中通过「更多」→「导入全部数据」完成迁移。'
        }
      ]
    },
    {
      version: 'v3.0',
      date: '2026.11.27',
      items: [
        {
          title: '全新电脑端主页上线。',
          text: '新增沉浸式主页，搭配角色昵称问候与轻盈的入场动效，打开网站更有归属感。'
        },
        {
          title: '主页壁纸自由更换。',
          text: '支持选择预设壁纸，也可上传、拖入或粘贴自己的图片，自由调整背景模糊度和文字明暗。新增水波互动效果，默认开启，可按喜好关闭。'
        },
        {
          title: '游戏相册打开更方便。',
          text: '授权游戏目录 X6Game 后，自动找到大喵高画质相册，支持切换不同账号的相册。单独存放的照片仍可通过「打开独立相册」浏览。优化授权恢复与超时处理，目录失效时提示重新选择。'
        },
        {
          title: '新增角色资料与头像装扮。',
          text: '电脑端授权游戏相册后，在右上角「相册菜单」查看角色资料；手机端打开「更多」，在顶部输入 UID 即可查询。支持查看昵称、头像、等级、角色创建时间，并通过「切换头像框」为本站头像应用喜欢的动态头像框。'
        },
        {
          title: '数据备份升级为独立页面。',
          text: '电脑端左侧新增「数据备份」，集中管理搭配码、家园方案和相机参数的自动备份。主页会在未开启备份或备份异常时提醒。'
        },
        {
          title: '大图预览工具栏支持拖动。',
          text: '电脑端可拖动大图预览工具栏，松手后自动贴顶或贴底，并进入半隐藏状态，鼠标移上即可展开，减少对照片的遮挡。'
        },
        {
          title: '优化手机导航与界面细节。',
          text: '手机底部导航新增选中图标放大效果，优化按压与回弹反馈。统一多处弹窗、按钮和菜单样式。'
        },
        {
          title: '更新游戏 3.0 相关内容。',
          text: '「抽卡吉时」已更新至游戏 3.0 版本。游戏 3.0 的服装、妆容图鉴及其他相关资源将逐步补充更新。'
        },
        {
          title: '工具集启用新地址。',
          text: '新地址：nikkicube.pages.dev。旧站用户请先导出全部数据，再到新站导入，不同网址的本地数据不会自动互通。'
        }
      ]
    }
  ],
  dontShowAgain: '当前版本不再提示',
  dontShowEverAgain: '不再提示',
  confirm: '我知道了',
  closeAria: '关闭更新记录窗口'
}

export const updateLogEn: FullLocaleMessages['updateLog'] = {
  title: 'Release history',
  helpAbout: 'Help',
  currentVersion,
  currentDate: 'Updated 2026.12.18',
  currentItems: [
    {
      title: 'Redesigned mobile home page.',
      text: 'The new layout brings your character profile, official links, help and new code alerts together. The new Parse shortcut sits alongside Avatar, Lucky time and Codes. Use the bottom navigation bar to open Outfit codes, Home schemes, Camera parameters and Nikki archive.'
    },
    {
      title: 'Custom covers on mobile.',
      text: 'Tap the home page background to choose a photo for your cover. You can change it or restore the default background at any time.'
    },
    {
      title: 'New character profile page.',
      text: 'On mobile, tap the character card on the home page or in More to see your nickname, avatar, level, character creation date and last update time. You can copy your UID, change your avatar frame, or enter a game UID to switch characters or refresh your profile.'
    },
    {
      title: 'New ways to like NikkiCube.',
      text: 'Choose from six illustrations on the mobile home page. Tap to like and the illustration moves, hearts float up and a thank-you message appears.'
    },
    {
      title: 'Updated More menu on mobile.',
      text: 'The character card has a new look, and the Home button is now at the top of the menu for quick access.'
    }
  ],
  historyTitle: 'Previous releases',
  history: [
    {
      version: 'v3.0.5',
      date: '2026.12.12',
      items: [
        {
          title: 'New MeowStar album mode.',
          text: ' On desktop, you can use MeowStar to open high-quality game albums and standalone albums, even when your browser restricts access to system folders. Switch game accounts, refresh photos automatically, mark favorites, add notes, manage the recycle bin and locate original files.\nInstall MeowStar and the NikkiCube album plugin, then keep the connection service running. For setup instructions, select My album → MeowStar album in the NikkiCube sidebar. This mode does not yet support automatic outfit code updates, photo imports or saving rotations to original files.'
        },
        {
          title: 'Targeted cleanup for MeowStar albums.',
          text: ' You can now remove low-quality images and screenshots for the current game account in MeowStar album mode.\nCleanup permanently deletes files without sending them to the system recycle bin. Make sure you no longer need them before proceeding.'
        },
        {
          title: 'Updated cloud account forms.',
          text: ' We redesigned the sign-in and registration windows for cloud accounts.'
        },
        {
          title: 'New website update notifications.',
          text: ' When an update is available, a notice appears at the top of the page. Save your work, then refresh the page to use the latest version.'
        }
      ]
    },
    {
      version: 'v3.0.4',
      date: '2026.12.07',
      items: [
        {
          title: 'New redeem codes feature.',
          text: 'Open Tools → Redeem codes to view unexpired codes, rewards, and expiry dates. Copy codes with one click and filter by All, Unredeemed, or Redeemed. Copying automatically marks a code as redeemed; you can also change the mark manually to track usage.'
        },
        {
          title: 'Improved dye requirement detection in outfit parsing.',
          text: 'Dye requirements now account for both the palette requirements and the evolution form of the clothing, showing the higher requirement. For example, an Evolution 1 palette used on Evolution 2 clothing is labeled Evolution 2.'
        },
        {
          title: 'Adjustable home page water effects.',
          text: 'Added water strength and fade speed settings to customize the water effect on the home page.'
        },
        {
          title: 'Improved mobile home page.',
          text: 'Refined the layout and styling and added shortcuts to official game pages.'
        },
        {
          title: 'Improved loading and interactions.',
          text: 'Improved on-demand feature loading, cross-page operations, and selection management for albums, outfit codes, and camera parameters. Reduced preset wallpaper sizes and updated some wardrobe catalog images.'
        }
      ]
    },
    {
      version: 'v3.0.3',
      date: '2026.12.03',
      items: [
        {
          title: 'A dedicated home page on mobile.',
          text: 'Open the site on your phone to view your character profile and jump to Outfit Codes, Home Schemes, Camera Parameters, or Nikki Archive. The mobile home page also includes shortcuts to Parsing Tools, Avatar Simulator, and Lucky Pull Times, plus instructions for transferring data between devices.'
        },
        {
          title: 'Desktop home wallpapers now support automatic rotation.',
          text: 'Add multiple photos by selecting, dragging in, or pasting them, and save up to 10 custom wallpapers. Select at least two photos to rotate automatically, with an adjustable interval of 1–10 seconds.'
        },
        {
          title: 'Dye requirement labels in outfit parsing.',
          text: 'Piece cards now show dye requirements such as “Complete Set”, “Grow Up”, “Evolution 1”, and “Evolution 2”, making it easier to check the dye requirements for the current outfit.'
        },
        {
          title: 'Apply and download from the avatar frame editor.',
          text: 'The account avatar editor now offers a Download action, so you can save your account avatar together with its selected frame to your device.'
        }
      ]
    },
    {
      version: 'v3.0.2',
      date: '2026.11.30',
      items: [
        {
          title: 'View customized accessory parameters.',
          text: 'After decoding an outfit code or a photo, click a customized accessory to view values such as scale, position, and rotation for each region. Please refer to the decoded in-game results for the actual values. If any parameter fields are inaccurate, please send feedback to help improve customized accessory parameter decoding.'
        },
        {
          title: 'Individual page URLs for each module.',
          text: 'Each module supports direct access through its own URL. Refreshing keeps your current page, and browser back and forward navigation is supported. Opening the root address, nikkicube.pages.dev, shows Home on desktop and Outfit Codes on mobile, without restoring the last module. Bookmark a module’s URL to return directly to that module when opening the site.'
        },
        {
          title: 'New Nikki Archive backgrounds.',
          text: 'Added Spring dawn, Cloud blue, and Peach mist backgrounds for Resonance Records and Personal Wardrobe.'
        },
        {
          title: 'Improved the View menu and background selection.',
          text: 'On mobile, the View menu now opens as a bottom drawer, leaving space above for the outfit display when choosing a background so you can compare the results. On desktop, the background selection menu is wider, with four backgrounds per row.'
        },
        {
          title: 'Clearer wardrobe collection status information.',
          text: 'Wardrobe collection status is inferred from imported data and may contain omissions or incorrect classifications. Both “Owned” and “Not owned” may differ from your actual in-game collection, and individual pieces and evolution or glow-up variants may be incompletely identified. Please refer to your in-game wardrobe.'
        },
        {
          title: 'More guidance for importing Pear-Pal data.',
          text: 'Added instructions for running the bookmark in Chrome on mobile.'
        }
      ]
    },
    {
      version: 'v3.0.1',
      date: '2026.11.28',
      items: [
        {
          title: 'Improved Crown outfit Resonance records.',
          text: 'Fixed gift piece merging and Crown pull statistics, and refined outfit names and exclusive card styling. Please fetch and import your Pear-Pal journal data again to update saved piece records and pull statistics.'
        },
        {
          title: 'Outfit codes now recognize customized accessories.',
          text: 'For supported outfit codes containing customized accessories, a circular “自” badge appears at the top right of the corresponding accessory card for easy identification.'
        },
        {
          title: 'The Pear-Pal userscript now supports clearing sign-in information.',
          text: 'Added a “Sign-in expired? Click to clear sign-in information” button. If your credentials expire or you encounter sign-in issues, click it to clear old information on the page and sign in again, saving you the step of opening a private browsing window to obtain new credentials.'
        },
        {
          title: 'Browse your personal wardrobe without importing data.',
          text: 'Browse, search, and filter outfits and pieces even before importing wardrobe data. Collection status is shown as “Unknown”; import your data to view ownership and collection progress.'
        },
        {
          title: 'Added more game version 3.0 resources.',
          text: 'Updated clothing, outfits, makeup, photo actions, and avatar frame resources, with improved part classification and evolution form recognition for newly added clothing.'
        },
        {
          title: 'Improved guidance for transferring data between devices and browsers.',
          text: 'Empty modules on mobile now include data transfer instructions. On your original device or browser, select “More” → “Export all data” to export a backup, then select “More” → “Import all data” in the new browser to complete the transfer.'
        }
      ]
    },
    {
      version: 'v3.0',
      date: '2026.11.27',
      items: [
        {
          title: 'A new desktop home page.',
          text: "An immersive home page welcomes you by your character's nickname, with gentle entrance animations to make the site feel more personal."
        },
        {
          title: 'Choose your own home wallpaper.',
          text: 'Choose a preset or upload, drag in, or paste your own image. Adjust background blur and text lightness. The new interactive water ripple effect is enabled by default and can be turned off.'
        },
        {
          title: 'Open game albums more easily.',
          text: "Authorize the game's X6Game folder to automatically find your high-quality Momo album and switch between account albums. Use Open standalone album for photos stored elsewhere. Improved permission recovery and timeout handling prompt you to select the folder again when access expires."
        },
        {
          title: 'Character profiles and avatar customization.',
          text: 'On desktop, authorize your game album and open the album menu at the top right to view your character. On mobile, open More and enter your UID at the top. View your nickname, avatar, level, and character creation time, then use Change avatar frame to apply an animated frame to your avatar on this site.'
        },
        {
          title: 'A dedicated Data backup page.',
          text: 'Data backup in the desktop sidebar now brings together automatic backups for outfits, home schemes, and camera parameters. The home page alerts you when backups are not enabled or need attention.'
        },
        {
          title: 'Drag the image preview toolbar.',
          text: 'On desktop, drag the image preview toolbar and release it to dock at the top or bottom. It partially hides to keep photos clear and expands when you hover over it.'
        },
        {
          title: 'Refined mobile navigation and interface details.',
          text: 'Selected mobile navigation icons now enlarge, with improved press and bounce feedback. Dialogs, buttons, and menus have a more consistent appearance.'
        },
        {
          title: 'Game version 3.0 content updates.',
          text: 'Lucky Pull Times has been updated for game version 3.0. Clothing and makeup catalogs and other resources for game version 3.0 will be added gradually.'
        },
        {
          title: 'The toolkit has a new address.',
          text: 'New address: nikkicube.pages.dev. Export all data from the old site before importing it into the new site; local data is not automatically shared between addresses.'
        }
      ]
    }
  ],
  dontShowAgain: "Don't show again for this version",
  dontShowEverAgain: "Don't show again",
  confirm: 'Got it',
  closeAria: 'Close release history'
}
