import OpenSeadragon from 'openseadragon'
import type { FabricOverlay } from './openseadragon-fabricjs-overlay'
import type { Point, CoordinateTransform } from '@/types/index'

/**
 * 坐标管理器 - Vue 3 + TypeScript 重构版本
 * 负责各坐标系统之间的精确转换
 */
export class CoordinateManager implements CoordinateTransform {
  private viewer: OpenSeadragon.Viewer
  private fabricOverlay: FabricOverlay
  private tiledImage: OpenSeadragon.TiledImage | null = null
  private fabricCanvas: fabric.Canvas | fabric.StaticCanvas | null = null
  private isReady = false
  private viewportChangeHandlers: Array<() => void> = []
  private debugMode = true
  private destroyed = false

  constructor(viewer: OpenSeadragon.Viewer, fabricOverlay: FabricOverlay) {
    this.viewer = viewer
    this.fabricOverlay = fabricOverlay
  }

  /**
   * 初始化坐标管理器
   */
  initialize(): void {
    if (this.destroyed) return

    this.tiledImage = this.viewer.world.getItemAt(0)
    this.fabricCanvas = this.fabricOverlay.fabricCanvas()
    this.isReady = !!(this.tiledImage && this.fabricCanvas)

    if (!this.isReady) {
      console.warn('CoordinateManager: 初始化失败，缺少必要组件')
      return
    }

    this.bindEvents()

    if (this.debugMode) {
      console.log('CoordinateManager: 初始化完成', {
        tiledImage: !!this.tiledImage,
        fabricCanvas: !!this.fabricCanvas,
        canvasSize: this.fabricCanvas
          ? {
              width: this.fabricCanvas.getWidth(),
              height: this.fabricCanvas.getHeight(),
            }
          : null,
      })
    }
  }

  /**
   * 绑定事件监听
   */
  private bindEvents(): void {
    if (this.destroyed) return

    // 监听视图变化事件
    const updateHandler = () => {
      if (!this.destroyed) {
        console.log('%c[CoordinateManager] 视图变化事件触发', 'background: #2196f3; color: white;')
        this.onViewportChange()
      }
    }

    // 添加更多事件监听，确保捕获所有视图变化
    this.viewer.addHandler('update-viewport', updateHandler)
    this.viewer.addHandler('animation-finish', updateHandler)
    this.viewer.addHandler('zoom', updateHandler)
    this.viewer.addHandler('pan', updateHandler)
    this.viewer.addHandler('resize', updateHandler)
    this.viewer.addHandler('animation', updateHandler)

    // 监听世界项目变化（图像加载完成后）
    this.viewer.world.addHandler('add-item', () => {
      console.log('%c[CoordinateManager] 图像项目添加', 'background: #2196f3; color: white;')
      this.tiledImage = this.viewer.world.getItemAt(0)
      updateHandler()
    })

    // 清理函数
    const cleanup = () => {
      this.viewer.removeHandler('update-viewport', updateHandler)
      this.viewer.removeHandler('animation-finish', updateHandler)
      this.viewer.removeHandler('zoom', updateHandler)
      this.viewer.removeHandler('pan', updateHandler)
      this.viewer.removeHandler('resize', updateHandler)
      this.viewer.removeHandler('animation', updateHandler)
      this.viewer.world.removeAllHandlers('add-item')
    }

    // 存储清理函数
    this.viewportChangeHandlers.push(cleanup)

    // 立即触发一次更新
    setTimeout(updateHandler, 100)
  }

  /**
   * 获取当前图像缩放比例
   * imageZoom=1 表示 1 图像像素对应 1 屏幕像素。
   */
  getImageZoom(): number {
    if (!this.viewer || !this.tiledImage) {
      console.warn(
        '%c[CoordinateManager] 获取图像缩放失败: viewer或tiledImage不可用',
        'background: #2196f3; color: white;'
      )
      return 1
    }

    try {
      const viewportZoom = this.viewer.viewport.getZoom(true)
      const imageZoom = this.tiledImage.viewportToImageZoom(viewportZoom)

      if (this.debugMode) {
        console.log('%c[CoordinateManager] 当前图像缩放:', 'background: #2196f3; color: white;', {
          viewportZoom: viewportZoom.toFixed(4),
          imageZoom: imageZoom.toFixed(4),
        })
      }

      return imageZoom
    } catch (error) {
      console.warn(
        '%c[CoordinateManager] 获取图像缩放失败:',
        'background: #2196f3; color: white;',
        error
      )
      return 1
    }
  }

  /**
   * 图像坐标转换为视口坐标
   */
  imageToViewport(point: Point): Point | null {
    if (!this.isReady || !this.tiledImage || !point) {
      this.warn('图像到视口坐标转换失败：管理器未就绪或坐标无效')
      return null
    }

    try {
      const viewportPoint = this.tiledImage.imageToViewportCoordinates(point.x, point.y)
      return {
        x: viewportPoint.x,
        y: viewportPoint.y,
      }
    } catch (error) {
      console.error('图像到视口坐标转换失败:', error)
      return null
    }
  }

