<template>
  <div class="marker-control-example">
    <!-- 图像查看器容器 -->
    <div ref="viewerContainer" class="image-viewer-container">
      <!-- OpenSeadragon 和 Fabric 会在这里初始化 -->
    </div>

    <!-- 标记控制功能现在直接集成在标记上 -->
    <!-- 选中标记时会自动显示控制按钮，无需额外组件 -->

    <!-- 键盘快捷键提示 -->
    <div class="keyboard-shortcuts" v-if="showShortcuts">
      <h3>键盘快捷键</h3>
      <div class="shortcuts-list">
        <div class="shortcut-item">
          <span class="keys">↑ ↓ ← →</span>
          <span class="description">移动标记</span>
        </div>
        <div class="shortcut-item">
          <span class="keys">Ctrl + ← →</span>
          <span class="description">旋转标记</span>
        </div>
        <div class="shortcut-item">
          <span class="keys">Shift + 方向键</span>
          <span class="description">大步长移动</span>
        </div>
        <div class="shortcut-item">
          <span class="keys">Ctrl + R</span>
          <span class="description">重置旋转</span>
        </div>
      </div>
      <button class="close-shortcuts" @click="showShortcuts = false">×</button>
    </div>

    <!-- 快捷键切换按钮 -->
    <button class="shortcuts-toggle" @click="showShortcuts = !showShortcuts" title="显示键盘快捷键">
      ⌨️
    </button>
  </div>
</template>

<script>
  export default {
    name: 'MarkerControlExample',
    data() {
      return {
        viewer: null,
        markerManager: null,
        coordinateManager: null,
        selectedMarkerId: null,
        showShortcuts: false,
      }
    },
    mounted() {
      this.initializeViewer()
      this.setupKeyboardListeners()
    },
    beforeUnmount() {
      this.cleanup()
    },
    methods: {
      async initializeViewer() {
        try {
          // 这里应该包含您的 OpenSeadragon 和 MarkerManager 初始化逻辑
          // 示例代码（需要根据实际情况调整）

          // 1. 初始化 OpenSeadragon
          // this.viewer = OpenSeadragon({ ... })

          // 2. 初始化坐标管理器
          // this.coordinateManager = new CoordinateManager(...)

          // 3. 初始化标记管理器
          // this.markerManager = new MarkerManager(...)

          // 4. 创建默认标记
          // const defaultMarkerId = this.markerManager.createMarker({ x: 500, y: 500 })
          // this.selectedMarkerId = defaultMarkerId

          console.log('图像查看器初始化完成')
        } catch (error) {
          console.error('初始化失败:', error)
        }
      },

      setupKeyboardListeners() {
        // 添加键盘事件监听
        document.addEventListener('keydown', this.handleGlobalKeydown)
      },

      cleanup() {
        // 清理资源
        document.removeEventListener('keydown', this.handleGlobalKeydown)

        if (this.markerManager) {
          this.markerManager.destroy()
        }

        if (this.viewer) {
          this.viewer.destroy()
        }
      },

      handleGlobalKeydown(event) {
        // 全局键盘快捷键处理
        if (!this.selectedMarkerId || !this.markerManager) return

        const step = event.shiftKey ? 50 : 10
        const rotStep = event.shiftKey ? 45 : 15

        switch (event.key) {
          case 'ArrowUp':
            event.preventDefault()
            this.markerManager.moveMarker(this.selectedMarkerId, 0, -step)
            break
          case 'ArrowDown':
            event.preventDefault()
            this.markerManager.moveMarker(this.selectedMarkerId, 0, step)
            break
          case 'ArrowLeft':
            if (event.ctrlKey) {
              event.preventDefault()
              this.markerManager.rotateMarker(this.selectedMarkerId, -rotStep)
            } else {
              event.preventDefault()
              this.markerManager.moveMarker(this.selectedMarkerId, -step, 0)
            }
            break
          case 'ArrowRight':
            if (event.ctrlKey) {
              event.preventDefault()
              this.markerManager.rotateMarker(this.selectedMarkerId, rotStep)
            } else {
              event.preventDefault()
              this.markerManager.moveMarker(this.selectedMarkerId, step, 0)
            }
            break
          case 'r':
          case 'R':
            if (event.ctrlKey) {
              event.preventDefault()
              const marker = this.markerManager.markers.get(this.selectedMarkerId)
              if (marker && marker.rotation) {
                this.markerManager.rotateMarker(this.selectedMarkerId, -marker.rotation)
              }
            }
            break
          case 'Escape':
            this.showShortcuts = false
            break
        }
      },

      // 事件处理方法
      onMarkerMoved(data) {
        console.log('标记移动:', data)
        // 可以在这里添加其他逻辑，如发送到服务器等
      },

      onMarkerRotated(data) {
        console.log('标记旋转:', data)
        // 可以在这里添加其他逻辑
      },

      onMarkerReset(data) {
        console.log('标记重置:', data)
        // 可以在这里添加其他逻辑
      },
    },
  }
</script>

<style scoped>
  .marker-control-example {
    position: relative;
    width: 100vw;
    height: 100vh;
    overflow: hidden;
  }

  .image-viewer-container {
    width: 100%;
    height: 100%;
    position: relative;
  }

  .keyboard-shortcuts {
    position: fixed;
    bottom: 20px;
    left: 20px;
    background: rgba(0, 0, 0, 0.9);
    color: white;
    padding: 20px;
    border-radius: 12px;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
    max-width: 300px;
    z-index: 1000;
  }

  .keyboard-shortcuts h3 {
    margin: 0 0 15px 0;
    font-size: 16px;
    color: #4caf50;
  }

  .shortcuts-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .shortcut-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 12px;
  }

  .keys {
    background: rgba(255, 255, 255, 0.2);
    padding: 4px 8px;
    border-radius: 4px;
    font-family: 'Courier New', monospace;
    font-weight: bold;
    min-width: 80px;
    text-align: center;
  }

  .description {
    color: #ccc;
  }

  .close-shortcuts {
    position: absolute;
    top: 10px;
    right: 10px;
    background: none;
    border: none;
    color: white;
    font-size: 18px;
    cursor: pointer;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .close-shortcuts:hover {
    background: rgba(255, 255, 255, 0.2);
  }

  .shortcuts-toggle {
    position: fixed;
    bottom: 20px;
    right: 320px; /* 避免与MarkerController重叠 */
    background: rgba(0, 0, 0, 0.8);
    border: none;
    color: white;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    cursor: pointer;
    font-size: 20px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    z-index: 999;
    transition: all 0.3s ease;
  }

  .shortcuts-toggle:hover {
    background: rgba(0, 0, 0, 0.9);
    transform: scale(1.1);
  }

  /* 响应式设计 */
  @media (max-width: 768px) {
    .shortcuts-toggle {
      right: 20px;
      bottom: 200px; /* 为移动设备上的MarkerController留出空间 */
    }

    .keyboard-shortcuts {
      left: 10px;
      right: 10px;
      bottom: 10px;
      max-width: none;
    }
  }
</style>
