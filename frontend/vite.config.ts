import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Windows environments can deny Node's timestamped writes under
  // node_modules/.vite-temp. Keep generated Vite cache files in the project,
  // where the workspace has stable write access.
  cacheDir: '.vite-cache',
  server: {
    port: 5174,
    strictPort: true,
  },
})
