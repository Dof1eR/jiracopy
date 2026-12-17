<template>
  <div class="page">
    <div class="card">

      <!-- Логотип -->
      <div class="logo">
        <div class="logo-orb" />
      </div>

      <!-- Заголовок -->
      <h1 class="card-title">{{ isLoginMode ? 'Войти' : 'Регистрация' }}</h1>
      <p class="card-subtitle">{{ isLoginMode ? 'С возвращением' : 'Начните управлять задачами' }}</p>

      <!-- OAuth кнопки (только для входа) -->
      <div v-if="isLoginMode" class="oauth-buttons">
        <button class="oauth-btn oauth-btn--google" @click="signInWithGoogle" :disabled="loading">
          <svg width="20" height="20" viewBox="0 0 24 24">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
          </svg>
          Продолжить с Google
        </button>
      </div>

      <div v-if="isLoginMode" class="divider">
        <span class="divider-line" />
        <span class="divider-text">или</span>
        <span class="divider-line" />
      </div>

      <!-- Форма email/пароль -->
      <form @submit.prevent="handleSubmit" class="form">

        <div v-if="!isLoginMode" class="field">
          <label class="field-label">ИМЯ</label>
          <input
            v-model="form.name"
            type="text"
            class="field-input"
            placeholder="Иван Петров"
            required
            :disabled="loading"
          />
        </div>

        <div class="field">
          <label class="field-label">ЭЛЕКТРОННАЯ ПОЧТА</label>
          <input
            v-model="form.email"
            type="email"
            class="field-input"
            placeholder="ivan@example.com"
            required
            :disabled="loading"
          />
        </div>

        <div class="field">
          <div class="field-header">
            <label class="field-label">ПАРОЛЬ</label>
            <button v-if="isLoginMode" type="button" class="forgot-btn" @click="resetPassword">ЗАБЫЛИ?</button>
          </div>
          <div class="input-wrap">
            <input
              v-model="form.password"
              :type="showPassword ? 'text' : 'password'"
              class="field-input field-input--password"
              placeholder="••••••••"
              required
              :disabled="loading"
            />
            <button type="button" class="eye-btn" @click="showPassword = !showPassword">
              <svg v-if="!showPassword" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
              <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                <line x1="1" y1="1" x2="23" y2="23"/>
              </svg>
            </button>
          </div>
        </div>

        <div v-if="isLoginMode" class="keep-signed">
          <label class="checkbox-label">
            <input type="checkbox" v-model="keepSigned" class="checkbox" />
            <span class="checkmark" />
            Запомнить меня
          </label>
        </div>

        <div v-if="error" class="error-msg" role="alert">{{ error }}</div>
        <div v-if="successMessage" class="success-msg" role="status" aria-live="polite">
          {{ successMessage }}
        </div>

        <button type="submit" class="submit-btn" :disabled="loading">
          {{ loading ? 'Загрузка...' : (isLoginMode ? 'Войти' : 'Создать аккаунт') }}
        </button>
      </form>

      <p class="mode-switch">
        {{ isLoginMode ? 'Нет аккаунта?' : 'Уже есть аккаунт?' }}
        <button type="button" class="mode-link" @click="toggleMode">
          {{ isLoginMode ? 'Зарегистрироваться' : 'Войти' }}
        </button>
      </p>

    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/authStore'
import { supabase } from '@/lib/supabaseClient'

const props = defineProps({
  initialMode: { type: String, default: 'login' }
})

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const isLoginMode = ref(props.initialMode !== 'register')
const loading = ref(false)
const error = ref('')
const successMessage = ref('')
const showPassword = ref(false)
const keepSigned = ref(false)      // затычка, пока нет реализации "Запомнить меня"

const form = reactive({ name: '', email: '', password: '' })

watch(() => props.initialMode, (mode) => {
  isLoginMode.value = mode !== 'register'
  error.value = ''
  successMessage.value = ''
})

