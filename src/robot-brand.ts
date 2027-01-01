/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-30 10:21:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-30 10:21:00
 * @FilePath: \Robot_Admin\src\robot-brand.ts
 * @Description: 项目品牌配置与部署资源路径
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import settings from './brand.config.json'

export { default as menuPoster } from './assets/images/menu-robot.webp'
export { default as menuVideo } from './assets/images/menu-robot.webm'

// 只引用 public 目录中的本地图片，部署前缀由 Vite 提供。
export const robotBrand = {
  ...settings,
  logo: settings.logo ? import.meta.env.BASE_URL + settings.logo : '',
}
