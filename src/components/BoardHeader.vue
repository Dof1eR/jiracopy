<script setup>
const props = defineProps({
  isSearchOpen: {
    type: Boolean,
    default: false
  },
  searchQuery: {
    type: String,
    default: ''
  },
  canCreateColumn: {
    type: Boolean,
    default: true
  },
  sortKey: {
    type: String,
    default: 'created_desc'
  },
  filterKey: {
    type: String,
    default: 'all'
  },
  assigneeFilter: {
    type: String,
    default: 'all'
  },
  assigneeItems: {
    type: Object,
    default: () => ({ totalCount: 0, unassignedCount: 0, members: [] })
  },
  realtimeStatus: {
    type: String,
    default: 'disconnected'
  }
})

const emit = defineEmits([
  'toggle-search',
  'update:searchQuery',
  'close-search',
  'open-column-modal',
  'update:sortKey',
  'update:filterKey',
  'update:assigneeFilter'
])

const toggleAssignee = (value) => {
  emit('update:assigneeFilter', props.assigneeFilter === value ? 'all' : value)
}
</script>

<template>
  <div class="main-header">
    <div class="main-header-top">
      <span>МОЙ ПРОЕКТ</span>
      <span
        class="realtime-pill"
        :class="`realtime-pill--${props.realtimeStatus}`"
        :title="props.realtimeStatus === 'connected' ? 'WebSocket подключён: изменения обновляются в реальном времени' : 'Подключение к WebSocket...'"
      >
        <span class="realtime-dot"></span>
        {{ props.realtimeStatus === 'connected' ? 'Live' : props.realtimeStatus === 'connecting' ? 'Подключение...' : 'Офлайн' }}
      </span>
    </div>
    <div class="main-header-row">
      <h1 class="main-title">Доска задач</h1>
      <div class="main-actions">
        <div class="search-wrap" :class="{ 'search-wrap--open': props.isSearchOpen }">
          <button class="btn-search" @click="emit('toggle-search')">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <span v-if="!props.isSearchOpen">Поиск</span>
          </button>
          <input
            v-if="props.isSearchOpen"
            :value="props.searchQuery"
            class="search-input"
            placeholder="Поиск задач..."
            autofocus
            @input="emit('update:searchQuery', $event.target.value)"
            @keydown.escape="emit('close-search')"
          />
          <button v-if="props.isSearchOpen" class="search-close" @click="emit('close-search')">×</button>
        </div>
        <select class="sort-select" :value="props.sortKey" @change="emit('update:sortKey', $event.target.value)">
          <option value="order">Без сортировки</option>
          <option value="priority_desc">По приоритету</option>
          <option value="assignee_asc">По исполнителю</option>
          <option value="created_desc">Новые сверху</option>
          <option value="deadline_asc">По дедлайну</option>
          <option value="updated_desc">По обновлению</option>
          <option value="status_asc">По статусу</option>
          <option value="tags_asc">По тегам</option>
        </select>
        <select class="sort-select" :value="props.filterKey" @change="emit('update:filterKey', $event.target.value)">
          <option value="all">Все задачи</option>
          <option value="mine">Только мои</option>
          <option value="overdue">Просроченные</option>
          <option value="bug">Только bug</option>
          <option value="feature">Только feature</option>
          <option value="frontend">Только frontend</option>
          <option value="backend">Только backend</option>
        </select>
        <button v-if="props.canCreateColumn" class="btn-create" @click="emit('open-column-modal')">
          + Добавить колонку
        </button>
      </div>
    </div>

    <div
      v-if="props.assigneeItems.members.length > 0 || props.assigneeItems.unassignedCount > 0"
      class="assignee-bar"
      role="group"
      aria-label="Фильтр по исполнителям"
    >
      <span class="assignee-bar-label">ИСПОЛНИТЕЛИ</span>
      <button
        type="button"
        class="assignee-chip"
        :class="{ 'assignee-chip--active': props.assigneeFilter === 'all' }"
        @click="emit('update:assigneeFilter', 'all')"
      >
        <span class="assignee-chip-name">Все</span>
        <span class="assignee-chip-count">{{ props.assigneeItems.totalCount }}</span>
      </button>

      <button
        v-for="member in props.assigneeItems.members"
        :key="member.userId"
        type="button"
        class="assignee-chip"
        :class="{ 'assignee-chip--active': props.assigneeFilter === member.userId }"
        :title="member.email ? `${member.name} (${member.email})` : member.name"
        @click="toggleAssignee(member.userId)"
      >
        <span class="assignee-chip-avatar">{{ member.initials }}</span>
        <span class="assignee-chip-name">{{ member.name }}{{ member.isCurrentUser ? ' (вы)' : '' }}</span>
        <span class="assignee-chip-count">{{ member.count }}</span>
      </button>

      <button
        type="button"
        class="assignee-chip assignee-chip--unassigned"
        :class="{ 'assignee-chip--active': props.assigneeFilter === 'unassigned' }"
        @click="toggleAssignee('unassigned')"
      >
        <span class="assignee-chip-avatar assignee-chip-avatar--unassigned">?</span>
        <span class="assignee-chip-name">Не назначены</span>
        <span class="assignee-chip-count">{{ props.assigneeItems.unassignedCount }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.main-header {
  margin-bottom: 16px;
}

.main-header-top {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: var(--text-subtle);
  margin-bottom: 6px;
}

.realtime-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.02em;
  background: var(--surface-soft);
  border: 1px solid var(--border);
  color: var(--text-subtle);
}

