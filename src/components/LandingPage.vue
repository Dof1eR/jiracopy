<template>
  <div class="landing">
    <header class="header">
      <div class="header-inner">
        <div class="header-logo">
          <div class="logo-dot"></div>
          <span class="logo-name">Доска</span>
        </div>
        <nav class="header-nav">
          <a href="#preview">Продукт</a>
          <a href="#preview">Доска</a>
          <a href="#start">Старт</a>
        </nav>
        <div class="header-actions">
          <button class="btn-login" @click="goLogin">Войти</button>
          <button class="btn-signup" @click="goRegister">Регистрация</button>
        </div>
      </div>
    </header>

    <section class="hero">
      <div class="hero-badge">
        <span class="badge-dot"></span>
        Рабочая канбан-доска
      </div>

      <h1 class="hero-title">
        Задачи, колонки, участники.<br>Без лишнего шума.
      </h1>
      <p class="hero-sub">
        Собирайте рабочий процесс в колонках, назначайте исполнителей, ставьте дедлайны
        и переключайтесь между светлой и темной темой.
      </p>
    </section>

    <section id="preview" class="app-preview">
      <div class="preview-board">
        <aside class="preview-sidebar">
          <div class="preview-logo"></div>
          <div class="preview-section-label">WORKSPACE</div>
          <div class="preview-select">Мой проект</div>
          <div class="preview-workspace-card">
            <div class="preview-workspace-name">Мой проект</div>
            <div class="preview-workspace-meta">
              <span class="preview-role">owner</span>
              <span class="preview-members">3 участника</span>
            </div>
          </div>
          <button class="preview-sidebar-button">+ Новый workspace</button>
          <button class="preview-sidebar-button preview-sidebar-button--secondary">Участники</button>

          <nav class="preview-nav">
            <div class="preview-section-label">ПЛАНИРОВАНИЕ</div>
            <div class="preview-nav-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <rect x="3" y="3" width="18" height="4" rx="1" />
                <rect x="3" y="10" width="8" height="11" rx="1" />
                <rect x="14" y="10" width="7" height="5" rx="1" />
              </svg>
              Доска
            </div>
          </nav>

          <div class="preview-user">
            <div class="preview-avatar">TG</div>
            <div class="preview-user-info">
              <div class="preview-user-name">test@gmail.com</div>
              <div class="preview-user-action">Выйти</div>
            </div>
          </div>
        </aside>

        <main class="preview-main">
          <div class="preview-header">
            <div>
              <div class="preview-kicker">МОЙ ПРОЕКТ</div>
              <h2 class="preview-title">Доска задач</h2>
            </div>
            <div class="preview-actions">
              <button class="preview-tool">Поиск</button>
              <button class="preview-tool">Без сортировки</button>
              <button class="preview-tool">Все задачи</button>
              <button class="preview-create">+ Добавить колонку</button>
            </div>
          </div>

          <div class="preview-columns">
            <div class="preview-column" v-for="col in previewData" :key="col.title">
              <div class="preview-column-header">
                <span>{{ col.title }}</span>
                <span>{{ col.tasks.length }}</span>
              </div>

              <div class="preview-card" v-for="task in col.tasks" :key="task.title">
                <div class="preview-card-title">{{ task.title }}</div>
                <div class="preview-badges">
                  <span class="preview-badge" :class="`preview-badge--${task.priorityClass}`">{{ task.priority }}</span>
                  <span class="preview-badge" :class="`preview-badge--${task.statusClass}`">{{ task.status }}</span>
                  <span v-if="task.deadline" class="preview-badge" :class="`preview-badge--${task.deadlineClass}`">
                    {{ task.deadline }}
                  </span>
                  <span v-for="tag in task.tags" :key="tag" class="preview-badge preview-badge--tag">#{{ tag }}</span>
                </div>
                <div class="preview-card-meta-label">ОПИСАНИЕ</div>
                <div class="preview-card-meta-value">{{ task.description }}</div>
                <div class="preview-card-footer">
                  <span class="preview-assignee">{{ task.assignee }}</span>
                  <span class="preview-card-avatar">{{ task.initials }}</span>
                </div>
              </div>

              <button class="preview-add-task">+ Новая задача</button>
            </div>
          </div>
        </main>
      </div>
    </section>

    <section id="start" class="try-section">
      <button class="try-btn" @click="goRegister">
        Попробовать бесплатно
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="5" y1="12" x2="19" y2="12" />
          <polyline points="12 5 19 12 12 19" />
        </svg>
      </button>
    </section>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()
const goLogin = () => router.push({ name: 'login' })
const goRegister = () => router.push({ name: 'register' })

