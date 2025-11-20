import { fabric } from 'fabric'
import type { CoordinateManager } from './CoordinateManager'
import type {
  Point,
  MarkerData,
  MarkerConfig,
  MarkerManager as IMarkerManager,
  ImageInfo,
} from '@/types/index'

/**
 * 标记管理器 - Vue 3 + TypeScript 重构版本
 * 负责标记的创建、管理和交互
 */
export class MarkerManager implements IMarkerManager {
  private coordinateManager: CoordinateManager
  private fabricCanvas: fabric.Canvas | fabric.StaticCanvas
  private imageInfo: ImageInfo | null
  private markers: Map<string, MarkerData> = new Map<string, MarkerData>()
  private fabricObjects: Map<string, fabric.Object> = new Map<string, fabric.Object>()
  private destroyed = false
  private debugMode = true
  private minScale = 0.1 // 最小缩放比例
  private maxScale = 5.0 // 最大缩放比例

  constructor(
    coordinateManager: CoordinateManager,
    fabricCanvas: fabric.Canvas | fabric.StaticCanvas,
    imageInfo: ImageInfo | null = null
  ) {
    this.coordinateManager = coordinateManager
    this.fabricCanvas = fabricCanvas
    this.imageInfo = imageInfo

    // 验证图像信息
    this.validateImageInfo()

    this.bindEvents()

    // 注册视图变化处理器，使用requestAnimationFrame确保平滑更新
    let animFrameId: number | null = null
    this.coordinateManager.addViewportChangeHandler(() => {
      if (this.destroyed) return

      console.log(
        '%c[MarkerManager] 视图变化处理器触发',
        'background: #673ab7; color: white; font-weight: bold;'
      )

      // 使用requestAnimationFrame确保平滑更新
      if (animFrameId === null) {
        animFrameId = requestAnimationFrame(() => {
          console.log(
            '%c[MarkerManager] 通过视图变化处理器更新标记',
            'background: #673ab7; color: white;'
          )
          this.updateAllMarkerPositions(true)
          animFrameId = null
        })
      }
    })

    // 监听自定义事件，确保在OpenSeadragon视口更新时同步标记
    window.addEventListener('osd-viewport-update', this.handleViewportUpdate)
    console.log(
      '%c[MarkerManager] 已添加osd-viewport-update事件监听器',
      'background: #673ab7; color: white;'
    )

    // 添加全局调试方法，用于手动触发更新（方便调试）
    ;(window as any).forceUpdateMarkers = () => {
      console.log(
        '%c[MarkerManager] 手动强制更新标记位置',
        'background: #e91e63; color: white; font-weight: bold;'
      )
      this.updateAllMarkerPositions(true)
      return '已强制更新标记位置'
    }

    // 添加边界约束测试方法
    ;(window as any).testMarkerBounds = (x: number, y: number, size: number = 40): { x: number; y: number } => {
      if (this.imageInfo) {
        const result = this.constrainToBounds({ x, y }, size)
        console.log('边界约束测试结果:', { input: { x, y }, output: result, size })
        return result
      } else {
        console.warn('无图像信息，无法测试边界约束')
        return { x, y }
      }
    }

    // 确保初始化时执行一次更新
    setTimeout(() => {
      console.log(
        '%c[MarkerManager] 初始化更新标记位置和缩放',
        'background: #ff5722; color: white; font-weight: bold;'
      )
      this.updateAllMarkerPositions(true)
    }, 100)
  }

  /**
   * 验证图像信息
   */
  private validateImageInfo(): void {
    if (!this.imageInfo) {
      console.warn(
        '%c[MarkerManager] 警告：未提供图像信息，边界约束功能将被禁用',
        'background: #ff9800; color: white; font-weight: bold;'
      )
      return
    }

    const width = this.imageInfo.image_w || this.imageInfo.width
    const height = this.imageInfo.image_h || this.imageInfo.height

    if (!width || !height || width <= 0 || height <= 0) {
      console.error(
        '%c[MarkerManager] 错误：图像尺寸无效',
        'background: #f44336; color: white; font-weight: bold;',
        {
          imageInfo: this.imageInfo,
          width,
          height,
        }
      )
      this.imageInfo = null
      return
    }

    console.log(
      '%c[MarkerManager] 图像信息验证通过',
      'background: #4caf50; color: white; font-weight: bold;',
      {
        width,
        height,
        imageInfo: this.imageInfo,
      }
    )
  }

  /**
   * 绑定 Fabric 事件
   */
  private bindEvents(): void {
    if (this.fabricCanvas instanceof fabric.Canvas) {
      // 对象选择事件
      this.fabricCanvas.on('selection:created', (e) => {
        this.handleSelection(e.selected)
      })

      this.fabricCanvas.on('selection:updated', (e) => {
        this.handleSelection(e.selected)
      })

      this.fabricCanvas.on('selection:cleared', () => {
        this.handleSelection([])
      })

      // 对象移动事件
      this.fabricCanvas.on('object:moving', (e) => {
        if (e.target) {
          this.handleObjectMoving(e.target)
        }
      })

      this.fabricCanvas.on('object:moved', (e) => {
        if (e.target) {
          this.handleObjectMoved(e.target)
        }
      })

      // 对象旋转事件
      this.fabricCanvas.on('object:rotating', (e) => {
        if (e.target) {
          this.handleObjectRotating(e.target)
        }
      })

      this.fabricCanvas.on('object:rotated', (e) => {
        if (e.target) {
          this.handleObjectRotated(e.target)
        }
      })

      // 双击事件
      this.fabricCanvas.on('mouse:dblclick', (e) => {
        if (e.target) {
          this.handleObjectDoubleClick(e.target, e.absolutePointer)
        }
      })
    }
  }

