const js = require('@eslint/js');
const parser = require('@typescript-eslint/parser');

module.exports = [
  { ignores: ['dist/**', 'node_modules/**', '**/*.js'] },
  {
    files: ['nodes/**/*.ts'],
    languageOptions: {
      parser,
      ecmaVersion: 2020,
      sourceType: 'module',
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-console': 'off',
      'no-unused-vars': 'off',
      'no-undef': 'off',
    },
  },
];
