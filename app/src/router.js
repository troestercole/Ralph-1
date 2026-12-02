import { createRouter, createWebHistory } from 'vue-router'
import HomeView from './views/HomeView.vue'
import CartView from './views/CartView.vue'

export const SHOP_NAME = 'Snack Attack'

export const routes = [
  { path: '/', name: 'home', component: HomeView, meta: { title: 'Menu' } },
  { path: '/cart', name: 'cart', component: CartView, meta: { title: 'Your cart' } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

/** Page title for a resolved route, e.g. "Your cart · Snack Attack". */
export function titleFor(route) {
  const title = route?.meta?.title
  return title ? `${title} · ${SHOP_NAME}` : SHOP_NAME
}

/** Keep `document.title` in sync with the current route. */
export function syncDocumentTitle(router) {
  router.afterEach((to) => {
    document.title = titleFor(to)
  })
  return router
}

export default syncDocumentTitle(
  createRouter({
    history: createWebHistory(),
    routes,
  }),
)
