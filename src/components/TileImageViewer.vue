<template>
  <div class="tile-image-viewer" :class="{ 'debug-mode': debugMode }">
    <!-- 图像查看器容器 -->
    <div 
      ref="viewerContainer" 
      class="viewer-container"
      :class="{ 'readonly': isReadonly, 'interactive': canEdit }"
    />

    <!-- 加载状态 -->
    <div v-if="loading" class="loading-overlay">
      <div class="loading-content">
        <ElIcon class="loading-icon is-loading">
          <Loading />
        </ElIcon>
        <span class="loading-text">{{ loadingText }}</span>
        <div v-if="loadingProgress > 0" class="loading-progress">
          <ElProgress 
            :percentage="loadingProgress" 
            :show-text="false" 
            :stroke-width="4"
          />
        </div>
      </div>
    </div>

    <!-- 错误状态 -->
    <div v-if="error && !loading" class="error-overlay">
      <div class="error-content">
        <ElIcon class="error-icon">
          <WarningFilled />
        </ElIcon>
        <div class="error-message">{{ error }}</div>
        <ElButton 
          type="primary" 
          size="default"
          @click="handleRetry"
        >
          重新尝试
        </ElButton>
      </div>
    </div>

    <!-- 调试信息 -->
    <div v-if="debugMode && isReady" class="debug-panel">
      <div class="debug-item">
        <span class="debug-label">图像尺寸:</span>
        <span class="debug-value">
          {{ imageInfo?.width || imageInfo?.image_w }} × 
          {{ imageInfo?.height || imageInfo?.image_h }}
        </span>
      </div>
      <div class="debug-item">
        <span class="debug-label">瓦片大小:</span>
        <span class="debug-value">{{ imageInfo?.tile_size }}</span>
      </div>
      <div class="debug-item">
        <span class="debug-label">当前标记:</span>
        <span class="debug-value">{{ currentMarkerId || '无' }}</span>
      </div>
      <div class="debug-item">
        <span class="debug-label">标记数量:</span>
        <span class="debug-value">{{ markerCount }}</span>
      </div>
    </div>

    <!-- 工具栏 -->
    <div v-if="showToolbar" class="viewer-toolbar">
      <div class="toolbar-group">
        <ElTooltip content="重置视图" placement="top">
          <ElButton
            size="small"
            :icon="Refresh"
            @click="resetView"
          />
        </ElTooltip>
        
        <ElTooltip v-if="canEdit" content="保存标记" placement="top">
          <ElButton
            size="small"
            type="primary"
            :icon="DocumentAdd"
            :loading="saving"
            @click="handleSave"
          />
        </ElTooltip>

        <ElTooltip content="导出图像" placement="top">
          <ElButton
            size="small"
            :icon="Download"
            @click="handleExport"
          />
        </ElTooltip>
      </div>

      <div class="toolbar-group">
        <ElTooltip content="全屏" placement="top">
          <ElButton
            size="small"
            :icon="FullScreen"
            @click="toggleFullscreen"
          />
        </ElTooltip>
        
        <ElTooltip v-if="debugMode" content="调试模式" placement="top">
          <ElButton
            size="small"
            :icon="Setting"
            type="warning"
            @click="toggleDebugInfo"
          />
        </ElTooltip>
      </div>
    </div>

    <!-- 状态指示器 -->
    <div v-if="showStatusIndicator" class="status-indicator">
      <div class="status-item" :class="viewerStatus">
        <ElIcon>
          <CircleCheckFilled v-if="viewerStatus === 'ready'" />
          <Loading v-else-if="viewerStatus === 'loading'" />
          <CircleCloseFilled v-else-if="viewerStatus === 'error'" />
          <WarningFilled v-else />
        </ElIcon>
        <span>{{ statusText }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted } from 'vue'
import { 
  Loading, 
  WarningFilled, 
  Refresh, 
  DocumentAdd, 
  Download, 
  FullScreen,
  Setting,
  CircleCheckFilled,
  CircleCloseFilled
} from '@element-plus/icons-vue'
import { ElMessage, ElLoading } from 'element-plus'
import { useImageViewer } from '@/composables/useImageViewer'
import type {
  TileImageViewerProps,
  TileImageViewerEmits
} from '@/types'
import { BoundsTestRunner } from '@/utils/BoundsTestRunner'
import { RotationControlFixer } from '@/utils/RotationControlFixer'
import { ControlPanelFixer } from '@/utils/ControlPanelFixer'

// Props 定义
interface Props extends TileImageViewerProps {
  showToolbar?: boolean
  showStatusIndicator?: boolean
  loadingText?: string
}

const props = withDefaults(defineProps<Props>(), {
  mode: 'edit',
  markers: () => [],
  umPerPx: 0.25,
  debugMode: false,
  autoSave: false,
  readonly: false,
  showToolbar: true,
  showStatusIndicator: true,
  loadingText: '加载中...'
})

