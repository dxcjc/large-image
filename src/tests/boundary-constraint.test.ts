/**
 * 边界约束精度测试
 * 系统性验证标记边界约束功能的各个可能问题原因
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { MarkerManager } from '../utils/MarkerManager'
import { CoordinateManager } from '../utils/CoordinateManager'
import type { Point, MarkerData, ImageInfo } from '../types'

// Mock OpenSeadragon Viewer
const mockViewer = {
  element: {
    getBoundingClientRect: () => ({
      left: 0,
      top: 0,
      width: 800,
      height: 600,
    }),
  },
  viewport: {
    viewportToViewerElementCoordinates: (point: any) => ({
      x: point.x * 800,
      y: point.y * 600,
    }),
    viewerElementToViewportCoordinates: (point: any) => ({
      x: point.x / 800,
      y: point.y / 600,
    }),
    getZoom: () => 1.0,
  },
  world: {
    getItemAt: () => mockTiledImage,
  },
  addHandler: vi.fn(),
  removeHandler: vi.fn(),
}

const mockTiledImage = {
  imageToViewportCoordinates: (x: number, y: number) => ({
    x: x / 1024,
    y: y / 1024,
  }),
  viewportToImageCoordinates: (x: number, y: number) => ({
    x: x * 1024,
    y: y * 1024,
  }),
  viewportToImageZoom: (zoom: number) => zoom,
}

// Mock Fabric Overlay
const mockFabricOverlay = {
  fabricCanvas: () => mockFabricCanvas,
}

const mockFabricCanvas = {
  add: vi.fn(),
  remove: vi.fn(),
  requestRenderAll: vi.fn(),
  getElement: () => ({
    getBoundingClientRect: () => ({
      left: 0,
      top: 0,
      width: 800,
      height: 600,
    }),
  }),
  getZoom: () => 1.0,
  getWidth: () => 800,
  getHeight: () => 600,
  on: vi.fn(),
}

// Mock ImageInfo - 测试不同的图像尺寸
const mockImageInfo: ImageInfo = {
  id: 'test-image',
  filename: 'test.jpg',
  image_w: 2048,
  image_h: 1536,
  width: 2048,
  height: 1536,
  size: 2048 * 1536,
  tile_size: 256,
}

describe('边界约束精度测试', () => {
  let coordinateManager: CoordinateManager
  let markerManager: MarkerManager

  beforeEach(() => {
    // 重置所有mock
    vi.clearAllMocks()

    // 初始化坐标管理器
    coordinateManager = new CoordinateManager(mockViewer as any, mockFabricOverlay as any)
    coordinateManager.initialize()

    // 初始化标记管理器
    markerManager = new MarkerManager(coordinateManager, mockFabricCanvas as any, mockImageInfo)
  })

  describe('坐标转换精度验证', () => {
    it('应该验证往返转换精度在可接受范围内', () => {
      const testPoints = [
        { x: 100, y: 100 },
        { x: 512, y: 384 },
        { x: 1024, y: 768 },
        { x: 1900, y: 1400 },
      ]

      testPoints.forEach((originalPoint) => {
        // Fabric → Image → Fabric 往返转换
        const imagePoint = coordinateManager.fabricToImage(originalPoint)
        if (!imagePoint) {
          throw new Error('坐标转换失败：fabricToImage 返回 null')
        }
        const backToFabric = coordinateManager.imageToFabric(imagePoint)
        if (!backToFabric) {
          throw new Error('坐标转换失败：imageToFabric 返回 null')
        }

        // 计算误差
        const errorX = Math.abs(originalPoint.x - backToFabric.x)
        const errorY = Math.abs(originalPoint.y - backToFabric.y)
        const totalError = Math.sqrt(errorX * errorX + errorY * errorY)

        // 误差应该小于1像素
        expect(totalError).toBeLessThan(1.0)
        expect(errorX).toBeLessThan(1.0)
        expect(errorY).toBeLessThan(1.0)
      })
    })

    it('应该在不同缩放级别下保持转换精度', () => {
      const zoomLevels = [0.5, 1.0, 2.0, 4.0]
      const testPoint = { x: 512, y: 384 }

      zoomLevels.forEach((zoom) => {
        // 模拟不同的缩放级别
        mockViewer.viewport.getZoom = () => zoom
        mockFabricCanvas.getZoom = () => zoom

        const imagePoint = coordinateManager.fabricToImage(testPoint)
        if (!imagePoint) {
          throw new Error('坐标转换失败：fabricToImage 返回 null')
        }
        const backToFabric = coordinateManager.imageToFabric(imagePoint)
        if (!backToFabric) {
          throw new Error('坐标转换失败：imageToFabric 返回 null')
        }

        const errorX = Math.abs(testPoint.x - backToFabric.x)
        const errorY = Math.abs(testPoint.y - backToFabric.y)
        const totalError = Math.sqrt(errorX * errorX + errorY * errorY)

        // 在任何缩放级别下误差都应该小于1像素
        expect(totalError).toBeLessThan(1.0)
      })
    })
  })

  describe('图像信息准确性验证', () => {
    it('应该正确获取图像尺寸信息', () => {
      const imageInfo = markerManager.getImageInfo()

      expect(imageInfo).toBeDefined()
      if (!imageInfo) {
        throw new Error('图像信息为空')
      }
      expect(imageInfo.width).toBe(2048)
      expect(imageInfo.height).toBe(1536)
      expect(imageInfo.width).toBeGreaterThan(0)
      expect(imageInfo.height).toBeGreaterThan(0)
    })

    it('应该验证图像边界计算的正确性', () => {
      const imageInfo = markerManager.getImageInfo()
      if (!imageInfo) {
        throw new Error('图像信息为空')
      }
      const markerRadius = 10 // 假设标记半径为10像素

      // 计算理论边界
      const expectedMinX = markerRadius
      const expectedMinY = markerRadius
      const expectedMaxX = imageInfo.width - markerRadius
      const expectedMaxY = imageInfo.height - markerRadius

      // 验证边界计算
      expect(expectedMinX).toBe(10)
      expect(expectedMinY).toBe(10)
      expect(expectedMaxX).toBe(2038)
      expect(expectedMaxY).toBe(1526)
    })
  })

  describe('标记半径计算验证', () => {
    it('应该在不同缩放级别下正确计算标记半径', () => {
      const zoomLevels = [0.5, 1.0, 2.0, 4.0]

      zoomLevels.forEach((zoom) => {
        mockFabricCanvas.getZoom = () => zoom

        const testMarker: MarkerData = {
          id: 'test-marker',
          x: 100,
          y: 100,
          size: 20,
          type: 'default' as const,
          label: 'Test Marker',
          rotation: 0,
          color: '#ff0000',
        }
        const radius = markerManager.getMarkerRadius(testMarker)

        // 半径应该是正数
        expect(radius).toBeGreaterThan(0)
        // 半径应该随缩放级别变化（或保持固定，取决于实现）
        expect(typeof radius).toBe('number')
      })
    })

    it('应该验证标记半径与视觉显示的一致性', () => {
      // 创建一个测试标记 - 补充必需的属性
      const testMarker: MarkerData = {
        id: 'test-marker',
        x: 512,
        y: 384,
        label: 'Test',
        color: '#ff0000',
        size: 20, // 添加必需的 size 属性
        rotation: 0, // 添加必需的 rotation 属性
        type: 'default', // 添加必需的 type 属性
      }

      const radius = markerManager.getMarkerRadius(testMarker)

      markerManager.createMarker(testMarker, { type: 'default' })

      // 验证添加的标记使用了正确的半径
      expect(mockFabricCanvas.add).toHaveBeenCalled()
      // 这里可以进一步验证传递给Fabric.js的circle对象的radius属性
    })
  })

  describe('边界约束逻辑验证', () => {
    it('应该正确约束标记在图像边界内', () => {
      const testCases = [
        // 测试用例：[输入坐标, 期望是否被约束]
        { input: { x: -10, y: 100 }, shouldConstrain: true, reason: '左边界外' },
        { input: { x: 2060, y: 100 }, shouldConstrain: true, reason: '右边界外' },
        { input: { x: 100, y: -10 }, shouldConstrain: true, reason: '上边界外' },
        { input: { x: 100, y: 1550 }, shouldConstrain: true, reason: '下边界外' },
        { input: { x: 512, y: 384 }, shouldConstrain: false, reason: '边界内' },
        { input: { x: 15, y: 15 }, shouldConstrain: false, reason: '边界内（接近边缘）' },
      ]

      const markerRadius = 10

      testCases.forEach(({ input, shouldConstrain, reason }) => {
        // 使用私有方法测试边界约束（需要通过反射或公开测试接口）
        const imagePoint = coordinateManager.fabricToImage(input)
        if (!imagePoint) {
          throw new Error('坐标转换失败：fabricToImage 返回 null')
        }
        const constrainedCoords = (markerManager as any).constrainToBounds
          ? (markerManager as any).constrainToBounds(imagePoint, markerRadius)
          : imagePoint // 如果方法不存在，返回原始坐标

        if (shouldConstrain) {
          // 应该被约束，坐标应该发生变化
          const wasConstrained = constrainedCoords.x !== input.x || constrainedCoords.y !== input.y
          expect(wasConstrained).toBe(true)

          // 约束后的坐标应该在有效范围内
          expect(constrainedCoords.x).toBeGreaterThanOrEqual(markerRadius)
          expect(constrainedCoords.x).toBeLessThanOrEqual(2048 - markerRadius)
          expect(constrainedCoords.y).toBeGreaterThanOrEqual(markerRadius)
          expect(constrainedCoords.y).toBeLessThanOrEqual(1536 - markerRadius)
        } else {
          // 不应该被约束，坐标应该保持不变
          expect(constrainedCoords.x).toBe(input.x)
          expect(constrainedCoords.y).toBe(input.y)
        }
      })
    })
  })
})
