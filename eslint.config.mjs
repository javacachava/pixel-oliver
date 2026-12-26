import tseslint from 'typescript-eslint';

export default [
  { ignores: ['dist/**', 'node_modules/**', 'tools/**', 'tests/**'] },
  ...tseslint.configs.recommended,
];
