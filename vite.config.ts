import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  server: {
    // Test fixtures create package.json files that trigger full Vitest reruns.
    watch: { ignored: ['**/.tmp/**'] },
  },
  plugins: [],
  test: {
    include: [
      'packages/*/src/**/*.{test,spec}.{js,cjs,mjs,ts,cts,mts,jsx,tsx}',
      'frontend/**/*.{test,spec}.{js,cjs,mjs,ts,cts,mts,jsx,tsx}',
      'scripts/**/*.{test,spec}.{js,cjs,mjs,ts,cts,mts,jsx,tsx}',
    ],
    exclude: [
      'packages/_ts-ssg-vscode/src/**/*.{test,spec}.{js,cjs,mjs,ts,cts,mts,jsx,tsx}',
    ],
  },
})
