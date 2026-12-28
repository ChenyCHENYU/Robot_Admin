<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-08
 * @FilePath: \Robot_Admin\src\views\login\components\Spline.vue
 * @Description: 登录页 Spline 场景加载及资源清理
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 -->
<template>
  <canvas
    ref="canvas"
    :class="{ 'is-ready': ready && !contextLost }"
    @webglcontextlost="contextLost = true"
    @webglcontextrestored="contextLost = false"
  />
</template>

<script setup lang="ts">
  import type { Application as SplineApplication } from '@splinetool/runtime'
  import modellingWasm from '@splinetool/modelling-wasm/build/process.wasm?url'

  defineOptions({ name: 'LoginSplineScene' })
  const props = defineProps<{ scene: string; paused?: boolean }>()
  const emit = defineEmits<{
    load: [app: SplineApplication]
    error: [error: unknown]
  }>()

  const canvas = useTemplateRef('canvas')
  const ready = ref(false)
  const contextLost = ref(false)
  const controller = new AbortController()
  let app: SplineApplication | undefined

  /** 浏览器自行调度后台帧，切回标签页时沿用原场景。 */
  function syncPlayback() {
    if (!ready.value || !app || app.isStopped === props.paused) return
    if (props.paused) app.stop()
    else app.play()
  }

  /** 保留本地首帧直到场景就绪。离开登录页立即取消仍在下载的场景。 */
  async function initSpline() {
    const { signal } = controller
    try {
      const { Application } = await import('@splinetool/runtime')
      if (signal.aborted || !canvas.value) return
      app = new Application(canvas.value, {
        renderMode: 'auto',
        // Spline 接受目录，按固定文件名 process.wasm 加载建模模块。
        wasmPath: modellingWasm.slice(0, modellingWasm.lastIndexOf('/')),
      })
      try {
        await app.load(props.scene, undefined, { signal })
      } catch (error) {
        if (signal.aborted || !navigator.onLine) throw error
        await app.load(props.scene, undefined, { signal, cache: 'reload' })
      }
      if (signal.aborted) return
      ready.value = true
      syncPlayback()
      emit('load', app)
    } catch (error) {
      if (signal.aborted) return
      app?.dispose()
      app = undefined
      emit('error', error)
    }
  }

  watch(() => props.paused, syncPlayback, { flush: 'post' })
  onMounted(initSpline)
  onBeforeUnmount(() => {
    controller.abort()
    app?.dispose()
  })
</script>
