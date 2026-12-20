/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'allure-jest/node',
  testEnvironmentOptions: { resultsDir: 'allure-results' },
  roots: ['<rootDir>/tests'],
  setupFilesAfterEnv: ['<rootDir>/support/setup.ts'],
  testTimeout: 15_000,
}