  /**
   * 创建标记
   */
  createMarker(imagePoint: Point, options: Partial<MarkerConfig> = {}): string | null {
    if (this.destroyed || !this.coordinateManager.isInitialized()) {
      console.warn('MarkerManager: 无法创建标记，管理器未就绪')
      return null
    }

    // 强制开启调试日志
    const oldDebugMode = this.debugMode
    this.debugMode = true

    console.log(
      '%c[MarkerManager] 开始创建标记',
      'background: #9c27b0; color: white; font-weight: bold;',
      {
        imagePoint,
        options,
      }
    )

    // 默认配置
    const config: MarkerConfig = {
      size: 40,
      color: '#FF4500',
      rotation: 0,
      selectable: true,
      type: 'default',
      scaleMode: 'image',
      ...options,
    }

    // 在创建时就应用边界约束
    const constrainedImagePoint = this.constrainToBounds(imagePoint, config.size)

    console.log('%c[MarkerManager] 应用边界约束', 'background: #9c27b0; color: white;', {
      originalPoint: imagePoint,
      constrainedPoint: constrainedImagePoint,
      isConstrained:
        imagePoint.x !== constrainedImagePoint.x || imagePoint.y !== constrainedImagePoint.y,
    })

    // 转换坐标
    const fabricPoint = this.coordinateManager.imageToFabric(constrainedImagePoint)
    if (!fabricPoint) {
      console.error('MarkerManager: 坐标转换失败')
      this.debugMode = oldDebugMode
      return null
    }

    // 生成唯一ID
    const markerId = `marker_${Date.now()}_${Math.floor(Math.random() * 1000)}`

    try {
      // 创建 Fabric 对象
      const fabricObject = this.createFabricObject(fabricPoint, config, markerId)
      if (!fabricObject) {
        console.error('MarkerManager: 创建 Fabric 对象失败')
        this.debugMode = oldDebugMode
        return null
      }

      // 记录创建时的图像缩放级别，用于缩放同步
      const baseImageZoom = this.coordinateManager.getImageZoom()
      console.log('%c[MarkerManager] 记录基准缩放级别', 'background: #9c27b0; color: white;', {
        baseImageZoom,
      })

      // 创建标记数据
      const markerData: MarkerData = {
        id: markerId,
        x: constrainedImagePoint.x,
        y: constrainedImagePoint.y,
        rotation: config.rotation,
        type: config.type,
        color: config.color,
        size: config.size,
        created_at: new Date().toISOString(),
      }

      // 存储标记
      this.markers.set(markerId, markerData)
      this.fabricObjects.set(markerId, fabricObject)

      // 添加自定义属性
      const extendedFabricObject = fabricObject as fabric.Object & {
        markerId: string;
        baseImageZoom: number;
        scaleMode: string;
      };
      extendedFabricObject.markerId = markerId
      extendedFabricObject.baseImageZoom = baseImageZoom
      extendedFabricObject.scaleMode = config.scaleMode

      // 添加到画布
      this.fabricCanvas.add(fabricObject)
      this.fabricCanvas.requestRenderAll()

      console.log(
        '%c[MarkerManager] 创建标记成功',
        'background: #9c27b0; color: white; font-weight: bold;',
        {
          markerId,
          markerData,
          fabricObject: {
            left: fabricObject.left,
            top: fabricObject.top,
            scaleX: fabricObject.scaleX,
            scaleY: fabricObject.scaleY,
          },
        }
      )

      // 恢复调试模式
      this.debugMode = oldDebugMode
      return markerId
    } catch (error) {
      console.error('MarkerManager: 创建标记失败:', error)
      this.debugMode = oldDebugMode
      return null
    }
  }

  /**
   * 创建 Fabric 对象
   */
  private createFabricObject(
    fabricPoint: Point,
    config: MarkerConfig,
    markerId: string
  ): fabric.Object | null {
    try {
      let fabricObject: fabric.Object

      // 根据类型创建不同的标记
      switch (config.type) {
        case 'default':
          fabricObject = this.createDefaultMarker(fabricPoint, config)
          break
        case 'custom':
          fabricObject = this.createCustomMarker(fabricPoint, config)
          break
        case 'roi':
          fabricObject = this.createROIMarker(fabricPoint, config)
          break
        case 'measurement':
          fabricObject = this.createMeasurementMarker(fabricPoint, config)
          break
        default:
          fabricObject = this.createDefaultMarker(fabricPoint, config)
      }

      // 🔧 增强标记控制功能 - 支持旋转和完整控制界面
      fabricObject.set({
        left: fabricPoint.x,
        top: fabricPoint.y,
        originX: 'center',
        originY: 'center',
        angle: config.rotation || 0,
        selectable: config.selectable,
        hasControls: true, // 总是显示控制点
        hasBorders: true, // 总是显示边框
        hasRotatingPoint: true, // 显示旋转控制点
        lockMovementX: false,
        lockMovementY: false,
        lockRotation: false, // 允许旋转
        lockScalingX: true, // 锁定缩放，保持标记大小固定
        lockScalingY: true,
        centeredRotation: true,
        centeredScaling: true,
        // 自定义控制点样式
        cornerStyle: 'circle',
        cornerSize: 12,
        cornerColor: '#4CAF50',
        cornerStrokeColor: '#2E7D32',
        borderColor: '#4CAF50',
        borderScaleFactor: 2,
        rotatingPointOffset: 30, // 旋转控制点距离
        // 透明度
        opacity: config.selectable ? 1.0 : 0.8,
      })

      // 🔧 修复旋转问题并添加自定义移动控制按钮
      ;(this as any).setupCustomControls(fabricObject, markerId)

      // 设置自定义属性
      (fabricObject as fabric.Object & { markerId: string }).markerId = markerId

      return fabricObject
    } catch (error) {
      console.error('创建 Fabric 对象失败:', error)
      return null
    }
  }

  /**
   * 创建默认标记（矩形框）- 参照原型图设计
   */
  private createDefaultMarker(fabricPoint: Point, config: MarkerConfig): fabric.Rect {
    // 🔧 按原型图要求改为矩形框设计
    const rect = new fabric.Rect({
      width: config.size,
      height: config.size,
      fill: 'transparent',
      stroke: config.color,
      strokeWidth: 3,
      originX: 'center',
      originY: 'center',
      // 确保矩形支持旋转
      lockRotation: false,
      hasRotatingPoint: true,
      centeredRotation: true,
    })

    return rect
  }