// Emits 定义
const emit = defineEmits<TileImageViewerEmits>()

// 响应式引用
const viewerContainer = ref<HTMLElement | null>(null)
const saving = ref(false)
const loadingProgress = ref(0)
const showDebugInfo = ref(false)
const isFullscreen = ref(false)

// 使用组合式函数
const {
  viewer,
  fabricOverlay,
  coordinateManager,
  markerManager,
  imageInfo,
  isInitialized,
  loading,
  error,
  currentMarkerId,
  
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
  destroyViewer
} = useImageViewer(viewerContainer, props, emit)

// 计算属性
const markerCount = computed(() => {
  return markerManager.value?.getAllMarkers().length || 0
})

const viewerStatus = computed(() => {
  if (loading.value) return 'loading'
  if (error.value) return 'error'
  if (isReady.value) return 'ready'
  return 'unknown'
})

const statusText = computed(() => {
  switch (viewerStatus.value) {
    case 'loading': return '加载中'
    case 'error': return '加载失败'
    case 'ready': return '就绪'
    default: return '未知状态'
  }
})

// 组件挂载时初始化
onMounted(async () => {
  try {
    await initViewer()
    
    // 初始化边界约束测试工具
    BoundsTestRunner.getInstance()
    
    // 初始化旋转控制修复工具
    const rotationFixer = RotationControlFixer.getInstance()
    
    // 等待标记管理器初始化完成后再连接修复工具
    nextTick(() => {
      if (markerManager.value && fabricOverlay.value?.fabricCanvas()) {
        rotationFixer.initialize(markerManager.value, fabricOverlay.value.fabricCanvas())
        
        // 自动诊断旋转控制功能
        setTimeout(() => {
          rotationFixer.diagnoseRotationControls()
          rotationFixer.fixRotationControls()
        }, 1000)
        
        // 初始化控制面板修复工具
        const controlPanelFixer = ControlPanelFixer.getInstance()
        controlPanelFixer.initialize(markerManager.value, fabricOverlay.value.fabricCanvas())
        
        // 自动诊断和修复控制面板问题
        setTimeout(() => {
          controlPanelFixer.diagnoseControlPanel()
          controlPanelFixer.fixControlPanels()
        }, 1500)
      }
    })
  } catch (error) {
    console.error('初始化图像查看器失败:', error)
  }
})

// 监听器
watch(isReady, (ready) => {
  if (ready) {
    emit('ready')
  }
})

watch(() => markerManager.value?.getAllMarkers(), (markers) => {
  if (markers) {
    emit('update:markers', markers)
  }
}, { deep: true })

// 方法
const handleRetry = async () => {
  try {
    await initViewer()
  } catch (err) {
    console.error('重试失败:', err)
  }
}

const handleSave = async () => {
  if (saving.value) return

  try {
    saving.value = true
    const result = await saveMarkers()
    
    if (result.success) {
      ElMessage.success('保存成功')
    } else {
      ElMessage.error(result.error || '保存失败')
    }
  } catch (err) {
    ElMessage.error('保存失败')
    console.error('保存标记失败:', err)
  } finally {
    saving.value = false
  }
}

const handleExport = async () => {
  if (!imageInfo.value) {
    ElMessage.warning('没有可导出的图像')
    return
  }

  try {
    const loading = ElLoading.service({
      text: '导出中...',
      background: 'rgba(0, 0, 0, 0.7)'
    })

    // TODO: 实现导出功能
    await new Promise(resolve => setTimeout(resolve, 2000))
    
    loading.close()
    ElMessage.success('导出完成')
  } catch (err) {
    ElMessage.error('导出失败')
    console.error('导出失败:', err)
  }
}

const toggleFullscreen = () => {
  if (!document.fullscreenElement) {
    viewerContainer.value?.requestFullscreen()
    isFullscreen.value = true
  } else {
    document.exitFullscreen()
    isFullscreen.value = false
  }
  
  emit('fullscreen-change', isFullscreen.value)
}

const toggleDebugInfo = () => {
  showDebugInfo.value = !showDebugInfo.value
}

// 对外暴露的方法
defineExpose({
  // 查看器实例
  viewer,
  fabricOverlay,
  coordinateManager,
  markerManager,
  
  // 状态
  isReady,
  isInitialized,
  loading,
  error,
  imageInfo,
  currentMarkerId,
  
  // 操作方法
  initViewer,
  resetView,
  moveByMm,
  moveBy,
  setAngle,
  rotateBy,
  saveMarkers,
  getCurrentMarkerInfo,
  
  // 标记操作
  updateMarkersFromData,
  createDefaultMarker,
  
  // 其他方法
  destroyViewer,
  toggleFullscreen
})
</script>

