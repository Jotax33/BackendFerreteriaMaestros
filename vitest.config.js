import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./src/test/setup.js'],
    include: ['src/test/**/*.test.js'],
    fileParallelism: false,
    testTimeout: 15000,
    hookTimeout: 30000,
    coverage: {
      provider: 'v8',
      include: ['src/app.js', 'src/config/jwt.js', 'src/midlewares/**/*.js', 'src/repositories/**/*.js', 'src/routes/**/*.js', 'src/utils/**/*.js', 'src/docs/**/*.js'],
      reporter: ['text', 'html', 'json-summary'],
    },
  },
});