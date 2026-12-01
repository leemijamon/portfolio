import { defineConfig } from 'vite'

// 배포 경로(base)는 마지막 단계(주소 연결·배포)에서 '/portfolio/'로 맞춘다.
export default defineConfig({
  base: './',
  css: {
    devSourcemap: true,
  },
  server: {
    port: 5173,
  },
})
