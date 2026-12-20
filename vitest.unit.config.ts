import { defineConfig } from 'vitest/config'

// Pure unit tests: no Postgres needed (`npm run test:unit`).
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'node',
  },
})
