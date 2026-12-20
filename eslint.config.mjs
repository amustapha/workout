import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['node_modules/**', '.expo/**', 'dist/**', 'web-build/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      'no-nested-ternary': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['src/domain/**/*.{ts,tsx}', 'src/engine/**/*.{ts,tsx}', 'src/data/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'react', message: 'Pure-TS boundary: React is forbidden in src/domain, src/engine, and src/data.' },
            { name: 'react-native', message: 'Pure-TS boundary: React Native is forbidden in src/domain, src/engine, and src/data.' },
            { name: 'expo', message: 'Pure-TS boundary: Expo is forbidden in src/domain, src/engine, and src/data.' },
          ],
          patterns: [
            {
              group: ['react-native-*', 'expo-*', '@react-native-*'],
              message: 'Pure-TS boundary: native/Expo modules are forbidden in src/domain, src/engine, and src/data.',
            },
          ],
        },
      ],
    },
  },
);
