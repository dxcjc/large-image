<template>
  <div id="app" :class="{ dark: isDark }">
    <RouterView />
  </div>
</template>

<script setup lang="ts">
  import { useDark, useToggle } from '@vueuse/core'

  // 主题切换
  const isDark = useDark({
    selector: 'body',
    attribute: 'theme',
    valueDark: 'dark',
    valueLight: 'light',
  })

  const toggleDark = useToggle(isDark)

  // 暴露给全局使用
  provide('theme', {
    isDark: readonly(isDark),
    toggleDark,
  })
</script>

<style lang="scss">
  #app {
    height: 100vh;
    width: 100vw;
    overflow: hidden;
    background-color: var(--el-bg-color);
    color: var(--el-text-color-primary);
    transition:
      background-color 0.3s,
      color 0.3s;

    &.dark {
      background-color: var(--el-bg-color);
    }
  }

  // 全局样式重置
  * {
    box-sizing: border-box;
  }

  body,
  html {
    margin: 0;
    padding: 0;
    height: 100%;
    font-family:
      'Helvetica Neue', Helvetica, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', '微软雅黑',
      Arial, sans-serif;
  }

  // 滚动条样式
  ::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  ::-webkit-scrollbar-track {
    background: var(--el-border-color-lighter);
  }

  ::-webkit-scrollbar-thumb {
    background: var(--el-border-color);
    border-radius: 3px;
  }

  ::-webkit-scrollbar-thumb:hover {
    background: var(--el-border-color-dark);
  }
</style>
