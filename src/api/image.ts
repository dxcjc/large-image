// 图像相关 API
import request from './index'
import type { ApiResponse, ImageInfo, MarkerData, UploadResponse } from '@/types'

// 后端原始图像数据结构（用于类型收窄）
interface RawImageItem {
  id: string
  filename: string
  width: number
  height: number
  status?: string
}

// 验证是否为完整的 ImageInfo 对象
const isImageInfo = (item: unknown): item is ImageInfo => {
  if (!item || typeof item !== 'object') return false

  const obj = item as Record<string, unknown>
  return (
    typeof obj.id === 'string' &&
    typeof obj.filename === 'string' &&
    typeof obj.image_w === 'number' &&
    typeof obj.image_h === 'number' &&
    typeof obj.width === 'number' &&
    typeof obj.height === 'number'
  )
}

// 验证是否为原始图像数据
const isRawImageItem = (item: unknown): item is RawImageItem => {
  if (!item || typeof item !== 'object') return false

  const obj = item as Record<string, unknown>
  return (
    typeof obj.id === 'string' &&
    typeof obj.filename === 'string' &&
    typeof obj.width === 'number' &&
    typeof obj.height === 'number'
  )
}

// 将原始数据转换为 ImageInfo
const convertToImageInfo = (raw: RawImageItem): ImageInfo => {
  return {
    id: raw.id,
    filename: raw.filename,
    name: raw.filename,
    image_w: raw.width,
    image_h: raw.height,
    width: raw.width,
    height: raw.height,
    size: 0,
    status: 'ready',
  }
}

