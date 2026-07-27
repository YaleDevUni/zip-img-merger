import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 브라우저 전용 빌드 — electron 플러그인 없이 순수 정적 사이트를 만든다.
// GitHub Pages는 /<repo>/ 경로로 서빙하므로 base를 맞춰야 한다.
export default defineConfig({
  base: process.env.PAGES_BASE ?? '/zip-img-merger/',
  plugins: [react()],
  build: {
    outDir: 'dist-web',
    emptyOutDir: true,
  },
})
