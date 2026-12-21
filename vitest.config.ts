import {defineConfig} from 'vitest/config';

// Unit tests live next to the code in src/. The screen-by-screen tests in e2e/ run with Playwright instead.
export default defineConfig({
  test: {include: ['src/**/*.test.ts']},
});
