import { createApp } from 'vue'
import '@fontsource/fredoka/latin-600.css'
import '@fontsource/nunito/latin-400.css'
import '@fontsource/nunito/latin-600.css'
import '@fontsource/nunito/latin-700.css'
import '@fontsource/nunito/latin-800.css'
import './estilos.css'
import App from './App.vue'
import router from './router.js'

createApp(App).use(router).mount('#app')
