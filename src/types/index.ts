// Vue 3 项目类型定义

import type { Component } from 'vue'

// 基础类型定义
export interface Point {
  x: number
  y: number
}

export interface Size {
  width: number
  height: number
}

export interface Bounds {
  x: number
  y: number
  width: number
  height: number
}

// 图像信息类型
export interface ImageInfo {
  id: string
  filename: string
  name?: string
  image_w: number
  image_h: number
  width: number
  height: number
  tile_size?: number
  max_level?: number
  levels?: number
  format?: string
  size: number
  created_at?: string
  updated_at?: string
  status?: 'processing' | 'ready' | 'error'
  thumbnail?: string
  metadata?: Record<string, any>
}

// 标记点类型
export interface MarkerData {
  id: string
  x: number
  y: number
  rotation: number
  type: 'default' | 'custom' | 'roi' | 'measurement'
  color: string
  size: number
  label?: string
  metadata?: Record<string, any>
  created_at?: string
  updated_at?: string
}

// 坐标系统类型
export interface CoordinateTransform {
  imageToViewport: (point: Point) => Point | null
  viewportToImage: (point: Point) => Point | null
  imageToFabric: (point: Point) => Point | null
  fabricToImage: (point: Point) => Point | null
  validateTransform: (imagePoint: Point) => {
    valid: boolean
    original: Point
    fabric?: Point
    backToImage?: Point
    delta?: Point
    tolerance?: number
    error?: string
  }
}

// 查看器配置类型
export interface ViewerConfig {
  imageId: string
  mode: 'view' | 'edit'
  markers: MarkerData[]
  umPerPx: number
  debugMode?: boolean
  autoSave?: boolean
  readonly?: boolean
}

// 标记管理器接口
export interface MarkerManager {
  createMarker: (imagePoint: Point, options?: Partial<MarkerConfig>) => string | null
  removeMarker: (markerId: string) => void
  updateMarker: (markerId: string, updates: Partial<MarkerData>) => void
  getMarker: (markerId: string) => MarkerData | null
  getAllMarkers: () => MarkerData[]
  clearAllMarkers: () => void
  setMarkerImagePosition: (markerId: string, position: Point) => void
  getMarkerImagePosition: (markerId: string) => Point | null
}

// 标记配置类型
export interface MarkerConfig {
  size: number
  color: string
  rotation: number
  selectable: boolean
  type: MarkerData['type']
  scaleMode: 'image' | 'screen' // 修复为与JavaScript版本一致
  onMove?: (position: Point) => void
  onRotate?: (rotation: number, position: Point) => void
  onSelect?: (markerId: string) => void
  onDoubleClick?: (markerId: string, position: Point) => void
}

// API 响应类型
export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  message?: string
  error?: string
  code?: number
}

// 图像列表响应类型
export interface ImageListResponse {
  items: ImageInfo[]
  total: number
  page: number
  size: number
}

export interface UploadResponse extends ApiResponse {
  data?: {
    image_id: string
    filename: string
    status: string
    pattern?: string
    dimensions?: string
  }
}

export interface TileSource {
  width: number
  height: number
  tileWidth: number
  tileHeight: number
  minLevel: number
  maxLevel: number
  getTileUrl: (level: number, x: number, y: number) => string
}

// 事件类型
export interface ViewerEvents {
  'image-loaded': (imageInfo: ImageInfo) => void
  'marker-created': (marker: MarkerData) => void
  'marker-updated': (marker: MarkerData) => void
  'marker-deleted': (markerId: string) => void
  'marker-selected': (marker: MarkerData | null) => void
  'viewport-changed': (viewport: { zoom: number; center: Point; bounds: Bounds }) => void
  error: (error: Error) => void
}

// 组件 Props 类型
export interface TileImageViewerProps {
  imageId: string
  mode?: 'view' | 'edit'
  markers?: MarkerData[]
  umPerPx?: number
  debugMode?: boolean
  autoSave?: boolean
  readonly?: boolean
}

// 组件 Emits 类型 - Vue 3 标准格式
export type TileImageViewerEmits = {
  (e: 'update:markers', markers: MarkerData[]): void
  (e: 'marker-selected', marker: MarkerData | null): void
  (e: 'selection-change', selection: MarkerSelectionData): void
  (e: 'marker-moved', data: { markerId: string; position: Point }): void
  (e: 'marker-rotated', data: { markerId: string; rotation: number; position: Point }): void
  (e: 'markers-saved', result: { success: boolean; data?: MarkerData[]; error?: string }): void
  (e: 'markers-loaded', result: { success: boolean; data?: MarkerData[]; error?: string }): void
  (e: 'error', error: Error): void
  (e: 'ready'): void
  (e: 'fullscreen-change', fullscreen: boolean): void
}

// 选择数据类型
export interface MarkerSelectionData {
  cx: number
  cy: number
  sw: number
  sh: number
  angle: number
  markerId?: string
}

// 文件上传类型
export interface UploadFile {
  name: string
  size: number
  type: string
  file: File
  status: 'ready' | 'uploading' | 'processing' | 'success' | 'error'
  progress: number
  error?: string
  result?: ImageInfo
}

// 应用状态类型
export interface AppState {
  currentImageId: string | null
  images: ImageInfo[]
  loading: boolean
  error: string | null
}

// UI 状态类型
export interface UIState {
  sidebarCollapsed: boolean
  fullscreen: boolean
  theme: 'light' | 'dark'
  language: 'zh' | 'en'
}

// 工具类型
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P]
}

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>

export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>

// OpenSeadragon 相关类型增强
declare global {
  namespace OpenSeadragon {
    interface Viewer {
      fabricjsOverlay?: (options?: Record<string, unknown>) => unknown
  _fabricjsOverlayInfo?: Record<string, unknown>
    }
  }
}
