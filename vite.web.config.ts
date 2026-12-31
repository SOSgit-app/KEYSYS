import { copyFileSync, mkdirSync, readFileSync } from 'fs'
import { resolve } from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf-8')) as { version: string }
const outDir = resolve('dist-web')

export default defineConfig({
  root: resolve('src/renderer'),
  base: '/KEYSYS/',
  publicDir: resolve('src/renderer/public'),
  plugins: [
    react(),
    {
      name: 'keysys-web-static-files',
      closeBundle() {
        mkdirSync(outDir, { recursive: true })
        copyFileSync(resolve('key_inventory.json'), resolve(outDir, 'key_inventory.json'))
        copyFileSync(resolve(outDir, 'index.html'), resolve(outDir, '404.html'))
      }
    }
  ],
  resolve: {
    alias: {
      '@renderer': resolve('src/renderer/src'),
      '@shared': resolve('src/shared')
    }
  },
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(pkg.version)
  },
  build: {
    outDir,
    emptyOutDir: true
  },
  preview: {
    port: 4173,
    strictPort: true
  }
})