const getAuthErrorMessage = (err) => {
  const message = String(err?.message || '').toLowerCase()

  if (message.includes('invalid login credentials')) {
    return 'Неверная почта или пароль'
  }

  if (message.includes('email not confirmed')) {
    return 'Подтвердите почту по ссылке из письма'
  }

  if (message.includes('user already registered') || message.includes('already registered')) {
    return 'Аккаунт с такой почтой уже зарегистрирован'
  }

  if (message.includes('password') && (message.includes('6') || message.includes('characters'))) {
    return 'Пароль должен быть не короче 6 символов'
  }

  if (message.includes('invalid') && message.includes('email')) {
    return 'Введите корректную электронную почту'
  }

  if (message.includes('rate limit') || message.includes('security purposes')) {
    return 'Слишком много попыток. Попробуйте позже'
  }

  return 'Не удалось выполнить действие. Проверьте данные и попробуйте еще раз'
}

// Вход через Google
const signInWithGoogle = async () => {
  loading.value = true
  error.value = ''
  successMessage.value = ''
  
  // Правильное определение текущего URL
  const currentOrigin = window.location.origin
  console.log('Current origin:', currentOrigin) // Должно вывести: https://frabjous-babka-18e427.netlify.app или http://localhost:3000
  
  try {
    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${currentOrigin}/`, // Здесь не должно быть лишних https://
        queryParams: {
          access_type: 'offline',
          prompt: 'consent'
        }
      }
    })

    if (signInError) throw signInError
  } catch (err) {
    console.error('OAuth error:', err)
    error.value = getAuthErrorMessage(err)
    loading.value = false
  }
}

// Сброс пароля
const resetPassword = async () => {
  successMessage.value = ''

  if (!form.email) {
    error.value = 'Введите email для сброса пароля'
    return
  }
  
  loading.value = true
  try {
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(form.email, {
      redirectTo: `${window.location.origin}/update-password`
    })
    
    if (resetError) throw resetError
    error.value = ''
    successMessage.value = 'Ссылка для сброса пароля отправлена на вашу почту'
  } catch (err) {
    error.value = getAuthErrorMessage(err)
  } finally {
    loading.value = false
  }
}

const handleSubmit = async () => {
  error.value = ''
  successMessage.value = ''
  loading.value = true
  
  try {
    if (isLoginMode.value) {
      await authStore.login(form.email, form.password)
      await router.push(route.query.redirect?.toString() || { name: 'board' })
    } else {
      await authStore.register(form.email, form.password, form.name)
      form.password = ''
      successMessage.value = 'Письмо с подтверждением отправлено на вашу почту. Перейдите по ссылке из письма, чтобы завершить регистрацию'
    }
  } catch (err) {
    error.value = getAuthErrorMessage(err)
  } finally {
    loading.value = false
  }
}

const toggleMode = () => {
  router.push({ name: isLoginMode.value ? 'register' : 'login' })
  error.value = ''
  successMessage.value = ''
  form.name = ''
  form.email = ''
  form.password = ''
}

// Демо аккаунт
const fillDemoAccount = () => {
  form.email = 'user@example.com'
  form.password = 'password123'
}
</script>

<style scoped>
/* ── Page ── */
.page {
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  background: var(--surface-soft);
  padding: 20px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
}

/* ── Card ── */
.card {
  background: var(--surface-raised);
  border-radius: 16px;
  width: 100%;
  max-width: 420px;
  padding: 44px 48px 36px;
  box-shadow: var(--shadow);
  animation: rise 0.22s ease;
}

@keyframes rise {
  from { opacity: 0; transform: translateY(10px); }
  to   { opacity: 1; transform: translateY(0); }
}

/* ── Logo orb ── */
.logo {
  display: flex;
  justify-content: center;
  margin-bottom: 20px;
}
.logo-orb {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #f472b6, #a855f7 55%, #3b82f6);
  box-shadow: 0 2px 12px rgba(168,85,247,0.35);
}

/* ── Titles ── */
.card-title {
  text-align: center;
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
  margin: 0 0 6px;
}
.card-subtitle {
  text-align: center;
  font-size: 14px;
  color: var(--text-subtle);
  margin: 0 0 28px;
}

/* ── Form ── */
.form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.field-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--text-subtle);
}
.forgot-btn {
  background: none;
  border: none;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--text-subtle);
  cursor: pointer;
  padding: 0;
  transition: color 0.15s;
}
.forgot-btn:hover { color: var(--text); }

.field-input {
  width: 100%;
  padding: 10px 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  color: var(--text);
  box-sizing: border-box;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
  background: var(--surface-raised);
}
.field-input::placeholder { color: var(--text-subtle); }
.field-input:focus {
  border-color: var(--focus);
  box-shadow: 0 0 0 3px rgba(0,0,0,0.06);
}
.field-input:disabled { background: var(--surface-soft); cursor: not-allowed; }

/* Password field */
.input-wrap {
  position: relative;
}
.field-input--password {
  padding-right: 44px;
}
.eye-btn {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  cursor: pointer;
  color: var(--text-subtle);
  padding: 2px;
  display: flex;
  align-items: center;
  transition: color 0.15s;
}
.eye-btn:hover { color: var(--text-muted); }

.oauth-buttons {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 20px;
}

.oauth-btn {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 11px;
  background: var(--surface-raised);
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text);
  cursor: pointer;
  transition: all 0.15s;
}

.oauth-btn:hover {
  background: var(--surface-hover);
  border-color: var(--border-strong);
}

.oauth-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.divider {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 20px 0 20px;
}

.divider-line {
  flex: 1;
  height: 1px;
  background: var(--border);
}

.divider-text {
  font-size: 12px;
  color: var(--text-subtle);
  white-space: nowrap;
}

/* Keep signed in */
.keep-signed { display: flex; align-items: center; }
.checkbox-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-muted);
  cursor: pointer;
  user-select: none;
}
.checkbox { display: none; }
.checkmark {
  width: 16px;
  height: 16px;
  border: 1.5px solid var(--border-strong);
  border-radius: 4px;
  display: inline-block;
  flex-shrink: 0;
  position: relative;
  transition: border-color 0.15s, background 0.15s;
}
.checkbox:checked + .checkmark {
  background: var(--accent);
  border-color: var(--focus);
}
.checkbox:checked + .checkmark::after {
  content: '';
  position: absolute;
  left: 4px;
  top: 1px;
  width: 5px;
  height: 9px;
  border: 2px solid #fff;
  border-top: none;
  border-left: none;
  transform: rotate(45deg);
}

/* Error */
.error-msg {
  background: var(--danger-soft);
  color: var(--danger);
  font-size: 13px;
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid #ffd5d2;
}

.success-msg {
  background: var(--success-soft);
  color: var(--success);
  font-size: 13px;
  line-height: 1.4;
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid rgba(47, 158, 68, 0.24);
}

/* Submit */
.submit-btn {
  width: 100%;
  padding: 12px;
  background: var(--accent);
  color: var(--accent-text);
  border: none;
  border-radius: 30px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, transform 0.1s;
  margin-top: 2px;
}
.submit-btn:hover:not(:disabled) { background: var(--accent-hover); }
.submit-btn:active:not(:disabled) { transform: scale(0.98); }
.submit-btn:disabled { opacity: 0.5; cursor: not-allowed; }

/* Mode switch */
.mode-switch {
  text-align: center;
  font-size: 13px;
  color: var(--text-subtle);
  margin: 22px 0 0;
}
.mode-link {
  background: none;
  border: none;
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
  cursor: pointer;
  padding: 0;
  transition: opacity 0.15s;
}
.mode-link:hover { opacity: 0.6; }

@media (max-width: 520px) {
  .page {
    align-items: flex-start;
    padding: 14px;
  }

  .card {
    padding: 32px 22px 28px;
    border-radius: 14px;
  }

  .card-title {
    font-size: 21px;
  }

  .oauth-btn {
    gap: 10px;
    padding: 10px;
  }

  .field-header {
    gap: 12px;
  }
}
</style>
