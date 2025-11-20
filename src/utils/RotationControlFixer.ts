/**
 * 旋转控制功能修复工具
 * 用于诊断和修复标记旋转控制相关问题
 */

import { fabric } from 'fabric'
import type { MarkerManager } from './MarkerManager'

export class RotationControlFixer {
  private static instance: RotationControlFixer | null = null
  private markerManager: MarkerManager | null = null
  private fabricCanvas: fabric.Canvas | null = null
  private debugMode = true

  private constructor() {
    console.log('%c[RotationControlFixer] 旋转控制修复工具已初始化', 'background: #9c27b0; color: white;')
  }

  /**
   * 获取单例实例
   */
  static getInstance(): RotationControlFixer {
    if (!RotationControlFixer.instance) {
      RotationControlFixer.instance = new RotationControlFixer()
    }
    return RotationControlFixer.instance
  }

  /**
   * 初始化修复工具
   */
  initialize(markerManager: MarkerManager, fabricCanvas: fabric.Canvas): void {
    this.markerManager = markerManager
    this.fabricCanvas = fabricCanvas
    
    this.log('修复工具已连接到标记管理器和画布')
    
    // 暴露到全局，方便调试
    ;(window as any).rotationFixer = this
  }

  /**
   * 诊断旋转控制功能
   */
  diagnoseRotationControls(): void {
    this.log('开始诊断旋转控制功能...')
    
    if (!this.markerManager || !this.fabricCanvas) {
      this.log('错误：标记管理器或画布未初始化', 'error')
      return
    }

    // 1. 检查Fabric.js版本和配置
    this.checkFabricConfiguration()
    
    // 2. 检查现有标记的旋转控制设置
    this.checkExistingMarkers()
    
    // 3. 检查事件绑定
    this.checkEventBindings()
    
    // 4. 测试旋转功能
    this.testRotationFunctionality()
    
    this.log('旋转控制诊断完成')
  }

  /**
   * 检查Fabric.js配置
   */
  private checkFabricConfiguration(): void {
    this.log('检查Fabric.js配置...')
    
    if (!this.fabricCanvas) return

    const canvasConfig = {
      version: (fabric as any).version || 'unknown',
      selection: this.fabricCanvas.selection,
      interactive: this.fabricCanvas.interactive,
      allowTouchScrolling: this.fabricCanvas.allowTouchScrolling,
      preserveObjectStacking: this.fabricCanvas.preserveObjectStacking
    }
    
    this.log('画布配置:', 'info', canvasConfig)
    
    // 检查是否启用了对象选择
    if (!this.fabricCanvas.selection) {
      this.log('警告：画布选择功能已禁用，这可能影响旋转控制', 'warn')
    }
  }

  /**
   * 检查现有标记的旋转控制设置
   */
  private checkExistingMarkers(): void {
    this.log('检查现有标记的旋转控制设置...')
    
    if (!this.fabricCanvas) return

    const objects = this.fabricCanvas.getObjects()
    let markerCount = 0
    let rotationEnabledCount = 0
    
    objects.forEach((obj, index) => {
      const markerId = (obj as any).markerId
      if (markerId) {
        markerCount++
        
        const rotationConfig = {
          markerId,
          lockRotation: obj.lockRotation,
          hasRotatingPoint: obj.hasRotatingPoint,
          centeredRotation: obj.centeredRotation,
          hasControls: obj.hasControls,
          hasBorders: obj.hasBorders,
          selectable: obj.selectable,
          evented: obj.evented,
          angle: obj.angle
        }
        
        this.log(`标记 ${markerId} 旋转配置:`, 'info', rotationConfig)
        
        if (!obj.lockRotation && obj.hasRotatingPoint) {
          rotationEnabledCount++
        } else {
          this.log(`标记 ${markerId} 旋转功能被禁用`, 'warn')
        }
      }
    })
    
    this.log(`检查完成：共 ${markerCount} 个标记，其中 ${rotationEnabledCount} 个启用了旋转控制`)
  }

  /**
   * 检查事件绑定
   */
  private checkEventBindings(): void {
    this.log('检查事件绑定...')
    
    if (!this.fabricCanvas) return

    const events = [
      'object:rotating',
      'object:rotated',
      'selection:created',
      'selection:updated',
      'selection:cleared'
    ]
    
    events.forEach(eventName => {
      const listeners = (this.fabricCanvas as any).__eventListeners?.[eventName]
      if (listeners && listeners.length > 0) {
        this.log(`事件 ${eventName} 已绑定 ${listeners.length} 个监听器`)
      } else {
        this.log(`警告：事件 ${eventName} 未绑定监听器`, 'warn')
      }
    })
  }

  /**
   * 测试旋转功能
   */
  private testRotationFunctionality(): void {
    this.log('测试旋转功能...')
    
    if (!this.markerManager) return

    // 创建测试标记
    const testMarkerId = this.markerManager.createMarker(
      { x: 400, y: 300 },
      {
        type: 'default',
        size: 30,
        color: '#ff6b6b'
      }
    )
    
    if (testMarkerId) {
      this.log(`已创建测试标记 ${testMarkerId}`)
      
      // 测试程序化旋转
      setTimeout(() => {
        const success = this.markerManager!.rotateMarker(testMarkerId, 45)
        if (success) {
          this.log('程序化旋转测试成功')
        } else {
          this.log('程序化旋转测试失败', 'error')
        }
        
        // 清理测试标记
        setTimeout(() => {
          this.markerManager!.removeMarker(testMarkerId)
          this.log('测试标记已清理')
        }, 2000)
      }, 1000)
    } else {
      this.log('创建测试标记失败', 'error')
    }
  }

