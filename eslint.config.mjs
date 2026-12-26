import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'flask_backend/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
