/**
 * 控制面板功能修复工具
 * 用于诊断和修复标记控制面板按钮点击响应问题
 */

import { fabric } from 'fabric'
import type { MarkerManager } from './MarkerManager'

export class ControlPanelFixer {
  private static instance: ControlPanelFixer | null = null
  private markerManager: MarkerManager | null = null
  private fabricCanvas: fabric.Canvas | null = null
  private debugMode = true

  private constructor() {
    console.log(
      '%c[ControlPanelFixer] 控制面板修复工具已初始化',
      'background: #ff9800; color: white;'
    )
  }

  /**
   * 获取单例实例
   */
  static getInstance(): ControlPanelFixer {
    if (!ControlPanelFixer.instance) {
      ControlPanelFixer.instance = new ControlPanelFixer()
    }
    return ControlPanelFixer.instance
  }

  /**
   * 初始化修复工具
   */
  initialize(markerManager: MarkerManager, fabricCanvas: fabric.Canvas): void {
    this.markerManager = markerManager
    this.fabricCanvas = fabricCanvas

    this.log('修复工具已连接到标记管理器和画布')

    // 暴露到全局，方便调试
    ;(window as unknown as Record<string, unknown>).controlPanelFixer = this
  }

  /**
   * 诊断控制面板功能
   */
  diagnoseControlPanel(): void {
    this.log('开始诊断控制面板功能...')

    if (!this.markerManager || !this.fabricCanvas) {
      this.log('错误：标记管理器或画布未初始化', 'error')
      return
    }

    // 1. 检查现有标记的控制面板设置
    this.checkExistingControlPanels()

    // 2. 检查事件绑定
    this.checkControlPanelEvents()

    // 3. 测试控制面板功能
    this.testControlPanelFunctionality()

    this.log('控制面板诊断完成')
  }

  /**
   * 检查现有标记的控制面板设置
   */
  private checkExistingControlPanels(): void {
    this.log('检查现有标记的控制面板设置...')

    if (!this.fabricCanvas) return

    const objects = this.fabricCanvas.getObjects()
    let markerCount = 0
    let controlPanelCount = 0

    objects.forEach((obj, index) => {
      const markerId = (obj as unknown as { markerId?: string }).markerId
      if (markerId) {
        markerCount++

        const controlsConfig = {
          markerId,
          hasControls: obj.hasControls,
          hasBorders: obj.hasBorders,
          selectable: obj.selectable,
          evented: obj.evented,
          controlsCount: Object.keys(obj.controls || {}).length,
          hasControlPanel: !!(obj.controls as unknown as { controlPanel?: unknown })?.controlPanel,
        }

        this.log(`标记 ${markerId} 控制面板配置:`, 'info', controlsConfig)

        if ((obj.controls as any)?.controlPanel) {
          controlPanelCount++

          // 检查控制面板的具体配置
          const controlPanel = (obj.controls as unknown as { controlPanel: unknown }).controlPanel as {
            actionName?: string;
            cursorStyle?: string;
            render?: unknown;
            actionHandler?: unknown;
            mouseUpHandler?: unknown;
            sizeX?: number;
            sizeY?: number;
            offsetY?: number;
          }
          const panelConfig = {
            actionName: controlPanel.actionName,
            cursorStyle: controlPanel.cursorStyle,
            hasRender: typeof controlPanel.render === 'function',
            hasActionHandler: typeof controlPanel.actionHandler === 'function',
            hasMouseUpHandler: typeof controlPanel.mouseUpHandler === 'function',
            sizeX: controlPanel.sizeX,
            sizeY: controlPanel.sizeY,
            offsetY: controlPanel.offsetY,
          }

          this.log(`标记 ${markerId} 控制面板详细配置:`, 'info', panelConfig)
        } else {
          this.log(`标记 ${markerId} 缺少控制面板`, 'warn')
        }
      }
    })

    this.log(`检查完成：共 ${markerCount} 个标记，其中 ${controlPanelCount} 个有控制面板`)
  }

