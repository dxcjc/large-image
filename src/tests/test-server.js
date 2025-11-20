import http from 'http'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

// 获取当前文件的目录路径（ES模块中的__dirname替代）
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// 简单的HTTP服务器用于运行浏览器测试
const server = http.createServer((req, res) => {
  let filePath = '.'

  if (req.url === '/' || req.url === '/test') {
    filePath = path.join(__dirname, 'browser-test.html')
  } else {
    // 处理其他静态文件请求
    filePath = path.join(__dirname, req.url)
  }

  // 获取文件扩展名
  const extname = String(path.extname(filePath)).toLowerCase()

  // 设置MIME类型
  const mimeTypes = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.wav': 'audio/wav',
    '.mp4': 'video/mp4',
    '.woff': 'application/font-woff',
    '.ttf': 'application/font-ttf',
    '.eot': 'application/vnd.ms-fontobject',
    '.otf': 'application/font-otf',
    '.wasm': 'application/wasm',
  }

  const contentType = mimeTypes[extname] || 'application/octet-stream'

  // 读取文件
  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === 'ENOENT') {
        // 文件未找到
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <meta charset="UTF-8">
                        <title>404 - 页面未找到</title>
                        <style>
                            body { font-family: Arial, sans-serif; text-align: center; padding: 50px; }
                            h1 { color: #e74c3c; }
                            a { color: #3498db; text-decoration: none; }
                            a:hover { text-decoration: underline; }
                        </style>
                    </head>
                    <body>
                        <h1>404 - 页面未找到</h1>
                        <p>请求的文件不存在: ${req.url}</p>
                        <p><a href="/">返回测试页面</a></p>
                    </body>
                    </html>
                `)
      } else {
        // 服务器错误
        res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <meta charset="UTF-8">
                        <title>500 - 服务器错误</title>
                        <style>
                            body { font-family: Arial, sans-serif; text-align: center; padding: 50px; }
                            h1 { color: #e74c3c; }
                            .error { background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px; }
                        </style>
                    </head>
                    <body>
                        <h1>500 - 服务器错误</h1>
                        <div class="error">
                            <p>服务器内部错误: ${error.code}</p>
                            <p>错误信息: ${error.message}</p>
                        </div>
                        <p><a href="/">返回测试页面</a></p>
                    </body>
                    </html>
                `)
      }
    } else {
      // 成功读取文件
      res.writeHead(200, {
        'Content-Type': `${contentType}; charset=utf-8`,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
      })
      res.end(content, 'utf-8')
    }
  })
})

// 启动服务器
const PORT = process.env.PORT || 3000
const HOST = 'localhost'

server.listen(PORT, HOST, () => {
  console.log(`\n🚀 边界约束测试服务器已启动!`)
  console.log(`📍 访问地址: http://${HOST}:${PORT}`)
  console.log(`🔗 测试页面: http://${HOST}:${PORT}/test`)
  console.log(`\n📋 测试功能:`)
  console.log(`   • 坐标转换精度验证`)
  console.log(`   • 边界约束功能测试`)
  console.log(`   • 性能基准测试`)
  console.log(`   • 缩放级别兼容性`)
  console.log(`   • 交互式坐标测试`)
  console.log(`\n💡 使用说明:`)
  console.log(`   1. 在浏览器中打开上述地址`)
  console.log(`   2. 点击各个测试按钮验证功能`)
  console.log(`   3. 在交互式画布上点击测试实时坐标转换`)
  console.log(`   4. 查看测试结果和建议`)
  console.log(`\n⏹️  按 Ctrl+C 停止服务器`)
})

// 优雅关闭
process.on('SIGINT', () => {
  console.log('\n\n🛑 正在关闭测试服务器...')
  server.close(() => {
    console.log('✅ 服务器已关闭')
    process.exit(0)
  })
})

// 错误处理
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`❌ 端口 ${PORT} 已被占用，请尝试其他端口:`)
    console.error(`   PORT=3001 node test-server.js`)
  } else {
    console.error('❌ 服务器错误:', err.message)
  }
  process.exit(1)
})
