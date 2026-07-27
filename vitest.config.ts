import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// vite.config.ts를 재사용하지 않는다 — electron 플러그인이 테스트 중에 Electron을 띄운다.
export default defineConfig({
  plugins: [react()],
  test: {
    // 기본은 node. DOM이 필요한 파일만 상단 docblock으로 jsdom을 지정한다.
    environment: 'node',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    setupFiles: ['tests/setup.ts'],
  },
})
