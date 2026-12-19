import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': 'http://127.0.0.1:8767' },
    fs: {
      deny: [
        '.env*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/apikey*',
        '**/.runtime/**',
        '**/server/**',
        '**/PRD.md',
        '**/tests/**',
        '**/test-reports/**',
      ],
    },
  },
})
