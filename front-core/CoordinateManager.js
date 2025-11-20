import OpenSeadragon from 'openseadragon'

/**
 * 坐标管理器 - 负责各坐标系统之间的精确转换
 */
export class CoordinateManager {
  constructor(viewer, fabricOverlay) {
    this.viewer = viewer
    this.fabricOverlay = fabricOverlay
    this.tiledImage = null
    this.fabricCanvas = null
    this.isReady = false
    this.viewportChangeHandlers = []
    this.debugMode = true // 启用调试模式
  }

  /**
   * 初始化坐标管理器
   */
  initialize() {
    this.tiledImage = this.viewer.world.getItemAt(0)
    this.fabricCanvas = this.fabricOverlay._fabricCanvas
    this.isReady = true

    // 监听视图变化事件 - 包括缩放、平移等
    this.viewer.addHandler('update-viewport', () => {
      this.onViewportChange()
    })

    // 监听动画结束事件，确保在动画完成后也更新标记点
    this.viewer.addHandler('animation-finish', () => {
      this.onViewportChange()
    })

    // 监听缩放事件
    this.viewer.addHandler('zoom', () => {
      this.onViewportChange()
    })

    if (this.debugMode) {
      console.log('【CoordinateManager】初始化完成', {
        tiledImage: !!this.tiledImage,
        fabricCanvas: !!this.fabricCanvas,
        canvasSize: this.fabricCanvas
          ? {
              width: this.fabricCanvas.width,
              height: this.fabricCanvas.height,
            }
          : null,
      })
    }
  }

  /**
   * 获取当前图像缩放（imageZoom）。
   * imageZoom=1 表示 1 图像像素对应 1 屏幕像素。
   */
  getImageZoom() {
    if (!this.viewer || !this.tiledImage) return 1
    try {
      const viewportZoom = this.viewer.viewport.getZoom(true)
      const imageZoom = this.tiledImage.viewportToImageZoom(viewportZoom)
      return imageZoom
    } catch (e) {
      return 1
    }
  }

  /**
   * 图像坐标转换为Fabric坐标
   * @param {Object} imagePoint - 图像坐标 {x, y}
   * @returns {Object|null} Fabric坐标 {x, y}
   */
  imageToFabric(imagePoint) {
    if (!this.isReady || !imagePoint) {
      console.warn('【CoordinateManager】坐标管理器未就绪或坐标点无效')
      return null
    }

    try {
      // 第一步：图像坐标 → 视口坐标
      const viewportPoint = this.tiledImage.imageToViewportCoordinates(imagePoint.x, imagePoint.y)

      // 第二步：视口坐标 → 查看器元素坐标（像素坐标）
      const elementPixel = this.viewer.viewport.viewportToViewerElementCoordinates(viewportPoint)

      // 第三步：查看器元素坐标 → Fabric画布坐标
      // 获取Fabric画布的实际尺寸和位置
      const fabricCanvas = this.fabricCanvas
      const canvasElement = fabricCanvas.lowerCanvasEl || fabricCanvas.upperCanvasEl

      if (!canvasElement) {
        console.error('【CoordinateManager】无法获取Fabric画布元素')
        return null
      }

      // 获取查看器容器和Fabric画布的边界矩形
      const viewerRect = this.viewer.element.getBoundingClientRect()
      const canvasRect = canvasElement.getBoundingClientRect()

      // 计算相对偏移
      const offsetX = canvasRect.left - viewerRect.left
      const offsetY = canvasRect.top - viewerRect.top

      // 计算Fabric坐标（考虑画布的缩放比例）
      const canvasZoom = fabricCanvas.getZoom()
      const fabricPoint = {
        x: (elementPixel.x - offsetX) / canvasZoom,
        y: (elementPixel.y - offsetY) / canvasZoom,
      }

      if (this.debugMode) {
        console.log('【CoordinateManager】坐标转换 图像→Fabric:', {
          imagePoint,
          viewportPoint: { x: viewportPoint.x, y: viewportPoint.y },
          elementPixel: { x: elementPixel.x, y: elementPixel.y },
          canvasZoom,
          offset: { x: offsetX, y: offsetY },
          fabricPoint,
        })
      }

      return fabricPoint
    } catch (error) {
      console.error('【CoordinateManager】图像坐标转Fabric坐标失败:', error)
      return null
    }
  }

