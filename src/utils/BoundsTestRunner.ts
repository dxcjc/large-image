/**
 * 边界约束功能测试运行器
 * 用于在浏览器控制台中测试标记边界约束功能
 */

export class BoundsTestRunner {
  private static instance: BoundsTestRunner | null = null

  /**
   * 获取单例实例
   */
  static getInstance(): BoundsTestRunner {
    if (!BoundsTestRunner.instance) {
      BoundsTestRunner.instance = new BoundsTestRunner()
    }
    return BoundsTestRunner.instance
  }

  /**
   * 运行所有边界约束测试
   */
  runAllTests(): void {
    console.log('%c=== 边界约束功能测试开始 ===', 'background: #2196f3; color: white; font-weight: bold; padding: 5px;')
    
    // 检查是否有MarkerManager实例
    const markerManager = (window as any).markerManager
    if (!markerManager) {
      console.error('❌ 未找到MarkerManager实例，请确保已加载图像')
      return
    }

    // 检查图像信息
    if (!markerManager.imageInfo) {
      console.error('❌ 未找到图像信息，边界约束功能无法测试')
      return
    }

    const imageInfo = markerManager.imageInfo
    const width = imageInfo.image_w || imageInfo.width
    const height = imageInfo.image_h || imageInfo.height

    console.log('📊 图像信息:', { width, height })

    // 测试用例
    const testCases = [
      // 正常范围内的点
      { name: '中心点', x: width / 2, y: height / 2, expected: 'no_constraint' },
      { name: '左上角附近', x: 50, y: 50, expected: 'no_constraint' },
      
      // 边界外的点
      { name: '左边界外', x: -50, y: height / 2, expected: 'constrained' },
      { name: '右边界外', x: width + 50, y: height / 2, expected: 'constrained' },
      { name: '上边界外', x: width / 2, y: -50, expected: 'constrained' },
      { name: '下边界外', x: width / 2, y: height + 50, expected: 'constrained' },
      
      // 角落外的点
      { name: '左上角外', x: -50, y: -50, expected: 'constrained' },
      { name: '右下角外', x: width + 50, y: height + 50, expected: 'constrained' }
    ]

    let passedTests = 0
    let totalTests = testCases.length

    testCases.forEach((testCase, index) => {
      console.log(`\n🧪 测试 ${index + 1}/${totalTests}: ${testCase.name}`)
      
      const input = { x: testCase.x, y: testCase.y }
      const result = markerManager.constrainToBounds(input, 40) // 使用40像素的标记大小
      
      const isConstrained = Math.abs(input.x - result.x) > 0.1 || Math.abs(input.y - result.y) > 0.1
      const actualResult = isConstrained ? 'constrained' : 'no_constraint'
      
      const passed = actualResult === testCase.expected
      if (passed) {
        passedTests++
        console.log('✅ 通过', { input, result, expected: testCase.expected, actual: actualResult })
      } else {
        console.log('❌ 失败', { input, result, expected: testCase.expected, actual: actualResult })
      }
    })

    // 测试结果汇总
    console.log(`\n%c=== 测试结果汇总 ===`, 'background: #4caf50; color: white; font-weight: bold; padding: 5px;')
    console.log(`通过: ${passedTests}/${totalTests} (${Math.round(passedTests / totalTests * 100)}%)`)
    
    if (passedTests === totalTests) {
      console.log('%c🎉 所有测试通过！边界约束功能正常工作', 'background: #4caf50; color: white; font-weight: bold; padding: 5px;')
    } else {
      console.log('%c⚠️ 部分测试失败，请检查边界约束逻辑', 'background: #ff9800; color: white; font-weight: bold; padding: 5px;')
    }
  }

  /**
   * 测试特定坐标点的边界约束
   */
  testPoint(x: number, y: number, size: number = 40): void {
    const markerManager = (window as any).markerManager
    if (!markerManager) {
      console.error('❌ 未找到MarkerManager实例')
      return
    }

    const input = { x, y }
    const result = markerManager.constrainToBounds(input, size)
    
    console.log('🎯 单点测试结果:', {
      input,
      result,
      size,
      isConstrained: Math.abs(input.x - result.x) > 0.1 || Math.abs(input.y - result.y) > 0.1
    })
  }

  /**
   * 创建测试标记来验证实际拖拽行为
   */
  createTestMarkers(): void {
    const markerManager = (window as any).markerManager
    if (!markerManager) {
      console.error('❌ 未找到MarkerManager实例')
      return
    }

    if (!markerManager.imageInfo) {
      console.error('❌ 未找到图像信息')
      return
    }

    const imageInfo = markerManager.imageInfo
    const width = imageInfo.image_w || imageInfo.width
    const height = imageInfo.image_h || imageInfo.height

    // 创建几个测试标记
    const testMarkers = [
      { x: width / 4, y: height / 4, label: '测试标记1' },
      { x: width * 3 / 4, y: height / 4, label: '测试标记2' },
      { x: width / 2, y: height * 3 / 4, label: '测试标记3' }
    ]

    console.log('🏷️ 创建测试标记...')
    testMarkers.forEach((marker, index) => {
      const markerId = markerManager.createMarker(marker)
      console.log(`创建标记 ${index + 1}: ID=${markerId}, 位置=(${marker.x}, ${marker.y})`)
    })

    console.log('✨ 测试标记创建完成！请尝试拖拽这些标记到图像边界外，观察边界约束效果。')
  }
}

// 在浏览器环境中注册全局测试函数
if (typeof window !== 'undefined') {
  const testRunner = BoundsTestRunner.getInstance()
  
  // 注册全局测试函数
  ;(window as any).runBoundsTests = () => testRunner.runAllTests()
  ;(window as any).testBoundsPoint = (x: number, y: number, size?: number) => testRunner.testPoint(x, y, size)
  ;(window as any).createTestMarkers = () => testRunner.createTestMarkers()
  
  console.log('%c[BoundsTestRunner] 边界约束测试工具已加载', 'background: #673ab7; color: white; font-weight: bold;')
  console.log('可用命令:')
  console.log('  runBoundsTests() - 运行所有边界约束测试')
  console.log('  testBoundsPoint(x, y, size?) - 测试特定点的边界约束')
  console.log('  createTestMarkers() - 创建测试标记')
}