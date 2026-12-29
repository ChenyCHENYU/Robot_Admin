<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-08
 * @FilePath: \Robot_Admin\src\views\login\components\Spline.vue
 * @Description: 登录页 Spline 场景加载及资源清理
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 -->
<template>
  <div
    class="spline-scene"
    :class="{ 'is-warming': stage === 'warming', 'is-ready': ready }"
  >
    <canvas
      ref="canvas"
      :class="{ 'is-ready': ready }"
      @webglcontextcreationerror="contextLost = true"
      @webglcontextlost="contextLost = true"
      @webglcontextrestored="contextLost = false"
    />
  </div>
</template>

<script lang="ts">
  import runtimeUrl from '@splinetool/runtime?url'

  // Spline 在模块内缓存建模初始化的 Promise。失败后换模块实例，成功后继续复用。
  let runtimeRetry = 0

  /** 只在初始化失败后的手动重试换 URL，不刷新登录页。 */
  function loadRuntime(): Promise<typeof import('@splinetool/runtime')> {
    if (!runtimeRetry) return import('@splinetool/runtime')
    const url = new URL(runtimeUrl, document.baseURI)
    url.searchParams.set('retry', String(runtimeRetry))
    return import(/* @vite-ignore */ url.href)
  }
</script>

<script setup lang="ts">
  import type { Application as SplineApplication } from '@splinetool/runtime'
  import modellingWasm from '@splinetool/modelling-wasm/build/process.wasm?url'
  import { useDocumentVisibility, whenever } from '@vueuse/core'

  defineOptions({ name: 'LoginSplineScene' })
  const props = defineProps<{ scene: string; paused?: boolean }>()
  const emit = defineEmits<{
    load: [app: SplineApplication]
    error: [error: unknown]
  }>()

  const canvas = useTemplateRef('canvas')
  const visibility = useDocumentVisibility()
  let loaded = false
  const stage = ref<'warming' | 'sizing' | 'ready'>('warming')
  const contextLost = ref(false)
  const ready = computed(() => stage.value === 'ready' && !contextLost.value)
  const controller = new AbortController()
  let app: SplineApplication | undefined

  /** 浏览器自行调度后台帧，切回标签页时沿用原场景。 */
  function syncPlayback() {
    if (!loaded || !app || app.isStopped === props.paused) return
    if (props.paused) app.stop()
    else app.play()
  }

  /** 短暂网络故障允许重试一次。WebGL 创建失败时重新下载场景没有帮助。 */
  async function loadScene(instance: SplineApplication) {
    const { signal } = controller
    try {
      await instance.load(props.scene, undefined, { signal })
    } catch (error) {
      if (signal.aborted || contextLost.value || !navigator.onLine) throw error
      await instance.load(props.scene, undefined, { signal, cache: 'reload' })
    }
  }

  /** 保留本地首帧直到场景就绪。离开登录页立即取消仍在下载的场景。 */
  async function initSpline() {
    const { signal } = controller
    try {
      const { Application } = await loadRuntime()
      if (signal.aborted || !canvas.value) return
      app = new Application(canvas.value, {
        renderMode: 'auto',
        // Spline 接受目录，按固定文件名 process.wasm 加载建模模块。
        wasmPath: modellingWasm.slice(0, modellingWasm.lastIndexOf('/')),
      })
      const surface = canvas.value
      await loadScene(app)
      if (signal.aborted) return
      loaded = true
      syncPlayback()

      // 登录场景的 Camera 2 从近景 z=360 拉到 z=1000，首个 rendered 仍是特写。
      const camera = app.findObjectByName('Camera 2')
      const onFrame = () => {
        if (stage.value === 'warming') {
          if (camera && camera.position.z < 980) return
          stage.value = 'sizing'
          return
        }
        // Spline 监听父容器尺寸，等它按新尺寸实际绘制后再撤下预览。
        const width = surface.clientWidth * Math.min(window.devicePixelRatio, 1)
        if (surface.width < Math.floor(width)) return
        surface.removeEventListener('rendered', onFrame)
        stage.value = 'ready'
      }
      surface.addEventListener('rendered', onFrame, { signal })
      onFrame()
    } catch (error) {
      if (signal.aborted) return
      if (!contextLost.value) runtimeRetry++
      app?.dispose()
      app = undefined
      emit('error', error)
    }
  }

  // 画布可见后才停止预览跟随，并允许工作台预热。
  whenever(
    ready,
    () => {
      if (app) emit('load', app)
    },
    { once: true, flush: 'post' }
  )

  // 欢迎语播放期间即可准备场景，后台标签和验证弹窗不启动渲染。
  whenever(
    () => !!canvas.value && visibility.value === 'visible' && !props.paused,
    initSpline,
    { once: true }
  )
  watch(() => props.paused, syncPlayback, { flush: 'post' })
  onBeforeUnmount(() => {
    controller.abort()
    app?.dispose()
  })
</script>
