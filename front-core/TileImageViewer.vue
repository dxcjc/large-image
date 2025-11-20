<template>
  <div class="tile-image-viewer">
    <!-- 图像查看器容器 -->
    <div ref="viewerContainer" class="viewer-container"></div>

    <!-- 加载状态 -->
    <div v-if="loading" class="loading-overlay">
      <div class="loading-spinner">
        <i class="el-icon-loading"></i>
        <span>加载中...</span>
      </div>
    </div>

    <!-- 错误状态 -->
    <div v-if="error" class="error-overlay">
      <div class="error-message">
        <i class="el-icon-warning"></i>
        <span>{{ error }}</span>
      </div>
    </div>
  </div>
</template>

<script>
  import OpenSeadragon from 'openseadragon'
  import api from '@/api/onlineImage'
  import { fabric } from 'fabric'
  import { FabricOverlay } from '@/util/openseadragon-fabricjs-overlay.js'
  import { CoordinateManager } from './CoordinateManager.js'
  import { MarkerManager } from './MarkerManager.js'
  export default {
    name: 'TileImageViewer',
    props: {
      // 图像ID
      imageId: {
        type: String,
        required: true,
      },
      // 查看模式 'view' | 'edit'
      mode: {
        type: String,
        default: 'edit',
      },
      // 初始标记数据
      markers: {
        type: Array,
        default: () => [],
      },
      // 每像素微米数
      umPerPx: {
        type: Number,
        default: 0.25,
      },
    },

    mounted() {
      this.$nextTick(() => {
        console.log('【TileImageViewer】nextTick回调，imageId:', this.imageId)

        if (this.imageId) {
          console.log('【TileImageViewer】开始初始化查看器')
          // 延迟初始化以确保DOM完全准备好
          setTimeout(() => {
            this.initViewer()
          }, 100)
        } else {
          console.warn('【TileImageViewer】imageId为空，无法初始化查看器')
        }
      })
    },

    watch: {
      imageId: {
        handler(newVal) {
          console.log('【TileImageViewer】imageId变化:', newVal)

          if (newVal) {
            console.log('【TileImageViewer】imageId有效，开始初始化查看器')
            this.initViewer()
          } else {
            console.warn('【TileImageViewer】imageId为空')
          }
        },
        immediate: true,
        deep: true,
      },

      mode(newMode) {
        console.log('【TileImageViewer】mode变化:', newMode)
        this.updateFabricInteractivity()
      },

      markers: {
        handler(newMarkers) {
          console.log('【TileImageViewer】markers变化:', newMarkers)

          if (this.isInitialized && newMarkers && newMarkers.length > 0) {
            console.log('【TileImageViewer】有标记数据，更新标记')
            this.updateMarkersFromData(newMarkers)
          } else if (this.isInitialized) {
            // 先尝试加载保存的标记，没有则创建默认标记
            console.log('【TileImageViewer】开始初始化标记点逻辑')
            this.initializeMarkers()
          } else {
            console.log('【TileImageViewer】查看器未初始化或无标记数据')
          }
        },
        deep: true,
      },
    },

    computed: {
      // 计算图像中心点
      imageCenterPoint() {
        if (!this.imageInfo) {
          return { x: 0, y: 0 }
        }

        const width = this.imageInfo.image_w || this.imageInfo.width || 0
        const height = this.imageInfo.image_h || this.imageInfo.height || 0

        return {
          x: width / 2,
          y: height / 2,
        }
      },
    },

    data() {
      return {
        viewer: null,
        fabricOverlay: null,
        coordinateManager: null,
        markerManager: null,
        imageInfo: null,
        loading: false,
        error: null,
        isInitialized: false,
        defaultMarkerId: null, // 默认标记点ID
      }
    },

    beforeUnmount() {
      console.log('【TileImageViewer】组件即将销毁')
      this.destroyViewer()
    },

    methods: {
      /**
       * 初始化查看器
       */
      async initViewer() {
        try {
          this.loading = true
          this.error = null

          // 销毁现有查看器
          this.destroyViewer()

          if (!this.imageId) {
            throw new Error('图像ID不能为空')
          }

          console.log('【TileImageViewer】开始初始化查看器，imageId:', this.imageId)

          // 获取图像信息
          const imageInfoRes = await api.getImageInfo(this.imageId)
          this.imageInfo = imageInfoRes.data || imageInfoRes

          if (!this.imageInfo) {
            throw new Error('无法获取图像信息')
          }

          console.log('【TileImageViewer】图像信息:', this.imageInfo)

          // 构建瓦片源配置
          const info = this.imageInfo
          const imageWidth = info.image_w || info.width || 1024
          const imageHeight = info.image_h || info.height || 1024
          const tileSize = info.tile_size || 256

          const tileSource = {
            width: imageWidth,
            height: imageHeight,
            tileWidth: tileSize,
            tileHeight: tileSize,
            minLevel: 0,
            maxLevel: Math.ceil(Math.log2(Math.max(imageWidth, imageHeight) / tileSize)),
            getTileUrl: (level, x, y) => {
              const url = api.getTileUrl(this.imageId, level, x, y)
              return url
            },
          }

          console.log('【TileImageViewer】瓦片源配置:', tileSource)

          // 创建OpenSeadragon查看器
          this.viewer = OpenSeadragon({
            // 容器元素
            element: this.$refs.viewerContainer,
            // 控件图标路径前缀
            prefixUrl:
              'https://cdn.jsdelivr.net/npm/openseadragon@4.1.0/build/openseadragon/images/', // todo: 自定已操作按钮图标
            // 瓦片源配置
            tileSources: tileSource,
            // 是否显示导航控制
            showNavigationControl: true,
            // 是否显示缩放控制
            showZoomControl: true,
            // 是否显示主页控制
            showHomeControl: true,
            // 是否显示全屏控制
            showFullPageControl: false,
            // 是否显示旋转控制
            showRotationControl: false,
            // 是否显示序列控制
            showSequenceControl: false,
            // 是否启用鼠标导航
            mouseNavEnabled: true,
            // 是否显示导航器
            showNavigator: false,
            // 最小缩放级别
            minZoomLevel: 0.1,
            // 最大缩放级别
            maxZoomLevel: 10,
            // 可见区域比例
            visibilityRatio: 0.5,
            // 平移时是否限制边界
            constrainDuringPan: false,
            // 是否水平循环
            wrapHorizontal: false,
            // 是否垂直循环
            wrapVertical: false,
            // 是否立即渲染
            immediateRender: true,
            // 混合过渡时间
            blendTime: 0.1,
            // 是否始终混合
            alwaysBlend: false,
            // 是否自动隐藏控件
            autoHideControls: false,
            // 动画持续时间
            animationTime: 1.2,
            // 弹簧刚度系数
            springStiffness: 6.5,
            // 是否开启调试模式
            debugMode: false,
            // 跨域策略
            crossOriginPolicy: 'Anonymous',
          })

          console.log('【TileImageViewer】OpenSeadragon查看器已创建:', this.viewer)

          // 等待图像加载完成
          await new Promise((resolve, reject) => {
            this.viewer.addHandler('open', () => {
              console.log('【TileImageViewer】图像加载完成')
              console.log('【TileImageViewer】查看器状态:', {
                zoom: this.viewer.viewport.getZoom(),
                center: this.viewer.viewport.getCenter(),
                bounds: this.viewer.viewport.getBounds(),
              })

              // 初始化 Fabric 覆盖层和管理器
              setTimeout(() => {
                try {
                  this.initFabricOverlay()
                  this.initManagers()
                  // 等待管理器完全初始化后再创建标记点
                  setTimeout(() => {
                    this.initializeMarkers()
                  }, 300)
                } catch (error) {
                  console.error('【TileImageViewer】初始化覆盖层和管理器失败:', error)
                }
              }, 200)

              resolve()
            })

            this.viewer.addHandler('open-failed', (event) => {
              console.error('【TileImageViewer】图像加载失败:', event)
              reject(new Error(`图像加载失败: ${event.message || '未知错误'}`))
            })

            // 设置超时
            setTimeout(() => {
              reject(new Error('图像加载超时'))
            }, 30000)
          })

          this.isInitialized = true
          this.loading = false

          console.log('【TileImageViewer】查看器初始化完成')
        } catch (error) {
          console.error('【TileImageViewer】初始化失败:', error)
          this.error = error.message || '初始化失败'
          this.loading = false
        }
      },

      /**
       * 初始化 Fabric 覆盖层
       */
      initFabricOverlay() {
        if (!this.viewer || !fabric) {
          console.warn('【TileImageViewer】Fabric.js 未可用')
          return
        }

        try {
          // 创建 Fabric 覆盖层
          this.fabricOverlay = new FabricOverlay(this.viewer)

          // 配置 Fabric 画布
          const canvas = this.fabricOverlay.fabricCanvas()
          canvas.selection = false // 禁用多选框，但保持单个对象可选
          canvas.preserveObjectStacking = true // 保持对象层级
          canvas.interactive = true // 启用交互
          canvas.allowTouchScrolling = false // 禁用触摸滚动，避免与OpenSeadragon冲突

          // 设置画布样式确保可见性和交互
          const canvasElement = canvas.getElement()
          canvasElement.style.zIndex = '1000'
          canvasElement.style.pointerEvents = 'auto'
          canvasElement.style.position = 'absolute'
          canvasElement.style.top = '0'
          canvasElement.style.left = '0'

          // 确保上层画布也有正确的样式
          const upperCanvasElement = canvas.upperCanvasEl
          if (upperCanvasElement) {
            upperCanvasElement.style.zIndex = '1001'
            upperCanvasElement.style.pointerEvents = 'auto'
            upperCanvasElement.style.position = 'absolute'
            upperCanvasElement.style.top = '0'
            upperCanvasElement.style.left = '0'
          }

          console.log('【TileImageViewer】Fabric 覆盖层初始化完成', {
            canvasSize: {
              width: canvas.getWidth(),
              height: canvas.getHeight(),
            },
            canvasElement: !!canvasElement,
            zIndex: canvasElement.style.zIndex,
          })
        } catch (error) {
          console.error('【TileImageViewer】初始化 Fabric 覆盖层失败:', error)
        }
      },

      /**
       * 初始化坐标管理器和标记管理器
       */
      initManagers() {
        if (!this.viewer || !this.fabricOverlay) {
          console.warn('【TileImageViewer】查看器或Fabric覆盖层未就绪')
          return
        }

        try {
          // 创建坐标管理器
          this.coordinateManager = new CoordinateManager(this.viewer, this.fabricOverlay)
          this.coordinateManager.initialize()

          // 创建标记管理器
          const fabricCanvas = this.fabricOverlay._fabricCanvas
          this.markerManager = new MarkerManager(
            this.coordinateManager,
            fabricCanvas,
            this.imageInfo
          )

          console.log('【TileImageViewer】管理器初始化完成')
        } catch (error) {
          console.error('【TileImageViewer】初始化管理器失败:', error)
        }
      },

      /**
       * 初始化标记点 - 优先加载保存的标记，没有则创建默认标记
       */
      async initializeMarkers() {
        console.log('【TileImageViewer】开始初始化标记点')
        try {
          // 先尝试加载保存的标记
          const result = await this.loadMarkers()
          if (result.success && result.data && result.data.length > 0) {
            console.log('【TileImageViewer】成功加载保存的标记:', result.data.length)
            return
          }
        } catch (error) {
          console.warn('【TileImageViewer】加载保存的标记失败:', error)
        }

        // 如果没有保存的标记，创建默认标记
        console.log('【TileImageViewer】没有保存的标记，创建默认标记')
        setTimeout(() => {
          this.createDefaultMarker()
        }, 50)
      },

      /**
       * 创建默认标记点（在当前视图中心）
       */
      createDefaultMarker() {
        console.log('【TileImageViewer】开始创建默认标记点')

        if (!this.markerManager) {
          console.warn('【TileImageViewer】标记管理器未初始化，无法创建标记点')
          return
        }

        if (!this.imageInfo) {
          console.warn('【TileImageViewer】图像信息未加载，无法创建标记点')
          return
        }

        // 清除现有的默认标记点
        if (this.defaultMarkerId) {
          this.markerManager.removeMarker(this.defaultMarkerId)
          this.defaultMarkerId = null
        }

        // 获取当前视图中心的图像坐标
        const viewportCenter = this.viewer.viewport.getCenter()
        const tiledImage = this.viewer.world.getItemAt(0)
        const imageCenterPoint = tiledImage.viewportToImageCoordinates(
          viewportCenter.x,
          viewportCenter.y
        )

        console.log('【TileImageViewer】当前视图中心点:', {
          viewportCenter: { x: viewportCenter.x, y: viewportCenter.y },
          imageCenterPoint: { x: imageCenterPoint.x, y: imageCenterPoint.y },
        })

        // 验证坐标转换
        if (this.coordinateManager) {
          const validation = this.coordinateManager.validateCoordinateTransform(imageCenterPoint)
          console.log('【TileImageViewer】坐标转换验证:', validation)
        }

        this.defaultMarkerId = this.markerManager.createMarker(imageCenterPoint, {
          size: 100, // 增大尺寸确保可见
          color: '#FF0000', // 鲜红色，更醒目
          rotation: 0,
          selectable: this.mode === 'edit',
          type: 'default',
          scaleMode: 'image', // 相对于图像的固定大小和位置
          onRotate: (rotation, position) => {
            console.log('【TileImageViewer】默认标记点旋转:', { rotation, position })
            this.$emit('marker-rotated', { rotation, position })
            this.$emit('selection-change', this.getMarkerSelectionData(this.defaultMarkerId))
          },
          onMove: (position) => {
            console.log('【TileImageViewer】默认标记点移动:', position)
            this.$emit('marker-moved', { position })
            this.$emit('selection-change', this.getMarkerSelectionData(this.defaultMarkerId))
          },
          onSelect: (markerId) => {
            console.log('【TileImageViewer】默认标记点选中:', markerId)
            this.$emit('marker-selected', { markerId })
            this.$emit('selection-change', this.getMarkerSelectionData(markerId))
          },
          onDoubleClick: (markerId, position) => {
            console.log('【TileImageViewer】默认标记点双击:', { markerId, position })
            this.$emit('marker-double-click', { markerId, position })
          },
        })

        if (this.defaultMarkerId) {
          console.log('【TileImageViewer】成功创建默认标记点:', this.defaultMarkerId)

          // 验证标记点是否在Fabric画布上
          setTimeout(() => {
            this.validateMarkerVisibility()

            // 发送初始选择变化事件，让面板显示标记点信息
            this.$emit('selection-change', this.getMarkerSelectionData(this.defaultMarkerId))
          }, 100)
        } else {
          console.error('【TileImageViewer】创建默认标记点失败')
        }
      },

      /**
       * 验证标记点可见性
       */
      validateMarkerVisibility() {
        if (!this.markerManager || !this.fabricOverlay) return

        const fabricCanvas = this.fabricOverlay.fabricCanvas()
        const objects = fabricCanvas.getObjects()

        console.log('【TileImageViewer】Fabric画布对象验证:', {
          objectCount: objects.length,
          canvasSize: {
            width: fabricCanvas.getWidth(),
            height: fabricCanvas.getHeight(),
          },
          objects: objects.map((obj) => ({
            type: obj.type,
            left: obj.left,
            top: obj.top,
            visible: obj.visible,
            opacity: obj.opacity,
            markerId: obj.markerId,
          })),
        })

        // 强制重新渲染
        fabricCanvas.renderAll()
      },

      /**
       * 添加标记点（使用新的标记管理器）
       * @param {Object} imagePoint - 图像坐标 {x, y}
       * @param {Object} options - 配置选项
       * @returns {string|null} 标记点ID
       */
      addMarker(imagePoint, options = {}) {
        if (!this.markerManager) {
          console.warn('【TileImageViewer】标记管理器未初始化')
          return null
        }

        const defaults = {
          size: 20,
          color: '#FF4500',
          rotation: 0,
          selectable: this.mode === 'edit',
          type: 'custom',
        }

        const config = { ...defaults, ...options }
        return this.markerManager.createMarker(imagePoint, config)
      },

      /**
       * 从数据更新标记点
       * @param {Array} markersData - 标记点数据数组
       */
      updateMarkersFromData(markersData) {
        if (!this.markerManager) {
          console.warn('【TileImageViewer】标记管理器未初始化')
          return
        }

        // 清除现有标记点（保留默认标记点）
        this.markerManager.clearAllMarkers()
        this.defaultMarkerId = null

        // 添加新的标记点
        markersData.forEach((markerData, index) => {
          try {
            // 创建图像坐标点
            const imagePoint = new OpenSeadragon.Point(markerData.x, markerData.y)

            const config = {
              size: markerData.size || 100,
              color: markerData.color || '#FF0000',
              rotation: markerData.rotation || 0,
              selectable: this.mode === 'edit',
              type: markerData.type || 'default',
              scaleMode: 'image',
              onMove: (position) => {
                console.log(`【TileImageViewer】标记点 ${index} 移动:`, position)
                this.$emit('selection-change', this.getMarkerSelectionData(markerId))
              },
              onRotate: (rotation, position) => {
                console.log(`【TileImageViewer】标记点 ${index} 旋转:`, { rotation, position })
                this.$emit('selection-change', this.getMarkerSelectionData(markerId))
              },
              onSelect: (markerId) => {
                console.log(`【TileImageViewer】标记点 ${index} 选中:`, markerId)
                this.$emit('selection-change', this.getMarkerSelectionData(markerId))
              },
              onDoubleClick: () => {
                console.log('【TileImageViewer】标记点双击')
              },
            }

            const markerId = this.markerManager.createMarker(imagePoint, config)

            // 设置第一个为默认标记点
            if (index === 0) {
              this.defaultMarkerId = markerId
              // 发送初始选择事件
              this.$emit('selection-change', this.getMarkerSelectionData(markerId))
            }

            console.log(`【TileImageViewer】成功创建标记点 ${index}:`, {
              markerId,
              imagePoint: { x: markerData.x, y: markerData.y },
              config,
            })
          } catch (error) {
            console.error(`【TileImageViewer】创建标记点 ${index} 失败:`, error, markerData)
          }
        })

        console.log('【TileImageViewer】从数据更新标记点完成:', markersData.length)
      },

      /**
       * 清除所有标记点
       */
      clearAllMarkers() {
        if (!this.markerManager) return

        this.markerManager.clearAllMarkers()
        this.defaultMarkerId = null
        console.log('【TileImageViewer】已清除所有标记点')
      },

      /**
       * 获取标记点的图像坐标
       * @param {string} markerId - 标记点ID
       * @returns {Object|null} 图像坐标
       */
      getMarkerImagePosition(markerId) {
        if (!this.markerManager) return null
        return this.markerManager.getMarkerImagePosition(markerId)
      },

      /**
       * 设置标记点的图像坐标
       * @param {string} markerId - 标记点ID
       * @param {Object} imagePoint - 图像坐标
       */
      setMarkerImagePosition(markerId, imagePoint) {
        if (!this.markerManager) return
        this.markerManager.setMarkerImagePosition(markerId, imagePoint)
      },

      /**
       * 移除标记点
       * @param {string} markerId - 标记点ID
       */
      removeMarker(markerId) {
        if (!this.markerManager) return

        this.markerManager.removeMarker(markerId)

        // 如果移除的是默认标记点，清除引用
        if (markerId === this.defaultMarkerId) {
          this.defaultMarkerId = null
        }
      },

      /**
       * 更新 Fabric 交互性
       */
      updateFabricInteractivity() {
        if (!this.fabricOverlay) return

        const fabricCanvas = this.fabricOverlay.fabricCanvas()
        const isEditable = this.mode === 'edit'

        // 设置所有对象的可选择性
        fabricCanvas.forEachObject((obj) => {
          obj.set({
            selectable: isEditable,
            hasControls: isEditable,
            hasBorders: isEditable,
          })
        })

        fabricCanvas.renderAll()
        console.log('【TileImageViewer】更新 Fabric 交互性:', this.mode)
      },

      /**
       * 重置视图
       */
      resetView() {
        if (!this.viewer) return
        return new Promise((resolve, reject) => {
          try {
            this.viewer.viewport.goHome()
            console.log('【TileImageViewer】视图已重置')
            resolve()
          } catch (error) {
            console.error('【TileImageViewer】重置视图失败:', error)
            reject(error)
          }
        })
      },

      /**
       * 平移视图
       * @param {number} dxPx - X方向像素偏移
       * @param {number} dyPx - Y方向像素偏移
       */
      panViewBy(dxPx, dyPx) {
        if (!this.viewer) return

        try {
          const viewport = this.viewer.viewport
          const currentCenter = viewport.getCenter()
          const deltaPoint = viewport.deltaPointsFromPixels(new OpenSeadragon.Point(dxPx, dyPx))
          const newCenter = currentCenter.minus(deltaPoint)
          viewport.panTo(newCenter)
          console.log('【TileImageViewer】视图已平移')
        } catch (error) {
          console.error('【TileImageViewer】平移视图失败:', error)
        }
      },

      /**
       * 获取所有标记点数据
       * @returns {Array} 标记点数据数组
       */
      getAllMarkersData() {
        if (!this.markerManager) {
          console.warn('【TileImageViewer】标记管理器未初始化')
          return []
        }

        const markersData = []
        this.markerManager.markers.forEach((markerData, markerId) => {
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

        console.log('【TileImageViewer】获取标记数据:', markersData)
        return markersData
      },

      /**
       * 获取标记点选择数据（用于面板联动）
       */
      getMarkerSelectionData(markerId) {
        if (!this.markerManager || !markerId) {
          return { cx: 0, cy: 0, sw: 40, sh: 40, angle: 0 }
        }

        const markerPosition = this.markerManager.getMarkerImagePosition(markerId)
        const markerData = this.markerManager.markers.get(markerId)

        if (!markerPosition || !markerData) {
          return { cx: 0, cy: 0, sw: 40, sh: 40, angle: 0 }
        }

        return {
          cx: markerPosition.x,
          cy: markerPosition.y,
          sw: markerData.config.size || 40,
          sh: markerData.config.size || 40,
          angle: markerData.element.angle || 0,
        }
      },

      /**
       * 检查位置是否在图像边界内（使用精确的视觉半径计算）
       */
      isPositionWithinBounds(position, markerSize = 100) {
        if (!this.imageInfo || !position) return false

        const imageWidth = this.imageInfo.image_w || this.imageInfo.width || 1024
        const imageHeight = this.imageInfo.image_h || this.imageInfo.height || 1024
        // 修复视觉半径计算：外圆边框是向外扩展的
        const radius = markerSize / 2
        const outerCircleRadius = radius * 0.8
        const strokeWidth = 4
        // 正确的视觉半径：外圆半径 + 完整的边框宽度
        const actualVisualRadius = outerCircleRadius + strokeWidth
        const safetyMargin = 5 // 很小的安全边距确保完全在边界内
        const effectiveRadius = actualVisualRadius + safetyMargin

        return (
          position.x >= effectiveRadius &&
          position.x <= imageWidth - effectiveRadius &&
          position.y >= effectiveRadius &&
          position.y <= imageHeight - effectiveRadius
        )
      },

      /**
       * 限制位置在图像边界内（使用与MarkerManager一致的精确计算）
       */
      constrainPositionToBounds(position, markerSize = 100) {
        if (!position) return position

        // 直接使用MarkerManager的约束逻辑，确保一致性
        if (this.markerManager) {
          return this.markerManager.constrainToBounds(position, markerSize)
        }

        // 回退方案：使用相同的计算逻辑
        let imageWidth = 1024
        let imageHeight = 1024

        if (this.tileSource && this.tileSource.width && this.tileSource.height) {
          imageWidth = this.tileSource.width
          imageHeight = this.tileSource.height
        } else if (this.imageInfo) {
          imageWidth = this.imageInfo.image_w || this.imageInfo.width || imageWidth
          imageHeight = this.imageInfo.image_h || this.imageInfo.height || imageHeight
        }

        // 使用与MarkerManager相同的正确计算
        const radius = markerSize / 2
        const outerCircleRadius = radius * 0.8
        const strokeWidth = 4
        // 正确的视觉半径：外圆半径 + 完整的边框宽度
        const actualVisualRadius = outerCircleRadius + strokeWidth
        const safetyMargin = 5
        const effectiveRadius = actualVisualRadius + safetyMargin

        const constrainedPosition = {
          x: Math.max(effectiveRadius, Math.min(imageWidth - effectiveRadius, position.x)),
          y: Math.max(effectiveRadius, Math.min(imageHeight - effectiveRadius, position.y)),
        }

        // 调试日志
        if (constrainedPosition.x !== position.x || constrainedPosition.y !== position.y) {
          console.log('【TileImageViewer】边界约束:', {
            original: position,
            constrained: constrainedPosition,
            imageBounds: { width: imageWidth, height: imageHeight },
            effectiveRadius,
            calculation: 'actualVisualRadius = outerCircleRadius + strokeWidth (fixed)',
          })
        }

        return constrainedPosition
      },

      /**
       * 通过毫米移动标记点
       */
      moveByMm(dxMm, dyMm) {
        if (!this.markerManager || !this.defaultMarkerId) {
          console.warn('【TileImageViewer】无法移动标记点：管理器未初始化或无默认标记点')
          return
        }

        // 将毫米转换为像素
        const dxPx = (dxMm * 1000) / this.umPerPx
        const dyPx = (dyMm * 1000) / this.umPerPx

        const currentPosition = this.markerManager.getMarkerImagePosition(this.defaultMarkerId)
        if (!currentPosition) return

        const proposedPosition = {
          x: currentPosition.x + dxPx,
          y: currentPosition.y + dyPx,
        }

        // 限制在图像边界内
        const newPosition = this.constrainPositionToBounds(proposedPosition)

        // 检查是否实际移动了
        if (newPosition.x === currentPosition.x && newPosition.y === currentPosition.y) {
          console.warn('【TileImageViewer】标记点已到达边界，无法继续移动')
          return
        }

        this.markerManager.setMarkerImagePosition(this.defaultMarkerId, newPosition)

        // 发送选择变化事件
        this.$emit('selection-change', this.getMarkerSelectionData(this.defaultMarkerId))

        console.log('【TileImageViewer】标记点移动:', {
          dxMm,
          dyMm,
          dxPx,
          dyPx,
          from: currentPosition,
          proposed: proposedPosition,
          final: newPosition,
          constrained: proposedPosition.x !== newPosition.x || proposedPosition.y !== newPosition.y,
        })
      },

      /**
       * 通过像素移动标记点
       */
      moveBy(dxPx, dyPx) {
        if (!this.markerManager || !this.defaultMarkerId) {
          console.warn('【TileImageViewer】无法移动标记点：管理器未初始化或无默认标记点')
          return
        }

        const currentPosition = this.markerManager.getMarkerImagePosition(this.defaultMarkerId)
        if (!currentPosition) return

        const proposedPosition = {
          x: currentPosition.x + dxPx,
          y: currentPosition.y + dyPx,
        }

        // 限制在图像边界内
        const newPosition = this.constrainPositionToBounds(proposedPosition)

        this.markerManager.setMarkerImagePosition(this.defaultMarkerId, newPosition)

        // 发送选择变化事件
        this.$emit('selection-change', this.getMarkerSelectionData(this.defaultMarkerId))
      },

      /**
       * 设置标记点角度
       */
      setAngle(angle) {
        if (!this.markerManager || !this.defaultMarkerId) {
          console.warn('【TileImageViewer】无法设置角度：管理器未初始化或无默认标记点')
          return
        }

        const markerData = this.markerManager.markers.get(this.defaultMarkerId)
        if (!markerData) return

        markerData.element.set({ angle })
        this.markerManager.fabricCanvas.renderAll()

        // 发送选择变化事件
        this.$emit('selection-change', this.getMarkerSelectionData(this.defaultMarkerId))

        console.log('【TileImageViewer】设置标记点角度:', angle)
      },

      /**
       * 旋转标记点
       */
      rotateBy(deltaAngle) {
        if (!this.markerManager || !this.defaultMarkerId) {
          console.warn('【TileImageViewer】无法旋转标记点：管理器未初始化或无默认标记点')
          return
        }

        const markerData = this.markerManager.markers.get(this.defaultMarkerId)
        if (!markerData) return

        const currentAngle = markerData.element.angle || 0
        const newAngle = (currentAngle + deltaAngle) % 360

        markerData.element.set({ angle: newAngle })
        this.markerManager.fabricCanvas.renderAll()

        // 发送选择变化事件
        this.$emit('selection-change', this.getMarkerSelectionData(this.defaultMarkerId))

        console.log('【TileImageViewer】旋转标记点:', { currentAngle, deltaAngle, newAngle })
      },

      /**
       * 获取当前选中标记点的信息
       */
      getSelectedMarkerInfo() {
        if (!this.defaultMarkerId) return null
        return this.getMarkerSelectionData(this.defaultMarkerId)
      },

      /**
       * 保存标记点数据
       */
      async saveMarkers() {
        if (!this.imageId) {
          console.warn('【TileImageViewer】无图像ID，无法保存标记')
          return { success: false, message: '无图像ID' }
        }

        try {
          const markersData = this.getAllMarkersData()
          if (markersData.length === 0) {
            console.warn('【TileImageViewer】无标记点数据可保存')
            return { success: false, message: '无标记点数据' }
          }

          // 转换为API需要的格式
          const saveData = markersData.map((marker) => ({
            id: marker.id,
            x: marker.x,
            y: marker.y,
            rotation: marker.rotation || 0,
            type: marker.type || 'default',
            color: marker.color || '#FF0000',
            size: marker.size || 40,
          }))

          console.log('【TileImageViewer】保存标记数据:', saveData)

          const response = await api.saveMarkers(this.imageId, saveData)

          this.$emit('markers-saved', { success: true, data: saveData })
          return { success: true, data: response }
        } catch (error) {
          console.error('【TileImageViewer】保存标记失败:', error)
          this.$emit('markers-saved', { success: false, error: error.message })
          return { success: false, error: error.message }
        }
      },

      /**
       * 加载标记点数据
       */
      async loadMarkers() {
        if (!this.imageId) {
          console.warn('【TileImageViewer】无图像ID，无法加载标记')
          return { success: false, message: '无图像ID' }
        }

        try {
          console.log('【TileImageViewer】开始加载标记数据')

          const response = await api.getMarkers(this.imageId)
          // 正确解析后端返回的数据结构
          let markersData = []
          if (Array.isArray(response)) {
            markersData = response
          } else if (response && response.markers && Array.isArray(response.markers)) {
            markersData = response.markers
          } else if (response && response.data) {
            if (Array.isArray(response.data)) {
              markersData = response.data
            } else if (response.data.markers && Array.isArray(response.data.markers)) {
              markersData = response.data.markers
            }
          }

          console.log('【TileImageViewer】加载到标记数据:', markersData)

          if (markersData.length > 0) {
            this.updateMarkersFromData(markersData)
            this.$emit('markers-loaded', { success: true, data: markersData })
          } else {
            // 没有保存的标记数据
            this.$emit('markers-loaded', { success: true, data: [] })
          }

          return { success: true, data: markersData }
        } catch (error) {
          console.error('【TileImageViewer】加载标记失败:', error)
          this.$emit('markers-loaded', { success: false, error: error.message })
          return { success: false, error: error.message }
        }
      },

      /**
       * 导出带标记的图像
       */
      async exportImageWithMarkers() {
        if (!this.viewer || !this.fabricOverlay) {
          console.warn('【TileImageViewer】查看器未初始化，无法导出')
          return { success: false, message: '查看器未初始化' }
        }

        try {
          console.log('【TileImageViewer】开始导出带标记的图像')

          // 获取OpenSeadragon画布
          const osdCanvas = this.viewer.drawer.canvas

          // 获取Fabric画布
          const fabricCanvas = this.fabricOverlay.fabricCanvas()

          // 创建合成画布
          const exportCanvas = document.createElement('canvas')
          const exportContext = exportCanvas.getContext('2d')

          // 设置导出画布尺寸
          exportCanvas.width = osdCanvas.width
          exportCanvas.height = osdCanvas.height

          // 绘制OpenSeadragon内容
          exportContext.drawImage(osdCanvas, 0, 0)

          // 绘制Fabric标记
          const fabricDataURL = fabricCanvas.toDataURL({
            format: 'png',
            quality: 1.0,
            multiplier: 1,
          })

          return new Promise((resolve) => {
            const fabricImg = new Image()
            fabricImg.onload = () => {
              // 将Fabric内容叠加到导出画布上
              exportContext.drawImage(fabricImg, 0, 0)

              // 转换为blob并下载
              exportCanvas.toBlob(
                (blob) => {
                  const url = URL.createObjectURL(blob)
                  const link = document.createElement('a')
                  link.href = url
                  link.download = `image_with_markers_${this.imageId}_${Date.now()}.png`
                  document.body.appendChild(link)
                  link.click()
                  document.body.removeChild(link)
                  URL.revokeObjectURL(url)

                  console.log('【TileImageViewer】图像导出完成')
                  resolve({ success: true, message: '导出成功' })
                },
                'image/png',
                1.0
              )
            }
            fabricImg.src = fabricDataURL
          })
        } catch (error) {
          console.error('【TileImageViewer】导出图像失败:', error)
          return { success: false, error: error.message }
        }
      },

      /**
       * 销毁查看器
       */
      destroyViewer() {
        console.log('【TileImageViewer】开始销毁查看器')

        try {
          // 销毁标记管理器
          if (this.markerManager) {
            this.markerManager.destroy()
            this.markerManager = null
          }

          // 销毁坐标管理器
          if (this.coordinateManager) {
            this.coordinateManager.destroy()
            this.coordinateManager = null
          }

          // 销毁 Fabric 覆盖层
          if (this.fabricOverlay) {
            try {
              this.fabricOverlay.destroy()
            } catch (e) {
              console.warn('【TileImageViewer】销毁 Fabric 覆盖层失败:', e)
            }
            this.fabricOverlay = null
          }

          // 销毁OpenSeadragon查看器
          if (this.viewer) {
            console.log('【TileImageViewer】销毁OpenSeadragon查看器')
            this.viewer.destroy()
            this.viewer = null
          }

          // 重置状态
          this.isInitialized = false
          this.imageInfo = null
          this.defaultMarkerId = null

          console.log('【TileImageViewer】查看器已销毁')
        } catch (error) {
          console.error('【TileImageViewer】销毁查看器失败:', error)
        }
      },
    },
  }
</script>

<style scoped>
  .tile-image-viewer {
    position: relative;
    width: 100%;
    height: 100%;
    background-color: #f5f5f5;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .viewer-container {
    flex: 1;
    width: 100%;
    position: relative;
  }

  .loading-overlay {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: rgba(255, 255, 255, 0.9);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
  }

  .loading-spinner {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    color: #409eff;
  }

  .loading-spinner i {
    font-size: 32px;
    animation: rotate 2s linear infinite;
  }

  .loading-spinner span {
    font-size: 14px;
    color: #666;
  }

  .error-overlay {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: rgba(255, 255, 255, 0.9);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
  }

  .error-message {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    color: #f56c6c;
    text-align: center;
  }

  .error-message i {
    font-size: 32px;
  }

  .error-message span {
    font-size: 14px;
    max-width: 300px;
    word-wrap: break-word;
  }

  @keyframes rotate {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }

  /* Fabric.js 标记点样式优化 */
  :deep(.canvas-container) {
    position: absolute !important;
  }

  :deep(.fabric-canvas) {
    position: absolute !important;
  }
</style>
