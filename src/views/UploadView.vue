<template>
  <div class="upload-view">
    <div class="upload-container">
      <h1>上传图片</h1>
      <p class="upload-description"> 支持 JPEG、PNG、TIFF、BMP、WebP 格式，最大 5GB </p>

      <ElCard class="upload-card">
        <ElUpload
          class="upload-area"
          :drag="true"
          :multiple="false"
          :show-file-list="false"
          :before-upload="beforeUpload"
          :on-change="handleFileChange"
          :auto-upload="false"
        >
          <div class="upload-content">
            <ElIcon class="upload-icon">
              <Upload />
            </ElIcon>
            <div class="upload-text">
              <p>拖拽文件到此处 或 <span class="upload-link">点击上传</span></p>
            </div>
          </div>
        </ElUpload>

        <div v-if="selectedFile" class="file-info">
          <div class="file-details">
            <h3>{{ selectedFile.name }}</h3>
            <p>大小: {{ formatFileSize(selectedFile.size) }}</p>
            <p>类型: {{ selectedFile.type }}</p>
          </div>

          <div class="upload-actions">
            <ElButton type="primary" :loading="uploading" @click="startUpload"> 开始上传 </ElButton>
            <ElButton @click="clearFile">清除</ElButton>
          </div>
        </div>

        <div v-if="uploading" class="upload-progress">
          <ElProgress :percentage="uploadProgress" :status="uploadStatus" />
          <p>{{ uploadStatusText }}</p>
        </div>
      </ElCard>

      <div class="upload-tips">
        <h3>上传提示</h3>
        <ul>
          <li>支持的图片格式：JPEG、PNG、TIFF、BMP、WebP</li>
          <li>单个文件大小限制：5GB</li>
          <li>上传后会自动进行瓦片处理，大图可能需要较长时间</li>
          <li>处理完成后可在图库中查看</li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { Upload } from '@element-plus/icons-vue'
  import { useImageStore } from '@/stores/image'
  import imageApi from '@/api/image'
  import type { UploadFile } from 'element-plus'

  const router = useRouter()
  const imageStore = useImageStore()

  // 响应式数据
  const selectedFile = ref<File | null>(null)
  const uploading = ref<boolean>(false)
  const uploadProgress = ref<number>(0)
  const uploadStatus = ref<'success' | 'exception' | 'warning' | ''>('')

  // 计算属性
  const uploadStatusText = computed(() => {
    if (uploading.value) {
      if (uploadProgress.value < 100) {
        return `上传中... ${uploadProgress.value}%`
      } else {
        return '处理中，请稍候...'
      }
    }
    return ''
  })

  // 方法
  const beforeUpload = (file: File): boolean => {
    // 检查文件类型
    const allowedTypes = ['image/jpeg', 'image/png', 'image/tiff', 'image/bmp', 'image/webp']

    if (!allowedTypes.includes(file.type)) {
      ElMessage.error('不支持的文件格式！')
      return false
    }

    // 检查文件大小 (5GB)
    const maxSize = 5 * 1024 * 1024 * 1024
    if (file.size > maxSize) {
      ElMessage.error('文件大小超过限制！')
      return false
    }

    return true
  }

  const handleFileChange = (file: UploadFile) => {
    if (file.raw && beforeUpload(file.raw)) {
      selectedFile.value = file.raw
    }
  }

  const startUpload = async () => {
    if (!selectedFile.value) {
      ElMessage.warning('请先选择文件')
      return
    }

    try {
      uploading.value = true
      uploadProgress.value = 0
      uploadStatus.value = ''

      const result = await imageApi.uploadImage(selectedFile.value, (progress: number) => {
        uploadProgress.value = progress
        if (progress === 100) {
          uploadStatus.value = 'success'
        }
      })

      ElMessage.success('上传成功！')

      // 跳转到图库
      setTimeout(() => {
        router.push('/gallery')
      }, 1500)
    } catch (error) {
      uploadStatus.value = 'exception'
      ElMessage.error('上传失败')
      console.error('上传失败:', error)
    } finally {
      uploading.value = false
    }
  }

  const clearFile = () => {
    selectedFile.value = null
    uploadProgress.value = 0
    uploadStatus.value = ''
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`
  }
</script>

<style lang="scss" scoped>
  .upload-view {
    min-height: 100vh;
    background: var(--el-bg-color);
    padding: 40px 24px;
  }

  .upload-container {
    max-width: 800px;
    margin: 0 auto;
  }

  h1 {
    font-size: 32px;
    font-weight: 600;
    text-align: center;
    margin-bottom: 16px;
    color: var(--el-text-color-primary);
  }

  .upload-description {
    text-align: center;
    color: var(--el-text-color-secondary);
    margin-bottom: 40px;
    font-size: 16px;
  }

  .upload-card {
    margin-bottom: 32px;

    :deep(.el-card__body) {
      padding: 40px;
    }
  }

  .upload-area {
    width: 100%;

    :deep(.el-upload) {
      width: 100%;
    }

    :deep(.el-upload-dragger) {
      width: 100%;
      height: 200px;
      border: 2px dashed var(--el-border-color);
      border-radius: 8px;
      background: var(--el-fill-color-lighter);
      transition: all 0.3s;

      &:hover {
        border-color: var(--el-color-primary);
        background: var(--el-color-primary-light-9);
      }
    }
  }

  .upload-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
  }

  .upload-icon {
    font-size: 48px;
    color: var(--el-color-primary);
    margin-bottom: 16px;
  }

  .upload-text {
    p {
      margin: 0;
      font-size: 16px;
      color: var(--el-text-color-secondary);
    }
  }

  .upload-link {
    color: var(--el-color-primary);
    cursor: pointer;

    &:hover {
      text-decoration: underline;
    }
  }

  .file-info {
    margin-top: 24px;
    padding-top: 24px;
    border-top: 1px solid var(--el-border-color);
  }

  .file-details {
    margin-bottom: 20px;

    h3 {
      margin: 0 0 8px;
      font-size: 18px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }

    p {
      margin: 4px 0;
      color: var(--el-text-color-secondary);
      font-size: 14px;
    }
  }

  .upload-actions {
    display: flex;
    gap: 12px;
  }

  .upload-progress {
    margin-top: 24px;
    padding-top: 24px;
    border-top: 1px solid var(--el-border-color);

    p {
      margin: 12px 0 0;
      text-align: center;
      color: var(--el-text-color-secondary);
      font-size: 14px;
    }
  }

  .upload-tips {
    background: var(--el-bg-color-overlay);
    padding: 24px;
    border-radius: 8px;
    border: 1px solid var(--el-border-color);

    h3 {
      margin: 0 0 16px;
      font-size: 16px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }

    ul {
      margin: 0;
      padding-left: 20px;
      color: var(--el-text-color-secondary);

      li {
        margin-bottom: 8px;
        line-height: 1.6;
      }
    }
  }

  // 响应式设计
  @media (max-width: 768px) {
    .upload-view {
      padding: 20px 16px;
    }

    h1 {
      font-size: 24px;
    }

    .upload-card {
      :deep(.el-card__body) {
        padding: 24px;
      }
    }

    .upload-area {
      :deep(.el-upload-dragger) {
        height: 160px;
      }
    }

    .upload-icon {
      font-size: 36px;
    }

    .upload-actions {
      flex-direction: column;
    }
  }
</style>