  /**
   * 检查控制面板事件绑定
   */
  private checkControlPanelEvents(): void {
    this.log('检查控制面板事件绑定...')

    if (!this.fabricCanvas) return

    const events = [
      'mouse:down',
      'mouse:up',
      'mouse:move',
      'selection:created',
      'selection:updated',
      'selection:cleared',
    ]

    events.forEach((eventName) => {
      const listeners = (this.fabricCanvas as unknown as { __eventListeners?: Record<string, unknown[]> }).__eventListeners?.[eventName]
      if (listeners && listeners.length > 0) {
        this.log(`事件 ${eventName} 已绑定 ${listeners.length} 个监听器`)
      } else {
        this.log(`警告：事件 ${eventName} 未绑定监听器`, 'warn')
      }
    })
  }

  /**
   * 测试控制面板功能
   */
  private testControlPanelFunctionality(): void {
    this.log('测试控制面板功能...')

    if (!this.markerManager) return

    // 创建测试标记
    const testMarkerId = this.markerManager.createMarker(
      { x: 500, y: 400 },
      {
        type: 'default',
        size: 40,
        color: '#ff9800',
      }
    )

    if (testMarkerId) {
      this.log(`已创建测试标记 ${testMarkerId}`)

      // 等待标记创建完成后测试控制面板
      setTimeout(() => {
        this.testMarkerControlPanel(testMarkerId)

        // 清理测试标记
        setTimeout(() => {
          this.markerManager!.removeMarker(testMarkerId)
          this.log('测试标记已清理')
        }, 3000)
      }, 1000)
    } else {
      this.log('创建测试标记失败', 'error')
    }
  }

  /**
   * 测试特定标记的控制面板
   */
  private testMarkerControlPanel(markerId: string): void {
    this.log(`测试标记 ${markerId} 的控制面板...`)

    if (!this.fabricCanvas) return

    const objects = this.fabricCanvas.getObjects()
    const markerObject = objects.find((obj) => (obj as unknown as { markerId?: string }).markerId === markerId)

    if (!markerObject) {
      this.log(`错误：找不到标记 ${markerId} 对应的Fabric对象`, 'error')
      return
    }

    // 选中标记以显示控制面板
    this.fabricCanvas.setActiveObject(markerObject)
    this.fabricCanvas.requestRenderAll()

    this.log(`已选中标记 ${markerId}，控制面板应该显示`)

    // 检查控制面板是否存在
    const hasControlPanel = !!(markerObject.controls as unknown as { controlPanel?: unknown })?.controlPanel
    if (hasControlPanel) {
      this.log(`标记 ${markerId} 控制面板存在，测试按钮功能...`)

      // 模拟按钮点击测试
      this.simulateControlPanelClicks(markerId)
    } else {
      this.log(`标记 ${markerId} 控制面板不存在`, 'error')
    }
  }

  /**
   * 模拟控制面板按钮点击
   */
  private simulateControlPanelClicks(markerId: string): void {
    this.log(`模拟标记 ${markerId} 控制面板按钮点击...`)

    if (!this.markerManager) return

    const originalMarker = this.markerManager.getMarker(markerId)
    if (!originalMarker) {
      this.log(`错误：标记 ${markerId} 不存在`, 'error')
      return
    }

    const originalPosition = { x: originalMarker.x, y: originalMarker.y }
    const originalRotation = originalMarker.rotation || 0

    this.log(`原始位置: (${originalPosition.x}, ${originalPosition.y}), 角度: ${originalRotation}°`)

    // 测试移动按钮
    const testSequence = [
      { action: 'up', description: '上移测试' },
      { action: 'down', description: '下移测试' },
      { action: 'left', description: '左移测试' },
      { action: 'right', description: '右移测试' },
      { action: 'rotate', description: '旋转测试' },
    ]

    let testIndex = 0
    const runNextTest = () => {
      if (testIndex >= testSequence.length) {
        this.log('控制面板按钮测试完成')
        return
      }

      const test = testSequence[testIndex]
      this.log(`执行${test.description}...`)

      // 模拟按钮点击
      this.simulateButtonClick(markerId, test.action)

      testIndex++
      setTimeout(runNextTest, 500) // 间隔500ms执行下一个测试
    }

    runNextTest()
  }

