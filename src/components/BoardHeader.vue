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
  }
})

const emit = defineEmits(['toggle-search', 'update:searchQuery', 'close-search', 'open-column-modal', 'update:sortKey', 'update:filterKey'])
</script>

<template>
  <div class="main-header">
    <div class="main-header-top">МОЙ ПРОЕКТ</div>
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
  </div>
</template>

<style scoped>
.main-header {
  margin-bottom: 28px;
}

.main-header-top {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: var(--text-subtle);
  margin-bottom: 6px;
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
