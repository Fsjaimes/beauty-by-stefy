import { createRouter, createWebHistory } from 'vue-router'
import CatalogoView from './views/CatalogoView.vue'

export const rutas = [
  {
    path: '/',
    name: 'catalogo',
    component: CatalogoView,
  },
  {
    path: '/subir',
    name: 'subir',
    meta: { noindex: true },
    component: () => import('./views/SubirView.vue'),
  },
  {
    path: '/p/:codigo',
    redirect: (to) => ({
      path: '/',
      query: { producto: to.params.codigo },
    }),
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

function actualizarMetaRobots(noindex) {
  if (typeof document === 'undefined') return
  const existente = document.head.querySelector('meta[name="robots"]')
  if (noindex) {
    if (existente) {
      existente.setAttribute('content', 'noindex')
    } else {
      const meta = document.createElement('meta')
      meta.setAttribute('name', 'robots')
      meta.setAttribute('content', 'noindex')
      document.head.appendChild(meta)
    }
  } else if (existente) {
    existente.remove()
  }
}

export function crearRouter(history = createWebHistory(import.meta.env.BASE_URL)) {
  const router = createRouter({
    history,
    routes: rutas,
  })
  router.afterEach((to) => {
    actualizarMetaRobots(Boolean(to.meta?.noindex))
  })
  return router
}

export default crearRouter()
