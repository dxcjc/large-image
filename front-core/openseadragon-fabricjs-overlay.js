/**
 * OpenSeadragon canvas Overlay plugin based on svg overlay plugin and fabric.js
 * ES6 版本实现
 * @version 1.0.0
 */

import { fabric } from 'fabric'
import OpenSeadragon from 'openseadragon'

// 静态计数器用于多个覆盖层的区分
let overlayCounter = 1

/**
 * Fabric 覆盖层类
 */
class FabricOverlay {
  constructor(viewer, staticCanvas = false, fabricCanvasOptions = {}) {
    this.viewer = viewer
    this.containerWidth = 0
    this.containerHeight = 0
    this.scale = 1

    // 启用指针事件支持
    fabricCanvasOptions.enablePointerEvents = window.PointerEvent != null

    this.initializeDOM()
    this.initializeFabricCanvas(staticCanvas, fabricCanvasOptions)
    this.bindEvents()
  }

  /**
   * 初始化 DOM 元素
   */
  initializeDOM() {
    // 创建画布容器
    this.canvasDiv = document.createElement('div')
    this.canvasDiv.style.position = 'absolute'
    this.canvasDiv.style.left = '0px'
    this.canvasDiv.style.top = '0px'
    this.canvasDiv.style.width = '100%'
    this.canvasDiv.style.height = '100%'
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
  initializeFabricCanvas(staticCanvas, fabricCanvasOptions) {
    if (staticCanvas) {
      this._fabricCanvas = new fabric.StaticCanvas(this.canvas, fabricCanvasOptions)
    } else {
      this._fabricCanvas = new fabric.Canvas(this.canvas, fabricCanvasOptions)
    }

    // 禁用 fabric 选择，因为默认点击由 OSD 跟踪
    this._fabricCanvas.selection = false
  }

  /**
   * 绑定事件
   */
  bindEvents() {
    // 防止 OSD 在 fabric 对象上的鼠标按下事件
    this._fabricCanvas.on('mouse:down', (options) => {
      if (options.target) {
        options.e.preventDefaultAction = true
        options.e.preventDefault()
        options.e.stopPropagation()
      }
    })

    // 防止 OSD 在 fabric 对象上的鼠标抬起事件
    this._fabricCanvas.on('mouse:up', (options) => {
      if (options.target) {
        options.e.preventDefaultAction = true
        options.e.preventDefault()
        options.e.stopPropagation()
      }
    })

    // 更新视口：仅请求渲染，避免在缩放/平移时反复重置画布尺寸与变换，减少抖动和重绘
    this.viewer.addHandler('update-viewport', () => {
      this.render()
    })

    // 当查看器或窗口改变大小时调整 fabric.js 覆盖层
    this.viewer.addHandler('open', () => {
      this.resize()
      this.resizeCanvas()
    })

    window.addEventListener('resize', () => {
      this.resize()
      this.resizeCanvas()
    })
  }

  /**
   * 获取原生画布元素
   */
  canvas() {
    return this.canvas
  }

  /**
   * 获取 Fabric 画布
   */
  fabricCanvas() {
    return this._fabricCanvas
  }

  /**
   * 清除画布
   */
  clear() {
    this._fabricCanvas.clear()
  }

  /**
   * 渲染画布
   */
  // render () {
  //   this._fabricCanvas.renderAll()
  // }

  /**
   * 调整容器大小
   */
  resize() {
    if (this.containerWidth !== this.viewer.container.clientWidth) {
      this.containerWidth = this.viewer.container.clientWidth
      this.canvasDiv.setAttribute('width', this.containerWidth)
      this.canvas.setAttribute('width', this.containerWidth)
    }

    if (this.containerHeight !== this.viewer.container.clientHeight) {
      this.containerHeight = this.viewer.container.clientHeight
      this.canvasDiv.setAttribute('height', this.containerHeight)
      this.canvas.setAttribute('height', this.containerHeight)
    }
  }

  /**
   * 调整画布大小和位置
   */
  resizeCanvas() {
    this._fabricCanvas.setWidth(this.containerWidth)
    this._fabricCanvas.setHeight(this.containerHeight)

    // 重置变换矩阵为单位矩阵，避免缩放和平移问题
    this._fabricCanvas.viewportTransform = [1, 0, 0, 1, 0, 0]

    // 强制重新渲染
    this._fabricCanvas.renderAll()
  }

  /**
   * 获取 Fabric 画布实例
   */
  // fabricCanvas () {
  //   return this._fabricCanvas
  // }

  /**
   * 渲染画布
   */
  render() {
    if (this._fabricCanvas) {
      this._fabricCanvas.renderAll()
    }
  }

  /**
   * 设置缩放比例
   */
  setScale(scale) {
    this.scale = scale
  }

  /**
   * 销毁覆盖层
   */
  destroy() {
    if (this._fabricCanvas) {
      this._fabricCanvas.dispose()
    }
    if (this.canvasDiv && this.canvasDiv.parentNode) {
      this.canvasDiv.parentNode.removeChild(this.canvasDiv)
    }
  }
}

/**
 * 为 OpenSeadragon.Viewer 添加 fabricjsOverlay 方法
 */
function addFabricjsOverlayToViewer() {
  if (typeof OpenSeadragon !== 'undefined' && OpenSeadragon.Viewer) {
    OpenSeadragon.Viewer.prototype.fabricjsOverlay = function (options = {}) {
      const overlay = new FabricOverlay(this, options.static, options.fabricCanvasOptions)

      if (options.scale) {
        overlay.setScale(options.scale)
      }

      this._fabricjsOverlayInfo = overlay
      return overlay
    }

    console.log('【FabricOverlay】ES6 版本的 fabricjsOverlay 方法已添加到 OpenSeadragon.Viewer')
  } else {
    console.error('【FabricOverlay】OpenSeadragon 未找到，无法添加 fabricjsOverlay 方法')
  }
}

// 自动初始化
if (typeof window !== 'undefined') {
  // 如果 OpenSeadragon 已经加载，立即添加方法
  if (typeof OpenSeadragon !== 'undefined') {
    addFabricjsOverlayToViewer()
  } else {
    // 否则等待 OpenSeadragon 加载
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

export { FabricOverlay, addFabricjsOverlayToViewer }
export default FabricOverlay
