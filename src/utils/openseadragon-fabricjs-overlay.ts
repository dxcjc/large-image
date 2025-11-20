/**
 * OpenSeadragon canvas Overlay plugin based on fabric.js
 * Vue 3 + TypeScript 版本实现
 */

import { fabric } from 'fabric'
import OpenSeadragon from 'openseadragon'

// 静态计数器用于多个覆盖层的区分
let overlayCounter = 1

interface FabricOverlayOptions {
  static?: boolean
  fabricCanvasOptions?: fabric.ICanvasOptions
  scale?: number
}

/**
 * Fabric 覆盖层类 - TypeScript 重构版本
 */
export class FabricOverlay {
  private viewer: OpenSeadragon.Viewer
  private canvasDiv!: HTMLDivElement
  private canvas!: HTMLCanvasElement
  private canvasId!: string
  private _fabricCanvas!: fabric.Canvas | fabric.StaticCanvas
  private containerWidth = 0
  private containerHeight = 0
  private scale = 1
  private destroyed = false

  constructor(viewer: OpenSeadragon.Viewer, options: FabricOverlayOptions = {}) {
    this.viewer = viewer

    // 启用指针事件支持
    const fabricOptions = {
      enablePointerEvents: window.PointerEvent != null,
      ...options.fabricCanvasOptions,
    }

    this.initializeDOM()
    this.initializeFabricCanvas(options.static || false, fabricOptions)
    this.bindEvents()

    if (options.scale) {
      this.setScale(options.scale)
    }
  }

  /**
   * 初始化 DOM 元素
   */
  private initializeDOM(): void {
    // 创建画布容器
    this.canvasDiv = document.createElement('div')
    this.canvasDiv.style.position = 'absolute'
    this.canvasDiv.style.left = '0px'
    this.canvasDiv.style.top = '0px'
    this.canvasDiv.style.width = '100%'
    this.canvasDiv.style.height = '100%'
    this.canvasDiv.style.pointerEvents = 'none' // 初始禁用指针事件
    this.viewer.canvas.appendChild(this.canvasDiv)

    // 创建画布元素
    this.canvas = document.createElement('canvas')
    this.canvasId = `osd-overlaycanvas-${overlayCounter++}`
    this.canvas.setAttribute('id', this.canvasId)
    this.canvasDiv.appendChild(this.canvas)

    this.resize()
  }

  /**
   * 初始化 Fabric 画布
   */
  private initializeFabricCanvas(isStatic: boolean, fabricOptions: fabric.ICanvasOptions): void {
    if (isStatic) {
      this._fabricCanvas = new fabric.StaticCanvas(this.canvas, fabricOptions)
    } else {
      this._fabricCanvas = new fabric.Canvas(this.canvas, fabricOptions)
    }

    // 禁用 fabric 默认选择，由 OpenSeadragon 处理
    if (this._fabricCanvas instanceof fabric.Canvas) {
      this._fabricCanvas.selection = false
      this._fabricCanvas.interactive = true
    }

    // 设置画布样式
    this.setupCanvasStyles()
  }

  /**
   * 设置画布样式
   */
  private setupCanvasStyles(): void {
    const canvasElement = this._fabricCanvas.getElement()
    if (canvasElement) {
      canvasElement.style.position = 'absolute'
      canvasElement.style.top = '0'
      canvasElement.style.left = '0'
      canvasElement.style.zIndex = '1000'
      canvasElement.style.pointerEvents = 'auto'
    }

    if (this._fabricCanvas instanceof fabric.Canvas) {
      const upperCanvas = (this._fabricCanvas as fabric.Canvas & { upperCanvasEl?: HTMLCanvasElement }).upperCanvasEl
      if (upperCanvas) {
        upperCanvas.style.position = 'absolute'
        upperCanvas.style.top = '0'
        upperCanvas.style.left = '0'
        upperCanvas.style.zIndex = '1001'
        upperCanvas.style.pointerEvents = 'auto'
      }
    }
  }

