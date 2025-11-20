/**
 * 图片查看器组合式函数
 * Vue 3 Composition API 实现
 */

import {
  ref,
  onMounted,
  onBeforeUnmount,
  computed,
  watch,
  nextTick,
  readonly,
  type Ref,
  type ComputedRef,
  type DeepReadonly,
} from 'vue'
import OpenSeadragon from 'openseadragon'
import { fabric } from 'fabric'
import { FabricOverlay } from '@/utils/openseadragon-fabricjs-overlay'
import { CoordinateManager } from '@/utils/CoordinateManager'
import { MarkerManager } from '@/utils/MarkerManager'
import { useImageStore } from '@/stores/image'
import imageApi from '@/api/image' // 修改为默认导入
import type {
  TileImageViewerProps,
  TileImageViewerEmits,
  Point,
  MarkerData,
  ImageInfo,
  ViewerConfig,
  MarkerSelectionData,
} from '@/types'

// 定义 useImageViewer 返回类型
interface UseImageViewerReturn {
  // 状态
  viewer: DeepReadonly<Ref<OpenSeadragon.Viewer | null>>
  fabricOverlay: DeepReadonly<Ref<FabricOverlay | null>>
  coordinateManager: DeepReadonly<Ref<CoordinateManager | null>>
  markerManager: DeepReadonly<Ref<MarkerManager | null>>
  imageInfo: DeepReadonly<Ref<ImageInfo | null>>
  isInitialized: DeepReadonly<Ref<boolean>>
  loading: DeepReadonly<Ref<boolean>>
  error: DeepReadonly<Ref<string | null>>
  currentMarkerId: DeepReadonly<Ref<string | null>>

  // 计算属性
  isReady: ComputedRef<boolean>
  canEdit: ComputedRef<boolean>
  isReadonly: ComputedRef<boolean>
  debugMode: ComputedRef<boolean>

  // 方法
  initViewer: () => Promise<void>
  updateMarkersFromData: (markers: MarkerData[]) => void
  createDefaultMarker: () => MarkerData
  moveByMm: (deltaX: number, deltaY: number) => void
  moveBy: (deltaX: number, deltaY: number) => void
  setAngle: (angle: number) => void
  rotateBy: (deltaAngle: number) => void
  saveMarkers: () => Promise<{ success: boolean; data?: MarkerData[]; error?: string }>
  resetView: () => void
  getCurrentMarkerInfo: () => MarkerData | null
  destroyViewer: () => void
}

