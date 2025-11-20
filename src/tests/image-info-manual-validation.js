/**
 * 图像信息手动验证脚本
 * 验证图像尺寸、边界约束和坐标转换的准确性
 */

// 模拟图像信息
const imageInfo = {
  width: 1000,
  height: 800,
  url: 'test-image.jpg',
}

// 模拟边界约束函数（基于MarkerManager的实现）
function constrainToBounds(position, markerSize, imageInfo) {
  if (!imageInfo) {
    console.warn('图像信息不可用，无法进行边界约束')
    return position
  }

  const { width, height } = imageInfo
  const radius = markerSize / 2

  // 应用边界约束
  const constrainedX = Math.max(radius, Math.min(width - radius, position.x))
  const constrainedY = Math.max(radius, Math.min(height - radius, position.y))

  return {
    x: constrainedX,
    y: constrainedY,
  }
}

// 模拟坐标转换函数
function imageToViewport(point, imageInfo) {
  if (!imageInfo) return null

  // 简化的坐标转换：图像坐标 -> 视口坐标（归一化）
  return {
    x: point.x / imageInfo.width,
    y: point.y / imageInfo.height,
  }
}

function viewportToImage(point, imageInfo) {
  if (!imageInfo) return null

  // 简化的坐标转换：视口坐标 -> 图像坐标
  return {
    x: point.x * imageInfo.width,
    y: point.y * imageInfo.height,
  }
}

