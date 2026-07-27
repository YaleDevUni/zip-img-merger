import { defineConfig } from 'vitest/config'

// vite.config.ts를 재사용하지 않는다 — electron 플러그인이 테스트 중에 Electron을 띄운다.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
