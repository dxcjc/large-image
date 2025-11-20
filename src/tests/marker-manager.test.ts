/**
 * 标记管理器功能测试
 * 验证从JavaScript迁移到TypeScript后的标记管理功能
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { MarkerManager } from '@/utils/MarkerManager'
import type { Point, MarkerData, ImageInfo } from '@/types'

// Mock CoordinateManager
const mockCoordinateManager = {
  imageToFabric: (point: Point) => ({ x: point.x / 2, y: point.y / 2 }),
  fabricToImage: (point: Point) => ({ x: point.x * 2, y: point.y * 2 }),
  getImageZoom: () => 1.0,
  isInitialized: () => true,
  addViewportChangeHandler: vi.fn(),
  removeViewportChangeHandler: vi.fn(),
}

// Mock Fabric Canvas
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

// Mock ImageInfo
const mockImageInfo: ImageInfo = {
  id: 'test-image',
  filename: 'test.jpg',
  image_w: 1024,
  image_h: 1024,
  width: 1024,
  height: 1024,
  size: 1024 * 1024,
  tile_size: 256,
}

describe('MarkerManager', () => {
  let markerManager: MarkerManager

  beforeEach(() => {
    vi.clearAllMocks()
    markerManager = new MarkerManager(
      mockCoordinateManager as any,
      mockFabricCanvas as any,
      mockImageInfo
    )
  })

  describe('标记创建功能', () => {
    it('应该能够创建默认标记', () => {
      const imagePoint: Point = { x: 512, y: 512 }
      const markerId = markerManager.createMarker(imagePoint)

      expect(markerId).not.toBeNull()
      expect(typeof markerId).toBe('string')
      expect(markerId).toMatch(/^marker_/)
    })

    it('应该能够创建带配置的标记', () => {
      const imagePoint: Point = { x: 256, y: 256 }
      const config = {
        size: 60,
        color: '#00FF00',
        type: 'custom' as const,
        selectable: true,
      }

      const markerId = markerManager.createMarker(imagePoint, config)
      expect(markerId).not.toBeNull()

      const marker = markerManager.getMarker(markerId!)
      expect(marker).not.toBeNull()
      expect(marker!.size).toBe(60)
      expect(marker!.color).toBe('#00FF00')
      expect(marker!.type).toBe('custom')
    })

    it('应该在边界内约束标记位置', () => {
      // 测试超出边界的位置
      const outOfBoundsPoint: Point = { x: 2000, y: 2000 }
      const markerId = markerManager.createMarker(outOfBoundsPoint)

      expect(markerId).not.toBeNull()

      const marker = markerManager.getMarker(markerId!)
      expect(marker).not.toBeNull()
      expect(marker!.x).toBeLessThan(1024)
      expect(marker!.y).toBeLessThan(1024)
    })
  })

  describe('标记管理功能', () => {
    it('应该能够获取标记', () => {
      const imagePoint: Point = { x: 400, y: 400 }
      const markerId = markerManager.createMarker(imagePoint)

      const marker = markerManager.getMarker(markerId!)
      expect(marker).not.toBeNull()
      expect(marker!.x).toBe(400)
      expect(marker!.y).toBe(400)
    })

    it('应该能够更新标记', () => {
      const imagePoint: Point = { x: 300, y: 300 }
      const markerId = markerManager.createMarker(imagePoint)

      markerManager.updateMarker(markerId!, {
        x: 350,
        y: 350,
        rotation: 45,
      })

      const updatedMarker = markerManager.getMarker(markerId!)
      expect(updatedMarker!.x).toBe(350)
      expect(updatedMarker!.y).toBe(350)
      expect(updatedMarker!.rotation).toBe(45)
    })

    it('应该能够移除标记', () => {
      const imagePoint: Point = { x: 200, y: 200 }
      const markerId = markerManager.createMarker(imagePoint)

      expect(markerManager.getMarker(markerId!)).not.toBeNull()

      markerManager.removeMarker(markerId!)
      expect(markerManager.getMarker(markerId!)).toBeNull()
    })

    it('应该能够获取所有标记', () => {
      const point1: Point = { x: 100, y: 100 }
      const point2: Point = { x: 200, y: 200 }

      markerManager.createMarker(point1)
      markerManager.createMarker(point2)

      const allMarkers = markerManager.getAllMarkers()
      expect(allMarkers).toHaveLength(2)
    })

    it('应该能够获取所有标记数据（兼容JavaScript版本）', () => {
      const point1: Point = { x: 150, y: 150 }
      const point2: Point = { x: 250, y: 250 }

      markerManager.createMarker(point1)
      markerManager.createMarker(point2)

      const markersData = markerManager.getAllMarkersData()
      expect(markersData).toHaveLength(2)
      expect(markersData[0]).toHaveProperty('id')
      expect(markersData[0]).toHaveProperty('x')
      expect(markersData[0]).toHaveProperty('y')
      expect(markersData[0]).toHaveProperty('rotation')
      expect(markersData[0]).toHaveProperty('type')
      expect(markersData[0]).toHaveProperty('color')
      expect(markersData[0]).toHaveProperty('size')
    })

    it('应该能够清除所有标记', () => {
      markerManager.createMarker({ x: 100, y: 100 })
      markerManager.createMarker({ x: 200, y: 200 })

      expect(markerManager.getAllMarkers()).toHaveLength(2)

      markerManager.clearAllMarkers()
      expect(markerManager.getAllMarkers()).toHaveLength(0)
    })
  })

  describe('标记位置管理', () => {
    it('应该能够设置标记图像位置', () => {
      const imagePoint: Point = { x: 300, y: 300 }
      const markerId = markerManager.createMarker(imagePoint)

      const newPosition: Point = { x: 400, y: 400 }
      markerManager.setMarkerImagePosition(markerId!, newPosition)

      const position = markerManager.getMarkerImagePosition(markerId!)
      expect(position).not.toBeNull()
      expect(position!.x).toBe(400)
      expect(position!.y).toBe(400)
    })

    it('应该能够获取标记图像位置', () => {
      const imagePoint: Point = { x: 500, y: 500 }
      const markerId = markerManager.createMarker(imagePoint)

      const position = markerManager.getMarkerImagePosition(markerId!)
      expect(position).not.toBeNull()
      expect(position!.x).toBe(500)
      expect(position!.y).toBe(500)
    })
  })

  describe('边界约束功能', () => {
    it('应该正确约束位置在图像边界内', () => {
      const outOfBoundsPosition: Point = { x: 1500, y: 1500 }
      const constrainedPosition = markerManager.constrainToBounds(outOfBoundsPosition, 40)

      expect(constrainedPosition.x).toBeLessThan(1024)
      expect(constrainedPosition.y).toBeLessThan(1024)
      expect(constrainedPosition.x).toBeGreaterThan(0)
      expect(constrainedPosition.y).toBeGreaterThan(0)
    })

    it('应该考虑标记大小进行边界约束', () => {
      const largeMarkerSize = 100
      const edgePosition: Point = { x: 1024, y: 1024 }
      const constrainedPosition = markerManager.constrainToBounds(edgePosition, largeMarkerSize)

      // 应该为大标记留出足够的边距
      expect(constrainedPosition.x).toBeLessThan(1024 - largeMarkerSize / 2)
      expect(constrainedPosition.y).toBeLessThan(1024 - largeMarkerSize / 2)
    })
  })

  describe('缩放和位置更新', () => {
    it('应该能够更新所有标记位置', () => {
      markerManager.createMarker({ x: 100, y: 100 })
      markerManager.createMarker({ x: 200, y: 200 })

      // 这应该不会抛出错误
      expect(() => {
        markerManager.updateAllMarkerPositions(true)
      }).not.toThrow()
    })

    it('应该能够设置缩放限制', () => {
      markerManager.setMinScale(0.2)
      markerManager.setMaxScale(3.0)

      // 这些调用应该成功
      expect(() => {
        markerManager.setMinScale(0.2)
        markerManager.setMaxScale(3.0)
      }).not.toThrow()
    })
  })

  describe('调试和销毁', () => {
    it('应该能够设置调试模式', () => {
      expect(() => {
        markerManager.setDebugMode(true)
        markerManager.setDebugMode(false)
      }).not.toThrow()
    })

    it('应该能够正确销毁', () => {
      markerManager.createMarker({ x: 100, y: 100 })
      expect(markerManager.getAllMarkers()).toHaveLength(1)

      markerManager.destroy()
      expect(markerManager.getAllMarkers()).toHaveLength(0)
    })
  })
})
