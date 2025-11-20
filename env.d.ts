/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const component: DefineComponent<{}, {}, any>
  export default component
}

// 全局类型声明
declare global {
  interface Window {
    __APP_VERSION__: string
    __BUILD_TIME__: string
  }

  // Vite 全局变量
  const __APP_VERSION__: string
  const __BUILD_TIME__: string
}

// 环境变量类型声明
interface ImportMetaEnv {
  readonly VITE_APP_TITLE: string
  readonly VITE_API_BASE_URL: string
  readonly VITE_UPLOAD_MAX_SIZE: number
  readonly VITE_TILE_SIZE: number
  readonly VITE_DEBUG: boolean
  // 更多环境变量...
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
