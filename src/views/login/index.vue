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
  <div class="login-container">
    <!-- Spline 3D 背景 -->
    <div class="spline-background">
      <Spline
        scene="https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode"
        :paused="loading || captchaVisible"
        :on-load="handleRobotLoad"
      />
    </div>

    <section
      v-if="!robotReady"
      class="workspace-visual"
      aria-label="多公司工作空间"
    >
      <div class="workspace-visual__eyebrow"
        >ONE IDENTITY · MULTIPLE WORKSPACES</div
      >
      <h2>一个账号，<br /><em>连接每个工作空间。</em></h2>
      <p
        >验证账号后选择公司，在已授权的公司间从容切换。<br />角色、权限与业务数据始终跟随当前公司。</p
      >
      <div
        v-if="authMode === 'mock'"
        class="workspace-visual__map"
      >
        <div class="workspace-visual__identity"
          ><span
            class="i-mdi-account-outline"
            aria-hidden="true"
          />
          {{ loginDefaults.username }} <small>统一身份</small></div
        >
        <div class="workspace-visual__companies">
          <div
            v-for="company in demoCompanies"
            :key="company.id"
            class="workspace-visual__company"
            :class="{ 'workspace-visual__company--primary': company.isPrimary }"
          >
            <span class="workspace-visual__mark">{{
              getCompanyInitial(company.companyName)
            }}</span>
            <div>
              <strong>{{ company.companyName }}</strong>
              <small
                >{{ company.isPrimary ? '主公司' : '兼任' }} ·
                {{ company.roles[0]?.name }}</small
              >
            </div>
            <b v-if="company.isPrimary">当前</b>
          </div>
        </div>
      </div>
      <div
        v-else
        class="workspace-visual__map workspace-visual__map--remote"
      >
        <div class="workspace-visual__identity"
          ><span
            class="i-mdi-shield-check-outline"
            aria-hidden="true"
          />
          企业身份验证</div
        >
        <div class="workspace-visual__company"
          ><span class="workspace-visual__mark">01</span
          ><div
            ><strong>验证账号后选择公司</strong
            ><small>密码验证成功后显示已关联公司</small></div
          ></div
        >
        <div class="workspace-visual__company"
          ><span class="workspace-visual__mark">02</span
          ><div
            ><strong>切换已关联公司</strong
            ><small>权限和数据跟随当前公司</small></div
          ></div
        >
      </div>
    </section>

    <!-- 登录面板 -->
    <div class="login-wrapper">
      <div class="enterprise-caption">企业工作台 <span>·</span> 安全访问</div>
      <C_Login
        v-if="!page.hasPendingActivation"
        :key="loginFormGeneration"
        ref="loginRef"
        title="Robot Admin"
        subtitle="欢迎回来，登录后开启从容的一天"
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
          <h1 id="company-entry-title">选择工作公司</h1>
          <p>{{ page.username }}，欢迎回来。<br />选择您要进入的工作空间。</p>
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
  import { getAuthorizedLandingPath } from '@/router/d_routeRecords'
  import { s_permissionStore } from '@/stores/permission'
  import { recordTelemetry } from '@/utils/d_telemetry'
  import { initDynamicRouter } from '@/router/dynamicRouter'
  import { preloadAuthenticatedShell } from '@/router/routePrefetch'
  import { s_userStore } from '@/stores/user/index'
  import {
    activateAuthContextApi,
    getAuthMode,
    loginApi,
    type LoginResponse,
  } from '@/api/auth'
  import { resolveLoginAuthContext } from '@/api/auth.contract'
  import { getMockAdminExample } from '@/api/auth.mock-directory'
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
  import { translateText } from '@/utils/d_i18n'

  defineOptions({ name: 'LoginPage' })

  const router = useRouter()
  const userStore = s_userStore()
  const authMode = getAuthMode()
  const loginDefaults = resolveLoginDefaults(authMode)
  const demoCompanies = authMode === 'mock' ? getMockAdminExample() : []

  const controller = useLoginWorkspace()
  const page = proxyRefs(controller)
  const loginFormGeneration = ref(0)
  let loginRequestId = 0

  const captchaVisible = ref(false)
  const robotReady = ref(false)
  const handleRobotLoad = () => {
    robotReady.value = true
  }

  // 登录页稳定呈现后再空闲预热认证壳层。用户完成人机验证期间即可完成加载，
  // 不把布局模块的开发态转换/解析成本留到点击登录之后。
  let cancelShellWarmup: (() => void) | undefined
  onMounted(() => {
    const warmup = () => void preloadAuthenticatedShell().catch(() => undefined)
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(warmup, { timeout: 1500 })
      cancelShellWarmup = () => window.cancelIdleCallback(handle)
      return
    }

    const handle = window.setTimeout(warmup, 800)
    cancelShellWarmup = () => window.clearTimeout(handle)
  })
  onBeforeUnmount(() => cancelShellWarmup?.())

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
      if (controller.companies.value.length === 1)
        await activatePendingCompany(controller.companies.value[0].id)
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
