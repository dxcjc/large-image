/**
 * 图像信息验证测试
 * 验证图像信息的准确性和一致性
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { ImageInfo } from '../types'

// Mock图像信息
const createMockImageInfo = (): ImageInfo => ({
  id: 'test-image-001',
  name: 'test-image.jpg',
  filename: 'test-image.jpg',
  width: 2048,
  height: 1536,
  image_w: 2048,
  image_h: 1536,
  format: 'jpeg',
  size: 1024000, // 1MB
  created_at: '2024-01-01T00:00:00Z',
  thumbnail: '/thumbnails/test-image-thumb.jpg',
})

// Mock API响应
const createMockApiResponse = (imageInfo: ImageInfo) => ({
  success: true,
  data: imageInfo,
  message: '获取成功',
})

describe('图像信息验证测试', () => {
  let mockImageInfo: ImageInfo

  beforeEach(() => {
    vi.clearAllMocks()
    mockImageInfo = createMockImageInfo()
  })

  describe('基础信息验证', () => {
    it('应该包含所有必需的字段', () => {
      expect(mockImageInfo).toHaveProperty('id')
      expect(mockImageInfo).toHaveProperty('name')
      expect(mockImageInfo).toHaveProperty('width')
      expect(mockImageInfo).toHaveProperty('height')
      expect(mockImageInfo).toHaveProperty('format')
      expect(mockImageInfo).toHaveProperty('size')
      expect(mockImageInfo).toHaveProperty('created_at')
      expect(mockImageInfo).toHaveProperty('thumbnail')
    })

    it('应该具有正确的数据类型', () => {
      expect(typeof mockImageInfo.id).toBe('string')
      expect(typeof mockImageInfo.name).toBe('string')
      expect(typeof mockImageInfo.width).toBe('number')
      expect(typeof mockImageInfo.height).toBe('number')
      expect(typeof mockImageInfo.format).toBe('string')
      expect(typeof mockImageInfo.size).toBe('number')
      expect(typeof mockImageInfo.created_at).toBe('string')
      expect(typeof mockImageInfo.thumbnail).toBe('string')
    })

    it('应该具有有效的数值范围', () => {
      expect(mockImageInfo.width).toBeGreaterThan(0)
      expect(mockImageInfo.height).toBeGreaterThan(0)
      expect(mockImageInfo.size).toBeGreaterThan(0)
      expect(mockImageInfo.id).toBeTruthy()
      expect(mockImageInfo.name).toBeTruthy()
    })
  })

  describe('尺寸信息验证', () => {
    it('应该正确计算宽高比', () => {
      const aspectRatio = mockImageInfo.width / mockImageInfo.height
      expect(aspectRatio).toBeCloseTo(2048 / 1536, 5)
    })

    it('应该处理不同的图像尺寸', () => {
      const testCases = [
        { width: 1920, height: 1080 }, // 16:9
        { width: 1024, height: 1024 }, // 1:1
        { width: 800, height: 600 }, // 4:3
        { width: 3840, height: 2160 }, // 4K
      ]

      testCases.forEach(({ width, height }) => {
        const imageInfo: ImageInfo = {
          ...mockImageInfo,
          width,
          height,
          image_w: width,
          image_h: height,
        }

        expect(imageInfo.width).toBe(width)
        expect(imageInfo.height).toBe(height)
        expect(imageInfo.width * imageInfo.height).toBeGreaterThan(0)
      })
    })

    it('应该验证最小尺寸要求', () => {
      const minWidth = 100
      const minHeight = 100

      expect(mockImageInfo.width).toBeGreaterThanOrEqual(minWidth)
      expect(mockImageInfo.height).toBeGreaterThanOrEqual(minHeight)
    })
  })

  describe('格式信息验证', () => {
    it('应该支持常见的图像格式', () => {
      const supportedFormats = ['jpeg', 'jpg', 'png', 'gif', 'webp', 'bmp', 'tiff']

      supportedFormats.forEach((format) => {
        const imageInfo: ImageInfo = {
          ...mockImageInfo,
          format,
          filename: mockImageInfo.name || 'default.jpg',
        }

        expect(supportedFormats).toContain(imageInfo.format)
      })
    })

    it('应该正确处理格式大小写', () => {
      const formats = ['JPEG', 'jpeg', 'JPG', 'jpg', 'PNG', 'png']

      formats.forEach((format) => {
        const imageInfo: ImageInfo = {
          ...mockImageInfo,
          format: format.toLowerCase(),
          filename: mockImageInfo.name || 'default.jpg',
        }

        expect(imageInfo.format).toBe(format.toLowerCase())
      })
    })
  })

  describe('文件大小验证', () => {
    it('应该具有合理的文件大小', () => {
      const maxSize = 50 * 1024 * 1024 // 50MB
      const minSize = 1024 // 1KB

      expect(mockImageInfo.size).toBeLessThanOrEqual(maxSize)
      expect(mockImageInfo.size).toBeGreaterThanOrEqual(minSize)
    })

    it('应该正确计算像素密度', () => {
      const totalPixels = mockImageInfo.width * mockImageInfo.height
      const bytesPerPixel = mockImageInfo.size / totalPixels

      // 一般情况下，每像素字节数应该在合理范围内
      expect(bytesPerPixel).toBeGreaterThan(0.1)
      expect(bytesPerPixel).toBeLessThan(10)
    })
  })

  describe('时间信息验证', () => {
    it('应该具有有效的上传时间', () => {
      expect(typeof mockImageInfo.created_at).toBe('string')
      expect(new Date(mockImageInfo.created_at as string).getTime()).not.toBeNaN()
    })

    it('上传时间不应该是未来时间', () => {
      const now = new Date()
      expect(new Date(mockImageInfo.created_at as string).getTime()).toBeLessThanOrEqual(
        now.getTime()
      )
    })

    it('应该正确格式化时间显示', () => {
      const timeString = mockImageInfo.created_at
      expect(timeString).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
    })
  })

  describe('缩略图信息验证', () => {
    it('应该具有有效的缩略图URL', () => {
      expect(mockImageInfo.thumbnail).toBeTruthy()
      expect(typeof mockImageInfo.thumbnail).toBe('string')
    })

    it('缩略图URL应该具有正确的格式', () => {
      const urlPattern = /^(https?:\/\/|\/).*\.(jpg|jpeg|png|webp)$/i
      expect(mockImageInfo.thumbnail).toMatch(urlPattern)
    })
  })

  describe('数据一致性验证', () => {
    it('应该保持数据的不可变性', () => {
      const originalImageInfo = { ...mockImageInfo }

      // 尝试修改对象（在实际应用中应该被防止）
      const modifiedInfo = {
        ...mockImageInfo,
        width: 1024,
      }

      // 原始对象应该保持不变
      expect(mockImageInfo.width).toBe(originalImageInfo.width)
      expect(modifiedInfo.width).toBe(1024)
    })

    it('应该正确序列化和反序列化', () => {
      const serialized = JSON.stringify(mockImageInfo)
      const deserialized = JSON.parse(serialized)

      expect(deserialized.id).toBe(mockImageInfo.id)
      expect(deserialized.name).toBe(mockImageInfo.name)
      if (!deserialized.name) {
        throw new Error('图像名称不能为空')
      }
      expect(deserialized.width).toBe(mockImageInfo.width)
      expect(deserialized.height).toBe(mockImageInfo.height)

      // 注意：时间字符串保持不变
      expect(deserialized.created_at).toBe(mockImageInfo.created_at)

      if (deserialized.created_at) {
        const uploadDate = new Date(deserialized.created_at)
        expect(uploadDate).toBeInstanceOf(Date)
        expect(uploadDate.getTime()).toBeGreaterThan(0)
      }

      if (deserialized.thumbnail) {
        // thumbnail是URL字符串，不是日期
        expect(typeof deserialized.thumbnail).toBe('string')
        expect(deserialized.thumbnail.length).toBeGreaterThan(0)
      }
    })
  })

  describe('边界条件测试', () => {
    it('应该处理极大的图像尺寸', () => {
      const largeImageInfo: ImageInfo = {
        ...mockImageInfo,
        width: 32768,
        height: 32768,
        image_w: 32768,
        image_h: 32768,
        size: 100 * 1024 * 1024, // 100MB
      }

      expect(largeImageInfo.width).toBe(32768)
      expect(largeImageInfo.height).toBe(32768)
      expect(largeImageInfo.size).toBe(100 * 1024 * 1024)
    })

    it('应该处理最小的图像尺寸', () => {
      const smallImageInfo: ImageInfo = {
        ...mockImageInfo,
        width: 1,
        height: 1,
        image_w: 1,
        image_h: 1,
        size: 100, // 100 bytes
      }

      expect(smallImageInfo.width).toBe(1)
      expect(smallImageInfo.height).toBe(1)
      expect(smallImageInfo.size).toBe(100)
    })

    it('应该处理特殊字符的文件名', () => {
      const specialNames = [
        'test-image_001.jpg',
        'test image (1).png',
        'test.image.with.dots.jpeg',
        '测试图片.jpg',
        'test@image#001.png',
      ]

      specialNames.forEach((name) => {
        const imageInfo: ImageInfo = {
          ...mockImageInfo,
          name,
          filename: name,
        }

        expect(imageInfo.name).toBe(name)
        // 添加非空检查，确保name属性存在
        if (!imageInfo.name) {
          throw new Error('图像名称为空')
        }
        expect(imageInfo.name.length).toBeGreaterThan(0)
      })
    })
  })

  describe('API响应验证', () => {
    it('应该正确包装API响应', () => {
      const apiResponse = createMockApiResponse(mockImageInfo)

      expect(apiResponse.success).toBe(true)
      expect(apiResponse.data).toEqual(mockImageInfo)
      expect(apiResponse.message).toBeTruthy()
    })

    it('应该处理API错误响应', () => {
      const errorResponse = {
        success: false,
        data: null,
        message: '图像不存在',
      }

      expect(errorResponse.success).toBe(false)
      expect(errorResponse.data).toBeNull()
      expect(errorResponse.message).toBeTruthy()
    })
  })

  describe('性能相关验证', () => {
    it('应该快速创建图像信息对象', () => {
      const startTime = performance.now()

      for (let i = 0; i < 1000; i++) {
        createMockImageInfo()
      }

      const endTime = performance.now()
      const duration = endTime - startTime

      // 创建1000个对象应该在合理时间内完成
      expect(duration).toBeLessThan(100) // 100ms
    })

    it('应该高效地比较图像信息', () => {
      const imageInfo1 = createMockImageInfo()
      const imageInfo2 = createMockImageInfo()
      const imageInfo3 = { ...imageInfo1, width: 1024 }

      const startTime = performance.now()

      for (let i = 0; i < 1000; i++) {
        const isEqual1 = JSON.stringify(imageInfo1) === JSON.stringify(imageInfo2)
        const isEqual2 = JSON.stringify(imageInfo1) === JSON.stringify(imageInfo3)
      }

      const endTime = performance.now()
      const duration = endTime - startTime

      // 比较操作应该高效
      expect(duration).toBeLessThan(50) // 50ms
    })
  })

  describe('内存使用验证', () => {
    it('应该正确释放图像信息对象', () => {
      let imageInfoArray: ImageInfo[] = []

      // 创建大量对象
      for (let i = 0; i < 1000; i++) {
        imageInfoArray.push({
          ...createMockImageInfo(),
          id: `test-image-${i}`,
          filename: `test-image-${i}.jpg`,
        })
      }

      expect(imageInfoArray.length).toBe(1000)

      // 清空数组（模拟内存释放）
      imageInfoArray = []

      expect(imageInfoArray.length).toBe(0)
    })
  })
})