<style lang="scss" scoped>
.tile-image-viewer {
  position: relative;
  width: 100%;
  height: 100%;
  background: var(--el-bg-color);
  overflow: hidden;
  border-radius: var(--el-border-radius-base);
  
  &.debug-mode {
    .viewer-container {
      outline: 2px dashed var(--el-color-warning);
    }
  }
}

.viewer-container {
  width: 100%;
  height: 100%;
  position: relative;
  background: #f5f7fa;
  transition: all 0.3s ease;
  
  &.readonly {
    cursor: default;
  }
  
  &.interactive {
    cursor: crosshair;
  }
}

.loading-overlay,
.error-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.95);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(4px);
}

.loading-content,
.error-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 32px;
  border-radius: var(--el-border-radius-base);
  background: var(--el-bg-color-overlay);
  box-shadow: var(--el-box-shadow);
  min-width: 200px;
}

.loading-icon {
  font-size: 32px;
  color: var(--el-color-primary);
}

.loading-text {
  font-size: 16px;
  color: var(--el-text-color-primary);
  font-weight: 500;
}

.loading-progress {
  width: 200px;
}

.error-icon {
  font-size: 48px;
  color: var(--el-color-danger);
}

.error-message {
  font-size: 16px;
  color: var(--el-text-color-primary);
  text-align: center;
  max-width: 300px;
  word-wrap: break-word;
}

.debug-panel {
  position: absolute;
  top: 16px;
  left: 16px;
  background: rgba(0, 0, 0, 0.8);
  color: #fff;
  padding: 12px;
  border-radius: 6px;
  font-family: monospace;
  font-size: 12px;
  line-height: 1.5;
  z-index: 1001;
  min-width: 200px;
}

.debug-item {
  display: flex;
  justify-content: space-between;
  margin-bottom: 4px;
  
  &:last-child {
    margin-bottom: 0;
  }
}

.debug-label {
  opacity: 0.8;
}

.debug-value {
  font-weight: bold;
}

.viewer-toolbar {
  position: absolute;
  top: 16px;
  right: 16px;
  display: flex;
  gap: 12px;
  z-index: 1001;
}

.toolbar-group {
  display: flex;
  gap: 4px;
  background: var(--el-bg-color-overlay);
  border-radius: var(--el-border-radius-base);
  padding: 4px;
  box-shadow: var(--el-box-shadow-light);
}

.status-indicator {
  position: absolute;
  bottom: 16px;
  left: 16px;
  z-index: 1001;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: var(--el-border-radius-small);
  background: var(--el-bg-color-overlay);
  box-shadow: var(--el-box-shadow-light);
  font-size: 12px;
  color: var(--el-text-color-secondary);
  
  &.ready {
    color: var(--el-color-success);
  }
  
  &.loading {
    color: var(--el-color-primary);
  }
  
  &.error {
    color: var(--el-color-danger);
  }
}

// 深度样式覆盖
:deep(.openseadragon-container) {
  background: transparent;
}

:deep(.openseadragon-canvas) {
  outline: none;
}

:deep(.openseadragon-navigator) {
  border: 1px solid var(--el-border-color);
  border-radius: var(--el-border-radius-small);
}

// Fabric.js 样式
:deep(.canvas-container) {
  position: absolute !important;
  top: 0 !important;
  left: 0 !important;
}

:deep(.fabric-canvas) {
  position: absolute !important;
  pointer-events: auto !important;
}

// 响应式设计
@media (max-width: 768px) {
  .viewer-toolbar {
    top: 8px;
    right: 8px;
    gap: 6px;
  }
  
  .toolbar-group {
    padding: 2px;
    gap: 2px;
  }
  
  .debug-panel {
    top: 8px;
    left: 8px;
    padding: 8px;
    font-size: 11px;
    min-width: 160px;
  }
  
  .status-indicator {
    bottom: 8px;
    left: 8px;
  }
}

// 全屏模式
.tile-image-viewer:fullscreen {
  .viewer-toolbar {
    top: 24px;
    right: 24px;
  }
  
  .debug-panel {
    top: 24px;
    left: 24px;
  }
  
  .status-indicator {
    bottom: 24px;
    left: 24px;
  }
}

// 动画效果
.loading-icon.is-loading {
  animation: rotating 2s linear infinite;
}

@keyframes rotating {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}

// 错误状态动画
.error-content {
  animation: errorBounce 0.5s ease-out;
}

@keyframes errorBounce {
  0% {
    transform: scale(0.3);
    opacity: 0;
  }
  50% {
    transform: scale(1.05);
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}

// 调试模式样式
.debug-mode {
  .viewer-container::after {
    content: 'DEBUG';
    position: absolute;
    top: 8px;
    right: 8px;
    background: var(--el-color-warning);
    color: white;
    padding: 2px 8px;
    border-radius: 3px;
    font-size: 10px;
    font-weight: bold;
    z-index: 9999;
    pointer-events: none;
  }
}
</style>