  /**
   * 创建自定义标记
   */
  private createCustomMarker(fabricPoint: Point, config: MarkerConfig): fabric.Circle {
    return new fabric.Circle({
      radius: config.size / 2,
      fill: this.hexToRgba(config.color, 0.3),
      stroke: config.color,
      strokeWidth: 2,
      originX: 'center',
      originY: 'center',
    })
  }

  /**
   * 创建 ROI 标记
   */
  private createROIMarker(fabricPoint: Point, config: MarkerConfig): fabric.Rect {
    return new fabric.Rect({
      width: config.size,
      height: config.size,
      fill: this.hexToRgba(config.color, 0.2),
      stroke: config.color,
      strokeWidth: 2,
      originX: 'center',
      originY: 'center',
    })
  }

  /**
   * 创建测量标记
   */
  private createMeasurementMarker(fabricPoint: Point, config: MarkerConfig): fabric.Group {
    const size = config.size

    const line = new fabric.Line([-size / 2, 0, size / 2, 0], {
      stroke: config.color,
      strokeWidth: 3,
      originX: 'center',
      originY: 'center',
    })

    const startMarker = new fabric.Circle({
      radius: 4,
      fill: config.color,
      left: -size / 2,
      originX: 'center',
      originY: 'center',
    })

    const endMarker = new fabric.Circle({
      radius: 4,
      fill: config.color,
      left: size / 2,
      originX: 'center',
      originY: 'center',
    })

    return new fabric.Group([line, startMarker, endMarker], {
      originX: 'center',
      originY: 'center',
    })
  }

  /**
   * 移除标记
   */
  removeMarker(markerId: string): void {
    if (this.destroyed) return

    const fabricObject = this.fabricObjects.get(markerId)
    if (fabricObject) {
      this.fabricCanvas.remove(fabricObject)
      this.fabricCanvas.requestRenderAll()
    }

    this.markers.delete(markerId)
    this.fabricObjects.delete(markerId)

    this.debug('移除标记:', markerId)
  }

  /**
   * 更新标记
   */
  updateMarker(markerId: string, updates: Partial<MarkerData>): void {
    if (this.destroyed) return

    const marker = this.markers.get(markerId)
    const fabricObject = this.fabricObjects.get(markerId)

    if (!marker || !fabricObject) {
      console.warn('MarkerManager: 标记不存在:', markerId)
      return
    }

    // 更新标记数据
    const updatedMarker = { ...marker, ...updates, updated_at: new Date().toISOString() }
    this.markers.set(markerId, updatedMarker)

    // 更新 Fabric 对象
    if (updates.x !== undefined || updates.y !== undefined) {
      const imagePoint = { x: updates.x ?? marker.x, y: updates.y ?? marker.y }
      const success = this.setMarkerImagePosition(markerId, imagePoint)
      if (!success) {
        console.warn('MarkerManager: 更新标记位置失败:', markerId)
      }
    }

    if (updates.rotation !== undefined) {
      fabricObject.set({ angle: updates.rotation })
    }

    this.fabricCanvas.requestRenderAll()
  }

  /**
   * 获取标记
   */
  getMarker(markerId: string): MarkerData | null {
    return this.markers.get(markerId) || null
  }

  /**
   * 获取所有标记
   */
  getAllMarkers(): MarkerData[] {
    return Array.from(this.markers.values())
  }

  /**
   * 获取所有标记数据（兼容JavaScript版本的方法名）
   * 返回与JavaScript版本相同的数据结构
   */
  getAllMarkersData(): MarkerData[] {
    const markersData: MarkerData[] = []
    this.markers.forEach((markerData, markerId) => {
      if (markerData) {
        markersData.push({
          id: markerId,
          x: markerData.x,
          y: markerData.y,
          rotation: markerData.rotation,
          type: markerData.type,
          color: markerData.color,
          size: markerData.size,
          label: markerData.label,
          metadata: markerData.metadata,
          created_at: markerData.created_at,
          updated_at: markerData.updated_at,
        })
      }
    })

    this.debug('获取标记数据:', markersData)
    return markersData
  }

  /**
   * 清除所有标记
   */
  clearAllMarkers(): void {
    if (this.destroyed) return

    this.fabricObjects.forEach((obj) => {
      this.fabricCanvas.remove(obj)
    })

    this.markers.clear()
    this.fabricObjects.clear()
    this.fabricCanvas.requestRenderAll()

    this.debug('清除所有标记')
  }

  /**
   * 获取标记图像位置
   */
  getMarkerImagePosition(markerId: string): Point | null {
    const marker = this.markers.get(markerId)
    return marker ? { x: marker.x, y: marker.y } : null
  }

  /**
   * 🔧 新增：程序化移动标记（用于控制按钮）
   */
  moveMarker(markerId: string, deltaX: number, deltaY: number): boolean {
    const marker = this.markers.get(markerId)
    const fabricObject = this.fabricObjects.get(markerId)

    if (!marker || !fabricObject) return false

    // 计算新位置
    const currentPosition = { x: marker.x, y: marker.y }
    const newPosition = {
      x: currentPosition.x + deltaX,
      y: currentPosition.y + deltaY,
    }

    // 应用边界约束
    const constrainedPosition = this.constrainToBounds(newPosition, marker.size)

    // 更新标记数据
    const updatedMarker = {
      ...marker,
      x: constrainedPosition.x,
      y: constrainedPosition.y,
      updated_at: new Date().toISOString(),
    }
    this.markers.set(markerId, updatedMarker)

    // 更新Fabric对象位置
    const fabricPoint = this.coordinateManager.imageToFabric(constrainedPosition)
    if (fabricPoint) {
      fabricObject.set({
        left: fabricPoint.x,
        top: fabricPoint.y,
      })
      fabricObject.setCoords()
      this.fabricCanvas.requestRenderAll()

      console.log(
        `%c[MarkerManager] 标记 ${markerId} 程序化移动`,
        'background: #2196f3; color: white;',
        {
          delta: { x: deltaX, y: deltaY },
          from: currentPosition,
          to: constrainedPosition,
        }
      )
    }

    return true
  }

