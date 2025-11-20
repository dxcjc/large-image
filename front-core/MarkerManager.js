import { fabric } from 'fabric'

/**
 * 标记管理器 - 负责标记点的生命周期管理和位置同步
 */
export class MarkerManager {
  constructor(coordinateManager, fabricCanvas, imageInfo) {
    this.coordinateManager = coordinateManager
    this.fabricCanvas = fabricCanvas
    this.markers = new Map()
    this.nextMarkerId = 1
    this.debugMode = true // 启用调试模式
    this.imageInfo = imageInfo

    // 获取图像边界信息
    this.imageBounds = null
    this.updateImageBounds()

    // 注册视图变化处理器
    // 在视口变化时更新位置与缩放（节流）
    let rafId = null
    let lastUpdateTime = 0
    this.viewportChangeHandler = () => {
      const now = Date.now()
      // 限制更新频率，最多每16.67ms更新一次，避免无限循环
      if (now - lastUpdateTime < 16.67) return

      if (rafId) return
      rafId = requestAnimationFrame(() => {
        rafId = null
        lastUpdateTime = Date.now()
        // 始终更新位置和缩放，确保标记点与图像保持同步
        this.updateAllMarkerPositions(true)
      })
    }
    this.coordinateManager.addViewportChangeHandler(this.viewportChangeHandler)

    if (this.debugMode) {
      console.log('【MarkerManager】初始化完成', {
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
   * 创建标记点
   * @param {Object} imagePoint - 图像坐标 {x, y}
   * @param {Object} options - 配置选项
   * @returns {string|null} 标记点ID
   */
  createMarker(imagePoint, options = {}) {
    // 在创建时就应用边界约束
    const markerSize = options.size || 100
    const constrainedImagePoint = this.constrainToBounds(imagePoint, markerSize)

    const fabricPoint = this.coordinateManager.imageToFabric(constrainedImagePoint)
    if (!fabricPoint) {
      console.error('【MarkerManager】无法转换图像坐标到Fabric坐标')
      return null
    }

    const defaults = {
      size: 30,
      color: '#FF0000',
      rotation: 0,
      selectable: true,
      type: 'default',
      // 标记缩放策略：'image' 随图像缩放，'screen' 屏幕固定大小
      scaleMode: 'image',
    }

    const config = { ...defaults, ...options }
    const markerId = this.generateMarkerId()

    try {
      const markerElement = this.createMarkerElement(fabricPoint, config)

      // 基准缩放（创建时的 imageZoom），用于在不同缩放级别下保持视觉大小
      const baseImageZoom = this.coordinateManager.getImageZoom()

      // 存储标记点数据
      this.markers.set(markerId, {
        element: markerElement,
        imagePoint: { ...constrainedImagePoint },
        config: { ...config },
        baseImageZoom,
      })

      // 添加到Fabric画布
      this.fabricCanvas.add(markerElement)

      // 更新对象坐标并重新计算边界框
      markerElement.setCoords()

      // 绑定事件
      this.bindMarkerEvents(markerElement, markerId, config)

      // 强制渲染
      this.fabricCanvas.renderAll()

      if (this.debugMode) {
        console.log('【MarkerManager】创建标记点成功:', {
          markerId,
          imagePoint,
          fabricPoint,
          config,
          canvasObjectCount: this.fabricCanvas._objects ? this.fabricCanvas._objects.length : 0,
        })
      }

      return markerId
    } catch (error) {
      console.error('【MarkerManager】创建标记点失败:', error)
      return null
    }
  }

  /**
   * 创建标记点元素 (更具实际需求改，要改成两种模式，更具芯片大小设置两个不同大小的矩形框)
   * @param {Object} fabricPoint - Fabric坐标
   * @param {Object} config - 配置
   * @returns {fabric.Group} 标记点元素
   */
  createMarkerElement(fabricPoint, config) {
    const radius = config.size / 2

    // 内圆 - 使用明亮的颜色，确保可见
    const innerCircle = new fabric.Circle({
      radius: radius * 0.3,
      fill: config.color,
      stroke: '#FFFFFF',
      strokeWidth: 3,
      originX: 'center',
      originY: 'center',
    })

    // 外圆 - 使用半透明填充和明显的边框
    const outerCircle = new fabric.Circle({
      radius: radius * 0.8,
      fill: 'rgba(255, 0, 0, 0.2)', // 半透明红色
      stroke: config.color,
      strokeWidth: 4,
      originX: 'center',
      originY: 'center',
    })

    // 十字标记 - 使用对比色确保可见
    const crossSize = radius * 0.6
    const horizontalLine = new fabric.Line([-crossSize, 0, crossSize, 0], {
      stroke: '#FFFFFF',
      strokeWidth: 4,
      originX: 'center',
      originY: 'center',
    })

    const verticalLine = new fabric.Line([0, -crossSize, 0, crossSize], {
      stroke: '#FFFFFF',
      strokeWidth: 4,
      originX: 'center',
      originY: 'center',
    })

    // 创建组合标记点
    const marker = new fabric.Group([outerCircle, innerCircle, horizontalLine, verticalLine], {
      left: fabricPoint.x,
      top: fabricPoint.y,
      angle: config.rotation,
      originX: 'center',
      originY: 'center',
      selectable: config.selectable,
      hasControls: config.selectable,
      hasBorders: config.selectable,
      // 启用旋转控制
      hasRotatingPoint: config.selectable,
      // 控制点样式
      transparentCorners: false,
      cornerColor: config.color,
      cornerStrokeColor: '#FFFFFF',
      cornerStyle: 'circle',
      cornerSize: 12,
      // 禁用缩放，只允许移动和旋转
      lockScalingX: true,
      lockScalingY: true,
      lockSkewingX: true,
      lockSkewingY: true,
      // 鼠标样式
      hoverCursor: 'move',
      moveCursor: 'move',
      rotationCursor: 'crosshair',
      // 确保标记点在最上层
      globalCompositeOperation: 'source-over',
      // 边框样式
      borderColor: config.color,
      borderScaleFactor: 2,
      borderOpacityWhenMoving: 0.8,
    })

    // 添加自定义属性
    marker.markerId = null // 将在外部设置
    marker.markerType = config.type

    return marker
  }

  /**
   * 绑定标记点事件
   * @param {fabric.Group} markerElement - 标记点元素
   * @param {string} markerId - 标记点ID
   * @param {Object} config - 配置
   */
  bindMarkerEvents(markerElement, markerId, config) {
    markerElement.markerId = markerId

    // 鼠标悬停效果
    markerElement.on('mouseover', () => {
      if (config.selectable) {
        markerElement.set({
          stroke: '#FFD700',
          strokeWidth: 2,
        })
        this.fabricCanvas.renderAll()
      }
    })

    markerElement.on('mouseout', () => {
      if (!markerElement.isSelected) {
        markerElement.set({
          stroke: null,
          strokeWidth: 0,
        })
        this.fabricCanvas.renderAll()
      }
    })

    // 选中事件
    markerElement.on('selected', () => {
      console.log(`【MarkerManager】标记点 ${markerId} 被选中`)
      if (typeof config.onSelect === 'function') {
        config.onSelect(markerId)
      }
    })

    // 取消选中事件
    markerElement.on('deselected', () => {
      console.log(`【MarkerManager】标记点 ${markerId} 取消选中`)
      markerElement.set({
        stroke: null,
        strokeWidth: 0,
      })
      this.fabricCanvas.renderAll()
    })

    // 旋转事件 - 实时更新
    markerElement.on('rotating', () => {
      const imagePoint = this.getMarkerImagePosition(markerId)
      const rotation = markerElement.angle

      if (typeof config.onRotate === 'function') {
        config.onRotate(rotation, imagePoint)
      }
    })

    // 移动事件 - 实时更新
    markerElement.on('moving', () => {
      const newImagePoint = this.coordinateManager.fabricToImage({
        x: markerElement.left,
        y: markerElement.top,
      })

      if (newImagePoint) {
        // 获取标记点尺寸
        const markerSize = config.size || 100

        // 强制边界限制
        const constrainedPoint = this.constrainToBounds(newImagePoint, markerSize)

        // 始终更新Fabric元素位置为约束后的位置
        const constrainedFabricPoint = this.coordinateManager.imageToFabric(constrainedPoint)
        if (constrainedFabricPoint) {
          markerElement.set({
            left: constrainedFabricPoint.x,
            top: constrainedFabricPoint.y,
          })
          // 更新对象坐标并重新计算边界框
          markerElement.setCoords()
          // 强制重新渲染
          this.fabricCanvas.renderAll()
        }

        const markerData = this.markers.get(markerId)
        if (markerData) {
          markerData.imagePoint = constrainedPoint
        }

        if (typeof config.onMove === 'function') {
          config.onMove(constrainedPoint)
        }
      }
    })

    // 移动结束事件
    markerElement.on('moved', () => {
      const finalImagePoint = this.coordinateManager.fabricToImage({
        x: markerElement.left,
        y: markerElement.top,
      })

      if (finalImagePoint) {
        const markerData = this.markers.get(markerId)
        if (markerData) {
          markerData.imagePoint = finalImagePoint
        }

        if (typeof config.onMove === 'function') {
          config.onMove(finalImagePoint)
        }

        console.log(`【MarkerManager】标记点 ${markerId} 移动完成:`, finalImagePoint)
      }
    })

    // 旋转结束事件
    markerElement.on('rotated', () => {
      const imagePoint = this.getMarkerImagePosition(markerId)
      const rotation = markerElement.angle

      if (typeof config.onRotate === 'function') {
        config.onRotate(rotation, imagePoint)
      }

      console.log(`【MarkerManager】标记点 ${markerId} 旋转完成:`, rotation)
    })

    // 双击事件
    markerElement.on('mousedblclick', () => {
      const imagePoint = this.getMarkerImagePosition(markerId)
      if (typeof config.onDoubleClick === 'function') {
        config.onDoubleClick(markerId, imagePoint)
      }
      console.log(`【MarkerManager】标记点 ${markerId} 双击`)
    })
  }

  /**
   * 获取标记点的图像坐标
   * @param {string} markerId - 标记点ID
   * @returns {Object|null} 图像坐标
   */
  getMarkerImagePosition(markerId) {
    const markerData = this.markers.get(markerId)
    if (!markerData) return null

    return { ...markerData.imagePoint }
  }

  /**
   * 设置标记点的图像坐标
   * @param {string} markerId - 标记点ID
   * @param {Object} imagePoint - 图像坐标
   */
  setMarkerImagePosition(markerId, imagePoint) {
    const markerData = this.markers.get(markerId)
    if (!markerData) return

    const fabricPoint = this.coordinateManager.imageToFabric(imagePoint)
    if (!fabricPoint) return

    markerData.element.set({
      left: fabricPoint.x,
      top: fabricPoint.y,
    })
    // 更新对象坐标并重新计算边界框
    markerData.element.setCoords()
    markerData.imagePoint = { ...imagePoint }

    this.fabricCanvas.renderAll()
  }

  /**
   * 更新所有标记点位置和缩放（视图变化时调用）
   */
  updateAllMarkerPositions(alsoScale = true) {
    let updateCount = 0
    const currentImageZoom = this.coordinateManager.getImageZoom()
    const viewportZoom = this.coordinateManager.viewer.viewport.getZoom()

    if (this.debugMode) {
      console.log(
        `【MarkerManager】开始更新标记点，当前缩放: imageZoom=${currentImageZoom.toFixed(4)}, viewportZoom=${viewportZoom.toFixed(4)}`
      )
    }

    this.markers.forEach((markerData, markerId) => {
      try {
        // 重新计算Fabric坐标
        const fabricPoint = this.coordinateManager.imageToFabric(markerData.imagePoint)
        if (!fabricPoint) {
          console.warn(`【MarkerManager】无法转换标记点 ${markerId} 的坐标`)
          return
        }

        const updates = {
          left: fabricPoint.x,
          top: fabricPoint.y,
        }

        // 处理缩放 - 标记点应该随图像一起缩放，保持相对位置和大小不变
        if (alsoScale && markerData.baseImageZoom) {
          const mode = markerData.config.scaleMode || 'image'
          let scale = 1

          if (mode === 'image') {
            // 图像相对模式：标记点相对于图像的大小保持不变
            // 当图像放大时，标记点也应该相应放大
            scale = currentImageZoom / markerData.baseImageZoom
          } else if (mode === 'screen') {
            // 屏幕固定模式：标记点在屏幕上的像素大小保持不变
            // 当图像放大时，标记点相对变小以保持屏幕像素大小
            scale = markerData.baseImageZoom / currentImageZoom
          }

          // 对于图像相对模式，不需要限制缩放范围，应该完全跟随图像缩放
          if (mode === 'image') {
            // 图像模式下，标记点应该完全跟随图像缩放
            updates.scaleX = scale
            updates.scaleY = scale
          } else {
            // 屏幕模式下，限制缩放范围避免过大或过小
            scale = Math.max(0.1, Math.min(5.0, scale))
            updates.scaleX = scale
            updates.scaleY = scale
          }

          if (this.debugMode) {
            console.log(
              `【MarkerManager】标记点 ${markerId} 缩放: mode=${mode}, scale=${scale.toFixed(4)}, currentZoom=${currentImageZoom.toFixed(4)}, baseZoom=${markerData.baseImageZoom.toFixed(4)}`
            )
          }
        }

        markerData.element.set(updates)
        // 更新对象坐标并重新计算边界框
        markerData.element.setCoords()
        updateCount++
      } catch (error) {
        console.error(`【MarkerManager】更新标记点 ${markerId} 失败:`, error)
      }
    })

    if (updateCount > 0) {
      this.fabricCanvas.requestRenderAll()
      if (this.debugMode) {
        console.log(`【MarkerManager】成功更新了 ${updateCount} 个标记点`)
      }
    }
  }

  /**
   * 移除标记点
   * @param {string} markerId - 标记点ID
   */
  removeMarker(markerId) {
    const markerData = this.markers.get(markerId)
    if (!markerData) return

    this.fabricCanvas.remove(markerData.element)
    this.markers.delete(markerId)
    this.fabricCanvas.renderAll()

    if (this.debugMode) {
      console.log('【MarkerManager】移除标记点:', markerId)
    }
  }

  /**
   * 清除所有标记点
   */
  clearAllMarkers() {
    this.markers.forEach((markerData) => {
      this.fabricCanvas.remove(markerData.element)
    })
    this.markers.clear()
    this.fabricCanvas.renderAll()

    if (this.debugMode) {
      console.log('【MarkerManager】清除所有标记点')
    }
  }

  /**
   * 获取所有标记点数据
   * @returns {Array} 标记点数据数组
   */
  getAllMarkersData() {
    const markersData = []
    this.markers.forEach((markerData, markerId) => {
      if (markerData && markerData.imagePoint && markerData.element) {
        markersData.push({
          id: markerId,
          x: markerData.imagePoint.x,
          y: markerData.imagePoint.y,
          rotation: markerData.element.angle || 0,
          type: markerData.config.type || 'default',
          color: markerData.config.color || '#FF0000',
          size: markerData.config.size || 100,
        })
      }
    })

    if (this.debugMode) {
      console.log('【MarkerManager】获取标记数据:', markersData)
    }

    return markersData
  }

  /**
   * 更新图像边界信息
   */
  updateImageBounds() {
    try {
      const viewer = this.coordinateManager.viewer
      const tiledImage = viewer.world.getItemAt(0)
      if (tiledImage) {
        const imageSize = tiledImage.getContentSize()
        // 使用实际的图像像素尺寸
        const imageBounds = tiledImage.getBounds()
        this.imageBounds = {
          width: imageSize.x,
          height: imageSize.y,
          bounds: imageBounds,
          margin: 50, // 边界留白
        }

        if (this.debugMode) {
          console.log('【MarkerManager】更新图像边界:', this.imageBounds)
        }
      }
    } catch (error) {
      console.error('【MarkerManager】更新图像边界失败:', error)
    }
  }

  /**
   * 约束位置在图像边界内（使用精确的视觉半径计算）
   */
  constrainToBounds(imagePoint, markerSize = 100) {
    if (!imagePoint) return imagePoint

    // 获取图像尺寸
    let width, height

    if (this.imageSize && this.imageSize.width && this.imageSize.height) {
      width = this.imageSize.width
      height = this.imageSize.height
    } else if (this.imageBounds && this.imageBounds.width && this.imageBounds.height) {
      width = this.imageBounds.width
      height = this.imageBounds.height
    } else if (this.imageInfo) {
      width = this.imageInfo.image_w || this.imageInfo.width || 1024
      height = this.imageInfo.image_h || this.imageInfo.height || 1024
    } else {
      width = 1024
      height = 1024
      console.warn('【MarkerManager】使用默认图像尺寸:', { width, height })
    }

    // 修复视觉半径计算：外圆边框是向外扩展的
    const radius = markerSize / 2
    const outerCircleRadius = radius * 0.8
    const strokeWidth = 4
    // 正确的视觉半径：外圆半径 + 完整的边框宽度
    const actualVisualRadius = outerCircleRadius + strokeWidth
    const safetyMargin = 5 // 很小的安全边距确保完全在边界内
    const effectiveRadius = actualVisualRadius + safetyMargin

    const constrainedPoint = {
      x: Math.max(effectiveRadius, Math.min(width - effectiveRadius, imagePoint.x)),
      y: Math.max(effectiveRadius, Math.min(height - effectiveRadius, imagePoint.y)),
    }

    // 调试日志
    if (constrainedPoint.x !== imagePoint.x || constrainedPoint.y !== imagePoint.y) {
      console.log('【MarkerManager】边界约束生效:', {
        original: { x: imagePoint.x, y: imagePoint.y },
        constrained: { x: constrainedPoint.x, y: constrainedPoint.y },
        imageBounds: { width, height },
        effectiveRadius,
        calculation: 'actualVisualRadius = outerCircleRadius + strokeWidth (fixed)',
      })
    }

    return constrainedPoint
  }

  /**
   * 检查位置是否在边界内
   */
  isWithinBounds(imagePoint) {
    if (!this.imageBounds || !imagePoint) return false

    const { width, height, margin } = this.imageBounds

    return (
      imagePoint.x >= margin &&
      imagePoint.x <= width - margin &&
      imagePoint.y >= margin &&
      imagePoint.y <= height - margin
    )
  }

  /**
   * 生成标记点ID
   * @returns {string} 标记点ID
   */
  generateMarkerId() {
    return `marker_${this.nextMarkerId++}`
  }

  /**
   * 设置调试模式
   * @param {boolean} enabled - 是否启用调试
   */
  setDebugMode(enabled) {
    this.debugMode = enabled
  }

  /**
   * 销毁标记管理器
   */
  destroy() {
    this.clearAllMarkers()
    this.coordinateManager.removeViewportChangeHandler(this.viewportChangeHandler)
    console.log('【MarkerManager】已销毁')
  }
}