  /**
   * 绑定事件
   */
  private bindEvents(): void {
    // 🔧 参考front-core方案 - 防止OpenSeadragon在fabric对象上的事件冲突
    this._fabricCanvas.on('mouse:down', (options) => {
      if (options.target) {
        // 使用front-core的完整事件阻止方案
        if (options.e) {
          ;(options.e as Event & { preventDefaultAction?: boolean }).preventDefaultAction = true
          options.e.preventDefault()
          options.e.stopPropagation()
        }
        this.stopPropagation(options.e)
      }
    })

    this._fabricCanvas.on('mouse:up', (options) => {
      if (options.target) {
        // 使用front-core的完整事件阻止方案
        if (options.e) {
          ;(options.e as Event & { preventDefaultAction?: boolean }).preventDefaultAction = true
          options.e.preventDefault()
          options.e.stopPropagation()
        }
        this.stopPropagation(options.e)
      }
    })

    this._fabricCanvas.on('mouse:move', (options) => {
      if (
        options.target &&
        this._fabricCanvas instanceof fabric.Canvas &&
        (this._fabricCanvas as fabric.Canvas & { getActiveObject?: () => fabric.Object | null }).getActiveObject?.()
      ) {
        if (options.e) {
          ;(options.e as Event & { preventDefaultAction?: boolean }).preventDefaultAction = true
          options.e.preventDefault()
          options.e.stopPropagation()
        }
        this.stopPropagation(options.e)
      }
    })

    // 🔧 新增：专门处理控制点点击事件，防止触发OpenSeadragon缩放
    this._fabricCanvas.on('mouse:down:before', (options) => {
      if (options.target) {
        // 检查是否点击了控制点
        const activeObject =
          this._fabricCanvas instanceof fabric.Canvas ? this._fabricCanvas.getActiveObject() : null
        if (activeObject && options.e) {
          const pointer =
            this._fabricCanvas instanceof fabric.Canvas
              ? this._fabricCanvas.getPointer(options.e)
              : null
          if (!pointer) return
          const controls = activeObject.controls

          // 遍历所有控制点，检查是否在控制点区域内
          for (const controlKey in controls) {
            const control = controls[controlKey]
            if (this.isPointInControl(activeObject, control, pointer)) {
              // 在控制点区域内，强制阻止所有事件传播
              ;(options.e as Event & { preventDefaultAction?: boolean }).preventDefaultAction = true
              options.e.preventDefault()
              options.e.stopPropagation()
              options.e.stopImmediatePropagation()
              break
            }
          }
        }
      }
    })

    // 使用requestAnimationFrame来平滑处理视口更新
    let animFrameId: number | null = null

    const smoothRender = () => {
      if (this.destroyed) return

      // 渲染覆盖层
      this.render()

      // 触发自定义事件，通知标记管理器更新
      const event = new CustomEvent('osd-viewport-update', {
        detail: {
          zoom: this.viewer.viewport.getZoom(),
          imageZoom: this.getImageZoom(),
          center: this.viewer.viewport.getCenter(),
          rotation: this.viewer.viewport.getRotation(),
          timestamp: Date.now(),
        },
      })
      window.dispatchEvent(event)
    }

    // 视口变化时实时更新覆盖层（缩放、平移等）
    this.viewer.addHandler('update-viewport', () => {
      if (this.destroyed) return

      // 使用requestAnimationFrame确保平滑渲染
      if (animFrameId === null) {
        animFrameId = requestAnimationFrame(() => {
          smoothRender()
          animFrameId = null
        })
      }
    })

    // 添加更多事件监听，确保捕获所有视图变化
    const addEventHandler = (eventName: string) => {
      this.viewer.addHandler(eventName as keyof OpenSeadragon.ViewerEventMap, () => {
        if (this.destroyed) return

        // 使用requestAnimationFrame确保平滑渲染
        if (animFrameId === null) {
          animFrameId = requestAnimationFrame(() => {
            console.log(
              `%c[FabricOverlay] OpenSeadragon ${eventName} 事件`,
              'background: #4caf50; color: white;'
            )
            smoothRender()
            animFrameId = null
          })
        }
      })
    }

    // 添加各种事件监听
    addEventHandler('zoom')
    addEventHandler('pan')
    addEventHandler('animation')
    addEventHandler('animation-start')
    addEventHandler('animation-finish')

    // 查看器尺寸变化时调整覆盖层
    this.viewer.addHandler('open', () => {
      if (!this.destroyed) {
        console.log(
          '%c[FabricOverlay] OpenSeadragon 打开事件',
          'background: #4caf50; color: white;'
        )
        this.resize()
        this.resizeCanvas()
      }
    })

    // 窗口尺寸变化
    const resizeHandler = () => {
      if (!this.destroyed) {
        console.log('%c[FabricOverlay] 窗口尺寸变化', 'background: #4caf50; color: white;')
        this.resize()
        this.resizeCanvas()
      }
    }

    window.addEventListener('resize', resizeHandler)

    // 清理函数
    this._fabricCanvas.on('before:destroy', () => {
      window.removeEventListener('resize', resizeHandler)
    })
  }

  /**
   * 阻止事件传播
   */
  private stopPropagation(event: Event): void {
    if ('preventDefaultAction' in event) {
      ;(event as Event & { preventDefaultAction?: boolean }).preventDefaultAction = true
    }
    event.preventDefault()
    event.stopPropagation()
  }

  /**
   * 🔧 检查点击位置是否在控制点区域内
   */
  private isPointInControl(
    fabricObject: fabric.Object,
    control: fabric.Control,
    pointer: { x: number; y: number }
  ): boolean {
    if (!control || !fabricObject) return false

    try {
      const bounds = fabricObject.getBoundingRect()
      const objCenter = fabricObject.getCenterPoint()

      // 计算控制点的实际位置
      const controlX = objCenter.x + ((control as fabric.Control & { x?: number }).x || 0) * bounds.width + ((control as fabric.Control & { offsetX?: number }).offsetX || 0)
      const controlY = objCenter.y + ((control as fabric.Control & { y?: number }).y || 0) * bounds.height + ((control as fabric.Control & { offsetY?: number }).offsetY || 0)

      // 控制点的点击区域大小（考虑操作面板的尺寸）
      const controlSize = (control as fabric.Control & { actionName?: string }).actionName === 'controlPanel' ? 200 : 30 // 面板较大，普通控制点较小
      const controlHeight = (control as fabric.Control & { actionName?: string }).actionName === 'controlPanel' ? 40 : 30

      // 检查点击位置是否在控制点区域内
      return (
        Math.abs(pointer.x - controlX) <= controlSize / 2 &&
        Math.abs(pointer.y - controlY) <= controlHeight / 2
      )
    } catch (error) {
      console.warn('检查控制点位置时出错:', error)
      return false
    }
  }