  /**
   * Fabric坐标转换为图像坐标
   * @param {Object} fabricPoint - Fabric坐标 {x, y}
   * @returns {Object|null} 图像坐标 {x, y}
   */
  fabricToImage(fabricPoint) {
    if (!this.isReady || !fabricPoint) {
      console.warn('【CoordinateManager】坐标管理器未就绪或坐标点无效')
      return null
    }

    try {
      // 第一步：Fabric坐标 → 查看器元素坐标
      const fabricCanvas = this.fabricCanvas
      const canvasElement = fabricCanvas.lowerCanvasEl || fabricCanvas.upperCanvasEl

      if (!canvasElement) {
        console.error('【CoordinateManager】无法获取Fabric画布元素')
        return null
      }

      // 获取查看器容器和Fabric画布的边界矩形
      const viewerRect = this.viewer.element.getBoundingClientRect()
      const canvasRect = canvasElement.getBoundingClientRect()

      // 计算相对偏移
      const offsetX = canvasRect.left - viewerRect.left
      const offsetY = canvasRect.top - viewerRect.top

      // 考虑Fabric画布的缩放比例
      const canvasZoom = fabricCanvas.getZoom()
      const elementPixel = new OpenSeadragon.Point(
        fabricPoint.x * canvasZoom + offsetX,
        fabricPoint.y * canvasZoom + offsetY
      )

      // 第二步：查看器元素坐标 → 视口坐标
      const viewportPoint = this.viewer.viewport.viewerElementToViewportCoordinates(elementPixel)

      // 第三步：视口坐标 → 图像坐标
      const imagePoint = this.tiledImage.viewportToImageCoordinates(
        viewportPoint.x,
        viewportPoint.y
      )

      if (this.debugMode) {
        console.log('【CoordinateManager】坐标转换 Fabric→图像:', {
          fabricPoint,
          canvasZoom,
          offset: { x: offsetX, y: offsetY },
          elementPixel: { x: elementPixel.x, y: elementPixel.y },
          viewportPoint: { x: viewportPoint.x, y: viewportPoint.y },
          imagePoint,
        })
      }

      return imagePoint
    } catch (error) {
      console.error('【CoordinateManager】Fabric坐标转图像坐标失败:', error)
      return null
    }
  }

  /**
   * 验证坐标转换的准确性
   * @param {Object} imagePoint - 原始图像坐标
   * @returns {Object} 验证结果
   */
  validateCoordinateTransform(imagePoint) {
    const fabricPoint = this.imageToFabric(imagePoint)
    if (!fabricPoint) return { valid: false, error: 'imageToFabric failed' }

    const backToImagePoint = this.fabricToImage(fabricPoint)
    if (!backToImagePoint) return { valid: false, error: 'fabricToImage failed' }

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
   * @param {Function} handler - 处理函数
   */
  addViewportChangeHandler(handler) {
    if (typeof handler === 'function') {
      this.viewportChangeHandlers.push(handler)
    }
  }

  /**
   * 移除视图变化处理器
   * @param {Function} handler - 处理函数
   */
  removeViewportChangeHandler(handler) {
    const index = this.viewportChangeHandlers.indexOf(handler)
    if (index > -1) {
      this.viewportChangeHandlers.splice(index, 1)
    }
  }

  /**
   * 视图变化时的回调
   */
  onViewportChange() {
    this.viewportChangeHandlers.forEach((handler) => {
      try {
        handler()
      } catch (error) {
        console.error('【CoordinateManager】视图变化处理器执行失败:', error)
      }
    })
  }

  /**
   * 获取当前视图信息
   * @returns {Object} 视图信息
   */
  getViewportInfo() {
    if (!this.viewer) return null

    return {
      zoom: this.viewer.viewport.getZoom(),
      center: this.viewer.viewport.getCenter(),
      bounds: this.viewer.viewport.getBounds(),
      canvasSize: this.fabricCanvas
        ? {
            width: this.fabricCanvas.width,
            height: this.fabricCanvas.height,
          }
        : null,
    }
  }

  /**
   * 设置调试模式
   * @param {boolean} enabled - 是否启用调试
   */
  setDebugMode(enabled) {
    this.debugMode = enabled
  }

  /**
   * 销毁坐标管理器
   */
  destroy() {
    this.viewportChangeHandlers = []
    this.isReady = false
    this.tiledImage = null
    this.fabricCanvas = null
    console.log('【CoordinateManager】已销毁')
  }
}
