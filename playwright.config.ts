import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  testMatch: '*.spec.ts',
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
})
