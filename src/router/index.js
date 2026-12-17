// router/index.js
import { createRouter, createWebHistory } from 'vue-router'
import Board from '../components/Board.vue'
import LandingPage from '../components/LandingPage.vue'
import LoginRegister from '../components/LoginRegister.vue'
import { useAuthStore } from '../stores/authStore'

const waitForAuth = (authStore) => {
  if (!authStore.loading) return Promise.resolve()

  return new Promise(resolve => {
    const checkAuth = setInterval(() => {
      if (!authStore.loading) {
        clearInterval(checkAuth)
        resolve()
      }
    }, 100)
  })
}

const routes = [
  {
    path: '/',
    name: 'landing',
    component: LandingPage,
    meta: { guestOnly: true }
  },
  {
    path: '/login',
    name: 'login',
    component: LoginRegister,
    props: { initialMode: 'login' },
    meta: { guestOnly: true }
  },
  {
    path: '/register',
    name: 'register',
    component: LoginRegister,
    props: { initialMode: 'register' },
    meta: { guestOnly: true }
  },
  {
    path: '/board',
    name: 'board',
    component: Board,
    meta: { requiresAuth: true }
  },
  {
    path: '/task/:taskId',
    name: 'task',
    component: Board,
    props: true,
    meta: { requiresAuth: true }
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

router.beforeEach(async (to) => {
  const authStore = useAuthStore()
  authStore.initAuth()
  await waitForAuth(authStore)

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (to.meta.guestOnly && authStore.isAuthenticated) {
    return { name: 'board' }
  }
})

export default router