.realtime-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.realtime-pill--connected {
  color: var(--success);
  background: var(--success-soft);
  border-color: transparent;
}

.realtime-pill--connecting {
  color: var(--warning);
  background: var(--warning-soft);
  border-color: transparent;
}

.main-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.main-title {
  font-size: 26px;
  font-weight: 500;
  letter-spacing: -0.02em;
  margin: 0;
}

.main-actions {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
}

.search-wrap {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.search-wrap--open {
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 2px 4px;
}

.btn-search {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-raised);
  font-size: 13px;
  font-family: inherit;
  color: var(--text-muted);
  cursor: pointer;
  transition: border-color 0.15s;
  white-space: nowrap;
}

.search-wrap--open .btn-search {
  border: none;
  padding: 5px 8px;
}

.btn-search:hover { border-color: var(--text-subtle); }

.search-input {
  border: none;
  outline: none;
  font-size: 13px;
  font-family: inherit;
  color: var(--text);
  width: 180px;
  background: transparent;
  padding: 5px 4px;
  min-width: 0;
}

.search-close {
  background: none;
  border: none;
  font-size: 18px;
  color: var(--text-subtle);
  cursor: pointer;
  padding: 0 4px;
  line-height: 1;
}

.search-close:hover { color: var(--text); }

.sort-select {
  padding: 7px 12px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-raised);
  font-size: 13px;
  font-family: inherit;
  color: var(--text-muted);
}

.btn-create {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 7px 16px;
  border: none;
  border-radius: 6px;
  background: var(--accent);
  color: var(--accent-text);
  font-size: 13px;
  font-family: inherit;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s;
}

.btn-create:hover { background: var(--accent-hover); }

.assignee-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--border);
}

.assignee-bar-label {
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: var(--text-subtle);
  margin-right: 4px;
}

.assignee-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px 4px 6px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface-soft);
  color: var(--text-muted);
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s, color 0.15s;
  max-width: 220px;
}

.assignee-chip:hover {
  border-color: var(--border-strong);
  color: var(--text);
}

.assignee-chip--active {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-text);
}

.assignee-chip--active:hover {
  background: var(--accent-hover);
  border-color: var(--accent-hover);
  color: var(--accent-text);
}

.assignee-chip-avatar {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: conic-gradient(#a78bfa, #60a5fa, #f472b6, #a78bfa);
  color: #fff;
  font-size: 9px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.assignee-chip-avatar--unassigned {
  background: transparent;
  border: 1px dashed currentColor;
  color: inherit;
}

.assignee-chip-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.assignee-chip-count {
  font-size: 11px;
  font-weight: 500;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--surface-raised);
  color: var(--text-subtle);
  flex-shrink: 0;
}

.assignee-chip--active .assignee-chip-count {
  background: rgba(255, 255, 255, 0.22);
  color: var(--accent-text);
}

@media (max-width: 1100px) {
  .main-header {
    margin-bottom: 20px;
  }

  .main-header-row {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .main-actions {
    width: 100%;
    flex-wrap: wrap;
    justify-content: flex-start;
  }

  .search-wrap {
    flex: 1 1 220px;
  }

  .search-wrap--open {
    flex: 2 1 280px;
  }

  .search-wrap--open .search-input {
    width: 100%;
  }

  .sort-select {
    flex: 1 1 160px;
    min-width: 0;
  }

  .btn-create {
    flex: 1 1 190px;
    justify-content: center;
  }
}

@media (max-width: 560px) {
  .main-header-top {
    margin-bottom: 4px;
  }

  .main-title {
    font-size: 22px;
  }

  .main-actions {
    gap: 8px;
  }

  .search-wrap,
  .search-wrap--open,
  .sort-select,
  .btn-create {
    flex: 1 1 100%;
    width: 100%;
  }

  .search-wrap {
    justify-content: stretch;
  }

  .btn-search {
    justify-content: center;
  }

  .search-wrap:not(.search-wrap--open) .btn-search {
    width: 100%;
  }

  .search-wrap--open {
    padding: 3px 6px;
  }

  .search-wrap--open .btn-search {
    flex: 0 0 auto;
  }

  .search-input {
    flex: 1;
    width: auto;
  }

  .sort-select,
  .btn-create {
    min-height: 38px;
  }
}
</style>
