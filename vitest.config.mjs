import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['server/tests/**/*.test.js', 'client/tests/**/*.test.jsx'],
    clearMocks: true
  }
});
