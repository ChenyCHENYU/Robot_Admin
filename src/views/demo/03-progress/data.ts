/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-03-08 22:00:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-03-08 22:00:00
 * @FilePath: \Robot_Admin\src\views\demo\03-progress\data.ts
 * @Description: 进度条组件演示数据配置
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

/** 三条竞速进度各自循环。 */
export const advanceRace = (values: number[]) =>
  values.map(value => (value + Math.random() * 2 + 1) % 100)

/** 双环分别模拟 CPU 和内存的变化。 */
export const advanceMeters = (values: number[]) =>
  values.map(
    (value, index) =>
      (value +
        (index === 0 ? Math.random() * 1.5 + 0.5 : Math.random() + 0.3)) %
      100
  )