const imageApi = {
  // 获取图像列表
  async getImageList(config?: {
    page?: number
    size?: number
    status?: string
  }): Promise<ApiResponse<ImageInfo[]>> {
    // 构建查询参数
    const params = new URLSearchParams()
    if (config?.page) params.append('page', config.page.toString())
    if (config?.size) params.append('size', config.size.toString())
    if (config?.status) params.append('status', config.status)

    const queryString = params.toString()
    const url = queryString ? `/images?${queryString}` : '/images'

    const response = await request.get<ImageInfo[] | RawImageItem[]>(url)

    // 处理后端返回的数据结构
    if (response.success && Array.isArray(response.data)) {
      const items: ImageInfo[] = response.data.map((item: unknown) => {
        // 检查是否已经是完整的 ImageInfo 格式
        if (isImageInfo(item)) {
          return {
            ...item,
            status: item.status || 'ready',
          }
        }

        // 如果是原始格式，进行转换
        if (isRawImageItem(item)) {
          return convertToImageInfo(item)
        }

        // 兜底处理：尝试从未知结构中提取数据
        const obj = item as Record<string, unknown>
        const rawData: RawImageItem = {
          id: String(obj.id || ''),
          filename: String(obj.filename || obj.name || ''),
          width: Number(obj.width || obj.image_w || 0),
          height: Number(obj.height || obj.image_h || 0),
          status: String(obj.status || 'ready'),
        }

        return convertToImageInfo(rawData)
      })

      return {
        success: true,
        data: items,
      }
    }

    return response as ApiResponse<ImageInfo[]>
  },

  // 获取图像详情
  async getImageInfo(imageId: string): Promise<ApiResponse<ImageInfo>> {
    const response = await request.get<ImageInfo | RawImageItem>(`/images/${imageId}/info`)

    // 处理后端返回的数据结构
    if (response.success && response.data) {
      // 检查是否已经是完整的 ImageInfo 格式
      if (isImageInfo(response.data)) {
        return {
          success: true,
          data: {
            ...response.data,
            status: response.data.status || 'ready',
          },
        }
      }

      // 如果是原始格式，进行转换
      if (isRawImageItem(response.data)) {
        return {
          success: true,
          data: convertToImageInfo(response.data),
        }
      }

      // 兜底处理
      const obj = response.data as Record<string, unknown>
      const rawData: RawImageItem = {
        id: String(obj.id || ''),
        filename: String(obj.filename || obj.name || ''),
        width: Number(obj.width || obj.image_w || 0),
        height: Number(obj.height || obj.image_h || 0),
        status: String(obj.status || 'ready'),
      }

      return {
        success: true,
        data: convertToImageInfo(rawData),
      }
    }

    return response as ApiResponse<ImageInfo>
  },

  // 上传图像
  async uploadImage(
    file: File,
    onProgress?: (progress: number) => void
  ): Promise<ApiResponse<UploadResponse>> {
    const formData = new FormData()
    formData.append('image', file)

    return request.post<UploadResponse>('/images/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total)
          onProgress(progress)
        }
      },
    })
  },

  // 删除图像
  async deleteImage(imageId: string): Promise<ApiResponse<void>> {
    return request.delete(`/images/${imageId}`)
  },

  // 获取图像标记列表
  async getImageMarkers(imageId: string): Promise<ApiResponse<MarkerData[]>> {
    return request.get<MarkerData[]>(`/images/${imageId}/markers`)
  },

  // 保存图像标记
  async saveImageMarkers(imageId: string, markers: MarkerData[]): Promise<ApiResponse<void>> {
    return request.post(`/images/${imageId}/markers`, { markers })
  },

  // 添加单个标记
  async addMarker(
    imageId: string,
    marker: Omit<MarkerData, 'id'>
  ): Promise<ApiResponse<MarkerData>> {
    return request.post<MarkerData>(`/images/${imageId}/markers`, marker)
  },

  // 更新标记
  async updateMarker(
    imageId: string,
    markerId: string,
    marker: Partial<MarkerData>
  ): Promise<ApiResponse<MarkerData>> {
    return request.put<MarkerData>(`/images/${imageId}/markers/${markerId}`, marker)
  },

  // 删除标记
  async deleteMarker(imageId: string, markerId: string): Promise<ApiResponse<void>> {
    return request.delete(`/images/${imageId}/markers/${markerId}`)
  },

  // 获取图像瓦片
  async getImageTile(imageId: string, level: number, x: number, y: number): Promise<Blob> {
    const response = await fetch(`/api/v1/images/${imageId}/tiles/${level}/${x}/${y}.jpg`)
    if (!response.ok) {
      throw new Error(`获取瓦片失败: ${response.statusText}`)
    }
    return response.blob()
  },

  // 获取图像缩略图
  async getImageThumbnail(imageId: string, size = 200): Promise<string> {
    const response = await fetch(`/api/v1/images/${imageId}/thumbnail?size=${size}`)
    if (!response.ok) {
      throw new Error(`获取缩略图失败: ${response.statusText}`)
    }
    const blob = await response.blob()
    return URL.createObjectURL(blob)
  },

  // 获取图像元数据
  async getImageMetadata(imageId: string): Promise<ApiResponse<Record<string, unknown>>> {
    return request.get<Record<string, unknown>>(`/images/${imageId}/metadata`)
  },

  // 更新图像元数据
  async updateImageMetadata(
    imageId: string,
    metadata: Record<string, unknown>
  ): Promise<ApiResponse<void>> {
    return request.put(`/images/${imageId}/metadata`, metadata)
  },

  // 批量删除图像
  async batchDeleteImages(imageIds: string[]): Promise<ApiResponse<void>> {
    return request.post('/images/batch-delete', { imageIds })
  },

  // 复制图像
  async duplicateImage(imageId: string, newName?: string): Promise<ApiResponse<ImageInfo>> {
    return request.post<ImageInfo>(`/images/${imageId}/duplicate`, { newName })
  },

  // 重命名图像
  async renameImage(imageId: string, newName: string): Promise<ApiResponse<ImageInfo>> {
    return request.put<ImageInfo>(`/images/${imageId}/rename`, { newName })
  },

  // 获取图像处理状态
  async getImageProcessingStatus(
    imageId: string
  ): Promise<ApiResponse<{ status: string; progress: number }>> {
    return request.get<{ status: string; progress: number }>(`/images/${imageId}/processing-status`)
  },

  // 重新处理图像
  async reprocessImage(imageId: string): Promise<ApiResponse<void>> {
    return request.post(`/images/${imageId}/reprocess`)
  },

  // 导出标记数据
  async exportMarkers(imageId: string, format = 'json'): Promise<ApiResponse<string>> {
    return request.get<string>(`/images/${imageId}/markers/export?format=${format}`)
  },

  // 导入标记数据
  async importMarkers(
    imageId: string,
    markersData: string,
    format = 'json'
  ): Promise<ApiResponse<MarkerData[]>> {
    return request.post<MarkerData[]>(`/images/${imageId}/markers/import`, {
      data: markersData,
      format,
    })
  },

  // 获取图像统计信息
  async getImageStats(imageId: string): Promise<
    ApiResponse<{
      markerCount: number
      fileSize: number
      dimensions: { width: number; height: number }
      createdAt: string
      lastModified: string
    }>
  > {
    return request.get(`/images/${imageId}/stats`)
  },

  // 获取标记数据（别名方法，兼容useImageViewer.ts）
  async getMarkers(imageId: string): Promise<ApiResponse<MarkerData[]>> {
    return this.getImageMarkers(imageId)
  },

  // 生成测试图像
  async generateTestImage(config: {
    width?: number
    height?: number
    pattern?: string
    colors?: string[]
    name?: string
  }): Promise<ApiResponse<ImageInfo>> {
    return request.post('/images/generate-test', config)
  },

  // 保存标记数据（别名方法，兼容useImageViewer.ts）
  async saveMarkers(imageId: string, markers: MarkerData[]): Promise<ApiResponse<void>> {
    return this.saveImageMarkers(imageId, markers)
  },
}

// 默认导出，兼容现有的导入方式
export default imageApi