  /**
   * 调整容器大小
   */
  private resize(): void {
    if (this.destroyed) return

    const newWidth = this.viewer.container.clientWidth
    const newHeight = this.viewer.container.clientHeight

    if (this.containerWidth !== newWidth) {
      this.containerWidth = newWidth
      this.canvasDiv.style.width = `${newWidth}px`
      this.canvas.width = newWidth
    }

    if (this.containerHeight !== newHeight) {
      this.containerHeight = newHeight
      this.canvasDiv.style.height = `${newHeight}px`
      this.canvas.height = newHeight
    }
  }

  /**
   * 调整画布大小
   */
  private resizeCanvas(): void {
    if (this.destroyed) return

    this._fabricCanvas.setWidth(this.containerWidth)
    this._fabricCanvas.setHeight(this.containerHeight)

    // 重置变换矩阵
    this._fabricCanvas.viewportTransform = [1, 0, 0, 1, 0, 0]

    // 强制重新渲染
    this._fabricCanvas.requestRenderAll()
  }

  /**
   * 获取 Fabric 画布实例
   */
  fabricCanvas(): fabric.Canvas | fabric.StaticCanvas {
    return this._fabricCanvas
  }

  /**
   * 获取原生画布元素
   */
  getCanvas(): HTMLCanvasElement {
    return this.canvas
  }

  /**
   * 清除画布
   */
  clear(): void {
    if (!this.destroyed) {
      this._fabricCanvas.clear()
    }
  }

  /**
   * 渲染画布
   */
  render(): void {
    if (!this.destroyed && this._fabricCanvas) {
      // 强制重新渲染
      this._fabricCanvas.requestRenderAll()
    }
  }

  /**
   * 获取当前图像缩放比例
   */
  private getImageZoom(): number {
    try {
      if (this.viewer && this.viewer.world && this.viewer.world.getItemCount() > 0) {
        const tiledImage = this.viewer.world.getItemAt(0)
        const viewportZoom = this.viewer.viewport.getZoom(true)
        const imageZoom = tiledImage.viewportToImageZoom(viewportZoom)
        return imageZoom
      }
    } catch (error) {
      console.warn('获取图像缩放失败:', error)
    }
    return 1
  }

  /**
   * 设置缩放比例
   */
  setScale(scale: number): void {
    this.scale = scale
  }

  /**
   * 获取缩放比例
   */
  getScale(): number {
    return this.scale
  }

  /**
   * 检查是否已销毁
   */
  isDestroyed(): boolean {
    return this.destroyed
  }

  /**
   * 销毁覆盖层
   */
  destroy(): void {
    if (this.destroyed) return

    this.destroyed = true

    try {
      if (this._fabricCanvas) {
        this._fabricCanvas.dispose()
      }
    } catch (error) {
      console.warn('Error disposing fabric canvas:', error)
    }

    try {
      if (this.canvasDiv && this.canvasDiv.parentNode) {
        this.canvasDiv.parentNode.removeChild(this.canvasDiv)
      }
    } catch (error) {
      console.warn('Error removing canvas div:', error)
    }
  }
}

/**
 * 为 OpenSeadragon.Viewer 添加 fabricjsOverlay 方法
 */
export function addFabricjsOverlayToViewer(): void {
  if (typeof OpenSeadragon !== 'undefined' && OpenSeadragon.Viewer) {
    OpenSeadragon.Viewer.prototype.fabricjsOverlay = function (options: FabricOverlayOptions = {}) {
      const overlay = new FabricOverlay(this, options)

      // 存储覆盖层引用
      if (!this._fabricjsOverlayInfo) {
        this._fabricjsOverlayInfo = overlay as unknown as Record<string, unknown>
      }

      return overlay
    }

    console.log('FabricOverlay method added to OpenSeadragon.Viewer')
  } else {
    console.error('OpenSeadragon not found, cannot add fabricjsOverlay method')
  }
}

// 自动初始化
if (typeof window !== 'undefined') {
  if (typeof OpenSeadragon !== 'undefined') {
    addFabricjsOverlayToViewer()
  } else {
    // 等待 OpenSeadragon 加载
    const checkOpenSeadragon = () => {
      if (typeof OpenSeadragon !== 'undefined') {
        addFabricjsOverlayToViewer()
      } else {
        setTimeout(checkOpenSeadragon, 100)
      }
    }
    checkOpenSeadragon()
  }
}

export default FabricOverlay
