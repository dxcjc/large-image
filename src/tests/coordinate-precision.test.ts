/**
 * 坐标转换精度专项测试
 * 深度验证坐标转换系统的精度和稳定性
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { CoordinateManager } from '../utils/CoordinateManager'
import type { Point } from '../types'

// Mock OpenSeadragon Viewer
const createMockViewer = (zoom: number = 1.0) => ({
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
    getZoom: () => zoom,
  },
  world: {
    getItemAt: () => createMockTiledImage(),
  },
  addHandler: vi.fn(),
  removeHandler: vi.fn(),
})

const createMockTiledImage = () => ({
  imageToViewportCoordinates: (x: number, y: number) => ({
    x: x / 2048, // 假设图像宽度为2048
    y: y / 1536, // 假设图像高度为1536
  }),
  viewportToImageCoordinates: (x: number, y: number) => ({
    x: x * 2048,
    y: y * 1536,
  }),
  viewportToImageZoom: (zoom: number) => zoom,
})

// Mock Fabric Overlay
const createMockFabricOverlay = (zoom: number = 1.0) => ({
  fabricCanvas: () => ({
    getElement: () => ({
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        width: 800,
        height: 600,
      }),
    }),
    getZoom: () => zoom,
    getWidth: () => 800,
    getHeight: () => 600,
  }),
})

describe('坐标转换精度专项测试', () => {
  let coordinateManager: CoordinateManager

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('基础转换精度测试', () => {
    beforeEach(() => {
      const mockViewer = createMockViewer(1.0)
      const mockFabricOverlay = createMockFabricOverlay(1.0)

      coordinateManager = new CoordinateManager(mockViewer as any, mockFabricOverlay as any)
      coordinateManager.initialize()
    })

    it('应该在标准缩放下保持高精度转换', () => {
      const testPoints = [
        { x: 0, y: 0 },
        { x: 100.5, y: 200.7 },
        { x: 400, y: 300 },
        { x: 799.9, y: 599.9 },
      ]

      testPoints.forEach((originalPoint) => {
        // Fabric → Image → Fabric 往返转换
        const imagePoint = coordinateManager.fabricToImage(originalPoint)
        if (!imagePoint) {
          throw new Error('坐标转换失败：fabricToImage 返回 null')
        }
        const backToFabric = coordinateManager.imageToFabric(imagePoint)

        // 添加null检查
        if (!backToFabric) {
          throw new Error('坐标转换失败：imageToFabric 返回 null')
        }

        // 计算绝对误差
        const errorX = Math.abs(originalPoint.x - backToFabric.x)
        const errorY = Math.abs(originalPoint.y - backToFabric.y)
        const euclideanError = Math.sqrt(errorX * errorX + errorY * errorY)

        // 误差应该极小（亚像素级别）
        expect(errorX).toBeLessThan(0.1)
        expect(errorY).toBeLessThan(0.1)
        expect(euclideanError).toBeLessThan(0.15)
      })
    })

    it('应该正确处理小数坐标', () => {
      const decimalPoints = [
        { x: 123.456, y: 789.123 },
        { x: 0.1, y: 0.1 },
        { x: 99.99, y: 199.99 },
        { x: 500.5, y: 300.5 },
      ]

      decimalPoints.forEach((point) => {
        const imagePoint = coordinateManager.fabricToImage(point)
        if (!imagePoint) {
          throw new Error('坐标转换失败：fabricToImage 返回 null')
        }
        const backToFabric = coordinateManager.imageToFabric(imagePoint)

        // 添加null检查
        if (!imagePoint || !backToFabric) {
          throw new Error('坐标转换返回null')
        }

        // 小数精度应该得到保持
        expect(Math.abs(point.x - backToFabric.x)).toBeLessThan(0.01)
        expect(Math.abs(point.y - backToFabric.y)).toBeLessThan(0.01)
      })
    })
  })

  describe('多缩放级别精度测试', () => {
    const zoomLevels = [0.1, 0.25, 0.5, 1.0, 2.0, 4.0, 8.0, 16.0]

    zoomLevels.forEach((zoom) => {
      it(`应该在缩放级别 ${zoom} 下保持精度`, () => {
        const mockViewer = createMockViewer(zoom)
        const mockFabricOverlay = createMockFabricOverlay(zoom)

        coordinateManager = new CoordinateManager(mockViewer as any, mockFabricOverlay as any)
        coordinateManager.initialize()

        const testPoints = [
          { x: 100, y: 100 },
          { x: 400, y: 300 },
          { x: 700, y: 500 },
        ]

        testPoints.forEach((point) => {
          const imagePoint = coordinateManager.fabricToImage(point)
          if (!imagePoint) {
            throw new Error('坐标转换失败：fabricToImage 返回 null')
          }
          const backToFabric = coordinateManager.imageToFabric(imagePoint)

          // 添加null检查
          if (!imagePoint || !backToFabric) {
            throw new Error('坐标转换返回null')
          }

          const errorX = Math.abs(point.x - backToFabric.x)
          const errorY = Math.abs(point.y - backToFabric.y)

          // 在任何缩放级别下，误差都应该控制在合理范围内
          // 高缩放级别可能有稍大的误差，但仍应该小于1像素
          const maxError = zoom > 4 ? 1.0 : 0.5
          expect(errorX).toBeLessThan(maxError)
          expect(errorY).toBeLessThan(maxError)
        })
      })
    })
  })

  describe('累积误差测试', () => {
    beforeEach(() => {
      const mockViewer = createMockViewer(2.0)
      const mockFabricOverlay = createMockFabricOverlay(2.0)

      coordinateManager = new CoordinateManager(mockViewer as any, mockFabricOverlay as any)
      coordinateManager.initialize()
    })

    it('应该在多次转换后控制累积误差', () => {
      let currentPoint = { x: 400, y: 300 }
      const originalPoint = { ...currentPoint }
      const iterations = 10

      // 进行多次往返转换
      for (let i = 0; i < iterations; i++) {
        const imagePoint = coordinateManager.fabricToImage(currentPoint)
        if (!imagePoint) {
          throw new Error('坐标转换失败：fabricToImage 返回 null')
        }
        const nextPoint = coordinateManager.imageToFabric(imagePoint)
        if (!nextPoint) {
          throw new Error('坐标转换返回null')
        }
        currentPoint = nextPoint
      }

      // 累积误差应该仍然在可接受范围内
      const totalErrorX = Math.abs(originalPoint.x - currentPoint.x)
      const totalErrorY = Math.abs(originalPoint.y - currentPoint.y)
      const totalError = Math.sqrt(totalErrorX * totalErrorX + totalErrorY * totalErrorY)

      expect(totalErrorX).toBeLessThan(2.0)
      expect(totalErrorY).toBeLessThan(2.0)
      expect(totalError).toBeLessThan(3.0)
    })

    it('应该验证转换的可逆性', () => {
      const testPoints = [
        { x: 50, y: 50 },
        { x: 200, y: 150 },
        { x: 600, y: 400 },
        { x: 750, y: 550 },
      ]

      testPoints.forEach((fabricPoint) => {
        // Fabric → Image
        const imagePoint = coordinateManager.fabricToImage(fabricPoint)
        if (!imagePoint) {
          throw new Error('坐标转换失败：fabricToImage 返回 null')
        }

        // Image → Fabric
        const backToFabric = coordinateManager.imageToFabric(imagePoint)
        if (!backToFabric) {
          throw new Error('坐标转换失败：imageToFabric 返回 null')
        }

        // 验证可逆性
        expect(Math.abs(fabricPoint.x - backToFabric.x)).toBeLessThan(0.1)
        expect(Math.abs(fabricPoint.y - backToFabric.y)).toBeLessThan(0.1)

        // 反向验证：Image → Fabric → Image
        const backToImage = coordinateManager.fabricToImage(backToFabric)
        if (!backToImage) {
          throw new Error('坐标转换失败：fabricToImage 返回 null')
        }
        expect(Math.abs(imagePoint.x - backToImage.x)).toBeLessThan(0.1)
        expect(Math.abs(imagePoint.y - backToImage.y)).toBeLessThan(0.1)
      })
    })
  })

  describe('边界条件精度测试', () => {
    beforeEach(() => {
      const mockViewer = createMockViewer(1.0)
      const mockFabricOverlay = createMockFabricOverlay(1.0)

      coordinateManager = new CoordinateManager(mockViewer as any, mockFabricOverlay as any)
      coordinateManager.initialize()
    })

    it('应该正确处理画布边界坐标', () => {
      const boundaryPoints = [
        { x: 0, y: 0 }, // 左上角
        { x: 800, y: 0 }, // 右上角
        { x: 0, y: 600 }, // 左下角
        { x: 800, y: 600 }, // 右下角
        { x: 400, y: 0 }, // 上边中点
        { x: 400, y: 600 }, // 下边中点
        { x: 0, y: 300 }, // 左边中点
        { x: 800, y: 300 }, // 右边中点
      ]

      boundaryPoints.forEach((point) => {
        const imagePoint = coordinateManager.fabricToImage(point)
        if (!imagePoint) {
          throw new Error('坐标转换失败：fabricToImage 返回 null')
        }
        const backToFabric = coordinateManager.imageToFabric(imagePoint)

        // 添加null检查
        if (!imagePoint || !backToFabric) {
          throw new Error('坐标转换返回null')
        }

        // 边界点的转换应该特别精确
        expect(Math.abs(point.x - backToFabric.x)).toBeLessThan(0.01)
        expect(Math.abs(point.y - backToFabric.y)).toBeLessThan(0.01)
      })
    })

    it('应该处理超出画布范围的坐标', () => {
      const outOfBoundsPoints = [
        { x: -100, y: 100 }, // 左侧超出
        { x: 900, y: 100 }, // 右侧超出
        { x: 100, y: -100 }, // 上方超出
        { x: 100, y: 700 }, // 下方超出
        { x: -50, y: -50 }, // 左上超出
        { x: 850, y: 650 }, // 右下超出
      ]

      outOfBoundsPoints.forEach((point) => {
        // 应该能够处理超出范围的坐标而不出错
        expect(() => {
          const imagePoint = coordinateManager.fabricToImage(point)
          if (!imagePoint) {
            throw new Error('坐标转换失败：fabricToImage 返回 null')
          }
          const backToFabric = coordinateManager.imageToFabric(imagePoint)
          if (!backToFabric) {
            throw new Error('坐标转换失败：imageToFabric 返回 null')
          }

          // 结果应该是有效的数值
          expect(Number.isFinite(backToFabric.x)).toBe(true)
          expect(Number.isFinite(backToFabric.y)).toBe(true)
        }).not.toThrow()
      })
    })
  })

  describe('性能基准测试', () => {
    beforeEach(() => {
      const mockViewer = createMockViewer(1.0)
      const mockFabricOverlay = createMockFabricOverlay(1.0)

      coordinateManager = new CoordinateManager(mockViewer as any, mockFabricOverlay as any)
      coordinateManager.initialize()
    })

    it('应该在大量转换操作下保持性能', () => {
      const iterations = 10000
      const startTime = performance.now()

      for (let i = 0; i < iterations; i++) {
        const point = {
          x: Math.random() * 800,
          y: Math.random() * 600,
        }

        const imagePoint = coordinateManager.fabricToImage(point)
        if (!imagePoint) {
          continue // 跳过null结果
        }
        const backToFabric = coordinateManager.imageToFabric(imagePoint)
        if (!backToFabric) {
          continue // 跳过null结果
        }

        // 每次转换都应该保持精度
        const error = Math.sqrt(
          Math.pow(point.x - backToFabric.x, 2) + Math.pow(point.y - backToFabric.y, 2)
        )

        if (i % 1000 === 0) {
          // 每1000次检查一次精度
          expect(error).toBeLessThan(0.5)
        }
      }

      const endTime = performance.now()
      const duration = endTime - startTime
      const operationsPerSecond = (iterations * 2) / (duration / 1000) // 每次迭代包含2个转换操作

      // 应该能够达到合理的性能指标
      expect(operationsPerSecond).toBeGreaterThan(10000) // 每秒至少10000次转换
      expect(duration).toBeLessThan(2000) // 总时间不超过2秒
    })

    it('应该在不同缩放级别下保持一致的性能', () => {
      const zoomLevels = [0.5, 1.0, 2.0, 4.0]
      const iterations = 1000

      zoomLevels.forEach((zoom) => {
        const mockViewer = createMockViewer(zoom)
        const mockFabricOverlay = createMockFabricOverlay(zoom)

        coordinateManager = new CoordinateManager(mockViewer as any, mockFabricOverlay as any)
        coordinateManager.initialize()

        const startTime = performance.now()

        for (let i = 0; i < iterations; i++) {
          const point = {
            x: Math.random() * 800,
            y: Math.random() * 600,
          }

          coordinateManager.fabricToImage(point)
          coordinateManager.imageToFabric(point)
        }

        const endTime = performance.now()
        const duration = endTime - startTime

        // 不同缩放级别的性能差异不应该太大
        expect(duration).toBeLessThan(200) // 每个缩放级别不超过200ms
      })
    })
  })

  describe('数值稳定性测试', () => {
    beforeEach(() => {
      const mockViewer = createMockViewer(1.0)
      const mockFabricOverlay = createMockFabricOverlay(1.0)

      coordinateManager = new CoordinateManager(mockViewer as any, mockFabricOverlay as any)
      coordinateManager.initialize()
    })

    it('应该处理极小数值', () => {
      const tinyPoints = [
        { x: 0.001, y: 0.001 },
        { x: 0.1, y: 0.1 },
        { x: 1e-6, y: 1e-6 },
        { x: Number.EPSILON, y: Number.EPSILON },
      ]

      tinyPoints.forEach((point) => {
        const imagePoint = coordinateManager.fabricToImage(point)
        if (!imagePoint) {
          throw new Error('坐标转换失败：fabricToImage 返回 null')
        }
        const backToFabric = coordinateManager.imageToFabric(imagePoint)
        if (!backToFabric) {
          throw new Error('坐标转换失败：imageToFabric 返回 null')
        }

        // 应该能够处理极小数值
        expect(Number.isFinite(backToFabric.x)).toBe(true)
        expect(Number.isFinite(backToFabric.y)).toBe(true)
        expect(backToFabric.x).toBeGreaterThanOrEqual(0)
        expect(backToFabric.y).toBeGreaterThanOrEqual(0)
      })
    })

    it('应该处理大数值', () => {
      const largePoints = [
        { x: 1000000, y: 1000000 },
        { x: Number.MAX_SAFE_INTEGER / 1000, y: Number.MAX_SAFE_INTEGER / 1000 },
      ]

      largePoints.forEach((point) => {
        expect(() => {
          const imagePoint = coordinateManager.fabricToImage(point)
          if (!imagePoint) {
            throw new Error('坐标转换失败：fabricToImage 返回 null')
          }
          const backToFabric = coordinateManager.imageToFabric(imagePoint)
          if (!backToFabric) {
            throw new Error('坐标转换失败：imageToFabric 返回 null')
          }

          expect(Number.isFinite(backToFabric.x)).toBe(true)
          expect(Number.isFinite(backToFabric.y)).toBe(true)
        }).not.toThrow()
      })
    })

    it('应该处理特殊数值', () => {
      const specialValues = [
        { x: 0, y: 0 },
        { x: -0, y: -0 },
        { x: Infinity, y: 100 },
        { x: -Infinity, y: 100 },
        { x: 100, y: Infinity },
        { x: 100, y: -Infinity },
        { x: NaN, y: 100 },
        { x: 100, y: NaN },
      ]

      specialValues.forEach((point) => {
        expect(() => {
          const imagePoint = coordinateManager.fabricToImage(point)
          if (imagePoint) {
            const backToFabric = coordinateManager.imageToFabric(imagePoint)
          }

          // 对于特殊值，至少不应该抛出异常
          // 结果可能是特殊值，但应该是可处理的
        }).not.toThrow()
      })
    })
  })
})
