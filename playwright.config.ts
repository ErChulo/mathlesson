import { defineConfig, devices } from '@playwright/test';

// Gate G4 (audit R2). Runs against both delivery targets (ADR-0012 rule 4):
//   T1 web:     dist/ through `vite preview`, with the CSP header from tools/build/csp.mjs
//   T2 offline: dist-offline/index.html through file://
// Prerequisite: `npm run build`. `npm run test:e2e` builds the payload fixture, then runs this.
// Screenshot baselines come only from the CI container (docs/testing/e2e.md).

const ci = Boolean(process.env.CI);
const desktop = { width: 1440, height: 900 };

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  outputDir: 'test-results',
  snapshotPathTemplate: 'e2e/__screenshots__/{projectName}/{arg}{ext}',
  // Never write a baseline implicitly (Playwright's local default writes missing ones).
  // Baselines come only from the CI container: `--update-snapshots` in tools/e2e/docker.sh,
  // or the *-actual.png that a CI run uploads. See docs/testing/e2e.md.
  updateSnapshots: 'none',
  fullyParallel: true,
  forbidOnly: ci,
  retries: 0,
  workers: ci ? 2 : undefined,
  timeout: 60_000,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  expect: {
    timeout: 15_000,
    toHaveScreenshot: { animations: 'disabled', caret: 'hide', maxDiffPixelRatio: 0 },
  },
  use: {
    // U6 (gate G5) makes the theme follow the OS, so pin it: every test starts in dark.
    // Light-theme tests switch with page.emulateMedia({ colorScheme: 'light' }).
    colorScheme: 'dark',
    // The CSP tests depend on this: every test asserts 0 violations under the real policy,
    // and csp-negative.e2e.ts asserts the policy blocks. Never set it to true.
    bypassCSP: false,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'], viewport: desktop } },
    { name: 'chromium-mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'webkit-desktop', use: { ...devices['Desktop Safari'], viewport: desktop } },
    { name: 'webkit-iphone', use: { ...devices['iPhone 15'] } },
  ],
  webServer: [
    {
      // T1: the web build, with the headers from vite.config.ts `preview.headers` (= vercel.json).
      command: 'npx vite preview --port 4173 --strictPort --host 127.0.0.1',
      url: 'http://127.0.0.1:4173/',
      reuseExistingServer: !ci,
    },
    {
      // The payload fixture, built with the same config and CSP step (e2e/build-fixtures.mjs).
      command: 'npx vite preview --outDir e2e/.build/fixture-web --port 4174 --strictPort --host 127.0.0.1',
      url: 'http://127.0.0.1:4174/',
      reuseExistingServer: !ci,
    },
  ],
});
