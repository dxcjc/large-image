/**
 * 手动验证脚本
 * 用于验证坐标转换精度和边界约束功能
 */

// 模拟坐标转换函数
function simulateCoordinateTransform() {
  console.log('=== 坐标转换精度验证 ===')

  // 模拟图像尺寸
  const imageWidth = 2048
  const imageHeight = 1536
  const canvasWidth = 800
  const canvasHeight = 600

  // 模拟坐标转换函数
  function fabricToImage(fabricPoint) {
    return {
      x: (fabricPoint.x / canvasWidth) * imageWidth,
      y: (fabricPoint.y / canvasHeight) * imageHeight,
    }
  }

  function imageToFabric(imagePoint) {
    return {
      x: (imagePoint.x / imageWidth) * canvasWidth,
      y: (imagePoint.y / imageHeight) * canvasHeight,
    }
  }

  // 测试点
  const testPoints = [
    { x: 100, y: 100 },
    { x: 400, y: 300 },
    { x: 700, y: 500 },
    { x: 123.456, y: 789.123 },
  ]

  console.log('测试往返转换精度:')
  testPoints.forEach((originalPoint, index) => {
    const imagePoint = fabricToImage(originalPoint)
    const backToFabric = imageToFabric(imagePoint)

    const errorX = Math.abs(originalPoint.x - backToFabric.x)
    const errorY = Math.abs(originalPoint.y - backToFabric.y)
    const totalError = Math.sqrt(errorX * errorX + errorY * errorY)

    console.log(`测试点 ${index + 1}:`)
    console.log(`  原始: (${originalPoint.x}, ${originalPoint.y})`)
    console.log(`  图像: (${imagePoint.x.toFixed(3)}, ${imagePoint.y.toFixed(3)})`)
    console.log(`  返回: (${backToFabric.x.toFixed(3)}, ${backToFabric.y.toFixed(3)})`)
    console.log(
      `  误差: X=${errorX.toFixed(6)}, Y=${errorY.toFixed(6)}, 总=${totalError.toFixed(6)}`
    )
    console.log(
      `  精度: ${totalError < 0.01 ? '✓ 高精度' : totalError < 1 ? '⚠ 可接受' : '✗ 精度不足'}`
    )
    console.log('')
  })
}

// 模拟边界约束函数
function simulateBoundaryConstraint() {
  console.log('=== 边界约束功能验证 ===')

  const imageWidth = 2048
  const imageHeight = 1536
  const markerRadius = 10

  function constrainToBounds(coords, radius) {
    return {
      x: Math.max(radius, Math.min(imageWidth - radius, coords.x)),
      y: Math.max(radius, Math.min(imageHeight - radius, coords.y)),
    }
  }

  const testCases = [
    { input: { x: -10, y: 100 }, reason: '左边界外' },
    { input: { x: 2060, y: 100 }, reason: '右边界外' },
    { input: { x: 100, y: -10 }, reason: '上边界外' },
    { input: { x: 100, y: 1550 }, reason: '下边界外' },
    { input: { x: 512, y: 384 }, reason: '边界内' },
    { input: { x: 15, y: 15 }, reason: '边界内（接近边缘）' },
    { input: { x: 0, y: 0 }, reason: '左上角' },
    { input: { x: imageWidth, y: imageHeight }, reason: '右下角' },
  ]

  console.log('测试边界约束:')
  testCases.forEach((testCase, index) => {
    const constrained = constrainToBounds(testCase.input, markerRadius)
    const wasConstrained = constrained.x !== testCase.input.x || constrained.y !== testCase.input.y

    console.log(`测试 ${index + 1} (${testCase.reason}):`)
    console.log(`  输入: (${testCase.input.x}, ${testCase.input.y})`)
    console.log(`  输出: (${constrained.x}, ${constrained.y})`)
    console.log(`  约束: ${wasConstrained ? '✓ 已约束' : '○ 无需约束'}`)

    // 验证约束后的坐标是否在有效范围内
    const inBounds =
      constrained.x >= markerRadius &&
      constrained.x <= imageWidth - markerRadius &&
      constrained.y >= markerRadius &&
      constrained.y <= imageHeight - markerRadius

    console.log(`  有效: ${inBounds ? '✓ 在边界内' : '✗ 超出边界'}`)
    console.log('')
  })
}