  /**
   * 🔧 新增：程序化旋转标记（用于控制按钮）
   */
  rotateMarker(markerId: string, deltaAngle: number): boolean {
    const marker = this.markers.get(markerId)
    const fabricObject = this.fabricObjects.get(markerId)

    if (!marker || !fabricObject) return false

    // 计算新角度
    const currentAngle = marker.rotation || 0
    const newAngle = (((currentAngle + deltaAngle) % 360) + 360) % 360

    // 更新标记数据
    const updatedMarker = {
      ...marker,
      rotation: newAngle,
      updated_at: new Date().toISOString(),
    }
    this.markers.set(markerId, updatedMarker)

    // 更新Fabric对象角度
    fabricObject.set('angle', newAngle)
    fabricObject.setCoords()
    this.fabricCanvas.requestRenderAll()

    console.log(
      `%c[MarkerManager] 标记 ${markerId} 程序化旋转`,
      'background: #9c27b0; color: white;',
      {
        deltaAngle,
        from: `${currentAngle.toFixed(1)}°`,
        to: `${newAngle.toFixed(1)}°`,
      }
    )

    return true
  }

  /**
   * 设置标记图像位置（用于精确定位）
   */
  setMarkerImagePosition(markerId: string, imagePoint: Point): boolean {
    const marker = this.markers.get(markerId)
    const fabricObject = this.fabricObjects.get(markerId)

    if (!marker || !fabricObject) return false

    // 应用边界约束
    const constrainedImagePoint = this.constrainToBounds(imagePoint, marker.size)

    // 检查是否需要约束（如果位置发生变化）
    const deltaX = Math.abs(imagePoint.x - constrainedImagePoint.x)
    const deltaY = Math.abs(imagePoint.y - constrainedImagePoint.y)

    // 如果约束生效，更新Fabric对象位置
    if (deltaX > 0.1 || deltaY > 0.1) {
      if (this.debugMode) {
        console.log('%c[MarkerManager] 🚫 边界约束生效', 'background: #FF5722; color: white;', {
          original: imagePoint,
          constrained: constrainedImagePoint,
        })
      }

      const constrainedFabricPoint = this.coordinateManager.imageToFabric(constrainedImagePoint)
      if (constrainedFabricPoint) {
        fabricObject.set({
          left: constrainedFabricPoint.x,
          top: constrainedFabricPoint.y,
          originX: 'center',
          originY: 'center',
        })
        fabricObject.setCoords()
        this.fabricCanvas.requestRenderAll()
      }
    }

    // 更新标记数据
    const updatedMarker = {
      ...marker,
      x: constrainedImagePoint.x,
      y: constrainedImagePoint.y,
    }
    this.markers.set(markerId, updatedMarker)

    return true
  }

  /**
   * 🔧 设置自定义控制面板 - 参照原型图在旋转控制点位置添加操作面板
   */
  private setupCustomControls(fabricObject: fabric.Object, markerId: string): void {
    // 确保对象支持基本交互
    fabricObject.set({
      lockRotation: false,
      hasRotatingPoint: true, // 启用默认旋转控制点
      centeredRotation: true,
      hasControls: true,
      hasBorders: true,
      lockScalingX: true,
      lockScalingY: true,
    })

    // 创建操作面板渲染函数 - 参照原型图设计 + 智能定位
    const renderControlPanel = (
      ctx: CanvasRenderingContext2D,
      left: number,
      top: number,
      styleOverride: any,
      fabricObject: fabric.Object
    ) => {
      const panelWidth = 200
      const panelHeight = 40

      // 🔧 智能定位：根据标记位置调整面板显示位置
      const markerBounds = fabricObject.getBoundingRect()
      const canvas = fabricObject.canvas
      const canvasHeight = canvas?.getHeight() || 1000
      const canvasWidth = canvas?.getWidth() || 1000

      // 获取当前视口信息
      const zoom = canvas?.getZoom() || 1
      const viewportTransform = canvas?.viewportTransform || [1, 0, 0, 1, 0, 0]

      // 计算标记在视口中的实际位置
      const viewportTop = markerBounds.top * zoom + viewportTransform[5]
      const viewportLeft = markerBounds.left * zoom + viewportTransform[4]

      let panelX = left - panelWidth / 2
      let panelY = top - panelHeight / 2

      // 智能面板定位逻辑
      const topThreshold = 100 // 上边界阈值
      const bottomThreshold = canvasHeight - 100 // 下边界阈值
      const leftThreshold = 100 // 左边界阈值
      const rightThreshold = canvasWidth - 100 // 右边界阈值

      // 垂直位置调整
      if (viewportTop < topThreshold || markerBounds.top < topThreshold / zoom) {
        // 标记接近上边界，面板显示在标记下方
        panelY = top + markerBounds.height / 2 + 20
        console.log(
          '%c[MarkerManager] 面板显示在标记下方（上边界）',
          'background: #2196F3; color: white;'
        )
      } else if (viewportTop > bottomThreshold || markerBounds.top > bottomThreshold / zoom) {
        // 标记接近下边界，面板显示在标记上方
        panelY = top - markerBounds.height / 2 - panelHeight - 20
        console.log(
          '%c[MarkerManager] 面板显示在标记上方（下边界）',
          'background: #2196F3; color: white;'
        )
      } else {
        // 默认显示在标记上方
        panelY = top - panelHeight - 30
      }

      // 水平位置调整
      if (viewportLeft < leftThreshold) {
        // 标记接近左边界，面板右对齐
        panelX = left + markerBounds.width / 2 - panelWidth + 10
      } else if (viewportLeft > rightThreshold) {
        // 标记接近右边界，面板左对齐
        panelX = left - markerBounds.width / 2 - 10
      }

      // 绘制面板背景
      ctx.save()
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)'
      ctx.strokeStyle = '#ccc'
      ctx.lineWidth = 1
      ctx.shadowColor = 'rgba(0, 0, 0, 0.2)'
      ctx.shadowBlur = 4
      ctx.shadowOffsetY = 2

      // 圆角矩形背景
      this.drawRoundedRect(ctx, panelX, panelY, panelWidth, panelHeight, 8)
      ctx.fill()
      ctx.stroke()

      // 绘制按钮
      this.drawControlButtons(ctx, panelX, panelY, panelWidth, panelHeight)

      ctx.restore()
    }

