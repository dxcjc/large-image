<template>
  <div class="not-found-view">
    <div class="not-found-content">
      <div class="not-found-image">
        <ElIcon class="not-found-icon">
          <WarningFilled />
        </ElIcon>
        <h1 class="not-found-title">404</h1>
      </div>

      <div class="not-found-text">
        <h2>页面未找到</h2>
        <p>抱歉，您访问的页面不存在或已被移除。</p>
      </div>

      <div class="not-found-actions">
        <ElButton type="primary" @click="goHome">
          <ElIcon><HomeFilled /></ElIcon>
          返回首页
        </ElButton>

        <ElButton @click="goBack">
          <ElIcon><Back /></ElIcon>
          返回上页
        </ElButton>
      </div>

      <div class="not-found-suggestions">
        <h3>您可以：</h3>
        <ul>
          <li><a @click="goHome">返回首页</a></li>
          <li><a @click="navigateToGallery">浏览图片库</a></li>
          <li><a @click="navigateToUpload">上传新图片</a></li>
          <li><a @click="navigateToTest">使用测试工具</a></li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { WarningFilled, HomeFilled, Back } from '@element-plus/icons-vue'

  const router = useRouter()

  const goHome = () => {
    router.push('/')
  }

  const goBack = () => {
    if (window.history.length > 1) {
      router.go(-1)
    } else {
      router.push('/')
    }
  }

  const navigateToGallery = () => {
    router.push('/gallery')
  }

  const navigateToUpload = () => {
    router.push('/upload')
  }

  const navigateToTest = () => {
    router.push('/test')
  }
</script>

<style lang="scss" scoped>
  .not-found-view {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    padding: 20px;
  }

  .not-found-content {
    text-align: center;
    max-width: 600px;
    width: 100%;
    background: rgba(255, 255, 255, 0.95);
    border-radius: 16px;
    padding: 60px 40px;
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
    backdrop-filter: blur(10px);
  }

  .not-found-image {
    margin-bottom: 32px;
  }

  .not-found-icon {
    font-size: 120px;
    color: #f56565;
    margin-bottom: 16px;
    animation: bounce 2s infinite;
  }

  .not-found-title {
    font-size: 72px;
    font-weight: 700;
    color: #2d3748;
    margin: 0;
    text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.1);
  }

  .not-found-text {
    margin-bottom: 40px;

    h2 {
      font-size: 28px;
      font-weight: 600;
      color: #2d3748;
      margin: 0 0 16px;
    }

    p {
      font-size: 16px;
      color: #718096;
      margin: 0;
      line-height: 1.6;
    }
  }

  .not-found-actions {
    display: flex;
    gap: 16px;
    justify-content: center;
    margin-bottom: 40px;
    flex-wrap: wrap;
  }

  .not-found-suggestions {
    border-top: 1px solid #e2e8f0;
    padding-top: 32px;

    h3 {
      font-size: 18px;
      font-weight: 600;
      color: #2d3748;
      margin: 0 0 16px;
    }

    ul {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 24px;
    }

    li {
      a {
        color: var(--el-color-primary);
        text-decoration: none;
        font-weight: 500;
        cursor: pointer;
        transition: color 0.3s ease;

        &:hover {
          color: var(--el-color-primary-dark-2);
          text-decoration: underline;
        }
      }
    }
  }

  // 动画
  @keyframes bounce {
    0%,
    20%,
    50%,
    80%,
    100% {
      transform: translateY(0);
    }
    40% {
      transform: translateY(-10px);
    }
    60% {
      transform: translateY(-5px);
    }
  }

  // 响应式设计
  @media (max-width: 768px) {
    .not-found-content {
      padding: 40px 24px;
    }

    .not-found-icon {
      font-size: 80px;
    }

    .not-found-title {
      font-size: 48px;
    }

    .not-found-text {
      h2 {
        font-size: 24px;
      }

      p {
        font-size: 15px;
      }
    }

    .not-found-actions {
      flex-direction: column;
      align-items: center;
    }

    .not-found-suggestions {
      ul {
        flex-direction: column;
        gap: 16px;
      }
    }
  }

  @media (max-width: 480px) {
    .not-found-view {
      padding: 16px;
    }

    .not-found-content {
      padding: 32px 20px;
    }

    .not-found-icon {
      font-size: 64px;
    }

    .not-found-title {
      font-size: 36px;
    }
  }

  // 深色主题适配
  .dark {
    .not-found-content {
      background: rgba(31, 41, 55, 0.95);
      color: #f3f4f6;

      .not-found-title,
      .not-found-text h2,
      .not-found-suggestions h3 {
        color: #f3f4f6;
      }

      .not-found-text p {
        color: #9ca3af;
      }

      .not-found-suggestions {
        border-top-color: #374151;
      }
    }
  }
</style>
