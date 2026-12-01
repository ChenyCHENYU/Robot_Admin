<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-08
 * @FilePath: \Robot_Admin\src\views\login\components\Spline.vue
 * @Description: 登录页 Spline 场景加载及资源清理
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 -->
<template>
  <div
    class="w-full h-full"
    :style="parentSizeStyles"
    v-bind="$attrs"
  >
    <canvas
      ref="canvasRef"
      :style="canvasStyle"
    />
    <slot v-if="isLoading" />
  </div>
  <div class="login-logo"></div>
</template>

<script setup lang="ts">
  import type { CSSProperties } from 'vue'
  import type { Application as ApplicationType } from '@splinetool/runtime'

  defineOptions({ name: 'LoginSplineScene', inheritAttrs: false })

  const props = withDefaults(
    defineProps<{
      scene: string
      onLoad?: (app: ApplicationType) => void
      renderOnDemand?: boolean
      paused?: boolean
      style?: CSSProperties
    }>(),
    { renderOnDemand: true, paused: false }
  )
  const emit = defineEmits<{ error: [error: unknown] }>()

  const canvasRef = ref<HTMLCanvasElement | null>(null)
  const isLoading = ref(true)
  let splineApp: ApplicationType | undefined
  let disposed = false

  const parentSizeStyles = computed(() => ({
    overflow: 'hidden',
    ...props.style,
  }))

  const canvasStyle = {
    display: 'block',
    width: '100%',
    height: '100%',
  }

  const CACHE_READ_ERROR = /ERR_CACHE_READ_FAILURE/

  /** 拦截 Spline 运行时引发的已知缓存读取拒绝。 */
  function ignoreCacheRejection(event: PromiseRejectionEvent) {
    const message = String(event.reason?.message || event.reason || '')
    if (CACHE_READ_ERROR.test(message)) event.preventDefault()
  }

  /** 同一缓存读取错误也可能由浏览器错误事件报告。 */
  function ignoreCacheError(event: ErrorEvent) {
    const message = String(event.message || event.error?.message || '')
    if (CACHE_READ_ERROR.test(message)) event.preventDefault()
  }

  /** 离开登录页或初始化失败时释放场景资源。 */
  function disposeSpline() {
    splineApp?.dispose()
    splineApp = undefined
  }

  /** 首次场景请求失败时保留已有的缓存绕过重试。 */
  async function loadScene(app: ApplicationType, scene: string) {
    try {
      await app.load(scene)
    } catch {
      if (disposed) return
      const separator = scene.includes('?') ? '&' : '?'
      await app.load(`${scene}${separator}t=${Date.now()}`)
    }
  }

  /** 首次挂载就加载场景，卸载后忽略尚未完成的任务。 */
  async function initSpline() {
    const canvas = canvasRef.value
    if (!canvas) return

    try {
      const { Application } = await import('@splinetool/runtime')
      if (disposed) return

      const app = new Application(canvas, {
        renderMode: props.renderOnDemand ? 'auto' : 'continuous',
      })
      splineApp = app

      await loadScene(app, props.scene)
      if (disposed) return
      isLoading.value = false
      syncPlayback()
      props.onLoad?.(app)
    } catch (err) {
      if (disposed) return
      console.error('Spline initialization error:', err)
      disposeSpline()
      isLoading.value = false
      emit('error', err)
    }
  }

  /** 浏览器管理后台帧调度，登录提交和验证码才显式暂停场景。 */
  function syncPlayback() {
    if (isLoading.value || !splineApp || splineApp.isStopped === props.paused)
      return
    if (props.paused) splineApp.stop()
    else splineApp.play()
  }

  watch(() => props.paused, syncPlayback, { flush: 'post' })

  onMounted(() => {
    window.addEventListener('unhandledrejection', ignoreCacheRejection)
    window.addEventListener('error', ignoreCacheError)
    void initSpline()
  })

  onUnmounted(() => {
    disposed = true
    window.removeEventListener('unhandledrejection', ignoreCacheRejection)
    window.removeEventListener('error', ignoreCacheError)
    disposeSpline()
  })
</script>
