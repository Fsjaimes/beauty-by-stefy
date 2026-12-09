import { rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

function excluirMockEnBuild() {
  return {
    name: 'excluir-mock-en-build',
    apply: 'build',
    closeBundle() {
      rmSync(resolve('dist/mock'), { recursive: true, force: true })
    },
  }
}

export default defineConfig({
  plugins: [vue(), tailwindcss(), excluirMockEnBuild()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8788',
    },
  },
  test: {
    environment: 'jsdom',
  },
})