const previewData = [
  {
    title: 'TO DO',
    tasks: [
      {
        title: 'Подготовить макет лендинга',
        priority: 'medium',
        priorityClass: 'medium',
        status: 'todo',
        statusClass: 'todo',
        deadline: '22 апр.',
        deadlineClass: 'deadline-normal',
        tags: ['frontend'],
        description: 'Собрать экран приветствия и демо доски.',
        assignee: 'Тест',
        initials: 'TG'
      },
      {
        title: 'Проверить авторизацию Supabase',
        priority: 'high',
        priorityClass: 'high',
        status: 'todo',
        statusClass: 'todo',
        deadline: 'сегодня',
        deadlineClass: 'deadline-soon',
        tags: ['backend'],
        description: 'Убедиться, что сессия не инициализируется дважды.',
        assignee: 'Тест',
        initials: 'TG'
      }
    ]
  },
  {
    title: 'IN PROGRESS',
    tasks: [
      {
        title: 'Темная и светлая тема',
        priority: 'critical',
        priorityClass: 'critical',
        status: 'inprogress',
        statusClass: 'inprogress',
        deadline: 'просрочено',
        deadlineClass: 'deadline-overdue',
        tags: ['frontend', 'feature'],
        description: 'Переключатель темы, токены цветов и адаптация модалок.',
        assignee: 'Тест',
        initials: 'TG'
      }
    ]
  },
  {
    title: 'DONE',
    tasks: [
      {
        title: 'Drag and drop задач',
        priority: 'low',
        priorityClass: 'low',
        status: 'done',
        statusClass: 'done',
        deadline: null,
        deadlineClass: 'deadline-none',
        tags: ['feature'],
        description: 'Перемещение карточек между колонками с сохранением порядка.',
        assignee: 'Тест',
        initials: 'TG'
      }
    ]
  }
]
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,wght@0,300;0,400;0,500;1,300&display=swap');

* { box-sizing: border-box; }

.landing {
  min-height: 100vh;
  background: var(--surface-soft);
  font-family: 'DM Sans', sans-serif;
  color: var(--text);
}

.header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: var(--header-bg);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border);
}

.header-inner {
  max-width: 1120px;
  margin: 0 auto;
  padding: 0 32px;
  height: 52px;
  display: flex;
  align-items: center;
  gap: 40px;
}

.header-logo {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 500;
  color: var(--text);
  flex-shrink: 0;
}

.logo-dot,
.preview-logo,
.preview-avatar,
.preview-card-avatar {
  background: conic-gradient(#a78bfa, #60a5fa, #f472b6, #a78bfa);
}

.logo-dot {
  width: 22px;
  height: 22px;
  border-radius: 50%;
}

.header-nav {
  display: flex;
  gap: 28px;
  flex: 1;
}

.header-nav a {
  font-size: 13px;
  color: var(--text-muted);
  text-decoration: none;
  transition: color 0.15s;
}

.header-nav a:hover { color: var(--text); }

.header-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.btn-login {
  background: none;
  border: none;
  font-size: 13px;
  font-family: inherit;
  color: var(--text-muted);
  cursor: pointer;
  padding: 6px 12px;
  border-radius: 6px;
  transition: color 0.15s;
}

.btn-login:hover { color: var(--text); }

.btn-signup {
  background: var(--accent);
  color: var(--accent-text);
  border: none;
  padding: 7px 16px;
  border-radius: 20px;
  font-size: 13px;
  font-family: inherit;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s;
}

.btn-signup:hover { background: var(--accent-hover); }

.hero {
  max-width: 760px;
  margin: 0 auto;
  padding: 72px 32px 44px;
  text-align: center;
}

.hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-muted);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 5px 14px;
  margin-bottom: 32px;
  background: var(--surface-raised);
}

.badge-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--success);
  flex-shrink: 0;
}

.hero-title {
  font-size: 46px;
  font-weight: 500;
  letter-spacing: -0.03em;
  line-height: 1.15;
  color: var(--text);
  margin: 0 0 20px;
}

.hero-sub {
  font-size: 15px;
  color: var(--text-muted);
  line-height: 1.65;
  margin: 0;
}

.app-preview {
  max-width: 1180px;
  margin: 0 auto;
  padding: 40px 32px 0;
}

.preview-board {
  height: 520px;
  display: flex;
  overflow: hidden;
  background: var(--surface-raised);
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: var(--shadow);
}

.preview-sidebar {
  width: 240px;
  flex-shrink: 0;
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  padding: 20px 16px 16px;
}

.preview-logo {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  margin-bottom: 20px;
}

.preview-section-label {
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: var(--text-subtle);
  margin-bottom: 6px;
}

.preview-select {
  width: 100%;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 9px 10px;
  font-size: 13px;
  color: var(--text);
  background: var(--surface-raised);
  margin-bottom: 10px;
}

.preview-workspace-card {
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface-soft);
  margin-bottom: 10px;
}

.preview-workspace-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
  margin-bottom: 8px;
}

.preview-workspace-meta {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.preview-role,
.preview-members {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 4px 8px;
  font-size: 10px;
  font-weight: 500;
}

.preview-role {
  color: var(--success);
  background: var(--success-soft);
}

.preview-members {
  color: var(--text-muted);
  background: var(--surface-raised);
  border: 1px solid var(--border);
}

.preview-sidebar-button {
  width: 100%;
  border: 1px dashed var(--border-strong);
  border-radius: 8px;
  padding: 8px 10px;
  background: var(--surface-raised);
  color: var(--text);
  font: inherit;
  font-size: 12px;
  margin-bottom: 8px;
}

.preview-sidebar-button--secondary {
  border-style: solid;
  color: var(--text-muted);
}

.preview-nav {
  flex: 1;
  padding-top: 12px;
}

.preview-nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border-radius: 6px;
  background: var(--surface-soft);
  color: var(--text);
  font-size: 13px;
  font-weight: 500;
}