export function useImageViewer(
  containerRef: Ref<HTMLElement | null>,
  props: TileImageViewerProps,
  emit: TileImageViewerEmits
): UseImageViewerReturn {
  // 状态管理
  const imageStore = useImageStore()

  // 响应式状态
  const viewer = ref<OpenSeadragon.Viewer | null>(null)
  const fabricOverlay = ref<FabricOverlay | null>(null)
  const coordinateManager = ref<CoordinateManager | null>(null)
  const markerManager = ref<MarkerManager | null>(null)

  const imageInfo = ref<ImageInfo | null>(null)
  const isInitialized = ref(false)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const currentMarkerId = ref<string | null>(null)

  // 计算属性
  const isReady = computed(
    () =>
      !!(
        isInitialized.value &&
        viewer.value &&
        fabricOverlay.value &&
        coordinateManager.value &&
        markerManager.value
      )
  )

  const canEdit = computed(() => props.mode === 'edit')
  const isReadonly = computed(() => props.readonly || false)
  const debugMode = computed(() => props.debugMode || false)

  /**
   * 初始化查看器
   */
  const initViewer = async () => {
    if (!containerRef.value || !props.imageId) {
      console.warn('初始化查看器失败：缺少容器或图像ID')
      return
    }

    try {
      loading.value = true
      error.value = null

      // 销毁现有实例
      destroyViewer()

      // 加载图像信息
      const response = await imageApi.getImageInfo(props.imageId)
      if (!response.success || !response.data) {
        throw new Error('无法获取图像信息')
      }
      imageInfo.value = response.data

      if (!imageInfo.value) {
        throw new Error('无法获取图像信息')
      }

      // 创建瓦片源配置
      const tileSource = createTileSource(imageInfo.value)

      // 创建 OpenSeadragon 查看器
      viewer.value = OpenSeadragon({
        element: containerRef.value,
        tileSources: tileSource,
        // 🚀 使用本地资源避免 CDN 加载延迟
        prefixUrl: '/openseadragon-images/',
        showNavigationControl: true,
        showZoomControl: true,
        showHomeControl: true,
        showFullPageControl: false,
        showRotationControl: false,
        mouseNavEnabled: true,
        showNavigator: false,
        minZoomLevel: 0.1,
        maxZoomLevel: 10,
        visibilityRatio: 0.5,
        constrainDuringPan: false,
        // 🚀 优化渲染性能
        immediateRender: true,
        blendTime: 0.05, // 减少混合时间
        animationTime: 0.8, // 减少动画时间
        springStiffness: 8.0, // 增加弹性刚度
        crossOriginPolicy: 'Anonymous',
        debugMode: debugMode.value,
        // 🔧 禁用鼠标点击缩放，避免与Fabric.js事件冲突
        gestureSettingsMouse: {
          clickToZoom: false,
          dblClickToZoom: false,
        },
        // 保留触摸手势缩放功能
        gestureSettingsTouch: {
          pinchToZoom: true,
          flickEnabled: true,
          flickMinSpeed: 120,
          flickMomentum: 0.25,
        },
        // 🚀 优化瓦片加载性能
        loadTilesWhileDragging: false, // 拖拽时不加载瓦片
        preserveImageSizeOnResize: true, // 调整大小时保持图像尺寸
        timeout: 120000, // 增加超时时间到2分钟
      } as OpenSeadragon.Options) // 使用明确的类型定义

      // 等待图像加载完成
      await waitForImageLoad()

      // 🚀 优化初始化流程，减少不必要的延迟
      // 使用 nextTick 确保 DOM 更新完成
      await nextTick()

      // 并行初始化覆盖层和加载标记数据
      await Promise.all([
        initializeOverlays(),
        // 延迟加载标记数据，避免阻塞界面渲染
        new Promise((resolve) => setTimeout(resolve, 100)).then(() => loadMarkers()),
      ])

      isInitialized.value = true
      loading.value = false

      console.log('图像查看器初始化完成')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '初始化失败'
      const errorObj = err instanceof Error ? err : new Error(message)
      error.value = message
      loading.value = false
      emit('error', errorObj)
      console.error('初始化查看器失败:', err)
    }
  }

  /**
   * 创建瓦片源配置
   */
  const createTileSource = (imageInfo: ImageInfo) => {
    const width = imageInfo.image_w || imageInfo.width || 1024
    const height = imageInfo.image_h || imageInfo.height || 1024
    const tileSize = imageInfo.tile_size || 256

    return {
      width,
      height,
      tileWidth: tileSize,
      tileHeight: tileSize,
      minLevel: 0,
      maxLevel: Math.ceil(Math.log2(Math.max(width, height) / tileSize)),
      getTileUrl: (level: number, x: number, y: number) => {
        return `/api/v1/images/${props.imageId}/tiles/${level}/${x}/${y}.jpg`
      },
    }
  }

  /**
   * 等待图像加载
   * 🚀 优化加载超时和错误处理
   */
  const waitForImageLoad = (): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (!viewer.value) {
        reject(new Error('查看器未初始化'))
        return
      }

      // 🚀 减少超时时间，提高响应速度
      const timeout = setTimeout(() => {
        reject(new Error('图像加载超时，请检查网络连接或图像文件'))
      }, 15000) // 从30秒减少到15秒

      // 添加加载进度监听
      let hasResolved = false

      viewer.value.addHandler('open', () => {
        if (!hasResolved) {
          hasResolved = true
          clearTimeout(timeout)
          console.log('图像加载成功')
          resolve()
        }
      })

      viewer.value.addHandler('open-failed', (event: any) => {
        if (!hasResolved) {
          hasResolved = true
          clearTimeout(timeout)
          const errorMsg = `图像加载失败: ${event.message || '未知错误'}`
          console.error(errorMsg, event)
          reject(new Error(errorMsg))
        }
      })

      // 🚀 添加瓦片加载错误监听
      viewer.value.addHandler('tile-load-failed', (event: { message?: string; tile?: unknown }) => {
        console.warn('瓦片加载失败:', event)
        // 不立即拒绝，允许其他瓦片继续加载
      })
    })
  }

  /**
   * 初始化覆盖层和管理器
   */
  const initializeOverlays = async () => {
    if (!viewer.value || !imageInfo.value) {
      throw new Error('查看器或图像信息未就绪')
    }

    try {
      // 创建 Fabric 覆盖层
      fabricOverlay.value = new FabricOverlay(viewer.value, {
        static: false,
        fabricCanvasOptions: {
          selection: false,
          interactive: true,
          allowTouchScrolling: false,
        },
      })

      // 等待覆盖层就绪
      await nextTick()

      // 创建坐标管理器
      if (!viewer.value || !fabricOverlay.value) {
        throw new Error('Viewer or FabricOverlay is not available')
      }
      coordinateManager.value = new CoordinateManager(
        viewer.value,
        fabricOverlay.value as FabricOverlay
      )
      coordinateManager.value.initialize()
      coordinateManager.value.setDebugMode(debugMode.value)

      // 创建标记管理器
      const fabricCanvas = fabricOverlay.value.fabricCanvas()
      if (!coordinateManager.value || !imageInfo.value) {
        throw new Error('CoordinateManager or ImageInfo is not available')
      }
      markerManager.value = new MarkerManager(
        coordinateManager.value as CoordinateManager,
        fabricCanvas,
        imageInfo.value
      )
      markerManager.value.setDebugMode(debugMode.value)
      // 设置最小和最大缩放比例
      markerManager.value.setMinScale(0.1)
      markerManager.value.setMaxScale(5.0)

      // 设置交互性
      updateInteractivity()

      console.log('覆盖层和管理器初始化完成')
    } catch (error: unknown) {
      console.error('初始化覆盖层失败:', error)
      throw error
    }
  }

  /**
   * 加载标记数据
   */
  const loadMarkers = async () => {
    if (!props.imageId || !markerManager.value) return

    try {
      // 优先使用 props 传入的标记数据
      if (props.markers && props.markers.length > 0) {
        updateMarkersFromData(props.markers)
        return
      }

      // 从服务器加载标记数据
      const markersResponse = await imageApi.getMarkers(props.imageId)
      const savedMarkers =
        markersResponse.success && markersResponse.data ? markersResponse.data : []

      if (savedMarkers.length > 0) {
        updateMarkersFromData([...savedMarkers])
      } else {
        // 如果没有保存的标记，创建默认标记
        try {
          createDefaultMarker()
        } catch (error) {
          console.warn('创建默认标记失败:', error)
        }
      }
    } catch (error: unknown) {
      console.warn('加载标记数据失败:', error)
      // 加载失败时创建默认标记
      try {
        createDefaultMarker()
      } catch (error: unknown) {
        console.warn('创建默认标记失败:', error)
      }
    }
  }

  /**
   * 从数据更新标记
   */
  const updateMarkersFromData = (markersData: MarkerData[]) => {
    if (!markerManager.value) return

    try {
      // 清除现有标记
      markerManager.value.clearAllMarkers()
      currentMarkerId.value = null

      // 创建新标记
      markersData.forEach((markerData, index) => {
        const imagePoint = { x: markerData.x, y: markerData.y }
        const markerId = markerManager.value!.createMarker(imagePoint, {
          size: markerData.size,
          color: markerData.color,
          rotation: markerData.rotation,
          type: markerData.type,
          selectable: canEdit.value && !isReadonly.value,
        })

        // 设置第一个为当前标记
        if (index === 0 && markerId) {
          currentMarkerId.value = markerId
          emitSelectionChange(markerId)
        }
      })

      console.log('标记数据更新完成:', markersData.length)
    } catch (error: unknown) {
      console.error('更新标记数据失败:', error)
    }
  }

  /**
   * 创建默认标记
   */
  const createDefaultMarker = (): MarkerData => {
    if (!markerManager.value || !viewer.value || !imageInfo.value) {
      throw new Error('标记管理器、查看器或图像信息未初始化')
    }

    try {
      // 获取视图中心点的图像坐标
      const viewportCenter = viewer.value.viewport.getCenter()
      const tiledImage = viewer.value.world.getItemAt(0)
      const imageCenterPoint = tiledImage.viewportToImageCoordinates(
        viewportCenter.x,
        viewportCenter.y
      )

      const markerId = markerManager.value.createMarker(
        { x: imageCenterPoint.x, y: imageCenterPoint.y },
        {
          size: 100,
          color: '#FF4500',
          rotation: 0,
          type: 'default',
          selectable: canEdit.value && !isReadonly.value,
        }
      )

      if (markerId) {
        currentMarkerId.value = markerId
        emitSelectionChange(markerId)
        console.log('默认标记创建完成')

        // 返回创建的标记数据
        const markerData = markerManager.value.getMarker(markerId)
        if (markerData) {
          return markerData
        }
      }

      throw new Error('标记创建失败')
    } catch (error: unknown) {
      console.error('创建默认标记失败:', error)
      throw error
    }
  }

  /**
   * 更新交互性
   */
  const updateInteractivity = () => {
    if (!fabricOverlay.value) return

    const fabricCanvas = fabricOverlay.value.fabricCanvas()
    if (!(fabricCanvas instanceof fabric.Canvas)) return

    const interactive = canEdit.value && !isReadonly.value

    fabricCanvas.forEachObject((obj) => {
      obj.set({
        selectable: interactive,
        hasControls: interactive,
        hasBorders: interactive,
      })
    })

    fabricCanvas.selection = false // 始终禁用多选
    fabricCanvas.requestRenderAll()
  }

  /**
   * 发射选择变化事件
   */
  const emitSelectionChange = (markerId: string | null) => {
    if (!markerId || !markerManager.value) {
      emit('selection-change', { cx: 0, cy: 0, sw: 40, sh: 40, angle: 0 })
      return
    }

    const marker = markerManager.value.getMarker(markerId)
    if (!marker) return

    const selectionData: MarkerSelectionData = {
      cx: marker.x,
      cy: marker.y,
      sw: marker.size,
      sh: marker.size,
      angle: marker.rotation,
      markerId,
    }

    emit('selection-change', selectionData)
    emit('marker-selected', marker)
  }

  /**
   * 移动标记（毫米单位）
   */
  const moveByMm = (dxMm: number, dyMm: number) => {
    if (!currentMarkerId.value || !markerManager.value) return

    const umPerPx = props.umPerPx || 0.25
    const dxPx = (dxMm * 1000) / umPerPx
    const dyPx = (dyMm * 1000) / umPerPx

    moveBy(dxPx, dyPx)
  }

  /**
   * 移动标记（像素单位）
   */
  const moveBy = (dxPx: number, dyPx: number) => {
    if (!currentMarkerId.value || !markerManager.value) return

    const currentPosition = markerManager.value.getMarkerImagePosition(currentMarkerId.value)
    if (!currentPosition) return

    const newPosition = {
      x: currentPosition.x + dxPx,
      y: currentPosition.y + dyPx,
    }

    markerManager.value.setMarkerImagePosition(currentMarkerId.value, newPosition)
    emitSelectionChange(currentMarkerId.value)
  }

  /**
   * 设置标记角度
   */
  const setAngle = (angle: number) => {
    if (!currentMarkerId.value || !markerManager.value) return

    markerManager.value.updateMarker(currentMarkerId.value, { rotation: angle })
    emitSelectionChange(currentMarkerId.value)
  }

  /**
   * 旋转标记
   */
  const rotateBy = (deltaAngle: number) => {
    if (!currentMarkerId.value || !markerManager.value) return

    const marker = markerManager.value.getMarker(currentMarkerId.value)
    if (!marker) return

    const newAngle = (marker.rotation + deltaAngle) % 360
    setAngle(newAngle)
  }

  /**
   * 保存标记
   */
  const saveMarkers = async () => {
    if (!props.imageId || !markerManager.value) {
      return { success: false, message: '无图像ID或标记管理器未初始化' }
    }

    try {
      const markers = markerManager.value.getAllMarkers()
      const response = await imageApi.saveMarkers(props.imageId, markers)
      const success = response.success

      if (success) {
        emit('markers-saved', { success: true, data: markers })
      }

      return { success, data: markers }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '保存失败'
      emit('markers-saved', { success: false, error: message })
      return { success: false, error: message }
    }
  }

  /**
   * 重置视图
   */
  const resetView = () => {
    if (viewer.value) {
      viewer.value.viewport.goHome()
    }
  }

  /**
   * 获取当前标记信息
   */
  const getCurrentMarkerInfo = () => {
    if (!currentMarkerId.value || !markerManager.value) return null
    return markerManager.value.getMarker(currentMarkerId.value)
  }

  /**
   * 销毁查看器
   */
  const destroyViewer = () => {
    try {
      if (markerManager.value) {
        markerManager.value.destroy()
        markerManager.value = null
      }

      if (coordinateManager.value) {
        coordinateManager.value.destroy()
        coordinateManager.value = null
      }

      if (fabricOverlay.value) {
        fabricOverlay.value.destroy()
        fabricOverlay.value = null
      }

      if (viewer.value) {
        viewer.value.destroy()
        viewer.value = null
      }

      isInitialized.value = false
      currentMarkerId.value = null
      imageInfo.value = null

      console.log('查看器已销毁')
    } catch (error: unknown) {
      console.warn('销毁查看器时出现错误:', error)
    }
  }

  // 生命周期钩子
  onMounted(() => {
    if (props.imageId) {
      initViewer()
    }
  })

  onBeforeUnmount(() => {
    destroyViewer()
  })

  // 监听属性变化 - 在所有函数定义完成后设置
  watch(
    () => props.imageId,
    (newImageId) => {
      if (newImageId && newImageId !== imageInfo.value?.id) {
        initViewer()
      }
    },
    { immediate: true }
  )

  watch(
    () => props.markers,
    (newMarkers) => {
      if (isReady.value && newMarkers && Array.isArray(newMarkers)) {
        updateMarkersFromData(newMarkers)
      }
    },
    { deep: true }
  )

  watch(
    () => props.mode,
    (newMode) => {
      updateInteractivity()
    }
  )

  return {
    // 状态
    viewer: readonly(viewer),
    fabricOverlay: readonly(fabricOverlay),
    coordinateManager: readonly(coordinateManager),
    markerManager: readonly(markerManager),
    imageInfo: readonly(imageInfo),
    isInitialized: readonly(isInitialized),
    loading: readonly(loading),
    error: readonly(error),
    currentMarkerId: readonly(currentMarkerId),

    // 计算属性
    isReady,
    canEdit,
    isReadonly,
    debugMode,

    // 方法
    initViewer,
    updateMarkersFromData,
    createDefaultMarker,
    moveByMm,
    moveBy,
    setAngle,
    rotateBy,
    saveMarkers,
    resetView,
    getCurrentMarkerInfo,
    destroyViewer,
  }
}
