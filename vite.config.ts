import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  base: './',
  // Lokal utvikling: proxy /api til Azure Functions-verten (func start) slik at
  // FINN-henting fungerer i dev. I produksjon serverer Azure SWA /api selv.
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:7071'
    }
  }
})
