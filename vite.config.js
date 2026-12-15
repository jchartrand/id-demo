import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

export default defineConfig({
  base: '/id-demo/',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        evidentiary: resolve(__dirname, 'evidentiary.html'),
        signup: resolve(__dirname, 'evidentiary-signup.html'),
      },
    },
  },
})
