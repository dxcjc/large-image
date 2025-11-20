/**
 * 标记边界约束功能测试
 * 用于验证边界约束逻辑是否正常工作
 */

import type { Point, ImageInfo } from '@/types'

/**
 * 边界约束测试类
 */
export class MarkerBoundsTest {
  /**
   * 测试边界约束逻辑
   * @param imageInfo 图像信息
   * @param position 标记位置
   * @param markerSize 标记大小
   * @returns 约束后的位置
   */
  static testConstrainToBounds(imageInfo: ImageInfo, position: Point, markerSize: number): Point {
    if (!imageInfo) {
      console.warn('[测试] 缺少图像信息，无法进行边界约束')
      return position
    }

    // 获取图像尺寸
    const imageWidth = imageInfo.image_w || imageInfo.width || 0
    const imageHeight = imageInfo.image_h || imageInfo.height || 0
    
    if (imageWidth <= 0 || imageHeight <= 0) {
      console.warn('[测试] 图像尺寸无效，跳过边界约束')
      return position
    }

    // 计算标记的实际半径（在图像坐标系中）
    const markerRadius = markerSize / 2
    
    // 计算标记边界不能超出的范围（基于标记边界而非中心点）
    const minX = markerRadius  // 左边界：标记左边不能超出图像左边
    const maxX = imageWidth - markerRadius  // 右边界：标记右边不能超出图像右边
    const minY = markerRadius  // 上边界：标记上边不能超出图像上边
    const maxY = imageHeight - markerRadius  // 下边界：标记下边不能超出图像下边
    
    // 约束标记中心点位置，确保标记边界不超出图像
    const constrainedPoint = {
      x: Math.max(minX, Math.min(maxX, position.x)),
      y: Math.max(minY, Math.min(maxY, position.y))
    }
    
    // 输出测试结果
    console.log('%c[边界约束测试]', 'background: #4CAF50; color: white; font-weight: bold;', {
      imageSize: { width: imageWidth, height: imageHeight },
      markerSize,
      markerRadius,
      boundaries: { minX, maxX, minY, maxY },
      original: position,
      constrained: constrainedPoint,
      isConstrained: (Math.abs(constrainedPoint.x - position.x) > 0.1 || Math.abs(constrainedPoint.y - position.y) > 0.1)
    })
    
    return constrainedPoint
  }

  /**
   * 运行边界约束测试用例
   * @param imageInfo 图像信息
   */
  static runTestCases(imageInfo: ImageInfo): void {
    console.log('%c[开始边界约束测试]', 'background: #2196F3; color: white; font-weight: bold;')
    
    const markerSize = 40
    const testCases = [
      // 正常位置（应该不被约束）
      { x: 100, y: 100, description: '正常位置' },
      // 超出左边界
      { x: -10, y: 100, description: '超出左边界' },
      // 超出右边界
      { x: (imageInfo.image_w || imageInfo.width || 1000) + 10, y: 100, description: '超出右边界' },
      // 超出上边界
      { x: 100, y: -10, description: '超出上边界' },
      // 超出下边界
      { x: 100, y: (imageInfo.image_h || imageInfo.height || 1000) + 10, description: '超出下边界' },
      // 边界临界位置
      { x: markerSize / 2, y: markerSize / 2, description: '左上角临界位置' },
      { 
        x: (imageInfo.image_w || imageInfo.width || 1000) - markerSize / 2, 
        y: (imageInfo.image_h || imageInfo.height || 1000) - markerSize / 2, 
        description: '右下角临界位置' 
      }
    ]

    testCases.forEach((testCase, index) => {
      console.log(`\n测试用例 ${index + 1}: ${testCase.description}`)
      this.testConstrainToBounds(imageInfo, testCase, markerSize)
    })

    console.log('%c[边界约束测试完成]', 'background: #4CAF50; color: white; font-weight: bold;')
  }

  /**
   * 验证图像信息是否有效
   * @param imageInfo 图像信息
   * @returns 是否有效
   */
  static validateImageInfo(imageInfo: ImageInfo | null): boolean {
    if (!imageInfo) {
      console.error('[验证] 图像信息为空')
      return false
    }

    const width = imageInfo.image_w || imageInfo.width
    const height = imageInfo.image_h || imageInfo.height

    if (!width || !height || width <= 0 || height <= 0) {
      console.error('[验证] 图像尺寸无效', { width, height, imageInfo })
      return false
    }

    console.log('%c[验证] 图像信息有效', 'background: #4CAF50; color: white;', {
      width,
      height,
      tileSize: imageInfo.tile_size
    })

    return true
  }
}

/**
 * 在浏览器控制台中暴露测试函数
 */
if (typeof window !== 'undefined') {
  (window as any).MarkerBoundsTest = MarkerBoundsTest
}