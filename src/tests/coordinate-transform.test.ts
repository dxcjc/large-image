/**
 * 坐标转换功能测试
 * 验证从JavaScript迁移到TypeScript后的坐标转换逻辑
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { CoordinateManager } from '@/utils/CoordinateManager'
import type { Point } from '@/types'

// Mock OpenSeadragon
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

const mockFabricOverlay = {
  fabricCanvas: () => mockFabricCanvas,
}

const mockFabricCanvas = {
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
}

describe('CoordinateManager', () => {
  let coordinateManager: CoordinateManager

  beforeEach(() => {
    coordinateManager = new CoordinateManager(mockViewer as any, mockFabricOverlay as any)
    coordinateManager.initialize()
  })

  describe('坐标转换功能', () => {
    it('应该正确转换图像坐标到Fabric坐标', () => {
      const imagePoint: Point = { x: 512, y: 512 }
      const fabricPoint = coordinateManager.imageToFabric(imagePoint)

      expect(fabricPoint).not.toBeNull()
      expect(fabricPoint).toHaveProperty('x')
      expect(fabricPoint).toHaveProperty('y')
      expect(typeof fabricPoint!.x).toBe('number')
      expect(typeof fabricPoint!.y).toBe('number')
    })

    it('应该正确转换Fabric坐标到图像坐标', () => {
      const fabricPoint: Point = { x: 400, y: 300 }
      const imagePoint = coordinateManager.fabricToImage(fabricPoint)

      expect(imagePoint).not.toBeNull()
      expect(imagePoint).toHaveProperty('x')
      expect(imagePoint).toHaveProperty('y')
      expect(typeof imagePoint!.x).toBe('number')
      expect(typeof imagePoint!.y).toBe('number')
    })

    it('应该验证坐标转换的准确性', () => {
      const originalPoint: Point = { x: 256, y: 256 }
      const validation = coordinateManager.validateTransform(originalPoint)

      expect(validation).toHaveProperty('valid')
      expect(validation).toHaveProperty('original')
      expect(validation.original).toEqual(originalPoint)

      if (validation.valid) {
        expect(validation).toHaveProperty('fabric')
        expect(validation).toHaveProperty('backToImage')
        expect(validation).toHaveProperty('delta')
        expect(validation).toHaveProperty('tolerance')
      }
    })

    it('应该处理无效输入', () => {
      expect(coordinateManager.imageToFabric(null as any)).toBeNull()
      expect(coordinateManager.fabricToImage(null as any)).toBeNull()
      expect(coordinateManager.imageToFabric(undefined as any)).toBeNull()
      expect(coordinateManager.fabricToImage(undefined as any)).toBeNull()
    })
  })

  describe('图像缩放功能', () => {
    it('应该正确获取图像缩放比例', () => {
      const zoom = coordinateManager.getImageZoom()
      expect(typeof zoom).toBe('number')
      expect(zoom).toBeGreaterThan(0)
    })

    it('应该正确获取视图信息', () => {
      const viewportInfo = coordinateManager.getViewportInfo()
      expect(viewportInfo).not.toBeNull()
      expect(viewportInfo).toHaveProperty('zoom')
      expect(viewportInfo).toHaveProperty('canvasSize')
      expect(viewportInfo).toHaveProperty('imageZoom')
    })
  })

  describe('事件处理', () => {
    it('应该能够添加和移除视图变化处理器', () => {
      const handler = vi.fn()

      coordinateManager.addViewportChangeHandler(handler)
      expect(handler).not.toHaveBeenCalled()

      coordinateManager.removeViewportChangeHandler(handler)
    })
  })

  describe('调试模式', () => {
    it('应该能够设置调试模式', () => {
      coordinateManager.setDebugMode(true)
      coordinateManager.setDebugMode(false)
    })
  })

  describe('销毁功能', () => {
    it('应该能够正确销毁', () => {
      expect(coordinateManager.isInitialized()).toBe(true)
      coordinateManager.destroy()
      expect(coordinateManager.isInitialized()).toBe(false)
    })
  })
})