    // 创建控制面板的动作处理函数
    const handleControlPanelClick = (
      eventData: MouseEvent,
      transformData: any,
      x: number,
      y: number
    ) => {
      // 阻止OpenSeadragon事件传播 - 参考front-core方案
      if (eventData) {
        eventData.preventDefault()
        eventData.stopPropagation()
        ;(eventData as any).preventDefaultAction = true
      }

      // 获取点击位置相对于面板的坐标
      const fabricCanvas = fabricObject.canvas
      if (!fabricCanvas) return true

      const pointer = fabricCanvas.getPointer(eventData)
      const bounds = fabricObject.getBoundingRect()
      const panelX = bounds.left + bounds.width / 2 - 100 // 面板中心对齐
      const panelY = bounds.top - 60 // 面板在标记上方

      // 计算相对于面板的点击位置
      const relativeX = pointer.x - panelX
      const relativeY = pointer.y - panelY

      // 处理不同按钮的点击
      this.handlePanelButtonClick(markerId, relativeX, relativeY)

      return true
    }

    // 设置控制面板 - 替代旋转控制点位置
    const controlPanel = new fabric.Control({
      x: 0,
      y: -0.5,
      offsetY: -60, // 在标记上方60px
      cursorStyle: 'pointer',
      actionName: 'controlPanel',
      render: renderControlPanel,
      actionHandler: handleControlPanelClick,
      mouseUpHandler: handleControlPanelClick,
      sizeX: 200,
      sizeY: 40,
    } as any)

    // 🔧 保留原有控制点，只添加自定义控制面板
    // 不要重置controls，这会覆盖旋转控制点设置

    // 添加自定义操作面板到特定位置
    fabricObject.controls.controlPanel = controlPanel

