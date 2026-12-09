import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['core/tests/**/*.test.ts'],
    exclude: ['node_modules/**'],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/core/src/data/reference/official/hangzhou_')) return 'data-ref-hangzhou'
          if (id.includes('/core/src/data/reference/official/xian_')) return 'data-ref-xian'
          if (id.includes('/core/src/data/reference/official/ningbo_')) return 'data-ref-ningbo'
          if (id.includes('/core/src/data/reference/')) return 'data-ref-regional'
          if (id.includes('/core/src/data/salary/')) return 'data-salary'
          if (id.includes('/core/src/policies/')) return 'data-policies'
        },
      },
    },
  },
})