  /**
   * 模拟特定按钮点击
   */
  private simulateButtonClick(markerId: string, action: string): void {
    if (!this.markerManager) return

    try {
      switch (action) {
        case 'up':
          this.markerManager.moveMarker(markerId, 0, -20)
          this.log(`${action} 按钮测试：向上移动20px`)
          break
        case 'down':
          this.markerManager.moveMarker(markerId, 0, 20)
          this.log(`${action} 按钮测试：向下移动20px`)
          break
        case 'left':
          this.markerManager.moveMarker(markerId, -20, 0)
          this.log(`${action} 按钮测试：向左移动20px`)
          break
        case 'right':
          this.markerManager.moveMarker(markerId, 20, 0)
          this.log(`${action} 按钮测试：向右移动20px`)
          break
        case 'rotate':
          this.markerManager.rotateMarker(markerId, 45)
          this.log(`${action} 按钮测试：旋转45度`)
          break
      }

      // 验证操作结果
      const updatedMarker = this.markerManager.getMarker(markerId)
      if (updatedMarker) {
        this.log(
          `操作后位置: (${updatedMarker.x}, ${updatedMarker.y}), 角度: ${updatedMarker.rotation || 0}°`
        )
      }
    } catch (error) {
      this.log(`${action} 按钮测试失败:`, 'error', error)
    }
  }

  /**
   * 修复控制面板功能
   */
  fixControlPanels(): void {
    this.log('开始修复控制面板功能...')

    if (!this.fabricCanvas) {
      this.log('错误：画布未初始化', 'error')
      return
    }

    let fixedCount = 0
    const objects = this.fabricCanvas.getObjects()

    objects.forEach((obj) => {
      const markerId = (obj as unknown as { markerId?: string }).markerId
      if (markerId) {
        const wasFixed = this.fixObjectControlPanel(obj, markerId)
        if (wasFixed) {
          fixedCount++
        }
      }
    })

    // 重新渲染画布
    this.fabricCanvas.requestRenderAll()

    this.log(`修复完成：共修复 ${fixedCount} 个标记的控制面板`)
  }

  /**
   * 修复单个对象的控制面板
   */
  private fixObjectControlPanel(obj: fabric.Object, markerId: string): boolean {
    let wasFixed = false

    // 检查基本控制设置
    if (obj.hasControls !== true) {
      obj.set('hasControls', true)
      wasFixed = true
    }

    if (obj.hasBorders !== true) {
      obj.set('hasBorders', true)
      wasFixed = true
    }

    if (obj.selectable !== true) {
      obj.set('selectable', true)
      wasFixed = true
    }

    if (obj.evented !== true) {
      obj.set('evented', true)
      wasFixed = true
    }

    // 检查控制面板是否存在
    const hasControlPanel = !!(obj.controls as any)?.controlPanel
    if (!hasControlPanel) {
      this.log(`标记 ${markerId} 缺少控制面板，尝试重新创建...`)

      // 调用MarkerManager的setupCustomControls方法重新创建控制面板
      if (
        this.markerManager &&
        typeof (this.markerManager as unknown as { setupCustomControls?: unknown }).setupCustomControls === 'function'
      ) {
        try {
          ;(this.markerManager as unknown as { setupCustomControls: (obj: fabric.Object, markerId: string) => void }).setupCustomControls(obj, markerId)
          wasFixed = true
          this.log(`已为标记 ${markerId} 重新创建控制面板`)
        } catch (error) {
          this.log(`重新创建控制面板失败:`, 'error', error)
        }
      }
    }

    if (wasFixed) {
      obj.setCoords()
      this.log(`已修复标记 ${markerId} 的控制面板设置`)
    }

    return wasFixed
  }

