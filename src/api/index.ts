// API 服务基础配置
import axios from 'axios'
import type { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios'
import { ElMessage, ElLoading } from 'element-plus'
import type { LoadingInstance } from 'element-plus/es/components/loading/src/loading'
import type { ApiResponse } from '@/types'

// 创建 axios 实例
const request: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// 加载实例
let loadingInstance: LoadingInstance | null = null
let loadingCount = 0

// 显示加载
const showLoading = () => {
  if (loadingCount === 0) {
    loadingInstance = ElLoading.service({
      text: '加载中...',
      background: 'rgba(0, 0, 0, 0.7)',
    })
  }
  loadingCount++
}

// 隐藏加载
const hideLoading = () => {
  loadingCount--
  if (loadingCount <= 0) {
    loadingCount = 0
    if (loadingInstance) {
      loadingInstance.close()
      loadingInstance = null
    }
  }
}

// 后端响应数据的基础结构（用于类型收窄）
interface BackendResponse {
  success?: boolean
  data?: unknown
  error?: string
  code?: number
  message?: string
}

// 请求拦截器
request.interceptors.request.use(
  (config) => {
    // 如果配置了显示加载，则显示
    if (config.meta?.showLoading) {
      showLoading()
    }

    // 添加认证 token
    const token = localStorage.getItem('token')
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }

    return config
  },
  (error) => {
    hideLoading()
    return Promise.reject(error)
  }
)

// 响应拦截器
request.interceptors.response.use(
  (response: AxiosResponse): AxiosResponse => {
    hideLoading()

    // 检查后端是否返回了标准的 ApiResponse 格式
    if (response.data && typeof response.data === 'object') {
      const backendData = response.data as BackendResponse
      const { success, data, error, code, message } = backendData

      // 如果后端返回了 success 字段，转换为标准格式
      if (success !== undefined) {
        if (success) {
          response.data = {
            success: true,
            data,
            message: message || '请求成功',
          } as ApiResponse<unknown>
        } else {
          // 后端返回的业务错误
          const errorMsg = error || message || '请求失败'
          ElMessage.error(errorMsg)
          return Promise.reject({
            success: false,
            message: errorMsg,
            error: errorMsg,
            code,
          }) as never
        }
      }

      // 兼容旧格式：检查 code 字段
      else if (code !== undefined) {
        if (code === 0) {
          response.data = {
            success: true,
            data: data || response.data,
            message: message || '请求成功',
          } as ApiResponse<unknown>
        } else {
          // 业务错误
          const errorMsg = message || '请求失败'
          ElMessage.error(errorMsg)
          return Promise.reject({
            success: false,
            message: errorMsg,
            error: errorMsg,
            code,
          }) as never
        }
      }

      // 默认处理：包装为标准格式
      else {
        response.data = {
          success: true,
          data: response.data,
          message: '请求成功',
        } as ApiResponse<unknown>
      }
    } else {
      // 非对象数据，直接包装
      response.data = {
        success: true,
        data: response.data,
        message: '请求成功',
      } as ApiResponse<unknown>
    }

    return response
  },
  (error): Promise<never> => {
    hideLoading()

    const result: ApiResponse<never> = {
      success: false,
      message: '请求失败',
      error: '请求失败',
    }

    // 网络错误
    if (error.code === 'NETWORK_ERROR') {
      ElMessage.error('网络连接失败，请检查网络设置')
      result.message = '网络连接失败'
      result.error = '网络连接失败'
      return Promise.reject(result)
    }

    // HTTP 状态码错误
    const { status, statusText } = error.response || {}

    switch (status) {
      case 401:
        ElMessage.error('登录已过期，请重新登录')
        localStorage.removeItem('token')
        window.location.href = '/login'
        result.message = '登录已过期'
        break
      case 403:
        ElMessage.error('权限不足，无法访问该资源')
        result.message = '权限不足'
        break
      case 404:
        ElMessage.error('请求的资源不存在')
        result.message = '资源不存在'
        break
      case 500:
        ElMessage.error('服务器内部错误，请稍后重试')
        result.message = '服务器内部错误'
        break
      case 502:
      case 503:
      case 504:
        ElMessage.error('服务器暂时不可用，请稍后重试')
        result.message = '服务器暂时不可用'
        break
      default:
        ElMessage.error(error.message || statusText || '请求失败')
        result.message = error.message || statusText || '请求失败'
    }

    result.error = result.message
    return Promise.reject(result)
  }
)

// 扩展 AxiosRequestConfig 类型
declare module 'axios' {
  interface AxiosRequestConfig {
    meta?: {
      showLoading?: boolean
      skipErrorHandler?: boolean
    }
  }
}

// 包装请求方法以提供类型安全
const api = {
  get: <T = unknown>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> => {
    return request.get(url, config).then((response) => response.data as ApiResponse<T>)
  },
  post: <T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<ApiResponse<T>> => {
    return request.post(url, data, config).then((response) => response.data as ApiResponse<T>)
  },
  put: <T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<ApiResponse<T>> => {
    return request.put(url, data, config).then((response) => response.data as ApiResponse<T>)
  },
  delete: <T = unknown>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> => {
    return request.delete(url, config).then((response) => response.data as ApiResponse<T>)
  },
  patch: <T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<ApiResponse<T>> => {
    return request.patch(url, data, config).then((response) => response.data as ApiResponse<T>)
  },
}

export default api
