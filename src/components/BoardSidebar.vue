<script setup>
import { computed } from 'vue';
import TelegramConnect from './TelegramConnect.vue';
import { useAuthStore } from '../stores/authStore';

const authStore = useAuthStore();
const props = defineProps({
  userName: {
    type: String,
    default: ''
  },
  userInitials: {
    type: String,
    default: ''
  },
  workspaces: {
    type: Array,
    default: () => []
  },
  activeWorkspaceId: {
    type: String,
    default: null
  },
  activeWorkspaceName: {
    type: String,
    default: ''
  },
  activeWorkspaceRole: {
    type: String,
    default: ''
  },
  membersCount: {
    type: Number,
    default: 0
  },
  canManageWorkspace: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['logout', 'select-workspace', 'create-workspace', 'manage-members', 'delete-workspace'])

// Получаем имя пользователя из authStore (для Google OAuth)
const displayName = computed(() => {
  // Сначала пробуем взять из props (передано из Board.vue)
  if (props.userName) return props.userName
  // Если нет, берем из authStore
  if (authStore.user?.user_metadata?.full_name) return authStore.user.user_metadata.full_name
  if (authStore.user?.user_metadata?.name) return authStore.user.user_metadata.name
  if (authStore.user?.email) return authStore.user.email
  return 'Пользователь'
})

// Получаем инициалы пользователя
const displayInitials = computed(() => {
  if (props.userInitials) return props.userInitials
  const name = displayName.value
  if (name && name !== 'Пользователь' && name !== authStore.user?.email) {
    return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
  }
  if (authStore.user?.email) {
    return authStore.user.email.slice(0, 2).toUpperCase()
  }
  return 'U'
})
</script>

<template>
  <aside class="sidebar">
    <div class="sidebar-logo">
      <div class="logo-avatar"></div>
    </div>

    <div class="workspace-switcher">
      <div class="nav-section-label">WORKSPACE</div>

      <select
        class="workspace-select"
        :value="props.activeWorkspaceId"
        @change="emit('select-workspace', $event.target.value)"
      >
        <option
          v-for="workspace in props.workspaces"
          :key="workspace.id"
          :value="workspace.id"
        >
          {{ workspace.name }} ({{ workspace.role }})
        </option>
      </select>

      <div v-if="props.activeWorkspaceName" class="workspace-summary">
        <div class="workspace-name">{{ props.activeWorkspaceName }}</div>
        <div class="workspace-meta">
          <span class="role-badge" :class="`role-badge--${props.activeWorkspaceRole || 'member'}`">
            {{ props.activeWorkspaceRole || 'member' }}
          </span>
          <span class="members-count">{{ props.membersCount }} участник(ов)</span>
        </div>
      </div>

      <div class="workspace-actions">
        <button v-if="props.canManageWorkspace" class="workspace-create-btn" @click="emit('create-workspace')">
          + Новый workspace
        </button>
        <button v-if="props.activeWorkspaceId" class="workspace-secondary-btn" @click="emit('manage-members')">
          Участники
        </button>
        <button v-if="props.canManageWorkspace" class="workspace-danger-btn" @click="emit('delete-workspace')">
          Удалить workspace
        </button>
      </div>
    </div>

    <nav class="sidebar-nav">
      <div class="nav-section-label">ПЛАНИРОВАНИЕ</div>
      <a class="nav-item nav-item--active" href="#">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="4" rx="1"/><rect x="3" y="10" width="8" height="11" rx="1"/><rect x="14" y="10" width="7" height="5" rx="1"/></svg>
        Доска
      </a>
    </nav>

    <TelegramConnect />

    <div class="sidebar-user">
      <div class="sidebar-user-avatar">{{ displayInitials }}</div>
      <div class="sidebar-user-info">
        <div class="sidebar-user-name">{{ displayName }}</div>
        <div class="sidebar-user-role" @click="emit('logout')">Выйти</div>
      </div>
    </div>
  </aside>
</template>

<style scoped>

.sidebar {
  width: 240px;
  flex-shrink: 0;
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  padding: 20px 0;
  background: var(--surface-raised);
  min-width: 0;
}

.sidebar-logo {
  padding: 0 16px 20px;
}

.logo-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: conic-gradient(#a78bfa, #60a5fa, #f472b6, #a78bfa);
}

.workspace-switcher {
  padding: 0 16px 16px;
}

.workspace-select {
  width: 100%;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 9px 28px 9px 10px; /* Добавляем padding-right для стрелки */
  font: inherit;
  background: var(--surface-raised);
  appearance: none; /* Убираем стандартную стрелку */
  background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
  background-repeat: no-repeat;
  background-position: right 8px center;
  background-size: 16px;
  cursor: pointer;
}

.workspace-summary {
  margin-top: 10px;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface-soft);
}

