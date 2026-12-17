<script setup>
import { ref, onMounted, watch } from 'vue'
import { useAuthStore } from './stores/authStore'
import { useWorkspaceStore } from './stores/workspaceStore'

const authStore = useAuthStore()
const workspaceStore = useWorkspaceStore()

const savedInitialTheme = localStorage.getItem('theme')
const theme = ref(savedInitialTheme === 'light' ? 'light' : 'dark')

const applyTheme = (nextTheme) => {
  document.documentElement.dataset.theme = nextTheme
  localStorage.setItem('theme', nextTheme)
}

applyTheme(theme.value)

onMounted(async () => {
  authStore.initAuth()
  
  await new Promise(resolve => {
    const checkAuth = setInterval(() => {
      if (!authStore.loading) {
        clearInterval(checkAuth)
        resolve()
      }
    }, 100)
  })
  
  if (authStore.user?.id) {
    await workspaceStore.initialize(authStore.user.id)
  }
})

watch(() => authStore.user?.id, async (userId) => {
  if (userId) {
    await workspaceStore.initialize(userId)
  } else {
    workspaceStore.clear()
  }
})


const toggleTheme = () => {
  theme.value = theme.value === 'dark' ? 'light' : 'dark'
  applyTheme(theme.value)
}
</script>

<template>
  <div id="app">
    <button
      class="theme-toggle"
      type="button"
      :aria-label="theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'"
      :title="theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'"
      @click="toggleTheme"
    >
      <svg
        v-if="theme === 'dark'"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2" />
        <path d="M12 20v2" />
        <path d="m4.93 4.93 1.41 1.41" />
        <path d="m17.66 17.66 1.41 1.41" />
        <path d="M2 12h2" />
        <path d="M20 12h2" />
        <path d="m6.34 17.66-1.41 1.41" />
        <path d="m19.07 4.93-1.41 1.41" />
      </svg>
      <svg
        v-else
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.5 6.5 0 0 0 9.8 9.8Z" />
      </svg>
    </button>
    
    <div v-if="authStore.loading" class="loading-screen">
      Загрузка...
    </div>
    <RouterView v-else />
  </div>
</template>

<style>
:root {
  color-scheme: light;
  --page-bg: #f0f0f0;
  --surface: #ffffff;
  --surface-soft: #fafafa;
  --surface-raised: #ffffff;
  --surface-hover: #f5f5f5;
  --border: #ebebeb;
  --border-strong: #cfcfcf;
  --text: #111111;
  --text-muted: #555555;
  --text-subtle: #999999;
  --accent: #111111;
  --accent-hover: #333333;
  --accent-text: #ffffff;
  --danger: #e11d48;
  --danger-soft: #fff5f7;
  --success: #2f9e44;
  --success-soft: #ebfbee;
  --warning: #d35400;
  --warning-soft: #fff4ec;
  --info: #3b5bdb;
  --info-soft: #eef4ff;
  --violet: #6c4ce3;
  --violet-soft: #f6f3ff;
  --focus: #111111;
  --scrollbar: #cccccc;
  --scrollbar-hover: #aaaaaa;
  --header-bg: rgba(250, 250, 250, 0.86);
  --shadow: 0 18px 60px rgba(0, 0, 0, 0.16);
}

:root[data-theme='dark'] {
  color-scheme: dark;
  --page-bg: #10100e;
  --surface: #171713;
  --surface-soft: #1f1f1a;
  --surface-raised: #24241f;
  --surface-hover: #2d2d27;
  --border: #38382f;
  --border-strong: #565645;
  --text: #f4f0e6;
  --text-muted: #b8b1a3;
  --text-subtle: #827b70;
  --accent: #d8ff5f;
  --accent-hover: #c8f047;
  --accent-text: #11130b;
  --danger: #ff6b8a;
  --danger-soft: rgba(255, 107, 138, 0.14);
  --success: #6ee7a8;
  --success-soft: rgba(110, 231, 168, 0.14);
  --warning: #ffd166;
  --warning-soft: rgba(255, 209, 102, 0.14);
  --info: #78a8ff;
  --info-soft: rgba(120, 168, 255, 0.14);
  --violet: #b79cff;
  --violet-soft: rgba(183, 156, 255, 0.14);
  --focus: #d8ff5f;
  --scrollbar: #575244;
  --scrollbar-hover: #746d5c;
  --header-bg: rgba(16, 16, 14, 0.86);
  --shadow: 0 18px 60px rgba(0, 0, 0, 0.42);
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: var(--page-bg);
  color: var(--text);
  min-width: 320px;
  overflow-x: hidden;
}

button,
input,
select,
textarea {
  font: inherit;
}

#app {
  min-height: 100vh;
  min-height: 100dvh;
}

.theme-toggle {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 2000;
  width: 42px;
  height: 42px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface-raised);
  color: var(--text);
  box-shadow: var(--shadow);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s, transform 0.1s;
}

.theme-toggle:hover {
  background: var(--surface-hover);
  border-color: var(--border-strong);
}

.theme-toggle:active {
  transform: scale(0.98);
}

.loading-screen {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100vh;
  min-height: 100dvh;
  font-size: 16px;
  color: var(--text-subtle);
  background: var(--page-bg);
}

@media (max-width: 640px) {
  .theme-toggle {
    right: 12px;
    bottom: 12px;
    width: 40px;
    height: 40px;
  }
}
</style>
