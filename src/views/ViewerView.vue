<template>
  <div class="viewer-view">
    <TileImageViewer
      v-if="imageId"
      :image-id="imageId"
      :mode="mode"
      :debug-mode="debugMode"
      @selection-change="handleSelectionChange"
      @marker-selected="handleMarkerSelected"
      @error="handleError"
      @ready="handleReady"
    />

    <div v-else class="no-image">
      <ElIcon class="no-image-icon">
        <Picture />
      </ElIcon>
      <p>请选择要查看的图像</p>
      <ElButton type="primary" @click="goToGallery"> 浏览图库 </ElButton>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { Picture } from '@element-plus/icons-vue'
  import TileImageViewer from '@/components/TileImageViewer.vue'
  import type { MarkerData, MarkerSelectionData } from '@/types'

  const route = useRoute()
  const router = useRouter()

  // 从路由参数获取图像ID
  const imageId = computed(() => route.params.imageId as string)

  // 查看器模式
  const mode = computed(() => {
    const queryMode = route.query.mode as string
    return queryMode === 'view' || queryMode === 'edit' ? queryMode : 'edit'
  })

  // 调试模式
  const debugMode = computed(() => route.query.debug === 'true')

  // 事件处理
  const handleSelectionChange = (selection: MarkerSelectionData) => {
    console.log('选择变化:', selection)
  }

  const handleMarkerSelected = (marker: MarkerData | null) => {
    console.log('标记选中:', marker)
  }

  const handleError = (error: Error) => {
    console.error('查看器错误:', error)
  }

  const handleReady = () => {
    console.log('查看器就绪')
  }

  const goToGallery = () => {
    router.push('/gallery')
  }
</script>

<style lang="scss" scoped>
  .viewer-view {
    height: 100vh;
    width: 100vw;
    position: relative;
  }

  .no-image {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
    color: var(--el-text-color-secondary);
  }

  .no-image-icon {
    font-size: 64px;
    margin-bottom: 16px;
    opacity: 0.5;
  }

  .no-image p {
    font-size: 18px;
    margin: 0 0 24px;
  }
</style>
