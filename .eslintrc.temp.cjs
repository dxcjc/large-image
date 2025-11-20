/* eslint-env node */
require('@rushstack/eslint-patch/modern-module-resolution')

module.exports = {
  root: true,
  'extends': [
    'eslint:recommended',
    '@vue/eslint-config-typescript'
  ],
  parserOptions: {
    ecmaVersion: 'latest'
  },
  env: {
    node: true,
    browser: true,
    es2022: true
  },
  globals: {
    // Auto-imported from unplugin-auto-import
    defineProps: 'readonly',
    defineEmits: 'readonly',
    defineExpose: 'readonly',
    withDefaults: 'readonly',
    ref: 'readonly',
    computed: 'readonly',
    reactive: 'readonly',
    readonly: 'readonly',
    watch: 'readonly',
    watchEffect: 'readonly',
    onMounted: 'readonly',
    onUnmounted: 'readonly',
    onBeforeMount: 'readonly',
    onBeforeUnmount: 'readonly',
    onUpdated: 'readonly',
    onBeforeUpdate: 'readonly',
    nextTick: 'readonly',
    inject: 'readonly',
    provide: 'readonly',
    toRef: 'readonly',
    toRefs: 'readonly',
    unref: 'readonly',
    isRef: 'readonly',
    shallowRef: 'readonly',
    triggerRef: 'readonly',
    customRef: 'readonly',
    markRaw: 'readonly',
    toRaw: 'readonly',
    isProxy: 'readonly',
    isReactive: 'readonly',
    isReadonly: 'readonly',
    shallowReactive: 'readonly',
    shallowReadonly: 'readonly'
  },
  rules: {
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/no-unused-vars': 'warn',
    'no-unused-vars': 'off',
    'prefer-const': 'warn',
    'no-var': 'error',
    'no-console': 'off'
  }
}