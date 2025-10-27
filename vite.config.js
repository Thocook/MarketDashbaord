import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Vite config with proxy to avoid CORS in dev
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Forward /api/* to the GrowthVectors API in dev
      '/api': {
        target: 'https://api.growthvectors.io',
        changeOrigin: true,
        secure: true,
      },
    },
  },
})

