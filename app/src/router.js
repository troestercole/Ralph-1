import { createRouter, createWebHistory } from 'vue-router'
import HomeView from './views/HomeView.vue'
import HelloAgentView from './views/HelloAgentView.vue'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/hello-agent', name: 'hello-agent', component: HelloAgentView },
  ],
})
