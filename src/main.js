import { createApp } from 'vue'
import '@fontsource/fredoka/latin-600.css'
import '@fontsource/fredoka/latin-700.css'
import './estilos.css'
import App from './App.vue'
import router from './router.js'

createApp(App).use(router).mount('#app')