  /**
   * 修复旋转控制功能
   */
  fixRotationControls(): void {
    this.log('开始修复旋转控制功能...')
    
    if (!this.fabricCanvas) {
      this.log('错误：画布未初始化', 'error')
      return
    }

    let fixedCount = 0
    const objects = this.fabricCanvas.getObjects()
    
    objects.forEach(obj => {
      const markerId = (obj as any).markerId
      if (markerId) {
        // 确保旋转控制设置正确
        const wasFixed = this.fixObjectRotationSettings(obj)
        if (wasFixed) {
          fixedCount++
        }
      }
    })
    
    // 重新渲染画布
    this.fabricCanvas.requestRenderAll()
    
    this.log(`修复完成：共修复 ${fixedCount} 个标记的旋转控制设置`)
  }

  /**
   * 修复单个对象的旋转设置
   */
  private fixObjectRotationSettings(obj: fabric.Object): boolean {
    let wasFixed = false
    
    // 检查并修复旋转控制设置
    if (obj.lockRotation !== false) {
      obj.set('lockRotation', false)
      wasFixed = true
    }
    
    if (obj.hasRotatingPoint !== true) {
      obj.set('hasRotatingPoint', true)
      wasFixed = true
    }
    
    if (obj.centeredRotation !== true) {
      obj.set('centeredRotation', true)
      wasFixed = true
    }
    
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
    
    if (wasFixed) {
      obj.setCoords()
      const markerId = (obj as any).markerId
      this.log(`已修复标记 ${markerId} 的旋转控制设置`)
    }
    
    return wasFixed
  }

  /**
   * 强制启用所有标记的旋转控制
   */
  forceEnableRotationForAllMarkers(): void {
    this.log('强制启用所有标记的旋转控制...')
    
    if (!this.fabricCanvas) {
      this.log('错误：画布未初始化', 'error')
      return
    }

    let enabledCount = 0
    const objects = this.fabricCanvas.getObjects()
    
    objects.forEach(obj => {
      const markerId = (obj as any).markerId
      if (markerId) {
        // 强制设置旋转控制
        obj.set({
          lockRotation: false,
          hasRotatingPoint: true,
          centeredRotation: true,
          hasControls: true,
          hasBorders: true,
          selectable: true,
          evented: true
        })
        
        obj.setCoords()
        enabledCount++
        
        this.log(`已强制启用标记 ${markerId} 的旋转控制`)
      }
    })
    
    this.fabricCanvas.requestRenderAll()
    this.log(`强制启用完成：共处理 ${enabledCount} 个标记`)
  }

  /**
   * 测试特定标记的旋转功能
   */
  testMarkerRotation(markerId: string): void {
    this.log(`测试标记 ${markerId} 的旋转功能...`)
    
    if (!this.markerManager) {
      this.log('错误：标记管理器未初始化', 'error')
      return
    }

    const marker = this.markerManager.getMarker(markerId)
    if (!marker) {
      this.log(`错误：标记 ${markerId} 不存在`, 'error')
      return
    }

    const originalAngle = marker.rotation || 0
    this.log(`标记当前角度: ${originalAngle}°`)
    
    // 测试旋转 45 度
    const success = this.markerManager.rotateMarker(markerId, 45)
    if (success) {
      const updatedMarker = this.markerManager.getMarker(markerId)
      const newAngle = updatedMarker?.rotation || 0
      this.log(`旋转测试成功：${originalAngle}° → ${newAngle}°`)
      
      // 恢复原角度
      setTimeout(() => {
        this.markerManager!.rotateMarker(markerId, -45)
        this.log(`已恢复标记 ${markerId} 的原始角度`)
      }, 1000)
    } else {
      this.log(`旋转测试失败`, 'error')
    }
  }

  /**
   * 获取旋转控制状态报告
   */
  getRotationControlReport(): object {
    const report = {
      timestamp: new Date().toISOString(),
      fabricVersion: (fabric as any).version || 'unknown',
      canvasInitialized: !!this.fabricCanvas,
      markerManagerInitialized: !!this.markerManager,
      totalObjects: this.fabricCanvas?.getObjects().length || 0,
      markersWithRotation: 0,
      markersWithoutRotation: 0,
      issues: [] as string[]
    }
    
    if (this.fabricCanvas) {
      const objects = this.fabricCanvas.getObjects()
      objects.forEach(obj => {
        const markerId = (obj as any).markerId
        if (markerId) {
          if (!obj.lockRotation && obj.hasRotatingPoint) {
            report.markersWithRotation++
          } else {
            report.markersWithoutRotation++
            report.issues.push(`标记 ${markerId} 旋转功能被禁用`)
          }
        }
      })
    }
    
    this.log('旋转控制状态报告:', 'info', report)
    return report
  }

  /**
   * 日志输出
   */
  private log(message: string, level: 'info' | 'warn' | 'error' = 'info', data?: any): void {
    if (!this.debugMode) return
    
    const colors = {
      info: 'background: #9c27b0; color: white;',
      warn: 'background: #ff9800; color: white;',
      error: 'background: #f44336; color: white;'
    }
    
    if (data !== undefined) {
      console.log(`%c[RotationControlFixer] ${message}`, colors[level], data)
    } else {
      console.log(`%c[RotationControlFixer] ${message}`, colors[level])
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
    RotationControlFixer.instance = null
    
    // 清理全局引用
    if ((window as any).rotationFixer) {
      delete (window as any).rotationFixer
    }
    
    this.log('旋转控制修复工具已销毁')
  }
}

// 暴露到全局，方便调试
;(window as any).RotationControlFixer = RotationControlFixer

// 导出单例获取函数
export const getRotationControlFixer = () => RotationControlFixer.getInstance()