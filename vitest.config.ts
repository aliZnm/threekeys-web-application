import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'node',
    testTimeout: 30000,
    hookTimeout: 60000,
    // DB integration tests share one Postgres cluster; run files sequentially.
    fileParallelism: false,
    globalSetup: process.env.SKIP_DB_TESTS ? [] : ['tests/db/global-setup.ts'],
  },
})
