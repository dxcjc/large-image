// 图像状态管理 Store（重构版）
import { defineStore } from 'pinia'
import { ref, computed, readonly } from 'vue'
import type { ImageInfo, MarkerData } from '@/types'

export const useImageStore = defineStore('image', () => {
  // 状态
  const currentImageId = ref<string | null>(null)
  const currentImage = ref<ImageInfo | null>(null)
  const imageList = ref<ImageInfo[]>([])
  const markers = ref<MarkerData[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  // 分页信息
  const pagination = ref({
    page: 1,
    size: 20,
    total: 0,
  })

  // 计算属性
  const hasCurrentImage = computed(() => !!currentImage.value)
  const isProcessing = computed(() => currentImage.value?.status === 'processing')
  const isReady = computed(() => currentImage.value?.status === 'ready')
  const hasError = computed(() => currentImage.value?.status === 'error')

  // 纯状态管理Actions（不包含API调用）
  const setCurrentImage = (imageId: string | null) => {
    currentImageId.value = imageId
    if (!imageId) {
      currentImage.value = null
      markers.value = []
    }
  }

  const setCurrentImageInfo = (imageInfo: ImageInfo | null) => {
    currentImage.value = imageInfo
    if (imageInfo) {
      currentImageId.value = imageInfo.id
    }
  }

  const setImageList = (images: ImageInfo[]) => {
    imageList.value = images
  }

  const updateImageInList = (imageId: string, updatedImage: ImageInfo) => {
    const index = imageList.value.findIndex((img) => img.id === imageId)
    if (index !== -1) {
      imageList.value[index] = updatedImage
    }
  }

  const removeImageFromList = (imageId: string) => {
    imageList.value = imageList.value.filter((img) => img.id !== imageId)
  }

  const addImageToList = (image: ImageInfo) => {
    imageList.value.unshift(image)
  }

  const setMarkers = (markerData: MarkerData[]) => {
    markers.value = markerData
  }

  const setPagination = (page: number, size: number, total: number) => {
    pagination.value = { page, size, total }
  }

  const setLoading = (isLoading: boolean) => {
    loading.value = isLoading
  }

  const setError = (errorMessage: string | null) => {
    error.value = errorMessage
  }

  const clearError = () => {
    error.value = null
  }

  const reset = () => {
    currentImageId.value = null
    currentImage.value = null
    imageList.value = []
    markers.value = []
    loading.value = false
    error.value = null
    pagination.value = {
      page: 1,
      size: 20,
      total: 0,
    }
  }

  return {
    // 状态（只读）
    currentImageId: readonly(currentImageId),
    currentImage: readonly(currentImage),
    imageList: readonly(imageList),
    markers: readonly(markers),
    loading: readonly(loading),
    error: readonly(error),
    pagination: readonly(pagination),

    // 计算属性
    hasCurrentImage,
    isProcessing,
    isReady,
    hasError,

    // 状态管理方法
    setCurrentImage,
    setCurrentImageInfo,
    setImageList,
    updateImageInList,
    removeImageFromList,
    addImageToList,
    setMarkers,
    setPagination,
    setLoading,
    setError,
    clearError,
    reset,
  }
})
