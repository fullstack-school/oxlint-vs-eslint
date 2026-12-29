// One rule, no-floating-promises, on Excalidraw's TypeScript. Copied into its checkout by compare.sh.
import tseslint from 'typescript-eslint';

export default [
  { ignores: ['**/dist/**', '**/node_modules/**', 'examples/**', 'dev-docs/**'] },
  {
    files: ['packages/**/*.{ts,tsx}', 'excalidraw-app/**/*.{ts,tsx}'],
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    plugins: { '@typescript-eslint': tseslint.plugin },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: { '@typescript-eslint/no-floating-promises': 'error' },
  },
];
