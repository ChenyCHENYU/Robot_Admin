<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-04-29 23:07:28
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-03-05
 * @FilePath: \Robot_Admin\src\views\login\index.vue
 * @Description: 登录页
 *
 * 通用凭据表单由 C_Login 负责；企业上下文激活在应用层编排。
 *
 * Copyright (c) 2025 by CHENY, All Rights Reserved 😎.
-->
<template>
  <div
    class="login-container"
    @pointermove="followPointer"
  >
    <div
      class="spline-background"
      aria-hidden="true"
    >
      <Spline
        v-if="robotState !== 'off'"
        :scene="robotScene"
        :paused="loading || captchaVisible || page.companyLoading"
        @load="robotState = 'ready'"
        @error="robotState = 'off'"
      />
      <img
        class="spline-poster"
        :class="{ 'with-gaze': gazeReady && !reduceMotion }"
        src="@/assets/images/login-robot.webp"
        fetchpriority="high"
        alt=""
        @load="posterReady = true"
      />
      <img
        v-if="posterReady && !reduceMotion"
        ref="gaze"
        class="spline-gaze"
        src="@/assets/images/login-gaze.webp"
        alt=""
        @load="gazeReady = true"
      />
    </div>
    <NButton
      v-if="robotState === 'off'"
      class="robot-toggle"
      size="small"
      round
      ghost
      color="#c1d7ff"
      @click="robotState = 'loading'"
    >
      <template #icon><span class="i-mdi-play-circle" /></template>
      开启 3D 互动
    </NButton>

    <!-- 登录面板 -->
    <div class="login-wrapper">
      <div class="enterprise-caption">企业工作台 <span>·</span> 安全访问</div>
      <C_Login
        v-if="!page.hasPendingActivation"
        :key="loginFormGeneration"
        ref="loginRef"
        :title="robotBrand.title"
        :subtitle="robotBrand.subtitle || '欢迎回来，登录后开启从容的一天'"
        :features="LOGIN_FEATURES"
        storage-key="robot-admin-enterprise-login"
        :loading="loading"
        :submit-disabled="page.companyLoading"
        :captcha-provider="LOGIN_CAPTCHA_PROVIDER"
        :captcha-challenge-url="LOGIN_CAPTCHA_CHALLENGE_URL"
        :captcha-verifier="LOGIN_CAPTCHA_VERIFIER"
        :require-captcha-server-verification="
          LOGIN_REQUIRE_CAPTCHA_SERVER_VERIFICATION
        "
        :default-username="page.username || loginDefaults.username"
        :default-password="loginDefaults.password"
        @submit="submitLogin"
        @username-change="page.username = $event"
        @captcha-visible-change="captchaVisible = $event"
      >
        <template
          v-if="robotBrand.logo"
          #logo
        >
          <img
            :src="robotBrand.logo"
            class="mx-auto mb-2 block object-contain"
            width="44"
            height="44"
            alt=""
          />
        </template>
        <template #password-fields>
          <div
            class="login-workspace"
            aria-live="polite"
            :aria-busy="page.companyLoading"
          >
            <p
              class="login-workspace__hint"
              :class="{ 'login-workspace__hint--error': page.companyError }"
              >{{ translateText(page.companyHint) }}</p
            >
            <button
              v-if="page.companyError"
              type="button"
              class="login-workspace__retry"
              :disabled="loading"
              @click="restartIdentityVerification"
              >重新验证账号</button
            >
          </div>
        </template>
      </C_Login>
      <section
        v-else-if="singleCompany && page.companyLoading"
        class="company-entry login-workspace"
        role="status"
      >
        <span class="company-entry__verified">
          <NSpin :size="16" />
          正在进入 {{ singleCompany.companyName }}…
        </span>
      </section>
      <section
        v-else
        class="company-entry login-workspace"
        aria-labelledby="company-entry-title"
        :aria-busy="page.companyLoading"
      >
        <header class="company-entry__header">
          <span class="company-entry__verified"
            ><span
              class="i-mdi-shield-check-outline"
              aria-hidden="true"
            />账号已验证</span
          >
          <h1
            id="company-entry-title"
            ref="companyTitle"
            tabindex="-1"
            >{{ singleCompany ? '进入工作台' : '选择工作公司' }}</h1
          >
          <p>{{ page.username }}，欢迎回来。</p>
        </header>
        <div class="company-entry__list">
          <button
            v-for="company in page.companies"
            :key="company.id"
            type="button"
            class="company-entry__item"
            :class="{ 'is-primary': company.isPrimary }"
            :disabled="page.companyLoading"
            :aria-label="`进入${company.companyName}`"
            @click="activatePendingCompany(company.id)"
          >
            <span
              class="company-entry__mark"
              aria-hidden="true"
              >{{ getCompanyInitial(company.companyName) }}</span
            >
            <span class="company-entry__detail"
              ><strong>{{ company.companyName }}</strong
              ><small>{{ company.tenantName }}</small></span
            >
            <span
              v-if="company.isPrimary"
              class="company-entry__badge"
              >主公司</span
            >
            <NSpin
              v-if="
                page.companyLoading && page.selectedCompanyId === company.id
              "
              :size="16"
            />
            <span
              v-else
              class="i-mdi-arrow-right company-entry__arrow"
              aria-hidden="true"
            />
          </button>
        </div>
        <p
          class="login-workspace__hint"
          :class="{ 'login-workspace__hint--error': page.companyError }"
          role="status"
          >{{ translateText(page.companyHint) }}</p
        >
        <button
          type="button"
          class="company-entry__back login-workspace__retry"
          :disabled="page.companyLoading"
          @click="restartIdentityVerification"
          ><span
            class="i-mdi-arrow-left"
            aria-hidden="true"
          />重新验证账号</button
        >
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { robotBrand } from '@/robot-brand'
  import { addCollection } from '@iconify/vue'
  import { useMediaQuery } from '@vueuse/core'
  import { holdLoginWelcome } from '@/plugins/loading'
  import { getAuthorizedLandingPath } from '@/router/d_routeRecords'
  import { s_permissionStore } from '@/stores/permission'
  import { recordTelemetry } from '@/utils/d_telemetry'
  import { initDynamicRouter } from '@/router/dynamicRouter'
  import { browserNavigator } from '@/config/heavyPages'
  import { preloadAuthenticatedShell } from '@/router/routePrefetch'
  import { s_userStore } from '@/stores/user/index'
  import {
    activateAuthContextApi,
    getAuthMode,
    loginApi,
    type LoginResponse,
  } from '@/api/auth'
  import { resolveLoginAuthContext } from '@/api/auth.contract'
  import { useLoginWorkspace } from '@/composables/useLoginWorkspace'
  import { getCompanyInitial } from '@/utils/d_avatar'
  import { applyAuthSession } from '@/utils/d_authSession'
  import { notifyLoginSuccess } from '@/utils/d_authNotification'
  import { useLoginController } from '@/composables/useLoginController'
  import { LOGIN_FEATURES, resolveLoginDefaults } from './data'
  import {
    LOGIN_CAPTCHA_CHALLENGE_URL,
    LOGIN_CAPTCHA_PROVIDER,
    LOGIN_CAPTCHA_VERIFIER,
    LOGIN_REQUIRE_CAPTCHA_SERVER_VERIFICATION,
  } from './captcha'
  import Spline from './components/Spline.vue'
  import robotScene from '@/assets/images/login-robot.splinecode?url'
  import { translateText } from '@/utils/d_i18n'

  defineOptions({ name: 'LoginPage' })
  addCollection(__LOGIN_ICONS__)

  const router = useRouter()
  const userStore = s_userStore()
  const loginDefaults = resolveLoginDefaults(getAuthMode())
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  // 与启动脚本保持一致，省流量和减少动效时仍可手动开启互动。
  const robotState = ref<'off' | 'loading' | 'ready'>('off')
  watchEffect(() => {
    robotState.value =
      reduceMotion.value || browserNavigator?.connection?.saveData
        ? 'off'
        : 'loading'
  })

  const controller = useLoginWorkspace()
  const page = proxyRefs(controller)
  const companyTitle = useTemplateRef<HTMLElement>('companyTitle')
  const singleCompany = computed(() =>
    page.companies.length === 1 ? page.companies[0] : undefined
  )
  const loginFormGeneration = ref(0)
  let loginRequestId = 0

  const captchaVisible = ref(false)
  const gaze = useTemplateRef<HTMLImageElement>('gaze')
  const posterReady = ref(false)
  const gazeReady = ref(false)

  /** 只切换头部的 25 个实景朝向，避免每帧重复下载和解码身体。 */
  function followPointer(event: PointerEvent) {
    if (robotState.value === 'ready' || !gaze.value) return
    const frame = Math.round((event.clientX / window.innerWidth) * 24)
    gaze.value.style.animation = 'none'
    gaze.value.style.objectPosition = `${(frame / 24) * 100}% 50%`
  }

  onMounted(holdLoginWelcome)

  // 先保证登录首屏带宽。用户开始验证时优先预热工作台，无需等待 3D。
  watchPostEffect(onCleanup => {
    if (robotState.value === 'loading' && !captchaVisible.value) return
    const warmup = () => void preloadAuthenticatedShell().catch(() => undefined)
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(warmup, { timeout: 1500 })
      onCleanup(() => window.cancelIdleCallback(handle))
      return
    }

    const handle = window.setTimeout(warmup, 800)
    onCleanup(() => window.clearTimeout(handle))
  })

  // ===== 登录控制器（凭据验证与企业上下文分阶段完成） =====
  const {
    loginRef,
    loading,
    handleLogin: submitLogin,
  } = useLoginController<LoginResponse>({
    loginApi: payload => {
      loginRequestId = controller.beginLogin(payload.username)
      return loginApi(payload)
    },
    errorMessage: '账号或密码错误',
    resolveErrorMessage: () => '账号或密码错误，请重新验证',
    // 身份验证与公司激活共用最终会话入口，只在那里通知一次。
    shouldNotifySuccess: () => false,

    onLoginSuccess: async (response, formData) => {
      if (!controller.isCurrentLogin(loginRequestId, formData.username))
        throw new Error('账号已变化，请重新验证')
      const contexts = response.data.availableContexts
      if (response.data.activeContext) {
        if (!contexts) throw new Error('公司会话不完整，请重新登录')
        resolveLoginAuthContext(contexts, response.data.activeContext.id)
        await enterSession(response, formData.username)
        return
      }
      controller.acceptPendingLogin(response, formData.username, loginRequestId)
      // 通过公开key/default props更新实例，清除组件持有的旧密码，不读取私有表单。
      loginFormGeneration.value++
      if (singleCompany.value) {
        await activatePendingCompany(singleCompany.value.id)
        return
      }
      await nextTick()
      companyTitle.value?.focus({ preventScroll: true })
    },

    onError: () => {
      controller.failLogin(loginRequestId)
      recordTelemetry('login_failure', { route: 'login' })
    },
  })

  /** 放弃待激活票据，重新验证账号；不复用旧密码或旧公司关系。 */
  const restartIdentityVerification = () => {
    controller.resetCompanySelection()
    loginFormGeneration.value++
  }

  /** 点击公司即激活，只使用一次性票据，不再次提交密码或要求确认。 */
  const activatePendingCompany = async (contextId: string) => {
    if (!controller.companyReady.value) return
    const activation = controller.beginActivation(contextId)
    try {
      const response = await requestActivatedSession(
        activation.request.loginTicket,
        activation.request.contextId
      )
      if (!controller.isCurrentLogin(activation.requestId, activation.username))
        return
      await enterSession(response, activation.username)
    } catch {
      controller.activationFailed(activation.requestId)
    }
  }

  /** 完整会话就绪后，再发布权限路由并进入首页。 */
  const enterSession = async (
    response: LoginResponse,
    fallbackUsername = ''
  ) => {
    applyAuthSession(response, fallbackUsername)
    const isCurrent = userStore.captureSession()
    // 布局预热是优化，不作为认证成功的额外阻塞条件。
    void preloadAuthenticatedShell().catch(() => undefined)
    const ok = await initDynamicRouter()
    if (!isCurrent()) return
    if (!ok) {
      userStore.clearSession()
      throw new Error('动态路由初始化失败')
    }
    recordTelemetry('login_success', { route: 'login' })
    await router.replace(
      getAuthorizedLandingPath(s_permissionStore().authMenuList)
    )
    if (isCurrent())
      notifyLoginSuccess(
        userStore.userInfo.displayName ||
          userStore.userInfo.username ||
          fallbackUsername,
        userStore.activeContext?.companyName
      )
  }

  /** 激活响应必须包含完整的上下文，而不能回退到旧版单公司会话。 */
  const requestActivatedSession = async (
    loginTicket: string,
    contextId: string
  ): Promise<LoginResponse> => {
    const response = await activateAuthContextApi({ loginTicket, contextId })
    if (String(response.code) !== '0') {
      throw new Error(response.msg || '公司激活失败')
    }
    if (
      response.data.activeContext?.id !== contextId ||
      !response.data.availableContexts
    ) {
      throw new Error('公司会话不完整，请重新登录')
    }
    return response
  }
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
