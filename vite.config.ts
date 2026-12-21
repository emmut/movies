import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite-plus';

const emptyModule = new URL('./apps/web/src/test/empty-module.ts', import.meta.url).pathname;

export default defineConfig({
  fmt: {
    singleQuote: true,
    jsxSingleQuote: false,
    // Include patch regression tests alongside the application and utility code.
    ignorePatterns: [
      '/*',
      '!/apps/',
      '!/packages/',
      '!/scripts/',
      '!/patches/',
      '!/vite.config.ts',
      'apps/web/src/env.ts',
      'apps/native/src/env.ts',
      'apps/server/src/env.ts',
    ],
    sortTailwindcss: {
      stylesheet: './apps/web/src/app/globals.css',
      functions: ['cn', 'clsx'],
    },
    sortImports: {},
  },
  lint: {
    plugins: ['nextjs', 'react', 'jsx-a11y'],
    options: { typeAware: true, typeCheck: true },
    jsPlugins: [
      'eslint-plugin-better-tailwindcss',
      { name: 'readability', specifier: './scripts/lint/readability.mjs' },
      { name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' },
    ],
    ignorePatterns: ['.next/**', 'out/**', 'build/**', 'next-env.d.ts'],
    overrides: [
      {
        files: ['apps/native/**', 'apps/server/**', 'packages/**'],
        rules: { curly: 'error' },
      },
    ],
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
      'no-nested-ternary': 'warn',
      'readability/no-dense-conditional-expression': 'warn',
      'better-tailwindcss/no-conflicting-classes': [
        'error',
        { entryPoint: './apps/web/src/app/globals.css' },
      ],
    },
  },
  test: {
    // Exercise the real Expo auth adapter with native platform modules mocked in Node.
    server: { deps: { inline: ['@better-auth/expo'] } },
    environment: 'node',
    setupFiles: ['./apps/web/src/test/setup-env.ts'],
    globals: true,
    include: [
      'apps/web/src/**/*.{test,spec}.{ts,tsx}',
      'packages/**/*.{test,spec}.{ts,tsx}',
      'patches/**/*.test.ts',
      'apps/server/src/**/*.test.ts',
      'apps/native/lib/**/*.test.ts',
      'scripts/**/*.test.ts',
    ],
    alias: [
      // The single `@/* -> src/*` tsconfig path mapping, inlined (no plugin/dep).
      { find: /^@\//, replacement: fileURLToPath(new URL('./apps/web/src/', import.meta.url)) },
      {
        find: /^@native\//,
        replacement: fileURLToPath(new URL('./apps/native/', import.meta.url)),
      },
      {
        find: /^@server\//,
        replacement: fileURLToPath(new URL('./apps/server/src/', import.meta.url)),
      },
      // Next.js poison-pill packages have no runtime in a plain Node test.
      { find: 'server-only', replacement: emptyModule },
      { find: 'client-only', replacement: emptyModule },
    ],
    // Skip TMDB/auth env validation; modules under test are env-free or mock `@/env`.
    env: {
      SKIP_ENV_VALIDATION: 'true',
    },
  },
});
