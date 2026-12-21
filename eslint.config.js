const eslint = require('@eslint/js');
const tseslint = require('typescript-eslint');
const eslintConfigPrettier = require('eslint-config-prettier/flat');
const jestPlugin = require('eslint-plugin-jest');
const { importX, createNodeResolver } = require('eslint-plugin-import-x');
const {
  createTypeScriptImportResolver,
} = require('eslint-import-resolver-typescript');

module.exports = tseslint.config(
  {
    ignores: ['**/dist/**', '**/coverage/**', '**/*.js'],
  },
  eslint.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  eslintConfigPrettier,
  importX.flatConfigs.recommended,
  importX.flatConfigs.typescript,
  {
    settings: {
      'import-x/resolver-next': [
        createTypeScriptImportResolver(),
        createNodeResolver(),
      ],
    },
  },
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ['tsdown.config.mts'],
        },
        tsconfigRootDir: __dirname,
      },
    },
  },
  {
    rules: {
      curly: ['error', 'all'],
    },
  },
  {
    // disable type-aware linting on JS files
    files: ['**/*.js', '**/*.cjs', '**/*.mjs'],
    extends: [eslint.configs.recommended],
  },
  {
    // enable jest rules on test files
    files: ['src/tests/**'],
    extends: [jestPlugin.configs['flat/recommended']],
  },
);
