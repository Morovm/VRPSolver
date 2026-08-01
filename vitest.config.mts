import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['{lib,app,components,hooks}/**/__tests__/**/*.test.{ts,tsx}'],
    environment: 'node',
    // Deliberately NOT Asia/Tehran. The date layer must produce Tehran-local
    // answers regardless of where the host runs, so pinning the suite to a
    // distant zone keeps a UTC- or local-time regression from passing.
    env: {
      TZ: 'America/New_York',
    },
  },
})