  /**
   * 强制重建所有控制面板
   */
  forceRebuildAllControlPanels(): void {
    this.log('强制重建所有控制面板...')

    if (!this.fabricCanvas || !this.markerManager) {
      this.log('错误：画布或标记管理器未初始化', 'error')
      return
    }

    let rebuiltCount = 0
    const objects = this.fabricCanvas.getObjects()

    objects.forEach((obj) => {
      const markerId = (obj as any).markerId
      if (markerId) {
        try {
          // 清除现有控制面板
          if ((obj.controls as unknown as { controlPanel?: unknown })?.controlPanel) {
            delete (obj.controls as unknown as { controlPanel?: unknown }).controlPanel
          }

          // 重新创建控制面板
          if (typeof (this.markerManager as unknown as { setupCustomControls?: unknown }).setupCustomControls === 'function') {
            ;(this.markerManager as unknown as { setupCustomControls: (obj: fabric.Object, markerId: string) => void }).setupCustomControls(obj, markerId)
            rebuiltCount++
            this.log(`已重建标记 ${markerId} 的控制面板`)
          }
        } catch (error) {
          this.log(`重建标记 ${markerId} 控制面板失败:`, 'error', error)
        }
      }
    })

    this.fabricCanvas.requestRenderAll()
    this.log(`强制重建完成：共重建 ${rebuiltCount} 个控制面板`)
  }

  /**
   * 获取控制面板状态报告
   */
  getControlPanelReport(): object {
    const report = {
      timestamp: new Date().toISOString(),
      canvasInitialized: !!this.fabricCanvas,
      markerManagerInitialized: !!this.markerManager,
      totalObjects: this.fabricCanvas?.getObjects().length || 0,
      markersWithControlPanel: 0,
      markersWithoutControlPanel: 0,
      controlPanelIssues: [] as string[],
    }

    if (this.fabricCanvas) {
      const objects = this.fabricCanvas.getObjects()
      objects.forEach((obj) => {
        const markerId = (obj as unknown as { markerId?: string }).markerId
        if (markerId) {
          const hasControlPanel = !!(obj.controls as unknown as { controlPanel?: unknown })?.controlPanel
          if (hasControlPanel) {
            report.markersWithControlPanel++

            // 检查控制面板配置是否完整
            const controlPanel = (obj.controls as unknown as { controlPanel: unknown }).controlPanel as {
              render?: unknown;
              actionHandler?: unknown;
            }
            if (!controlPanel.render) {
              report.controlPanelIssues.push(`标记 ${markerId} 控制面板缺少渲染函数`)
            }
            if (!controlPanel.actionHandler) {
              report.controlPanelIssues.push(`标记 ${markerId} 控制面板缺少动作处理函数`)
            }
          } else {
            report.markersWithoutControlPanel++
            report.controlPanelIssues.push(`标记 ${markerId} 缺少控制面板`)
          }
        }
      })
    }

    this.log('控制面板状态报告:', 'info', report)
    return report
  }

  /**
   * 日志输出
   */
  private log(message: string, level: 'info' | 'warn' | 'error' = 'info', data?: unknown): void {
    if (!this.debugMode) return

    const colors = {
      info: 'background: #ff9800; color: white;',
      warn: 'background: #ff5722; color: white;',
      error: 'background: #f44336; color: white;',
    }

    if (data !== undefined) {
      console.log(`%c[ControlPanelFixer] ${message}`, colors[level], data)
    } else {
      console.log(`%c[ControlPanelFixer] ${message}`, colors[level])
    }
  }

  /**
   * 设置调试模式
   */
  setDebugMode(enabled: boolean): void {
    this.debugMode = enabled
    this.log(`调试模式已${enabled ? '启用' : '禁用'}`)
  }

  /**
   * 销毁修复工具
   */
  destroy(): void {
    this.markerManager = null
    this.fabricCanvas = null
    ControlPanelFixer.instance = null

    // 清理全局引用
    if ((window as unknown as Record<string, unknown>).controlPanelFixer) {
      delete (window as unknown as Record<string, unknown>).controlPanelFixer
    }

    this.log('控制面板修复工具已销毁')
  }
}

// 暴露到全局，方便调试
 ;(window as unknown as Record<string, unknown>).ControlPanelFixer = ControlPanelFixer

// 导出单例获取函数
export const getControlPanelFixer = () => ControlPanelFixer.getInstance()