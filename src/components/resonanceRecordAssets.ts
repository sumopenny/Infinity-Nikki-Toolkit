// 共鸣有记录时一次加载卡片与详情依赖，空页和侧栏排序不引入图鉴图片映射。
export { default as CatalogImage } from './LoadingCatalogImage.vue'
export { default as WardrobeFormPopover } from './WardrobeFormPopover.vue'
export { default as WardrobeOutfitDialog } from './WardrobeOutfitDialog.vue'
export { default as WardrobeItemDialog } from './WardrobeItemDialog.vue'
export { default as MakeupDetailDialog } from './MakeupDetailDialog.vue'
export { getCatalogImageSource } from '../utils/gongeo/catalogImage'
export { loadWardrobeCatalog } from '../utils/wardrobe/wardrobeCatalog'
export { loadMakeupCatalog } from '../utils/loadMakeupCatalog'
