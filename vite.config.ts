import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    port: 5173,
    strictPort: true,
    host: true, // Allows accessing via local IP from other devices (phones, tablets, PCs on same Wi-Fi)
    watch: {
      usePolling: true,
      interval: 100,
    },
  },
})
