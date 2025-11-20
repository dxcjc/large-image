<template>
  <div class="test-view">
    <div class="test-container">
      <h1>测试工具</h1>
      <p class="test-description"> 生成各种测试图片，用于验证大图查看器功能 </p>

      <ElCard class="test-card">
        <template #header>
          <h3>生成测试图片</h3>
        </template>

        <ElForm :model="testForm" label-width="120px" class="test-form">
          <ElFormItem label="图片名称">
            <ElInput v-model="testForm.name" placeholder="留空则自动生成" />
          </ElFormItem>

          <ElFormItem label="图片尺寸">
            <div class="size-inputs">
              <ElInput
                v-model.number="testForm.width"
                placeholder="宽度"
                type="number"
                :min="100"
                :max="2000000000"
                step="1"
              />
              <span class="size-separator">×</span>
              <ElInput
                v-model.number="testForm.height"
                placeholder="高度"
                type="number"
                :min="100"
                :max="2000000000"
                step="1"
              />
              <span class="size-unit">像素</span>
            </div>
          </ElFormItem>

          <ElFormItem label="图案类型">
            <ElSelect v-model="testForm.pattern" placeholder="选择图案">
              <ElOption label="网格" value="grid" />
              <ElOption label="棋盘" value="checkerboard" />
              <ElOption label="渐变" value="gradient" />
              <ElOption label="噪声" value="noise" />
            </ElSelect>
          </ElFormItem>

          <ElFormItem label="预估文件大小">
            <div class="file-size-estimate">
              <ElTag type="info" size="large">
                {{ estimateFileSize() }}
              </ElTag>
              <small class="size-note"> *实际大小取决于图案复杂度和压缩效果 </small>
            </div>
          </ElFormItem>

          <ElFormItem label="颜色配置">
            <div class="color-inputs">
              <ElColorPicker
                v-for="(color, index) in testForm.colors"
                :key="index"
                v-model="testForm.colors[index]"
                show-alpha
              />
              <ElButton
                type="primary"
                text
                @click="addColor"
                :disabled="testForm.colors.length >= 6"
              >
                添加颜色
              </ElButton>
            </div>
          </ElFormItem>

          <ElFormItem label="预设尺寸">
            <div class="preset-buttons">
              <ElButton
                v-for="preset in presetSizes"
                :key="preset.name"
                @click="applyPreset(preset)"
                size="small"
              >
                {{ preset.name }}
              </ElButton>
            </div>
          </ElFormItem>

          <ElFormItem>
            <ElButton type="primary" :loading="generating" @click="generateTestImage">
              生成测试图片
            </ElButton>
            <ElButton @click="resetForm">重置</ElButton>
          </ElFormItem>
        </ElForm>
      </ElCard>

      <!-- 最近生成的测试图片 -->
      <ElCard v-if="recentTestImages.length > 0" class="recent-card">
        <template #header>
          <h3>最近生成的测试图片</h3>
        </template>

        <div class="recent-images">
          <div
            v-for="image in recentTestImages"
            :key="image.id"
            class="recent-image"
            @click="viewImage(image.id)"
          >
            <div class="recent-thumbnail">
              <img :src="getThumbnailUrl(image.id)" :alt="image.name" />
            </div>
            <div class="recent-info">
              <h4>{{ image.name }}</h4>
              <p>{{ image.width }}×{{ image.height }}</p>
            </div>
          </div>
        </div>
      </ElCard>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { useRouter } from 'vue-router'
  import { useImageStore } from '@/stores/image'
  import imageApi from '@/api/image'
  import type { ImageInfo } from '@/types'

  const router = useRouter()
  const imageStore = useImageStore()

  // 预设尺寸（像素）
  const presetSizes = [
    { name: '小图 (1K)', width: 1024, height: 768 },
    { name: '中图 (4K)', width: 4096, height: 3072 },
    { name: '大图 (8K)', width: 8192, height: 6144 },
    { name: '超大图 (16K)', width: 16384, height: 12288 },
    { name: '巨大图 (32K)', width: 32768, height: 24576 },
    { name: '极大图 (64K)', width: 65536, height: 49152 },
    { name: '正方形 (4K)', width: 4096, height: 4096 },
    { name: '正方形 (16K)', width: 16384, height: 16384 },
    { name: '长条形', width: 8192, height: 2048 },
    { name: '超长条形', width: 32768, height: 4096 },
    // 像素数预设
    { name: '100M像素', width: 10000, height: 10000 },
    { name: '500M像素', width: 22361, height: 22361 },
    { name: '1G像素', width: 31623, height: 31623 },
    // 文件大小预设（噪声图案）
    { name: '~10MB文件', width: 8000, height: 6000 },
    { name: '~50MB文件', width: 12000, height: 10000 },
    { name: '~200MB文件', width: 20000, height: 15000 },
    { name: '~500MB文件', width: 30000, height: 22500 },
    { name: '~1GB文件', width: 40000, height: 30000 },
  ]

  // 表单数据
  const testForm = reactive({
    name: '',
    width: 4096,
    height: 3072,
    pattern: 'grid' as 'grid' | 'checkerboard' | 'gradient' | 'noise',
    colors: ['#FF0000', '#00FF00', '#0000FF', '#FFFF00'],
  })

  // 响应式数据
  const generating = ref(false)
  const recentTestImages = ref<ImageInfo[]>([])

  // 生命周期
  onMounted(() => {
    loadRecentTestImages()
  })

  // API方法
  const generateTestImage = async () => {
    try {
      // 验证输入
      if (!testForm.width || !testForm.height) {
        ElMessage.error('请输入有效的图片尺寸')
        return
      }

      if (testForm.width < 100 || testForm.height < 100) {
        ElMessage.error('图片尺寸不能小于 100x100 像素')
        return
      }

      // 检查单个维度限制（与后端保持一致）
      if (testForm.width > 2000000000 || testForm.height > 2000000000) {
        ElMessage.error('图片尺寸过大，单个维度不能超过20亿像素')
        return
      }

      // 计算图片大小并提示用户
      const totalPixels = testForm.width * testForm.height
      const megaPixels = Math.floor(totalPixels / 1000000)

      // 检查总像素数限制（与后端保持一致）
      if (totalPixels > 2000000000000) {
        // 2万亿像素
        ElMessage.error('图片总像素数过大，不能超过2万亿像素')
        return
      }

      // 估算文件大小（假设24位色深，未压缩）
      const estimatedFileSize = totalPixels * 3 // 每像素3字节
      const gigaBytes = (estimatedFileSize / (1024 * 1024 * 1024)).toFixed(2)

      if (estimatedFileSize > 10000000000) {
        // 10GB
        const confirmed = await ElMessageBox.confirm(
          `您正在生成一个非常大的图片 (约${gigaBytes}GB)，这可能需要较长时间并消耗大量内存。确定继续吗？`,
          '确认生成大图片',
          {
            confirmButtonText: '继续生成',
            cancelButtonText: '取消',
            type: 'warning',
          }
        ).catch(() => false)

        if (!confirmed) {
          return
        }
      } else if (estimatedFileSize > 1000000000) {
        // 1GB
        ElMessage.info(`正在生成约 ${gigaBytes}GB 的图片，可能需要等待片刻...`)
      }

      generating.value = true

      const response = await imageApi.generateTestImage({
        width: testForm.width,
        height: testForm.height,
        pattern: testForm.pattern,
        colors: testForm.colors,
        name: testForm.name || undefined,
      })

      if (response.success) {
        ElMessage.success('测试图片生成成功！')
        // 重新加载最近的测试图片
        await loadRecentTestImages()
      } else {
        throw new Error(response.message || '生成失败')
      }
    } catch (error) {
      console.error('生成测试图片失败:', error)

      // 显示具体错误信息
      let message = '生成测试图片失败'
      const errorMessage = (error as Error).message
      if (errorMessage) {
        message = errorMessage
      } else if (
        typeof error === 'object' &&
        error !== null &&
        'error' in error &&
        (error as any).error
      ) {
        message = (error as any).error
      } else if (typeof error === 'string') {
        message = error
      }

      // 根据错误类型提供更友好的提示
      if (message.includes('memory') || message.includes('内存')) {
        ElMessage.error('图片尺寸过大导致内存不足，请尝试减小图片尺寸')
      } else if (message.includes('size') || message.includes('尺寸')) {
        ElMessage.error('图片尺寸超出限制，请减小图片尺寸')
      } else {
        ElMessage.error(message)
      }
    } finally {
      generating.value = false
    }
  }

  const loadRecentTestImages = async () => {
    try {
      // 加载最近的图片，过滤出测试图片
      const response = await imageApi.getImageList({ page: 1, size: 20 })

      if (response.success && response.data) {
        recentTestImages.value = response.data
          .filter((img: any) => {
            const name = img.name || img.filename || ''
            return name.includes('test_') || name.includes('测试')
          })
          .slice(0, 6)
      }
    } catch (error) {
      console.error('加载最近测试图片失败:', error)
    }
  }

  // 工具方法
  const applyPreset = (preset: (typeof presetSizes)[0]) => {
    testForm.width = preset.width
    testForm.height = preset.height
  }

  const estimateFileSize = () => {
    if (!testForm.width || !testForm.height) return '未知'

    const totalPixels = testForm.width * testForm.height
    let estimatedBytes = 0

    // 根据图案类型估算压缩后的文件大小
    switch (testForm.pattern) {
      case 'noise':
        // 噪声图案压缩率较低，约30%
        estimatedBytes = totalPixels * 3 * 0.7
        break
      case 'gradient':
        // 渐变图案压缩率中等，约10%
        estimatedBytes = totalPixels * 3 * 0.1
        break
      case 'grid':
      case 'checkerboard':
        // 规律图案压缩率很高，约1-5%
        estimatedBytes = totalPixels * 3 * 0.03
        break
      default:
        estimatedBytes = totalPixels * 3 * 0.1
    }

    // 格式化文件大小
    if (estimatedBytes >= 1024 * 1024 * 1024) {
      return `约 ${(estimatedBytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
    } else if (estimatedBytes >= 1024 * 1024) {
      return `约 ${(estimatedBytes / (1024 * 1024)).toFixed(1)} MB`
    } else if (estimatedBytes >= 1024) {
      return `约 ${(estimatedBytes / 1024).toFixed(1)} KB`
    } else {
      return `约 ${Math.round(estimatedBytes)} B`
    }
  }

  const addColor = () => {
    if (testForm.colors.length < 6) {
      const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD']
      const newColor = colors[testForm.colors.length] || '#000000'
      testForm.colors.push(newColor)
    }
  }

  const resetForm = () => {
    testForm.name = ''
    testForm.width = 4096
    testForm.height = 3072
    testForm.pattern = 'grid'
    testForm.colors = ['#FF0000', '#00FF00', '#0000FF', '#FFFF00']
  }

  const viewImage = (imageId: string) => {
    router.push(`/viewer/${imageId}`)
  }

  const getThumbnailUrl = (imageId: string) => {
    return `/api/v1/images/${imageId}/thumbnail?size=small`
  }
</script>

<style lang="scss" scoped>
  .test-view {
    min-height: 100vh;
    background: var(--el-bg-color);
    padding: 40px 24px;
  }

  .test-container {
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

  .test-description {
    text-align: center;
    color: var(--el-text-color-secondary);
    margin-bottom: 40px;
    font-size: 16px;
  }

  .test-card {
    margin-bottom: 32px;
  }

  .test-form {
    .size-inputs {
      display: flex;
      align-items: center;
      gap: 8px;

      .el-input {
        flex: 1;
      }

      .size-separator {
        color: var(--el-text-color-secondary);
        font-weight: bold;
      }

      .size-unit {
        color: var(--el-text-color-secondary);
        font-size: 14px;
      }
    }

    .color-inputs {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }

    .preset-buttons {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .file-size-estimate {
      display: flex;
      flex-direction: column;
      gap: 8px;

      .size-note {
        color: var(--el-text-color-secondary);
        font-size: 12px;
      }
    }
  }

  .recent-card {
    h3 {
      margin: 0;
      font-size: 18px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }
  }

  .recent-images {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 16px;
  }

  .recent-image {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px;
    border: 1px solid var(--el-border-color);
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.3s ease;

    &:hover {
      border-color: var(--el-color-primary);
      box-shadow: var(--el-box-shadow-light);
    }
  }

  .recent-thumbnail {
    width: 60px;
    height: 60px;
    border-radius: 6px;
    overflow: hidden;
    background: var(--el-fill-color);
    flex-shrink: 0;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  .recent-info {
    flex: 1;

    h4 {
      margin: 0 0 4px;
      font-size: 14px;
      font-weight: 600;
      color: var(--el-text-color-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    p {
      margin: 0;
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }

  // 响应式设计
  @media (max-width: 768px) {
    .test-view {
      padding: 20px 16px;
    }

    h1 {
      font-size: 24px;
    }

    .test-form {
      .size-inputs {
        flex-direction: column;
        align-items: stretch;

        .size-separator,
        .size-unit {
          display: none;
        }
      }

      .color-inputs {
        justify-content: center;
      }

      .preset-buttons {
        justify-content: center;
      }
    }

    .recent-images {
      grid-template-columns: 1fr;
    }

    .recent-image {
      flex-direction: column;
      text-align: center;

      .recent-thumbnail {
        width: 80px;
        height: 80px;
      }
    }
  }
</style>
