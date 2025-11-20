<template>
  <div class="gallery-view">
    <div class="gallery-header">
      <h1>图片库</h1>
      <div class="header-actions">
        <ElButton type="primary" @click="navigateToUpload">
          <ElIcon><Plus /></ElIcon>
          上传图片
        </ElButton>
      </div>
    </div>

    <div class="gallery-filters">
      <div class="filter-group">
        <ElInput
          v-model="searchKeyword"
          placeholder="搜索图片..."
          :prefix-icon="Search"
          clearable
          @input="handleSearch"
        />
      </div>

      <div class="filter-group">
        <ElSelect v-model="statusFilter" placeholder="状态筛选" @change="handleFilterChange">
          <ElOption label="全部" value="" />
          <ElOption label="处理完成" value="ready" />
          <ElOption label="处理中" value="processing" />
          <ElOption label="错误" value="error" />
        </ElSelect>
      </div>
    </div>

    <div class="gallery-content">
      <!-- 加载状态 -->
      <div v-if="loading" class="loading-state">
        <ElIcon class="loading-icon is-loading">
          <Loading />
        </ElIcon>
        <p>加载中...</p>
      </div>

      <!-- 空状态 -->
      <div v-else-if="images.length === 0" class="empty-state">
        <ElIcon class="empty-icon">
          <Picture />
        </ElIcon>
        <p>暂无图片</p>
        <ElButton type="primary" @click="navigateToUpload"> 立即上传 </ElButton>
      </div>

      <!-- 图片网格 -->
      <div v-else class="image-grid">
        <div
          v-for="image in images"
          :key="image.id"
          class="image-item"
          @click="viewImage(image.id)"
        >
          <div class="image-thumbnail">
            <img :src="getThumbnailUrl(image.id)" :alt="image.name" @error="handleImageError" />
            <div class="image-overlay">
              <ElButton type="primary" circle>
                <ElIcon><View /></ElIcon>
              </ElButton>
            </div>
            <div class="image-status">
              <ElTag :type="getStatusType(image.status || '')" size="small">
                {{ getStatusText(image.status || '') }}
              </ElTag>
            </div>
          </div>

          <div class="image-info">
            <h3 class="image-name" :title="image.name">
              {{ image.name }}
            </h3>
            <div class="image-meta">
              <span class="image-size">
                {{ image.width || image.image_w }} × {{ image.height || image.image_h }}
              </span>
              <span class="image-filesize" v-if="image.size">
                {{ formatFileSize(image.size) }}
              </span>
              <span class="image-date">
                {{ formatDate(image.created_at || '') }}
              </span>
            </div>
            <div class="image-actions">
              <ElButton type="primary" text size="small" @click.stop="viewImage(image.id)">
                查看
              </ElButton>
              <ElButton type="danger" text size="small" @click.stop="deleteImage(image)">
                删除
              </ElButton>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 分页 -->
    <div v-if="totalCount > 0" class="gallery-pagination">
      <ElPagination
        :current-page="currentPage"
        :page-size="pageSize"
        :page-sizes="[12, 24, 48, 96]"
        :total="totalCount"
        layout="total, sizes, prev, pager, next, jumper"
        @size-change="handleSizeChange"
        @current-change="handlePageChange"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
  import { useImageStore } from '@/stores/image'
  import imageApi from '@/api/image'
  import { Search, Picture, View } from '@element-plus/icons-vue'
  import type { ImageInfo } from '@/types'

  const router = useRouter()
  const imageStore = useImageStore()

  // 响应式数据
  const searchKeyword = ref('')
  const statusFilter = ref('')
  const currentPage = ref(1)
  const pageSize = ref(24)
  const loading = ref(false)

  // 计算属性
  const images = computed(() => imageStore.imageList)
  const totalCount = computed(() => imageStore.pagination.total)

  // 生命周期
  onMounted(() => {
    loadImages()
  })

  // API方法
  const loadImages = async () => {
    try {
      loading.value = true
      imageStore.setError(null)

      const response = await imageApi.getImageList({
        page: currentPage.value,
        size: pageSize.value,
        status: statusFilter.value || undefined,
      })

      if (response.success && response.data) {
        imageStore.setImageList(response.data)
        imageStore.setPagination(currentPage.value, pageSize.value, response.data.length)
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : '加载图像列表失败'
      imageStore.setError(message)
      ElMessage.error(message)
      console.error('Load image list error:', err)
    } finally {
      loading.value = false
    }
  }

  const deleteImage = async (image: ImageInfo) => {
    try {
      await ElMessageBox.confirm(
        `确定要删除图片 "${image.name}" 吗？此操作不可恢复。`,
        '确认删除',
        {
          confirmButtonText: '删除',
          cancelButtonText: '取消',
          type: 'warning',
          confirmButtonClass: 'el-button--danger',
        }
      )

      loading.value = true
      const response = await imageApi.deleteImage(image.id)

      if (response.success) {
        imageStore.removeImageFromList(image.id)
        ElMessage.success('删除成功')
      } else {
        throw new Error(response.message || '删除失败')
      }
    } catch (error) {
      if (error !== 'cancel') {
        const message = (error as Error).message || '删除失败'
        ElMessage.error(message)
        console.error('Delete image error:', error)
      }
    } finally {
      loading.value = false
    }
  }

  // 事件处理
  const handleSearch = debounce(() => {
    currentPage.value = 1
    loadImages()
  }, 300)

  const handleFilterChange = () => {
    currentPage.value = 1
    loadImages()
  }

  const handlePageChange = (page: number) => {
    currentPage.value = page
    loadImages()
  }

  const handleSizeChange = (size: number) => {
    pageSize.value = size
    currentPage.value = 1
    loadImages()
  }

  // 导航方法
  const navigateToUpload = () => {
    router.push('/upload')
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

  const formatDate = (dateString: string) => {
    try {
      if (!dateString) return '未知'
      return new Date(dateString).toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return '未知'
    }
  }

  const getStatusType = (status: string) => {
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

  const getStatusText = (status: string) => {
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

  const formatFileSize = (bytes: number) => {
    if (bytes < 0) return '未知'

    if (bytes >= 1024 * 1024 * 1024) {
      // 大于等于1GB
      return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
    } else if (bytes >= 1024 * 1024) {
      // 大于等于1MB
      return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
    } else if (bytes >= 1024) {
      // 大于等于1KB
      return `${(bytes / 1024).toFixed(2)} KB`
    } else {
      return `${bytes} B`
    }
  }

  // 防抖函数
  function debounce<T extends (...args: any[]) => any>(
    func: T,
    wait: number
  ): (...args: Parameters<T>) => void {
    let timeout: NodeJS.Timeout | null = null
    return (...args: Parameters<T>) => {
      if (timeout) clearTimeout(timeout)
      timeout = setTimeout(() => func(...args), wait)
    }
  }
</script>

<style lang="scss" scoped>
  .gallery-view {
    min-height: 100vh;
    background: var(--el-bg-color);
    padding: 24px;
  }

  .gallery-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 24px;

    h1 {
      font-size: 28px;
      font-weight: 600;
      color: var(--el-text-color-primary);
      margin: 0;
    }
  }

  .gallery-filters {
    display: flex;
    gap: 16px;
    margin-bottom: 24px;
    flex-wrap: wrap;
  }

  .filter-group {
    min-width: 200px;
  }

  .gallery-content {
    min-height: 400px;
    margin-bottom: 24px;
  }

  .loading-state,
  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 400px;
    color: var(--el-text-color-secondary);
  }

  .loading-icon,
  .empty-icon {
    font-size: 64px;
    margin-bottom: 16px;
    opacity: 0.5;
  }

  .loading-icon.is-loading {
    animation: rotating 2s linear infinite;
  }

  .empty-state p {
    font-size: 16px;
    margin: 0 0 20px;
  }

  .image-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 24px;
  }

  .image-item {
    background: var(--el-bg-color-overlay);
    border-radius: 8px;
    overflow: hidden;
    box-shadow: var(--el-box-shadow-light);
    transition: all 0.3s ease;
    cursor: pointer;

    &:hover {
      box-shadow: var(--el-box-shadow);
      transform: translateY(-2px);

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

    &:hover img {
      transform: scale(1.05);
    }
  }

  .image-overlay {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    transition: opacity 0.3s ease;
  }

  .image-status {
    position: absolute;
    top: 8px;
    right: 8px;
  }

  .image-info {
    padding: 16px;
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
    align-items: center;
    gap: 8px;
    margin: 4px 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);

    .image-size {
      flex: 1;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .image-filesize {
      flex-shrink: 0;
      background-color: var(--el-color-primary-light-9);
      color: var(--el-color-primary);
      padding: 2px 6px;
      border-radius: 4px;
      font-weight: 500;
    }

    .image-date {
      flex-shrink: 0;
    }
  }

  .image-actions {
    display: flex;
    gap: 8px;
  }

  .gallery-pagination {
    display: flex;
    justify-content: center;
    padding-top: 24px;
    border-top: 1px solid var(--el-border-color);
  }

  // 响应式设计
  @media (max-width: 768px) {
    .gallery-view {
      padding: 16px;
    }

    .gallery-header {
      flex-direction: column;
      gap: 16px;
      text-align: center;

      h1 {
        font-size: 24px;
      }
    }

    .gallery-filters {
      flex-direction: column;
    }

    .filter-group {
      min-width: unset;
    }

    .image-grid {
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
      gap: 16px;
    }

    .gallery-pagination {
      :deep(.el-pagination) {
        .el-pagination__sizes,
        .el-pagination__jump {
          display: none;
        }
      }
    }
  }

  @keyframes rotating {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }
</style>