    console.log(
      `%c[MarkerManager] 已为标记 ${markerId} 设置操作面板`,
      'background: #4CAF50; color: white;'
    )
  }

  /**
   * 绘制圆角矩形
   */
  private drawRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number
  ): void {
    ctx.beginPath()
    ctx.moveTo(x + radius, y)
    ctx.lineTo(x + width - radius, y)
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius)
    ctx.lineTo(x + width, y + height - radius)
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
    ctx.lineTo(x + radius, y + height)
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius)
    ctx.lineTo(x, y + radius)
    ctx.quadraticCurveTo(x, y, x + radius, y)
    ctx.closePath()
  }

  /**
   * 绘制操作面板按钮 - 参照原型图设计
   */
  private drawControlButtons(
    ctx: CanvasRenderingContext2D,
    panelX: number,
    panelY: number,
    panelWidth: number,
    panelHeight: number
  ): void {
    const buttonSize = 24
    const buttonY = panelY + (panelHeight - buttonSize) / 2
    const spacing = 8
    const totalButtonsWidth = buttonSize * 6 + spacing * 5 // 6个按钮
    const startX = panelX + (panelWidth - totalButtonsWidth) / 2

    // 按钮配置 - 参照原型图
    const buttons = [
      { icon: '↑', action: 'up', tooltip: '上移' },
      { icon: '↓', action: 'down', tooltip: '下移' },
      { icon: '←', action: 'left', tooltip: '左移' },
      { icon: '→', action: 'right', tooltip: '右移' },
      { icon: '↻', action: 'rotate', tooltip: '旋转' },
      { icon: '🗑', action: 'delete', tooltip: '删除' },
    ]

    buttons.forEach((button, index) => {
      const buttonX = startX + index * (buttonSize + spacing)

      // 绘制按钮背景
      ctx.fillStyle = '#f0f0f0'
      ctx.strokeStyle = '#ccc'
      ctx.lineWidth = 1

      this.drawRoundedRect(ctx, buttonX, buttonY, buttonSize, buttonSize, 4)
      ctx.fill()
      ctx.stroke()

      // 绘制按钮图标
      ctx.fillStyle = '#333'
      ctx.font = 'bold 14px Arial'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(button.icon, buttonX + buttonSize / 2, buttonY + buttonSize / 2)
    })
  }

  /**
   * 处理面板按钮点击
   */
  private handlePanelButtonClick(markerId: string, relativeX: number, relativeY: number): void {
    const buttonSize = 24
    const spacing = 8
    const buttonIndex = Math.floor((relativeX - 10) / (buttonSize + spacing)) // 10px左边距

    if (buttonIndex < 0 || buttonIndex > 5) return

    const actions = ['up', 'down', 'left', 'right', 'rotate', 'delete']
    const action = actions[buttonIndex]

    console.log(`%c[MarkerManager] 面板按钮点击`, 'background: #4CAF50; color: white;', {
      markerId,
      action,
      buttonIndex,
    })

    // 执行对应操作
    switch (action) {
      case 'up':
        this.moveMarker(markerId, 0, -20)
        break
      case 'down':
        this.moveMarker(markerId, 0, 20)
        break
      case 'left':
        this.moveMarker(markerId, -20, 0)
        break
      case 'right':
        this.moveMarker(markerId, 20, 0)
        break
      case 'rotate':
        this.rotateMarker(markerId, 45)
        break
      case 'delete':
        this.removeMarker(markerId)
        break
    }
  }

  // 坐标转换精度测试函数
  private testCoordinateTransformPrecision(fabricCoords: { x: number; y: number }): void {
    console.log('=== 坐标转换精度测试 ===')
    console.log('原始Fabric坐标:', fabricCoords)

    // Fabric → Image
    const imageCoords = this.coordinateManager.fabricToImage(fabricCoords)
    console.log('转换为图像坐标:', imageCoords)

    // 如果图像坐标转换失败，直接返回，避免向下继续处理 null
    if (!imageCoords) {
      console.warn('[MarkerManager] 坐标转换失败：fabricToImage 返回 null')
      return
    }

    // Image → Fabric
    const backToFabric = this.coordinateManager.imageToFabric(imageCoords)
    if (!backToFabric) {
      console.warn('[MarkerManager] 坐标往返转换失败：imageToFabric 返回 null')
      return
    }
    console.log('转换回Fabric坐标:', backToFabric)

    // 计算误差
    const errorX = Math.abs(fabricCoords.x - backToFabric.x)
    const errorY = Math.abs(fabricCoords.y - backToFabric.y)
    const totalError = Math.sqrt(errorX * errorX + errorY * errorY)

    console.log('坐标转换误差:', {
      errorX: errorX.toFixed(6),
      errorY: errorY.toFixed(6),
      totalError: totalError.toFixed(6),
      isAcceptable: totalError < 1.0, // 误差小于1像素认为可接受
    })

    // 验证图像信息
    const imageInfo = this.imageInfo
    console.log('图像信息验证:', imageInfo)

    console.log('=== 测试结束 ===')
  }

  /**
   * 边界约束算法 - 基于标记边界而非中心点进行约束
   */
  constrainToBounds(position: Point, markerSize: number): Point {
    if (!this.imageInfo) {
      console.warn('[MarkerManager] 缺少图像信息，无法进行边界约束')
      return position
    }

    // 获取图像尺寸
    const imageWidth = this.imageInfo.image_w || this.imageInfo.width || 0
    const imageHeight = this.imageInfo.image_h || this.imageInfo.height || 0

    if (imageWidth <= 0 || imageHeight <= 0) {
      console.warn('[MarkerManager] 图像尺寸无效，跳过边界约束')
      return position
    }

    // 计算标记的实际半径（在图像坐标系中）
    const markerRadius = markerSize / 2

    // 计算标记边界不能超出的范围（基于标记边界而非中心点）
    const minX = markerRadius // 左边界：标记左边不能超出图像左边
    const maxX = imageWidth - markerRadius // 右边界：标记右边不能超出图像右边
    const minY = markerRadius // 上边界：标记上边不能超出图像上边
    const maxY = imageHeight - markerRadius // 下边界：标记下边不能超出图像下边

    // 约束标记中心点位置，确保标记边界不超出图像
    const constrainedPoint = {
      x: Math.max(minX, Math.min(maxX, position.x)),
      y: Math.max(minY, Math.min(maxY, position.y)),
    }

    // 调试信息（仅在约束生效时输出）
    if (
      this.debugMode &&
      (Math.abs(constrainedPoint.x - position.x) > 0.1 ||
        Math.abs(constrainedPoint.y - position.y) > 0.1)
    ) {
      console.log(
        '%c[MarkerManager] 🔧 边界约束生效',
        'background: #FF5722; color: white; font-weight: bold;',
        {
          original: position,
          constrained: constrainedPoint,
          imageSize: { width: imageWidth, height: imageHeight },
          markerRadius,
          boundaries: { minX, maxX, minY, maxY },
          explanation: '约束基于标记边界，确保标记完全在图像内',
        }
      )
    }

    return constrainedPoint
  }

  /**
   * 事件处理：选择
   */
  private handleSelection(selected: fabric.Object[] | undefined): void {
    if (selected && selected.length === 1) {
      const obj = selected[0]
      const markerId = (obj as fabric.Object & { markerId?: string }).markerId
      if (markerId) {
        const marker = this.markers.get(markerId)
        if (marker) {
          this.debug('标记选中:', markerId)
        }
      }
    }
  }

  /**
   * 事件处理：对象移动中 - 参考front-core实现，实时边界约束并更新数据
   */
  private handleObjectMoving(obj: fabric.Object): void {
    const markerId = (obj as fabric.Object & { markerId?: string; isMoving?: boolean }).markerId
    if (!markerId) return

    const marker = this.markers.get(markerId)
    if (!marker) return

    // 获取当前位置并转换为图像坐标
    const fabricPoint = { x: obj.left!, y: obj.top! }

    // 执行坐标转换精度测试（仅在拖拽开始时测试一次）
    const extendedObj = obj as fabric.Object & { isMoving?: boolean };
    if (!extendedObj.isMoving) {
      this.testCoordinateTransformPrecision(fabricPoint)
      extendedObj.isMoving = true
    }

    const imagePoint = this.coordinateManager.fabricToImage(fabricPoint)

    if (!imagePoint) {
      console.warn('[MarkerManager] 坐标转换失败：fabricToImage返回null')
      return
    }

    // 应用边界约束
    const constrainedImagePoint = this.constrainToBounds(imagePoint, marker.size)

    // 检查是否需要约束（如果位置发生变化）
    const deltaX = Math.abs(imagePoint.x - constrainedImagePoint.x)
    const deltaY = Math.abs(imagePoint.y - constrainedImagePoint.y)
    const needsConstraint = deltaX > 0.1 || deltaY > 0.1

    // 如果约束生效，更新Fabric对象位置
    if (needsConstraint) {
      if (this.debugMode) {
        console.log('%c[MarkerManager] 🚫 边界约束生效', 'background: #FF5722; color: white;', {
          markerId,
          original: imagePoint,
          constrained: constrainedImagePoint,
          delta: { x: deltaX, y: deltaY },
          imageInfo: this.imageInfo
            ? {
                width: this.imageInfo.image_w || this.imageInfo.width,
                height: this.imageInfo.image_h || this.imageInfo.height,
              }
            : null,
        })
      }

      const constrainedFabricPoint = this.coordinateManager.imageToFabric(constrainedImagePoint)
      if (constrainedFabricPoint) {
        // 暂时禁用事件以避免递归调用
        const extendedObj = obj as fabric.Object & { isMoving?: boolean };
        const wasMoving = extendedObj.isMoving
        extendedObj.isMoving = false

        obj.set({
          left: constrainedFabricPoint.x,
          top: constrainedFabricPoint.y,
          originX: 'center',
          originY: 'center',
        })
        obj.setCoords()

        // 恢复移动状态
        extendedObj.isMoving = wasMoving

        this.fabricCanvas.requestRenderAll()
      }
    }

    // 更新标记数据（使用约束后的位置）
    const updatedMarker = {
      ...marker,
      x: constrainedImagePoint.x,
      y: constrainedImagePoint.y,
    }
    this.markers.set(markerId, updatedMarker)
  }

  /**
   * 事件处理：对象移动完成 - 参考front-core简洁实现
   */
  private handleObjectMoved(obj: fabric.Object): void {
    const markerId = (obj as fabric.Object & { markerId?: string; isMoving?: boolean }).markerId
    if (!markerId) return

    const marker = this.markers.get(markerId)
    if (!marker) return // 重置移动标志，以便下次拖拽时重新测试
    (obj as fabric.Object & { isMoving?: boolean }).isMoving = false

    console.log(
      '%c[MarkerManager] 标记移动完成',
      'background: #ff5722; color: white; font-weight: bold;',
      {
        markerId,
        fabricPosition: { left: obj.left, top: obj.top },
      }
    )

    // 获取最终位置并更新标记数据（边界约束已在moving事件中处理）
    const fabricPoint = { x: obj.left!, y: obj.top! }
    const finalImagePoint = this.coordinateManager.fabricToImage(fabricPoint)

    if (finalImagePoint) {
      // 直接更新标记数据 - 此时位置已经被moving事件约束过了
      const updatedMarker = {
        ...marker,
        x: finalImagePoint.x,
        y: finalImagePoint.y,
        updated_at: new Date().toISOString(),
      }

      this.markers.set(markerId, updatedMarker)

      console.log(
        '%c[MarkerManager] 标记数据已更新',
        'background: #ff5722; color: white; font-weight: bold;',
        {
          markerId,
          oldPosition: { x: marker.x, y: marker.y },
          newPosition: { x: finalImagePoint.x, y: finalImagePoint.y },
        }
      )

      // 标记移动完成，数据已更新
    }
  }

  /**
   * 事件处理：对象旋转中 - 实时更新旋转角度
   */
  private handleObjectRotating(obj: fabric.Object): void {
    const markerId = (obj as fabric.Object & { markerId?: string }).markerId
    if (!markerId) return

    const marker = this.markers.get(markerId)
    if (!marker) return

    // 获取当前旋转角度（Fabric.js以度为单位）
    const currentAngle = obj.angle || 0

    // 可选：添加角度约束（例如每15度对齐）
    // const snapAngle = Math.round(currentAngle / 15) * 15
    // obj.set('angle', snapAngle)

    console.log(
      `%c[MarkerManager] 标记 ${markerId} 正在旋转`,
      'background: #9c27b0; color: white;',
      {
        currentAngle: `${currentAngle.toFixed(1)}°`,
      }
    )
  }

  /**
   * 事件处理：对象旋转完成 - 保存最终角度
   */
  private handleObjectRotated(obj: fabric.Object): void {
    const markerId = (obj as fabric.Object & { markerId?: string }).markerId
    if (!markerId) return

    const marker = this.markers.get(markerId)
    if (!marker) return

    // 获取最终角度（保持0-360度范围）
    const finalAngle = (((obj.angle || 0) % 360) + 360) % 360

    // 更新标记数据
    const updatedMarker = {
      ...marker,
      rotation: finalAngle,
      updated_at: new Date().toISOString(),
    }

    this.markers.set(markerId, updatedMarker)

    console.log(
      `%c[MarkerManager] 标记 ${markerId} 旋转完成`,
      'background: #9c27b0; color: white; font-weight: bold;',
      {
        finalAngle: `${finalAngle.toFixed(1)}°`,
        oldRotation: marker.rotation || 0,
        newRotation: finalAngle,
      }
    )
  }

  /**
   * 事件处理：双击
   */
  private handleObjectDoubleClick(obj: fabric.Object, pointer?: fabric.Point): void {
    const markerId = (obj as fabric.Object & { markerId?: string }).markerId
    if (markerId) {
      this.debug('标记双击:', markerId)
    }
  }

  /**
   * 辅助函数：十六进制转 RGBA
   */
  private hexToRgba(hex: string, alpha: number): string {
    const r = parseInt(hex.slice(1, 3), 16)
    const g = parseInt(hex.slice(3, 5), 16)
    const b = parseInt(hex.slice(5, 7), 16)
    return `rgba(${r}, ${g}, ${b}, ${alpha})`
  }

  /**
   * 调试日志
   */
  private debug(message: string, data?: any): void {
    if (this.debugMode) {
      console.log(
        `%c[MarkerManager] ${message}`,
        'background: #ff5722; color: white; padding: 2px 4px; border-radius: 2px;',
        data
      )
    }
  }

  /**
   * 更新所有标记点位置和缩放（视图变化时调用）
   */
  updateAllMarkerPositions(alsoScale = true): void {
    if (this.destroyed || !this.coordinateManager.isInitialized()) return

    // 强制开启调试日志
    const oldDebugMode = this.debugMode
    this.debugMode = true

    let updateCount = 0
    const currentImageZoom = this.coordinateManager.getImageZoom()

    // 确保获取到有效的缩放值
    if (!currentImageZoom || isNaN(currentImageZoom) || currentImageZoom <= 0) return

    console.log(
      '%c[MarkerManager] 开始更新所有标记点',
      'background: #2196f3; color: white; font-weight: bold;',
      {
        currentImageZoom,
        markersCount: this.markers.size,
        alsoScale,
      }
    )

    // 记录所有标记的当前位置，用于调试
    const allMarkerPositions: Record<string, { image: Point; fabric: Point | null }> = {}

    this.markers.forEach((marker, id) => {
      allMarkerPositions[id] = {
        image: { x: marker.x, y: marker.y },
        fabric: null,
      }
    })

    console.log(
      '%c[MarkerManager] 当前所有标记位置',
      'background: #2196f3; color: white;',
      allMarkerPositions
    )

    this.fabricObjects.forEach((fabricObject, markerId) => {
      try {
        const markerData = this.markers.get(markerId)
        if (!markerData) {
          console.warn(
            `%c[MarkerManager] 找不到标记数据:`,
            'background: #ff9800; color: white;',
            markerId
          )
          return
        }

        // 记录更新前的位置
        const beforeUpdate = {
          fabricPosition: { left: fabricObject.left, top: fabricObject.top },
          imagePosition: { x: markerData.x, y: markerData.y },
        }

        // 关键：始终使用存储在markers中的最新位置
        // 这样，当标记移动后，缩放和移动图像时会使用移动后的位置
        const currentPosition = { x: markerData.x, y: markerData.y }

        console.log(
          `%c[MarkerManager] 更新标记 ${markerId}`,
          'background: #2196f3; color: white;',
          {
            currentPosition,
            markerData,
          }
        )

        // 🔧 修复：视图更新时只更新显示位置，不修改数据源（参考front-core实现）
        // 重新计算Fabric坐标
        const fabricPoint = this.coordinateManager.imageToFabric(currentPosition)
        if (!fabricPoint) {
          console.warn(`%c[MarkerManager] 坐标转换失败:`, 'background: #ff9800; color: white;', {
            markerId,
            currentPosition,
          })
          return
        }

        // 更新调试信息
        allMarkerPositions[markerId].fabric = fabricPoint

        // 强制使用图像模式进行缩放，确保标记与图像相对大小一致
        let scaleApplied = false
        if (alsoScale) {
          // 获取基准缩放值，如果不存在则设置当前值为基准
          const extendedFabricObject = fabricObject as fabric.Object & { baseImageZoom?: number };
          if (!extendedFabricObject.baseImageZoom) {
            extendedFabricObject.baseImageZoom = currentImageZoom
            console.log(`%c[MarkerManager] 设置基准缩放值:`, 'background: #2196f3; color: white;', {
              markerId,
              baseImageZoom: currentImageZoom,
            })
          }

          // 计算缩放比例：当前图像缩放 / 基准缩放
          const baseZoom = extendedFabricObject.baseImageZoom
          const scale = currentImageZoom / baseZoom

          console.log(`%c[MarkerManager] 计算缩放比例:`, 'background: #2196f3; color: white;', {
            markerId,
            baseZoom,
            currentImageZoom,
            scale,
            beforeScale: { scaleX: fabricObject.scaleX, scaleY: fabricObject.scaleY },
          })

          // 应用缩放 - 确保标记随图像一起缩放
          fabricObject.set({
            scaleX: scale,
            scaleY: scale,
          })
          scaleApplied = true
        }

        // 设置位置 - 使用中心点定位方式
        fabricObject.set({
          left: fabricPoint.x,
          top: fabricPoint.y,
          originX: 'center',
          originY: 'center',
        })

        // 更新对象坐标并重新计算边界框
        fabricObject.setCoords()
        updateCount++

        // 记录更新后的位置
        const afterUpdate = {
          fabricPosition: { left: fabricObject.left, top: fabricObject.top },
          scaleApplied,
          scaleValues: { scaleX: fabricObject.scaleX, scaleY: fabricObject.scaleY },
        }

        console.log(
          `%c[MarkerManager] 标记 ${markerId} 更新完成`,
          'background: #4caf50; color: white;',
          {
            before: beforeUpdate,
            after: afterUpdate,
            changed: {
              position:
                beforeUpdate.fabricPosition.left !== afterUpdate.fabricPosition.left ||
                beforeUpdate.fabricPosition.top !== afterUpdate.fabricPosition.top,
              scale: scaleApplied,
            },
          }
        )
      } catch (error) {
        // 错误处理，但不中断更新流程
        console.error(`%c[MarkerManager] 更新标记点失败:`, 'background: #f44336; color: white;', {
          markerId,
          error,
        })
      }
    })

    if (updateCount > 0) {
      // 强制重新渲染
      this.fabricCanvas.requestRenderAll()
      console.log(
        '%c[MarkerManager] 完成更新所有标记点',
        'background: #4caf50; color: white; font-weight: bold;',
        {
          updatedCount: updateCount,
          allMarkerPositions,
        }
      )
    } else {
      console.warn('%c[MarkerManager] 没有标记被更新', 'background: #ff9800; color: white;')
    }

    // 恢复调试模式
    this.debugMode = oldDebugMode
  }

  /**
   * 设置最小缩放比例
   */
  setMinScale(scale: number): void {
    this.minScale = scale
  }

  /**
   * 设置最大缩放比例
   */
  setMaxScale(scale: number): void {
    this.maxScale = scale
  }

  /**
   * 设置调试模式
   */
  setDebugMode(enabled: boolean): void {
    this.debugMode = enabled
  }

  /**
   * 销毁标记管理器
   */
  destroy(): void {
    if (this.destroyed) return

    this.destroyed = true

    // 移除事件监听器
    window.removeEventListener('osd-viewport-update', this.handleViewportUpdate)

    // 取消requestAnimationFrame
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId)
      this.animFrameId = null
    }

    this.clearAllMarkers()
    this.markers.clear()
    this.fabricObjects.clear()

    console.log('[MarkerManager] 已销毁')
  }

  // 动画帧ID
  private animFrameId: number | null = null

  /**
   * 处理视口更新事件 - 参考front-core简洁实现
   */
  private handleViewportUpdate = (e: Event): void => {
    if (this.destroyed) return

    const event = e as CustomEvent
    const viewportData = event.detail || {}

    console.log(
      '%c[MarkerManager] 收到osd-viewport-update事件',
      'background: #009688; color: white; font-weight: bold;',
      {
        eventType: 'osd-viewport-update',
        viewportData,
        timestamp: new Date().toISOString(),
      }
    )

    // 使用requestAnimationFrame确保平滑更新（参考front-core的节流机制）
    if (this.animFrameId === null) {
      this.animFrameId = requestAnimationFrame(() => {
        console.log(
          '%c[MarkerManager] 通过osd-viewport-update事件更新标记',
          'background: #009688; color: white;'
        )
        // 更新标记位置和缩放
        this.updateAllMarkerPositions(true)
        this.animFrameId = null
      })
    }
  }

  // 测试辅助方法
  /**
   * 获取图像信息（测试用）
   */
  getImageInfo(): ImageInfo | null {
    return this.imageInfo
  }

  /**
   * 计算标记半径（测试用）
   */
  getMarkerRadius(marker: MarkerData): number {
    // 通过coordinateManager获取视图信息
    const viewportInfo = this.coordinateManager.getViewportInfo()
    const currentZoom = viewportInfo?.zoom || 1
    return marker.size / 2 / currentZoom
  }
}
