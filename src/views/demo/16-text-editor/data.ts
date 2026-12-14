/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-16
 * @FilePath: \Robot_Admin\src\views\demo\16-text-editor\data.ts
 * @Description: 富文本演示的初始内容与示例文档
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
export const INITIAL_CONTENT =
  '<h2>欢迎使用富文本编辑器</h2><p>这是一个基于 <strong>WangEditor</strong> 封装的 Vue3 富文本编辑器组件。</p>'

/** 点击设置时再生成当前时间。 */
export function createSampleContent() {
  const currentTime = new Date().toLocaleString()
  return `<h2>示例内容</h2><p>这是通过 setContent 方法设置的示例内容。</p><h3>功能展示：</h3><ol><li><strong>粗体文本</strong></li><li><em>斜体文本</em></li><li><u>下划线文本</u></li></ol><p>当前时间：${currentTime}</p>`
}
