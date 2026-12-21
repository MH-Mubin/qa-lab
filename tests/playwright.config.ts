import { defineConfig, devices } from '@playwright/test'

const CI = !!process.env.CI
const e2e = /e2e\/.*\.spec\.ts/

export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 4 : undefined,
  reporter: [['list'], ['allure-playwright', { resultsDir: 'allure-results' }], ...(CI ? [['github'] as ['github']] : [])],
  snapshotPathTemplate: '{testDir}/e2e/__screenshots__/{projectName}/{arg}{ext}',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01 } },
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:8080',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // API, database, real-time and security suites need no browser.
    { name: 'api', testMatch: /(api|db|realtime|security)\/.*\.spec\.ts/ },
    { name: 'chromium', testMatch: e2e, use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', testMatch: e2e, use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', testMatch: e2e, use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-chrome', testMatch: e2e, use: { ...devices['Pixel 7'] } },
    { name: 'mobile-safari', testMatch: e2e, use: { ...devices['iPhone 14'] } },
  ],
})
