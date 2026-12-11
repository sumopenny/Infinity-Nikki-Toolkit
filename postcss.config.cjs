// 删除此文件并重新构建，即可显示喵星图相册入口及相关说明。
module.exports = {
  plugins: [{
    postcssPlugin: 'hide-meowstar-entry',
    Once(root) {
      if (root.source.input.file?.endsWith('album-navigation.css')) {
        root.append('.album-entry-option.album-entry-meowstar, .meowstar-entry-help { display: none }')
      }
    }
  }]
}