// 模拟性能测试
function simulatePerformanceTest() {
  console.log('=== 性能测试 ===')

  const imageWidth = 2048
  const imageHeight = 1536
  const canvasWidth = 800
  const canvasHeight = 600

  function fabricToImage(fabricPoint) {
    return {
      x: (fabricPoint.x / canvasWidth) * imageWidth,
      y: (fabricPoint.y / canvasHeight) * imageHeight,
    }
  }

  function imageToFabric(imagePoint) {
    return {
      x: (imagePoint.x / imageWidth) * canvasWidth,
      y: (imagePoint.y / imageHeight) * canvasHeight,
    }
  }

  const iterations = 10000
  console.log(`执行 ${iterations} 次坐标转换...`)

  const startTime = performance.now()
  let maxError = 0

  for (let i = 0; i < iterations; i++) {
    const point = {
      x: Math.random() * canvasWidth,
      y: Math.random() * canvasHeight,
    }

    const imagePoint = fabricToImage(point)
    const backToFabric = imageToFabric(imagePoint)

    const error = Math.sqrt(
      Math.pow(point.x - backToFabric.x, 2) + Math.pow(point.y - backToFabric.y, 2)
    )

    maxError = Math.max(maxError, error)
  }

  const endTime = performance.now()
  const duration = endTime - startTime
  const operationsPerSecond = (iterations * 2) / (duration / 1000)

  console.log(`性能结果:`)
  console.log(`  总时间: ${duration.toFixed(2)} ms`)
  console.log(`  每秒操作数: ${operationsPerSecond.toFixed(0)}`)
  console.log(`  最大误差: ${maxError.toFixed(6)}`)
  console.log(
    `  性能评级: ${operationsPerSecond > 10000 ? '✓ 优秀' : operationsPerSecond > 5000 ? '○ 良好' : '⚠ 需优化'}`
  )
  console.log('')
}

// 模拟缩放级别测试
function simulateZoomLevelTest() {
  console.log('=== 缩放级别测试 ===')

  const zoomLevels = [0.25, 0.5, 1.0, 2.0, 4.0, 8.0]
  const testPoint = { x: 400, y: 300 }

  console.log('测试不同缩放级别下的转换精度:')

  zoomLevels.forEach((zoom) => {
    // 模拟缩放影响的坐标转换
    const scaledImageWidth = 2048 * zoom
    const scaledImageHeight = 1536 * zoom
    const canvasWidth = 800
    const canvasHeight = 600

    function fabricToImageWithZoom(fabricPoint) {
      return {
        x: (fabricPoint.x / canvasWidth) * scaledImageWidth,
        y: (fabricPoint.y / canvasHeight) * scaledImageHeight,
      }
    }

    function imageToFabricWithZoom(imagePoint) {
      return {
        x: (imagePoint.x / scaledImageWidth) * canvasWidth,
        y: (imagePoint.y / scaledImageHeight) * canvasHeight,
      }
    }

    const imagePoint = fabricToImageWithZoom(testPoint)
    const backToFabric = imageToFabricWithZoom(imagePoint)

    const errorX = Math.abs(testPoint.x - backToFabric.x)
    const errorY = Math.abs(testPoint.y - backToFabric.y)
    const totalError = Math.sqrt(errorX * errorX + errorY * errorY)

    console.log(`缩放 ${zoom}x:`)
    console.log(`  误差: ${totalError.toFixed(6)}`)
    console.log(
      `  精度: ${totalError < 0.1 ? '✓ 高精度' : totalError < 1 ? '○ 可接受' : '⚠ 精度下降'}`
    )
  })
  console.log('')
}

// 执行所有测试
function runAllTests() {
  console.log('开始手动验证测试...')
  console.log('='.repeat(50))

  try {
    simulateCoordinateTransform()
    simulateBoundaryConstraint()
    simulatePerformanceTest()
    simulateZoomLevelTest()

    console.log('='.repeat(50))
    console.log('✓ 所有验证测试完成')
    console.log('')
    console.log('总结:')
    console.log('1. 坐标转换精度: 验证往返转换的数值精度')
    console.log('2. 边界约束功能: 验证标记是否正确约束在图像边界内')
    console.log('3. 性能表现: 验证大量转换操作的执行效率')
    console.log('4. 缩放兼容性: 验证不同缩放级别下的精度保持')
    console.log('')
    console.log('建议后续步骤:')
    console.log('- 如果发现精度问题，检查坐标转换算法')
    console.log('- 如果发现边界约束失效，检查约束逻辑和事件处理时机')
    console.log('- 如果发现性能问题，考虑优化转换算法或缓存机制')
  } catch (error) {
    console.error('测试执行出错:', error)
  }
}

// 如果在Node.js环境中运行
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    runAllTests,
    simulateCoordinateTransform,
    simulateBoundaryConstraint,
    simulatePerformanceTest,
    simulateZoomLevelTest,
  }
}

// 如果在浏览器环境中运行
if (typeof window !== 'undefined') {
  window.manualVerification = {
    runAllTests,
    simulateCoordinateTransform,
    simulateBoundaryConstraint,
    simulatePerformanceTest,
    simulateZoomLevelTest,
  }
}

// 自动执行测试
runAllTests()
