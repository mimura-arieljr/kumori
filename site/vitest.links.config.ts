import { defineConfig } from 'vitest/config';

// The weekly source link check: real network calls, so kept out of `npm test`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/links/**/*.test.ts'],
    testTimeout: 10 * 60 * 1000,
  },
});
