import { defineConfig, devices } from '@playwright/test'

const PORT = 3100
// PW_BASE_URL points the run at an already-running server and skips the build/serve step. It is
// how the terminal-only (NEXT_PUBLIC_FSN=0) build is tested: see README "Terminal-only e2e".
const externalBaseUrl = process.env.PW_BASE_URL

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: externalBaseUrl ?? `http://localhost:${PORT}`,
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
    launchOptions: {
      // Software WebGL so the 3D scene works in headless/WSL2 environments
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: externalBaseUrl
    ? undefined
    : {
        command: `npm run build && npx --yes serve out -l ${PORT}`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: !process.env.CI,
        timeout: 300_000,
      },
})
