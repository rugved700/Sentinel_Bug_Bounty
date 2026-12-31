import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettierConfig from 'eslint-config-prettier';

export function createBaseEslintConfig() {
  return [
    {
      ignores: [
        '**/dist/**',
        '**/.next/**',
        '**/node_modules/**',
        '**/coverage/**',
        '**/next-env.d.ts',
        'playwright-report/**',
        'test-results/**',
      ],
    },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    prettierConfig,
    {
      files: ['apps/**/*.{ts,tsx}', 'packages/**/*.{ts,tsx}', 'tests/**/*.ts'],
      rules: {
        '@typescript-eslint/no-explicit-any': 'warn',
        '@typescript-eslint/no-unused-vars': [
          'error',
          { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
        ],
      },
    },
    {
      files: ['**/*.cjs', '**/*.mjs'],
      languageOptions: {
        globals: {
          module: 'readonly',
          require: 'readonly',
          __dirname: 'readonly',
          process: 'readonly',
          console: 'readonly',
        },
      },
    },
  ];
}
