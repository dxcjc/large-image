<template>
  <div class="home-view">
    <div class="hero-section">
      <div class="hero-content">
        <h1 class="hero-title">
          <ElIcon class="hero-icon">
            <PictureFilled />
          </ElIcon>
          大图在线渲染系统
        </h1>
        <p class="hero-subtitle">
          基于 Vue 3 + OpenSeadragon + Fabric.js 的高性能大图查看与标记系统
        </p>

        <div class="hero-actions">
          <ElButton type="primary" size="large" @click="navigateToUpload">
            <ElIcon><Upload /></ElIcon>
            上传图片
          </ElButton>

          <ElButton size="large" @click="navigateToGallery">
            <ElIcon><Files /></ElIcon>
            查看图库
          </ElButton>

          <ElButton size="large" @click="navigateToTest">
            <ElIcon><Tools /></ElIcon>
            测试工具
          </ElButton>
        </div>
      </div>

      <div class="hero-image">
        <div class="feature-card">
          <ElIcon class="feature-icon">
            <ZoomIn />
          </ElIcon>
          <h3>无限缩放</h3>
          <p>支持超大分辨率图像的流畅缩放和平移</p>
        </div>

        <div class="feature-card">
          <ElIcon class="feature-icon">
            <EditPen />
          </ElIcon>
          <h3>精确标记</h3>
          <p>像素级精度的标记工具，支持多种标记类型</p>
        </div>

        <div class="feature-card">
          <ElIcon class="feature-icon">
            <Lightning />
          </ElIcon>
          <h3>高性能</h3>
          <p>Deep Zoom 技术确保快速加载和渲染</p>
        </div>
      </div>
    </div>

    <div class="stats-section">
      <div class="stats-grid">
        <div class="stat-item">
          <div class="stat-value">{{ stats.totalImages }}</div>
          <div class="stat-label">图片总数</div>
        </div>
        <div class="stat-item">
          <div class="stat-value">{{ formatFileSize(stats.totalSize) }}</div>
          <div class="stat-label">存储大小</div>
        </div>
        <div class="stat-item">
          <div class="stat-value">{{ stats.readyImages }}</div>
          <div class="stat-label">处理完成</div>
        </div>
        <div class="stat-item">
          <div class="stat-value">{{ stats.processingImages }}</div>
          <div class="stat-label">处理中</div>
        </div>
      </div>
    </div>

    <div class="recent-section">
      <div class="section-header">
        <h2>最近上传</h2>
        <ElButton type="primary" text @click="navigateToGallery">
          查看全部
          <ElIcon class="ml-1">
            <ArrowRight />
          </ElIcon>
        </ElButton>
      </div>

      <div class="recent-grid">
        <div
          v-for="image in recentImages"
          :key="image.id"
          class="image-card"
          @click="viewImage(image.id)"
        >
          <div class="image-thumbnail">
            <img :src="getThumbnailUrl(image.id)" :alt="image.name" @error="handleImageError" />
            <div class="image-overlay">
              <ElIcon><View /></ElIcon>
            </div>
          </div>
          <div class="image-info">
            <h3 class="image-name" :title="image.name">{{ image.name }}</h3>
            <div class="image-meta">
              <span class="image-size">
                {{ image.width || image.image_w }} × {{ image.height || image.image_h }}
              </span>
              <span class="image-date">
                {{ formatDate(image.created_at) }}
              </span>
            </div>
            <div class="image-status">
              <ElTag :type="getStatusType(image.status)" size="small">
                {{ getStatusText(image.status) }}
              </ElTag>
            </div>
          </div>
        </div>

        <!-- 空状态 -->
        <div v-if="recentImages.length === 0" class="empty-state">
          <ElIcon class="empty-icon">
            <Picture />
          </ElIcon>
          <p>暂无图片</p>
          <ElButton type="primary" @click="navigateToUpload"> 立即上传 </ElButton>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import {
    PictureFilled,
    Upload,
    Files,
    Tools,
    ZoomIn,
    EditPen,
    Lightning,
    ArrowRight,
    View,
    Picture,
  } from '@element-plus/icons-vue'
  import { useImageStore } from '@/stores/image'
  import imageApi from '@/api/image'
  import type { ImageInfo } from '@/types'

  const router = useRouter()
  const imageStore = useImageStore()

  // 响应式数据
  const stats = ref({
    totalImages: 0,
    totalSize: 0,
    readyImages: 0,
    processingImages: 0,
    errorImages: 0,
  })

  const recentImages = ref<ImageInfo[]>([])

  // 生命周期
  onMounted(async () => {
    await loadStats()
    await loadRecentImages()
  })

  // API方法
  const loadStats = async () => {
    try {
      // TODO: 实现统计信息 API
      stats.value = {
        totalImages: 156,
        totalSize: 2147483648, // 2GB
        readyImages: 142,
        processingImages: 8,
        errorImages: 6,
      }
    } catch (error) {
      console.error('加载统计信息失败:', error)
    }
  }

  const loadRecentImages = async () => {
    try {
      const response = await imageApi.getImageList({
        page: 1,
        size: 6,
      })

      if (response.success && response.data) {
        recentImages.value = response.data.slice(0, 6)
        imageStore.setImageList(response.data)
      }
    } catch (error) {
      console.error('加载最近图片失败:', error)
    }
  }

  // 导航方法
  const navigateToUpload = () => {
    router.push('/upload')
  }

  const navigateToGallery = () => {
    router.push('/gallery')
  }

  const navigateToTest = () => {
    router.push('/test')
  }

  const viewImage = (imageId: string) => {
    router.push(`/viewer/${imageId}`)
  }

  // 工具方法
  const getThumbnailUrl = (imageId: string) => {
    return `/api/v1/images/${imageId}/thumbnail?size=medium`
  }

  const handleImageError = (event: Event) => {
    const img = event.target as HTMLImageElement
    img.src = '/placeholder-image.png'
  }

  const formatDate = (dateString?: string) => {
    try {
      if (!dateString) return '未知'
      return new Date(dateString).toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    } catch {
      return '未知'
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`
  }

  const getStatusType = (status?: string) => {
    switch (status) {
      case 'ready':
        return 'success'
      case 'processing':
        return 'warning'
      case 'error':
        return 'danger'
      default:
        return 'info'
    }
  }

  const getStatusText = (status?: string) => {
    switch (status) {
      case 'ready':
        return '就绪'
      case 'processing':
        return '处理中'
      case 'error':
        return '错误'
      default:
        return '未知'
    }
  }
</script>

<style lang="scss" scoped>
  .home-view {
    min-height: 100vh;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  }

  .hero-section {
    padding: 80px 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    max-width: 1200px;
    margin: 0 auto;
    gap: 60px;

    @media (max-width: 968px) {
      flex-direction: column;
      padding: 60px 24px;
      gap: 40px;
    }
  }

  .hero-content {
    flex: 1;
    color: white;
  }

  .hero-title {
    font-size: 48px;
    font-weight: 700;
    margin: 0 0 24px;
    display: flex;
    align-items: center;
    gap: 16px;

    @media (max-width: 768px) {
      font-size: 36px;
      flex-direction: column;
      text-align: center;
      gap: 12px;
    }
  }

  .hero-icon {
    font-size: 56px;
    color: rgba(255, 255, 255, 0.9);
  }

  .hero-subtitle {
    font-size: 20px;
    margin: 0 0 40px;
    opacity: 0.9;
    line-height: 1.6;

    @media (max-width: 768px) {
      font-size: 18px;
      text-align: center;
    }
  }

  .hero-actions {
    display: flex;
    gap: 16px;
    flex-wrap: wrap;

    @media (max-width: 768px) {
      justify-content: center;
    }
  }

  .hero-image {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 24px;
    max-width: 500px;
  }

  .feature-card {
    background: rgba(255, 255, 255, 0.1);
    backdrop-filter: blur(10px);
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 16px;
    padding: 32px 24px;
    text-align: center;
    color: white;
    transition:
      transform 0.3s ease,
      backdrop-filter 0.3s ease;

    &:hover {
      transform: translateY(-8px);
      backdrop-filter: blur(15px);
      background: rgba(255, 255, 255, 0.15);
    }
  }

  .feature-icon {
    font-size: 48px;
    margin-bottom: 16px;
    opacity: 0.9;
  }

  .feature-card h3 {
    font-size: 20px;
    font-weight: 600;
    margin: 0 0 12px;
  }

  .feature-card p {
    font-size: 14px;
    opacity: 0.8;
    margin: 0;
    line-height: 1.5;
  }

  .stats-section {
    background: white;
    padding: 60px 24px;
  }

  .stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 32px;
    max-width: 1200px;
    margin: 0 auto;
  }

  .stat-item {
    text-align: center;
    padding: 32px 24px;
    border-radius: 12px;
    background: var(--el-bg-color-overlay);
    box-shadow: var(--el-box-shadow-light);
    transition:
      transform 0.3s ease,
      box-shadow 0.3s ease;

    &:hover {
      transform: translateY(-4px);
      box-shadow: var(--el-box-shadow);
    }
  }

  .stat-value {
    font-size: 36px;
    font-weight: 700;
    color: var(--el-color-primary);
    margin-bottom: 8px;
  }

  .stat-label {
    font-size: 16px;
    color: var(--el-text-color-secondary);
    font-weight: 500;
  }

  .recent-section {
    padding: 60px 24px;
    background: var(--el-bg-color);
  }

  .section-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 32px;
    max-width: 1200px;
    margin-left: auto;
    margin-right: auto;
  }

  .section-header h2 {
    font-size: 32px;
    font-weight: 600;
    color: var(--el-text-color-primary);
    margin: 0;
  }

  .recent-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 24px;
    max-width: 1200px;
    margin: 0 auto;
  }

  .image-card {
    background: var(--el-bg-color-overlay);
    border-radius: 12px;
    overflow: hidden;
    box-shadow: var(--el-box-shadow-light);
    transition:
      transform 0.3s ease,
      box-shadow 0.3s ease;
    cursor: pointer;

    &:hover {
      transform: translateY(-4px);
      box-shadow: var(--el-box-shadow);

      .image-overlay {
        opacity: 1;
      }
    }
  }

  .image-thumbnail {
    position: relative;
    width: 100%;
    height: 200px;
    overflow: hidden;
    background: var(--el-fill-color);

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 0.3s ease;
    }
  }

  .image-overlay {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    transition: opacity 0.3s ease;

    .el-icon {
      font-size: 32px;
      color: white;
    }
  }

  .image-info {
    padding: 20px;
  }

  .image-name {
    font-size: 16px;
    font-weight: 600;
    margin: 0 0 8px;
    color: var(--el-text-color-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .image-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
    font-size: 14px;
    color: var(--el-text-color-secondary);
  }

  .image-status {
    display: flex;
    justify-content: flex-start;
  }

  .empty-state {
    grid-column: 1 / -1;
    text-align: center;
    padding: 60px 20px;
    color: var(--el-text-color-secondary);
  }

  .empty-icon {
    font-size: 64px;
    margin-bottom: 16px;
    opacity: 0.5;
  }

  .empty-state p {
    font-size: 16px;
    margin: 0 0 20px;
  }

  // 响应式设计
  @media (max-width: 768px) {
    .stats-grid {
      grid-template-columns: repeat(2, 1fr);
      gap: 16px;
    }

    .stat-item {
      padding: 20px 16px;
    }

    .stat-value {
      font-size: 28px;
    }

    .recent-grid {
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
      gap: 16px;
    }

    .section-header {
      flex-direction: column;
      gap: 16px;
      text-align: center;
    }

    .section-header h2 {
      font-size: 24px;
    }
  }

  // 深色主题适配
  .dark {
    .feature-card {
      background: rgba(0, 0, 0, 0.2);
      border: 1px solid rgba(255, 255, 255, 0.1);

      &:hover {
        background: rgba(0, 0, 0, 0.3);
      }
    }
  }
</style>