  /**
   * 视口坐标转换为图像坐标
   */
  viewportToImage(point: Point): Point | null {
    if (!this.isReady || !this.tiledImage || !point) {
      this.warn('视口到图像坐标转换失败：管理器未就绪或坐标无效')
      return null
    }

    try {
      const imagePoint = this.tiledImage.viewportToImageCoordinates(point.x, point.y)
      return {
        x: imagePoint.x,
        y: imagePoint.y,
      }
    } catch (error) {
      console.error('视口到图像坐标转换失败:', error)
      return null
    }
  }

  /**
   * 图像坐标转换为 Fabric 坐标
   * 直接实现，参考JavaScript版本的逻辑
   */
  imageToFabric(point: Point): Point | null {
    if (!this.isReady || !point || !this.tiledImage || !this.fabricCanvas) {
      this.warn('图像到Fabric坐标转换失败：管理器未就绪或坐标无效')
      return null
    }

    try {
      // 第一步：图像坐标 → 视口坐标
      const viewportPoint = this.tiledImage.imageToViewportCoordinates(point.x, point.y)

      // 第二步：视口坐标 → 查看器元素坐标（像素坐标）
      const elementPixel = this.viewer.viewport.viewportToViewerElementCoordinates(viewportPoint)

      // 第三步：查看器元素坐标 → Fabric画布坐标
      // 获取Fabric画布的实际尺寸和位置
      const canvasElement = this.fabricCanvas.getElement()
      if (!canvasElement) {
        console.error('CoordinateManager: 无法获取Fabric画布元素')
        return null
      }

      // 获取查看器容器和Fabric画布的边界矩形
      const viewerRect = this.viewer.element.getBoundingClientRect()
      const canvasRect = canvasElement.getBoundingClientRect()

      // 计算相对偏移
      const offsetX = canvasRect.left - viewerRect.left
      const offsetY = canvasRect.top - viewerRect.top

      // 计算Fabric坐标（考虑画布的缩放比例）
      const canvasZoom = this.fabricCanvas.getZoom ? this.fabricCanvas.getZoom() : 1
      const fabricPoint = {
        x: (elementPixel.x - offsetX) / canvasZoom,
        y: (elementPixel.y - offsetY) / canvasZoom,
      }

      this.debug('图像到Fabric坐标转换:', {
        imagePoint: point,
        viewportPoint: { x: viewportPoint.x, y: viewportPoint.y },
        elementPixel: { x: elementPixel.x, y: elementPixel.y },
        canvasZoom,
        offset: { x: offsetX, y: offsetY },
        fabricPoint,
      })

      return fabricPoint
    } catch (error) {
      console.error('图像到Fabric坐标转换失败:', error)
      return null
    }
  }

  /**
   * Fabric 坐标转换为图像坐标
   * 直接实现，参考JavaScript版本的逻辑
   */
  fabricToImage(point: Point): Point | null {
    if (!this.isReady || !point || !this.tiledImage || !this.fabricCanvas) {
      this.warn('Fabric到图像坐标转换失败：管理器未就绪或坐标无效')
      return null
    }

    try {
      // 第一步：Fabric坐标 → 查看器元素坐标
      const canvasElement = this.fabricCanvas.getElement()
      if (!canvasElement) {
        console.error('CoordinateManager: 无法获取Fabric画布元素')
        return null
      }

      // 获取查看器容器和Fabric画布的边界矩形
      const viewerRect = this.viewer.element.getBoundingClientRect()
      const canvasRect = canvasElement.getBoundingClientRect()

      // 计算相对偏移
      const offsetX = canvasRect.left - viewerRect.left
      const offsetY = canvasRect.top - viewerRect.top

      // 考虑Fabric画布的缩放比例
      const canvasZoom = this.fabricCanvas.getZoom ? this.fabricCanvas.getZoom() : 1
      const elementPixel = new OpenSeadragon.Point(
        point.x * canvasZoom + offsetX,
        point.y * canvasZoom + offsetY
      )

      // 第二步：查看器元素坐标 → 视口坐标
      const viewportPoint = this.viewer.viewport.viewerElementToViewportCoordinates(elementPixel)

      // 第三步：视口坐标 → 图像坐标
      const imagePoint = this.tiledImage.viewportToImageCoordinates(
        viewportPoint.x,
        viewportPoint.y
      )

      this.debug('Fabric到图像坐标转换:', {
        fabricPoint: point,
        canvasZoom,
        offset: { x: offsetX, y: offsetY },
        elementPixel: { x: elementPixel.x, y: elementPixel.y },
        viewportPoint: { x: viewportPoint.x, y: viewportPoint.y },
        imagePoint,
      })

      return imagePoint
    } catch (error) {
      console.error('Fabric到图像坐标转换失败:', error)
      return null
    }
  }

