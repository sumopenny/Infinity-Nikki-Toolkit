import type { Plugin } from 'vite'
import { APPLICATION_SCHEMA, searchDiscoveryFiles } from '../src/config/search'

/** 只提供抓取清单和应用级结构化数据，不生成正文或功能页面。 */
export function searchDiscovery(): Plugin {
  return {
    name: 'search-discovery',
    transformIndexHtml() {
      return [
        {
          tag: 'script',
          attrs: { id: 'application-schema', type: 'application/ld+json' },
          children: JSON.stringify(APPLICATION_SCHEMA).replace(/</g, '\\u003c')
        }
      ]
    },
    generateBundle() {
      for (const [fileName, source] of Object.entries(searchDiscoveryFiles())) {
        this.emitFile({ type: 'asset', fileName, source })
      }
    }
  }
}
