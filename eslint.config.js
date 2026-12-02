import js from '@eslint/js';
import betterTailwindcss from 'eslint-plugin-better-tailwindcss';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'docs'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.strict],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-explicit-any': 'error',
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  },
  {
    files: ['**/*.tsx'],
    extends: [betterTailwindcss.configs.recommended],
    languageOptions: { parser: tseslint.parser },
    rules: {
      // Prettier owns line wrapping.
      'better-tailwindcss/enforce-consistent-line-wrapping': 'off',
    },
    settings: {
      'better-tailwindcss': { entryPoint: 'src/index.css' },
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/scene/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [{ group: ['three', 'three/*', '@react-three/*'] }],
        },
      ],
    },
  },
  {
    files: ['src/tutorial/**/*.{ts,tsx}'],
    ignores: ['src/tutorial/**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'three',
                'three/*',
                '@react-three/*',
                '**/store/**',
                '**/storage/**',
              ],
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        'localStorage',
        'sessionStorage',
        'indexedDB',
      ],
      'no-restricted-properties': [
        'error',
        ...['window', 'globalThis'].flatMap((object) =>
          ['localStorage', 'sessionStorage', 'indexedDB'].map((property) => ({
            object,
            property,
          })),
        ),
      ],
    },
  },
  {
    files: ['src/scene/TrayScene.tsx', 'src/scene/render/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [{ group: ['**/store/**'] }],
        },
      ],
    },
  },
  {
    files: ['src/scene/**/*.{ts,tsx}'],
    ignores: [
      'src/scene/TrayScene.tsx',
      'src/scene/render/**',
      'src/scene/model/**',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['three', 'three/*', '@react-three/*', '**/store/**'] },
          ],
        },
      ],
    },
  },
  {
    files: ['src/scene/model/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'three',
                'three/*',
                '@react-three/*',
                'react',
                'react-dom',
                'zustand',
                '**/store/**',
              ],
            },
            {
              group: ['**/game/**', '!**/game/types.ts'],
              allowTypeImports: true,
            },
          ],
        },
      ],
    },
  },
);