.preview-user {
  border-top: 1px solid var(--border);
  padding-top: 16px;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.preview-avatar,
.preview-card-avatar {
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.preview-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  font-size: 11px;
  font-weight: 500;
}

.preview-user-info {
  min-width: 0;
}

.preview-user-name {
  font-size: 12px;
  font-weight: 500;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.preview-user-action {
  font-size: 11px;
  color: var(--text-subtle);
}

.preview-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 32px 32px 0;
}

.preview-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 28px;
}

.preview-kicker {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: var(--text-subtle);
  margin-bottom: 6px;
}

.preview-title {
  font-size: 26px;
  font-weight: 500;
  letter-spacing: -0.02em;
  line-height: 1.1;
  margin: 0;
  color: var(--text);
}

.preview-actions {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.preview-tool,
.preview-create {
  border-radius: 6px;
  padding: 7px 12px;
  font: inherit;
  font-size: 13px;
  white-space: nowrap;
}

.preview-tool {
  border: 1px solid var(--border);
  background: var(--surface-raised);
  color: var(--text-muted);
}

.preview-create {
  border: none;
  background: var(--accent);
  color: var(--accent-text);
  font-weight: 500;
}

.preview-columns {
  flex: 1;
  display: flex;
  min-height: 0;
}

.preview-column {
  flex: 1;
  min-width: 0;
  padding: 0 16px 24px;
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
}

.preview-column:last-child {
  border-right: none;
}

.preview-column-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 16px;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--border);
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.07em;
}

.preview-column-header span:first-child {
  flex: 1;
}

.preview-card {
  background: var(--surface-raised);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 14px;
  margin-bottom: 8px;
}

.preview-card-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
  line-height: 1.4;
  margin-bottom: 10px;
}

.preview-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 8px;
}

.preview-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-weight: 500;
  padding: 2px 7px;
  border-radius: 20px;
  white-space: nowrap;
}

.preview-badge--critical,
.preview-badge--deadline-overdue { color: var(--danger); background: var(--danger-soft); }
.preview-badge--high,
.preview-badge--medium,
.preview-badge--deadline-soon { color: var(--warning); background: var(--warning-soft); }
.preview-badge--low { color: var(--info); background: var(--info-soft); }
.preview-badge--todo,
.preview-badge--deadline-none { color: var(--text-muted); background: var(--surface-hover); }
.preview-badge--inprogress { color: var(--info); background: var(--info-soft); }
.preview-badge--done,
.preview-badge--deadline-normal { color: var(--success); background: var(--success-soft); }
.preview-badge--tag { color: var(--violet); background: var(--violet-soft); }

.preview-card-meta-label {
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0.07em;
  color: var(--text-subtle);
  margin-bottom: 3px;
}

.preview-card-meta-value {
  font-size: 12px;
  color: var(--text-muted);
  line-height: 1.4;
  margin-bottom: 12px;
}

.preview-card-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.preview-assignee {
  max-width: 56px;
  font-size: 9px;
  color: var(--text-subtle);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.preview-card-avatar {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  font-size: 8px;
  font-weight: 500;
}

.preview-add-task {
  margin-top: 4px;
  padding: 7px 0;
  border: none;
  background: none;
  color: var(--text-subtle);
  font: inherit;
  font-size: 12px;
  text-align: left;
}

.try-section {
  text-align: center;
  padding: 56px 32px 80px;
}

.try-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: none;
  border: none;
  font-size: 15px;
  font-family: inherit;
  font-weight: 500;
  color: var(--text);
  cursor: pointer;
  padding: 0;
  transition: gap 0.2s;
  text-decoration: underline;
  text-underline-offset: 4px;
  text-decoration-color: var(--text-subtle);
}

.try-btn:hover {
  gap: 14px;
  text-decoration-color: var(--text);
}

@media (max-width: 900px) {
  .header-nav {
    display: none;
  }

  .hero-title {
    font-size: 34px;
  }

  .preview-board {
    height: auto;
    min-height: 520px;
  }

  .preview-sidebar {
    display: none;
  }

  .preview-main {
    padding: 24px 20px 0;
  }

  .preview-header {
    flex-direction: column;
  }

  .preview-actions {
    justify-content: flex-start;
  }
}

@media (max-width: 680px) {
  .header-inner {
    padding: 0 18px;
    gap: 14px;
  }

  .header-actions {
    margin-left: auto;
  }

  .btn-login {
    display: none;
  }

  .hero {
    padding: 48px 20px 30px;
  }

  .app-preview {
    padding: 28px 14px 0;
  }

  .preview-actions {
    display: none;
  }

  .preview-columns {
    flex-direction: column;
  }

  .preview-column {
    border-right: none;
    padding: 0 0 20px;
  }
}
</style>
