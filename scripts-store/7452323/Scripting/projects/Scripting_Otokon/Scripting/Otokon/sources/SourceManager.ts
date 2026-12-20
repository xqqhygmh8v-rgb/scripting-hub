// ============================================================
// SourceManager
// 对应 Shared/Sources/SourceManager.swift
// ============================================================

import {
  SourceInfo, MangaInfo,
} from "../types/index"
import { Source } from "./Source"

export class SourceManager {
  private static instance: SourceManager
  private sources: Map<string, Source> = new Map()
  private externalSources: Map<string, Source> = new Map()

  private constructor() {}

  static get shared(): SourceManager {
    if (!SourceManager.instance) {
      SourceManager.instance = new SourceManager()
    }
    return SourceManager.instance
  }

  /**
   * 注册内置源（当前不包含任何内置源）
   */
  initBuiltinSources(): void {
    // 所有漫画源均通过外部源添加
  }

  /**
   * 注册一个源
   */
  registerSource(source: Source): void {
    this.sources.set(source.id, source)
  }

  /**
   * 移除源
   */
  removeSource(id: string): void {
    this.sources.delete(id)
  }

  /**
   * 获取源
   */
  getSource(id: string): Source | undefined {
    return this.sources.get(id) || this.externalSources.get(id)
  }

  registerExternalSource(source: Source): void {
    this.externalSources.set(source.id, source)
  }

  unregisterExternalSource(id: string): void {
    this.externalSources.delete(id)
  }

  /**
   * 获取所有源
   */
  getBuiltinSources(): Source[] {
    return Array.from(this.sources.values())
  }

  getAllSources(): Source[] {
    return [...Array.from(this.sources.values()), ...Array.from(this.externalSources.values())]
  }

  /**
   * 获取所有源信息
   */
  getAllSourceInfos(): SourceInfo[] {
    return this.getAllSources().map(s => s.toSourceInfo())
  }

  /**
   * 检查源是否存在
   */
  hasSource(id: string): boolean {
    return this.sources.has(id)
  }
}
