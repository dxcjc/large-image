import { createApp } from 'vue'
import { createPinia } from 'pinia'
import router from './router'

// Element Plus 样式
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'

// 自定义样式
import '@/styles/index.scss'

import App from './App.vue'

// 创建应用实例
const app = createApp(App)

// 使用 Pinia 状态管理
app.use(createPinia())

// 使用路由
app.use(router)

// 全局配置
app.config.globalProperties.$appVersion = import.meta.env.VITE_APP_VERSION || '3.0.0'
app.config.globalProperties.$buildTime = new Date().toISOString()

// 全局错误处理
app.config.errorHandler = (error, instance, info) => {
  console.error('Vue Global Error:', error)
  console.error('Error Info:', info)
  console.error('Component Instance:', instance)

  // 可以在这里集成错误上报服务
  if (import.meta.env.PROD) {
    // 生产环境错误上报
    // reportError(error, info)
  }
}

// 挂载应用
app.mount('#app')
