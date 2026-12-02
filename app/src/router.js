import { createRouter, createWebHistory } from 'vue-router'
import HomeView from './views/HomeView.vue'
import CartView from './views/CartView.vue'

export const routes = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/cart', name: 'cart', component: CartView },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

export default createRouter({
  history: createWebHistory(),
  routes,
})