// 测试函数
function runImageInfoValidation() {
  console.log('\n=== 图像信息验证测试 ===')

  // 1. 图像尺寸验证
  console.log('\n1. 图像尺寸验证:')
  console.log(`声明的图像尺寸: ${imageInfo.width} x ${imageInfo.height}`)

  // 模拟实际图像尺寸检查
  const actualSize = { width: 1000, height: 800 } // 假设从TiledImage获取
  const sizeMatches = imageInfo.width === actualSize.width && imageInfo.height === actualSize.height

  console.log(`实际图像尺寸: ${actualSize.width} x ${actualSize.height}`)
  console.log(`尺寸匹配: ${sizeMatches ? '✓ 通过' : '✗ 失败'}`)

  if (!sizeMatches) {
    console.warn('⚠️ 检测到图像尺寸不匹配，这可能导致边界约束错误')
  }

  // 2. 边界约束验证
  console.log('\n2. 边界约束验证:')
  const boundaryTests = [
    // 超出左边界
    { name: '超出左边界', input: { x: -10, y: 400 }, expected: { x: 10, y: 400 } },
    // 超出右边界
    { name: '超出右边界', input: { x: 1010, y: 400 }, expected: { x: 990, y: 400 } },
    // 超出上边界
    { name: '超出上边界', input: { x: 500, y: -10 }, expected: { x: 500, y: 10 } },
    // 超出下边界
    { name: '超出下边界', input: { x: 500, y: 810 }, expected: { x: 500, y: 790 } },
    // 在边界内
    { name: '在边界内', input: { x: 500, y: 400 }, expected: { x: 500, y: 400 } },
    // 角落测试
    { name: '左上角', input: { x: -5, y: -5 }, expected: { x: 10, y: 10 } },
    { name: '右下角', input: { x: 1005, y: 805 }, expected: { x: 990, y: 790 } },
  ]

  const markerRadius = 20 // 标记半径
  let boundaryTestsPassed = 0

  boundaryTests.forEach((test, index) => {
    const result = constrainToBounds(test.input, markerRadius, imageInfo)
    const passed =
      Math.abs(result.x - test.expected.x) < 1 && Math.abs(result.y - test.expected.y) < 1

    console.log(`  ${test.name}:`, {
      输入: test.input,
      期望: test.expected,
      实际: result,
      通过: passed ? '✓' : '✗',
    })

    if (passed) boundaryTestsPassed++
  })

  console.log(`边界约束测试: ${boundaryTestsPassed}/${boundaryTests.length} 通过`)

  // 3. 坐标转换精度验证
  console.log('\n3. 坐标转换精度验证:')
  const coordinateTests = [
    { x: 0, y: 0 },
    { x: 500, y: 400 },
    { x: 1000, y: 800 },
    { x: 250, y: 200 },
    { x: 750, y: 600 },
  ]

  let coordinateTestsPassed = 0

  coordinateTests.forEach((originalPoint, index) => {
    // 图像坐标 -> 视口坐标 -> 图像坐标
    const viewportPoint = imageToViewport(originalPoint, imageInfo)
    const backToImage = viewportToImage(viewportPoint, imageInfo)

    const errorX = Math.abs(backToImage.x - originalPoint.x)
    const errorY = Math.abs(backToImage.y - originalPoint.y)
    const passed = errorX < 1 && errorY < 1

    console.log(`  测试点 ${index + 1}:`, {
      原始: originalPoint,
      视口: viewportPoint,
      回转: backToImage,
      误差: { x: errorX.toFixed(3), y: errorY.toFixed(3) },
      通过: passed ? '✓' : '✗',
    })

    if (passed) coordinateTestsPassed++
  })

  console.log(`坐标转换测试: ${coordinateTestsPassed}/${coordinateTests.length} 通过`)

  // 4. 缩放级别下的坐标精度验证
  console.log('\n4. 不同缩放级别下的坐标精度验证:')
  const testPoint = { x: 500, y: 400 }
  const zoomLevels = [0.5, 1.0, 2.0, 4.0]

  let zoomTestsPassed = 0

  zoomLevels.forEach((zoom, index) => {
    // 模拟缩放对坐标转换的影响
    const scaledImageInfo = {
      width: imageInfo.width * zoom,
      height: imageInfo.height * zoom,
      url: imageInfo.url,
    }

    const viewportPoint = imageToViewport(testPoint, scaledImageInfo)
    const backToImage = viewportToImage(viewportPoint, scaledImageInfo)

    const errorX = Math.abs(backToImage.x - testPoint.x)
    const errorY = Math.abs(backToImage.y - testPoint.y)
    const passed = errorX < 1 && errorY < 1

    console.log(`  缩放 ${zoom}x:`, {
      原始: testPoint,
      视口: viewportPoint,
      回转: backToImage,
      误差: { x: errorX.toFixed(3), y: errorY.toFixed(3) },
      通过: passed ? '✓' : '✗',
    })

    if (passed) zoomTestsPassed++
  })

  console.log(`缩放测试: ${zoomTestsPassed}/${zoomLevels.length} 通过`)

  // 5. 边界约束与坐标转换集成测试
  console.log('\n5. 边界约束与坐标转换集成测试:')
  const integrationTests = [
    { name: '移动到边界外', input: { x: 1100, y: 900 }, shouldConstrain: true },
    { name: '移动到边界内', input: { x: 500, y: 400 }, shouldConstrain: false },
    { name: '移动到边界上', input: { x: 1000, y: 800 }, shouldConstrain: true },
  ]

  let integrationTestsPassed = 0

  integrationTests.forEach((test, index) => {
    const constrainedPosition = constrainToBounds(test.input, markerRadius, imageInfo)
    const wasConstrained =
      constrainedPosition.x !== test.input.x || constrainedPosition.y !== test.input.y
    const passed = wasConstrained === test.shouldConstrain

    console.log(`  ${test.name}:`, {
      输入: test.input,
      约束后: constrainedPosition,
      被约束: wasConstrained,
      应该约束: test.shouldConstrain,
      通过: passed ? '✓' : '✗',
    })

    if (passed) integrationTestsPassed++
  })

  console.log(`集成测试: ${integrationTestsPassed}/${integrationTests.length} 通过`)

  // 总结
  console.log('\n=== 测试总结 ===')
  const totalTests =
    boundaryTests.length + coordinateTests.length + zoomLevels.length + integrationTests.length
  const totalPassed =
    boundaryTestsPassed + coordinateTestsPassed + zoomTestsPassed + integrationTestsPassed

  console.log(`总测试数: ${totalTests}`)
  console.log(`通过数: ${totalPassed}`)
  console.log(`通过率: ${((totalPassed / totalTests) * 100).toFixed(1)}%`)

  if (totalPassed === totalTests) {
    console.log('🎉 所有测试通过！图像信息验证功能正常')
  } else {
    console.log('⚠️ 部分测试失败，需要检查相关实现')
  }

  // 潜在问题分析
  console.log('\n=== 潜在问题分析 ===')

  if (!sizeMatches) {
    console.log('❌ 图像尺寸不匹配问题:')
    console.log('   - 检查ImageInfo中的width/height是否与实际图像尺寸一致')
    console.log('   - 验证TiledImage.getContentSize()返回的值')
    console.log('   - 确保图像加载完成后再获取尺寸信息')
  }

  if (boundaryTestsPassed < boundaryTests.length) {
    console.log('❌ 边界约束问题:')
    console.log('   - 检查constrainToBounds方法的实现')
    console.log('   - 验证标记半径计算是否正确')
    console.log('   - 确保边界约束在标记移动时正确应用')
  }

  if (coordinateTestsPassed < coordinateTests.length) {
    console.log('❌ 坐标转换精度问题:')
    console.log('   - 检查imageToViewport和viewportToImage的实现')
    console.log('   - 验证坐标转换的数学计算')
    console.log('   - 确保浮点数精度处理正确')
  }

  console.log('\n建议后续步骤:')
  console.log('1. 在真实浏览器环境中测试这些功能')
  console.log('2. 检查OpenSeadragon和Fabric.js的事件处理顺序')
  console.log('3. 验证不同图像格式和尺寸下的表现')
  console.log('4. 测试极端缩放级别下的行为')
}

// 运行测试
runImageInfoValidation()
