import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router.js'
import { useCartStore } from './stores/cart.js'
import { persistCart } from './stores/cartPersistence.js'

const pinia = createPinia()
const app = createApp(App).use(pinia).use(router)

persistCart(useCartStore(pinia))

app.mount('#app')