.workspace-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
  line-height: 1.25;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.workspace-meta {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.role-badge,
.members-count {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 4px 8px;
  font-size: 10px;
  font-weight: 500;
}

.role-badge--owner { background: var(--success-soft); color: var(--success); }
.role-badge--admin { background: var(--info-soft); color: var(--info); }
.role-badge--member { background: var(--surface-hover); color: var(--text-muted); }
.members-count { background: var(--surface-raised); color: var(--text-muted); border: 1px solid var(--border); }

.workspace-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
}

.workspace-create-btn,
.workspace-secondary-btn {
  width: 100%;
  border-radius: 8px;
  padding: 8px 10px;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.workspace-create-btn {
  border: 1px dashed #d1d5db;
  background: var(--surface-raised);
}

.workspace-secondary-btn {
  border: 1px solid var(--border);
  background: var(--surface-raised);
  color: var(--text-muted);
}

.workspace-danger-btn {
  width: 100%;
  border-radius: 8px;
  padding: 8px 10px;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  border: 1px solid #ffe0e6;
  background: var(--danger-soft);
  color: var(--danger);
}

.sidebar-nav {
  flex: 1;
  padding: 0 8px;
}

.nav-section-label {
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: var(--text-subtle);
  padding: 0 8px;
  margin-bottom: 6px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border-radius: 6px;
  font-size: 13px;
  color: var(--text-muted);
  text-decoration: none;
  transition: background 0.15s, color 0.15s;
  margin-bottom: 2px;
  cursor: pointer;
}

.nav-item:hover { background: var(--surface-hover); color: var(--text); }
.nav-item--active { background: var(--surface-soft); color: var(--text); font-weight: 500; }

.sidebar-user {
  padding: 16px;
  border-top: 1px solid var(--border);
  display: flex;
  align-items: center;
  gap: 10px;
}

.sidebar-user-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: conic-gradient(#a78bfa, #60a5fa, #f472b6, #a78bfa);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 500;
  color: white;
  flex-shrink: 0;
}

.sidebar-user-name {
  font-size: 12px;
  font-weight: 500;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 150px;
}

.sidebar-user-role {
  font-size: 11px;
  color: var(--text-subtle);
  transition: color 0.15s;
}

.sidebar-user-role:hover { color: var(--danger); }

@media (max-width: 900px) {
  .sidebar {
    width: 100%;
    max-height: 44vh;
    border-right: none;
    border-bottom: 1px solid var(--border);
    padding: 14px 16px;
    overflow-y: auto;
    gap: 12px;
    -webkit-overflow-scrolling: touch;
  }

  .sidebar-logo {
    display: none;
  }

  .workspace-switcher {
    padding: 0;
    display: grid;
    grid-template-columns: minmax(190px, 1fr) minmax(220px, 1.2fr);
    gap: 10px 12px;
    align-items: start;
  }

  .workspace-switcher > .nav-section-label {
    grid-column: 1 / -1;
    padding: 0;
    margin-bottom: 0;
  }

  .workspace-summary {
    margin-top: 0;
  }

  .workspace-actions {
    grid-column: 1 / -1;
    flex-direction: row;
    flex-wrap: wrap;
  }

  .workspace-create-btn,
  .workspace-secondary-btn,
  .workspace-danger-btn {
    width: auto;
    flex: 1 1 160px;
  }

  .sidebar-nav {
    flex: 0;
    padding: 0;
  }

  .sidebar-user {
    padding: 12px 0 0;
  }

  .sidebar-user-name {
    max-width: none;
  }
}

@media (max-width: 560px) {
  .sidebar {
    max-height: 46vh;
    padding: 12px;
  }

  .workspace-switcher {
    grid-template-columns: 1fr;
  }

  .workspace-actions {
    flex-direction: column;
  }

  .workspace-create-btn,
  .workspace-secondary-btn,
  .workspace-danger-btn {
    width: 100%;
    flex-basis: auto;
  }

  .sidebar-user-name {
    max-width: calc(100vw - 92px);
  }
}
</style>
