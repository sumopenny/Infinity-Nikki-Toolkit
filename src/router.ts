import { createRouter, createWebHistory, type RouterHistory } from 'vue-router'
import type { AlbumView } from './components/AlbumViewSwitcher.vue'

export const viewPaths: Record<AlbumView, string> = {
  landing: '/',
  all: '/album',
  outfits: '/outfits',
  home: '/home',
  favorites: '/camera',
  resonance: '/archive/resonance',
  wardrobe: '/archive/wardrobe',
  makeup: '/archive/makeup',
  animations: '/archive/animations',
  backup: '/backup',
  trash: '/album/trash'
}

export function createAppRouter(history: RouterHistory = createWebHistory()) {
  return createRouter({
    history,
    routes: [
      ...Object.entries(viewPaths).map(([view, path]) => ({
        path,
        name: view,
        component: {},
        meta: { view }
      })),
      {
        path: '/album/favorites',
        name: 'album-favorites',
        component: {},
        meta: { view: 'all', photoFavorites: true }
      },
      { path: '/profile', name: 'profile', component: {}, meta: { view: 'landing' } },
      { path: '/archive', redirect: viewPaths.resonance },
      { path: '/:pathMatch(.*)*', name: 'not-found', component: {} }
    ]
  })
}
