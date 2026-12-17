// stores/authStore.js
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { supabase } from '@/lib/supabaseClient'

export const useAuthStore = defineStore('auth', () => {
  const user = ref(null)
  const session = ref(null)
  const loading = ref(true)
  const initialized = ref(false)

  const isAuthenticated = computed(() => !!session.value)

  // Инициализация слушателя Supabase
  const initAuth = () => {
    if (initialized.value) return
    initialized.value = true

    console.log('initAuth called')
    
    // Получаем текущую сессию
    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      session.value = currentSession
      user.value = currentSession?.user || null
      loading.value = false
      console.log('Initial session loaded:', currentSession?.user?.email)
    })

    // Слушаем изменения аутентификации (важно для OAuth редиректа)
    supabase.auth.onAuthStateChange((_event, newSession) => {
      console.log('Auth state changed:', _event, newSession?.user?.email)
      session.value = newSession
      user.value = newSession?.user || null
      loading.value = false
    })
  }

  // Регистрация с email/паролем
  const register = async (email, password, name) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name }
      }
    })
    
    if (error) throw error
    return data
  }

  // Вход с email/паролем
  const login = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    })
    
    if (error) throw error
    return data
  }

  // Выход
  const logout = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }

  // Проверка аутентификации (для совместимости со старым кодом)
  const checkAuth = async () => {
    const { data: { session: currentSession } } = await supabase.auth.getSession()
    session.value = currentSession
    user.value = currentSession?.user || null
    loading.value = false
    return !!session.value
  }

  // Очистка (если нужна)
  const clear = () => {
    session.value = null
    user.value = null
    loading.value = true
  }

  return {
    user,
    session,
    loading,
    isAuthenticated,
    initAuth,
    register,
    login,
    logout,
    checkAuth,
    clear
  }
})
