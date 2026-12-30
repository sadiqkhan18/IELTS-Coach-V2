import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Keep generated Vite cache files at the workspace root. On Windows the
  // managed frontend directory can deny Vite's timestamped deps_temp writes.
  cacheDir: '../.vite-cache',
  server: {
    port: 5174,
    strictPort: true,
  },
})