  /**
   * 验证坐标转换的准确性
   */
  validateTransform(imagePoint: Point) {
    const fabricPoint = this.imageToFabric(imagePoint)
    if (!fabricPoint) {
      return {
        valid: false,
        error: 'imageToFabric 转换失败',
        original: imagePoint,
      }
    }

    const backToImagePoint = this.fabricToImage(fabricPoint)
    if (!backToImagePoint) {
      return {
        valid: false,
        error: 'fabricToImage 转换失败',
        original: imagePoint,
        fabric: fabricPoint,
      }
    }

    const deltaX = Math.abs(imagePoint.x - backToImagePoint.x)
    const deltaY = Math.abs(imagePoint.y - backToImagePoint.y)
    const tolerance = 1.0 // 1像素容差

    const valid = deltaX <= tolerance && deltaY <= tolerance

    return {
      valid,
      original: imagePoint,
      fabric: fabricPoint,
      backToImage: backToImagePoint,
      delta: { x: deltaX, y: deltaY },
      tolerance,
    }
  }

  /**
   * 添加视图变化处理器
   */
  addViewportChangeHandler(handler: () => void): void {
    if (typeof handler === 'function' && !this.destroyed) {
      this.viewportChangeHandlers.push(handler)
    }
  }

  /**
   * 移除视图变化处理器
   */
  removeViewportChangeHandler(handler: () => void): void {
    const index = this.viewportChangeHandlers.indexOf(handler)
    if (index > -1) {
      this.viewportChangeHandlers.splice(index, 1)
    }
  }

  /**
   * 视图变化回调
   */
  private onViewportChange(): void {
    if (this.destroyed) {
      console.warn(
        '%c[CoordinateManager] 视图变化回调：管理器已销毁',
        'background: #2196f3; color: white;'
      )
      return
    }

    // 获取当前视图信息，用于调试
    const viewInfo = {
      zoom: this.viewer.viewport.getZoom(),
      imageZoom: this.getImageZoom(),
      center: this.viewer.viewport.getCenter(),
      bounds: this.viewer.viewport.getBounds(),
      rotation: this.viewer.viewport.getRotation(),
    }

    console.log('%c[CoordinateManager] 视图变化：', 'background: #2196f3; color: white;', viewInfo)

    // 调用所有注册的处理器
    const handlerCount = this.viewportChangeHandlers.length
    console.log(
      `%c[CoordinateManager] 执行 ${handlerCount} 个视图变化处理器`,
      'background: #2196f3; color: white;'
    )

    this.viewportChangeHandlers.forEach((handler, index) => {
      try {
        if (typeof handler === 'function') {
          console.log(
            `%c[CoordinateManager] 执行处理器 #${index + 1}`,
            'background: #2196f3; color: white;'
          )
          handler()
        }
      } catch (error) {
        console.error(
          '%c[CoordinateManager] 视图变化处理器执行失败:',
          'background: #2196f3; color: white;',
          error
        )
      }
    })
  }

  /**
   * 获取当前视图信息
   */
  getViewportInfo() {
    if (!this.viewer) return null

    return {
      zoom: this.viewer.viewport.getZoom(),
      center: this.viewer.viewport.getCenter(),
      bounds: this.viewer.viewport.getBounds(),
      canvasSize: this.fabricCanvas
        ? {
            width: this.fabricCanvas.getWidth(),
            height: this.fabricCanvas.getHeight(),
          }
        : null,
      imageZoom: this.getImageZoom(),
    }
  }

  /**
   * 设置调试模式
   */
  setDebugMode(enabled: boolean): void {
    this.debugMode = enabled
  }

  /**
   * 检查是否已就绪
   */
  isInitialized(): boolean {
    return this.isReady && !this.destroyed
  }

  /**
   * 调试日志
   */
  private debug(message: string, data?: unknown): void {
    if (this.debugMode) {
      console.log(`[CoordinateManager] ${message}`, data)
    }
  }

  /**
   * 警告日志
   */
  private warn(message: string): void {
    console.warn(`[CoordinateManager] ${message}`)
  }

  /**
   * 销毁坐标管理器
   */
  destroy(): void {
    if (this.destroyed) return

    this.destroyed = true
    this.isReady = false

    // 清理事件监听器
    this.viewportChangeHandlers.forEach((handler) => {
      if (typeof handler === 'function') {
        try {
          handler()
        } catch (error) {
          console.warn('清理事件监听器失败:', error)
        }
      }
    })

    this.viewportChangeHandlers = []
    this.tiledImage = null
    this.fabricCanvas = null

    console.log('[CoordinateManager] 已销毁')
  }
}
