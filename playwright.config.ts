import {defineConfig} from '@playwright/test';

/**
 * Screen-by-screen tests: each flow clicks through the app like a real user,
 * at phone, tablet and desktop sizes. Run with `npm run test:screens`.
 * Screenshots of every screen land in e2e-screens/<size>/.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', {open: 'never', outputFolder: 'e2e-report'}]],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'off',
    // Camera and mic prompts would block the flow; tests answer with fake devices.
    permissions: ['camera', 'microphone'],
    launchOptions: {args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']},
  },
  projects: [
    {name: 'phone', use: {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 1}},
    {name: 'tablet', use: {viewport: {width: 768, height: 1024}, hasTouch: true}},
    {name: 'desktop', use: {viewport: {width: 1440, height: 900}}},
  ],
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
