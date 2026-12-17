<script setup>
import { ref, watch, computed, nextTick, onMounted, onUnmounted } from 'vue'

const props = defineProps({
  task: Object,
  columnId: Number,
  columns: { type: Array, default: () => [] },
  members: { type: Array, default: () => [] },
  historyItems: { type: Array, default: () => [] },
  activeWorkspaceRole: { type: String, default: '' },
  canManageAssignee: { type: Boolean, default: false },
  canDeleteTask: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'save', 'delete', 'auto-save'])

const isEditMode = computed(() => !!props.task?.id)

// Данные формы
const title = ref('')
const description = ref('')
const priority = ref('Средний')
const status = ref('К выполнению')
const releaseVer = ref('')
const subtasks = ref([])
const comments = ref([])
const newSubtask = ref('')
const newComment = ref('')
const activeTab = ref('comments')

// Данные для автоматического сохранения
const assigneeUserId = ref(null)
const deadline = ref('')
const selectedTags = ref([])

// Состояние автосохранения
const isSaving = ref(false)
const lastSaved = ref(null)
let saveTimeout = null
let isSyncingFromProps = false

const priorities = ['Низкий', 'Средний', 'Высокий', 'Критический']
const statuses = ['К выполнению', 'В работе', 'На проверке', 'Готово']
const availableTags = ['bug', 'feature', 'frontend', 'backend']

const priorityIcon = (p) => ({ 'Критический': '▲▲', 'Высокий': '▲', 'Средний': '●', 'Низкий': '▼' }[p] || '●')
const priorityClass = (p) => ({ 'Критический': 'badge--critical', 'Высокий': 'badge--high', 'Средний': 'badge--medium', 'Низкий': 'badge--low' }[p] || '')
const statusIcon = (s) => ({ 'К выполнению': '○', 'В работе': '◑', 'На проверке': '◕', 'Готово': '●' }[s] || '○')
const statusClass = (s) => ({ 'К выполнению': 'badge--todo', 'В работе': 'badge--inprogress', 'На проверке': 'badge--review', 'Готово': 'badge--done' }[s] || '')

const completedSubtasks = computed(() => subtasks.value.filter(s => s.done).length)
const taskId = computed(() => props.task?.id ? 'TAS-' + String(props.task.id).slice(-3) : '')
const canEditTitleDescription = computed(() => ['owner', 'admin'].includes(props.activeWorkspaceRole))
const canEditMeta = computed(() => ['owner', 'admin'].includes(props.activeWorkspaceRole))
const canManageSubtasks = computed(() => ['owner', 'admin', 'member'].includes(props.activeWorkspaceRole))

const assigneeOptions = computed(() => props.members.map(member => ({
  userId: member.user_id,
  role: member.role,
  name: member.profile?.name || 'Без имени',
  email: member.profile?.email || member.user_id
})))

const deadlineState = computed(() => {
  if (!deadline.value) return 'none'
  const now = new Date()
  const dueDate = new Date(deadline.value)
  const diffHours = (dueDate.getTime() - now.getTime()) / 36e5
  if (diffHours < 0) return 'overdue'
  if (diffHours <= 24) return 'soon'
  return 'normal'
})

import { useAuthStore } from '../stores/authStore'

const authStore = useAuthStore()

const canAssignToMe = computed(() =>
  props.canManageAssignee && !!authStore.user?.id && assigneeUserId.value !== authStore.user.id
)

const assignToMe = () => {
  if (!canAssignToMe.value) return
  assigneeUserId.value = authStore.user.id
}

const memberNameById = (userId) => {
  if (!userId) return 'Не назначен'
  const member = props.members.find(m => m.user_id === userId)
  if (!member) return userId
  return member.profile?.name || member.profile?.email || userId
}

const formatHistoryMeta = (entry) => {
  const actor = entry.actor_user_id ? memberNameById(entry.actor_user_id) : ''
  const when = timeAgo(entry.created_at)
  return actor && actor !== 'Не назначен' ? actor + ' · ' + when : when
}

const userInitials = () => {
  const name = authStore.user?.name || ''
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
}

const formatDate = (iso) => {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

const timeAgo = (iso) => {
  if (!iso) return ''
  const mins = Math.floor((Date.now() - new Date(iso)) / 60000)
  if (mins < 1) return 'только что'
  if (mins < 60) return `${mins} мин назад`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} ч назад`
  return `${Math.floor(hrs / 24)} дн назад`
}

// Функция автосохранения
const autoSave = () => {
  if (!isEditMode.value || isSyncingFromProps) return
  
  if (saveTimeout) clearTimeout(saveTimeout)
  
  saveTimeout = setTimeout(() => {
    const taskData = {
      id: props.task?.id,
      title: title.value,
      description: description.value,
      priority: priority.value,
      status: status.value,
      release_ver: releaseVer.value,
      assignee_user_id: assigneeUserId.value,
      deadline: deadline.value || null,
      tags: selectedTags.value,
      subtasks: subtasks.value,
      comments: comments.value,
      created_at: props.task?.created_at || new Date().toISOString(),
    }
    
    isSaving.value = true
    emit('auto-save', taskData)
    
    setTimeout(() => {
      isSaving.value = false
      lastSaved.value = new Date()
      setTimeout(() => {
        if (lastSaved.value && (new Date() - lastSaved.value) > 2000) {
          lastSaved.value = null
        }
      }, 2000)
    }, 300)
  }, 500)
}

const addSubtask = () => {
  if (!canManageSubtasks.value || !newSubtask.value.trim()) return
  subtasks.value.push({ id: Date.now(), text: newSubtask.value.trim(), done: false })
  newSubtask.value = ''
  autoSave()
}

const toggleSubtask = (sub) => {
  if (!canManageSubtasks.value) return
  sub.done = !sub.done
  autoSave()
}

const deleteSubtask = (id) => {
  if (!canManageSubtasks.value) return
  subtasks.value = subtasks.value.filter(s => s.id !== id)
  autoSave()
}

const addComment = () => {
  if (!newComment.value.trim()) return
  const name = authStore.user?.name || 'Пользователь'
  comments.value.push({ 
    id: Date.now(), 
    text: newComment.value.trim(), 
    author: name, 
    createdAt: new Date().toISOString() 
  })
  newComment.value = ''
  autoSave()
}

const deleteComment = (id) => {
  if (!canEditMeta.value) return;
  comments.value = comments.value.filter(c => c.id !== id);
  autoSave();
};

const saveNewTask = () => {
  if (!title.value.trim()) return
  const taskData = {
    title: title.value,
    description: description.value,
    priority: priority.value,
    status: status.value,
    release_ver: releaseVer.value,
    assignee_user_id: assigneeUserId.value,
    deadline: deadline.value || null,
    tags: selectedTags.value,
    subtasks: subtasks.value,
    comments: comments.value,
    created_at: new Date().toISOString(),
  }
  emit('save', taskData)
}

const handleClose = () => {
  if (saveTimeout) clearTimeout(saveTimeout)
  emit('close')
}

const requestDelete = () => {
  if (!props.canDeleteTask) return;
  emit('delete-request');
};

const closeEsc = (e) => { if (e.key === 'Escape') handleClose() }

const onDeadlineChange = () => {
  autoSave();
};

onMounted(() => {
  window.addEventListener('keydown', closeEsc)
})

onUnmounted(() => {
  window.removeEventListener('keydown', closeEsc)
  if (saveTimeout) clearTimeout(saveTimeout)
})

watch(() => props.task, (t) => {
  isSyncingFromProps = true
  title.value = t?.title || ''
  description.value = t?.description || ''
  priority.value = t?.priority || 'Средний'
  status.value = t?.status || 'К выполнению'
  releaseVer.value = t?.release_ver || ''
  assigneeUserId.value = t?.assignee_user_id || null
  deadline.value = t?.deadline ? String(t.deadline).slice(0, 10) : ''
  selectedTags.value = Array.isArray(t?.tags) ? [...t.tags] : []
  subtasks.value = t?.subtasks ? JSON.parse(JSON.stringify(t.subtasks)) : []
  comments.value = t?.comments ? JSON.parse(JSON.stringify(t.comments)) : []
  nextTick(() => {
    isSyncingFromProps = false
  })
}, { immediate: true })

watch([title, description, priority, status, releaseVer, assigneeUserId, selectedTags, subtasks, comments], () => {
  autoSave()
}, { deep: true })

const isMouseDownOnOverlay = ref(false);

const handleOverlayMouseDown = (event) => {
  // Запоминаем, что клик начался на оверлее
  if (event.target === event.currentTarget) {
    isMouseDownOnOverlay.value = true;
  } else {
    isMouseDownOnOverlay.value = false;
  }
};

const handleOverlayMouseUp = (event) => {
  // Закрываем только если клик начался и закончился на оверлее (не на контенте)
  if (isMouseDownOnOverlay.value && event.target === event.currentTarget) {
    handleClose();
  }
  isMouseDownOnOverlay.value = false;
};
</script>

<!-- Шаблон остается таким же, но без progress bar -->

<template>
  <div class="overlay" @mousedown="handleOverlayMouseDown" @mouseup="handleOverlayMouseUp">

    <!-- СОЗДАНИЕ -->
    <div v-if="!isEditMode" class="modal modal--create">
      <div class="modal-header">
        <span class="modal-header-title">Новая задача</span>
        <button class="btn-icon" @click="handleClose">✕</button>
      </div>

      <div class="field-group">
        <label class="field-label">НАЗВАНИЕ ЗАДАЧИ</label>
        <input class="field-input" v-model="title" placeholder="Например: Реализовать авторизацию" :disabled="!canEditTitleDescription" autofocus />
      </div>

      <div class="field-group">
        <label class="field-label">ОПИСАНИЕ</label>
        <textarea class="field-textarea" v-model="description" placeholder="Опишите задачу подробно." rows="4" :disabled="!canEditTitleDescription" />
      </div>

      <div class="field-row">
        <div class="field-group field-group--half">
          <label class="field-label">ПРИОРИТЕТ</label>
          <div class="badge-picker badge-picker--wrap">
            <button
              v-for="p in priorities" :key="p"
              type="button"
              class="badge-option"
              :class="[priorityClass(p), { 'badge-option--active': priority === p }]"
              :disabled="!canEditMeta"
              @click="canEditMeta && (priority = p)"
            >{{ priorityIcon(p) }} {{ p }}</button>
          </div>
        </div>
        <div class="field-group field-group--half">
          <label class="field-label">ВЕРСИЯ РЕЛИЗА</label>
          <input class="field-input" v-model="releaseVer" placeholder="v1.0.0" :disabled="!canEditMeta" />
        </div>
      </div>

      <div class="field-group">
        <div class="field-label-row">
          <label class="field-label">ИСПОЛНИТЕЛЬ</label>
          <button v-if="canAssignToMe" type="button" class="assign-me-btn" @click="assignToMe">
            Назначить мне
          </button>
        </div>
        <select class="field-select" v-model="assigneeUserId" :disabled="!props.canManageAssignee">
          <option :value="null">Не назначен</option>
          <option v-for="member in assigneeOptions" :key="member.userId" :value="member.userId">
            {{ member.name }} · {{ member.email }} · {{ member.role }}
          </option>
        </select>
      </div>

      <div class="field-row">
        <div class="field-group field-group--half">
          <label class="field-label">ДЕДЛАЙН</label>
          <input class="field-input" type="date" v-model="deadline" />
          <div class="deadline-indicator" :class="`deadline-indicator--${deadlineState}`">
            {{ deadline ? (deadlineState === 'overdue' ? 'Просрочено' : deadlineState === 'soon' ? 'Скоро дедлайн' : 'Дедлайн задан') : 'Без дедлайна' }}
          </div>
        </div>
        <div class="field-group field-group--half">
          <label class="field-label">ТЕГИ</label>
          <div class="tag-picker">
            <button
              v-for="tag in availableTags"
              :key="tag"
              type="button"
              class="tag-option"
              :class="{ 'tag-option--active': selectedTags.includes(tag) }"
              @click="selectedTags.includes(tag) ? selectedTags = selectedTags.filter(item => item !== tag) : selectedTags = [...selectedTags, tag]"
            >
              #{{ tag }}
            </button>
          </div>
        </div>
      </div>

      <div class="modal-footer">
        <button class="btn-cancel" @click="handleClose">Отмена</button>
        <button class="btn-submit" @click="saveNewTask" :disabled="!title.trim()">Создать задачу</button>
      </div>
    </div>

    <!-- ПРОСМОТР / РЕДАКТИРОВАНИЕ -->
    <div v-else class="modal modal--view">
      <div class="view-topbar">
        <div class="view-topbar-left">
          <span class="view-id">{{ taskId }}</span>
          <span v-if="isSaving" class="saving-indicator">Сохраняется...</span>
          <span v-else-if="lastSaved" class="saved-indicator">Сохранено</span>
        </div>
        <div class="view-topbar-actions">
          <button v-if="props.canDeleteTask" class="btn-text" @click="requestDelete">Удалить</button>
          <button class="btn-icon" @click="handleClose">✕</button>
        </div>
      </div>

      <div class="view-body">
        <div class="view-main">
          <input class="view-title-input" v-model="title" placeholder="Название задачи" :disabled="!canEditTitleDescription" />

          <div class="section-label">ОПИСАНИЕ</div>
          <textarea class="view-description" v-model="description" placeholder="Добавить описание..." rows="5" :disabled="!canEditTitleDescription" />

          <div class="section-label" style="margin-top:24px;">
            ПОДЗАДАЧИ
            <span class="subtasks-counter">{{ completedSubtasks }} из {{ subtasks.length }} выполнено</span>
          </div>
          <div class="subtasks-progress-bar">
            <div class="subtasks-progress-fill" :style="{ width: subtasks.length ? (completedSubtasks/subtasks.length*100)+'%' : '0%' }"></div>
          </div>

          <div class="subtask-item" v-for="sub in subtasks" :key="sub.id">
            <input type="checkbox" :checked="sub.done" @change="toggleSubtask(sub)" class="subtask-checkbox" :disabled="!canManageSubtasks" />
            <span class="subtask-text" :class="{ 'subtask-text--done': sub.done }">{{ sub.text }}</span>
            <button v-if="canManageSubtasks" class="subtask-delete" @click="deleteSubtask(sub.id)">✕</button>
          </div>
          <div v-if="canManageSubtasks" class="subtask-add">
            <input class="subtask-input" v-model="newSubtask" placeholder="+ Добавить подзадачу" @keyup.enter="addSubtask" />
          </div>

          <div class="activity-header">
            <span class="section-label" style="margin:0;">АКТИВНОСТЬ</span>
            <div class="activity-tabs">
              <button :class="['tab', { 'tab--active': activeTab==='comments' }]" @click="activeTab='comments'">Комментарии</button>
              <button :class="['tab', { 'tab--active': activeTab==='history' }]" @click="activeTab='history'">История</button>
            </div>
          </div>

          <div v-if="activeTab==='comments'">
            <div class="comment-compose">
              <div class="comment-avatar">{{ userInitials() }}</div>
              <div class="comment-compose-right">
                <textarea class="comment-input" v-model="newComment" placeholder="Добавить комментарий..." rows="2" />
                <div class="comment-compose-footer">
                  <button class="btn-submit btn-submit--sm" @click="addComment" :disabled="!newComment.trim()">Отправить</button>
                </div>
              </div>
            </div>
            <div class="comment-item" v-for="c in [...comments].reverse()" :key="c.id">
              <div class="comment-avatar">{{ c.author.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2) }}</div>
              <div class="comment-body">
                <div class="comment-meta">
                  <span class="comment-author">{{ c.author }}</span>
                  <span class="comment-time">{{ timeAgo(c.createdAt) }}</span>
                </div>
                <div class="comment-text">{{ c.text }}</div>
                <div v-if="canEditMeta" class="comment-actions"><button class="btn-text-sm" @click="deleteComment(c.id)">Удалить</button></div>
              </div>
            </div>
          </div>
          <div v-else>
            <div v-if="props.historyItems.length" class="history-list">
              <div v-for="entry in props.historyItems" :key="entry.id" class="history-item">
                <div class="history-item-label">{{ entry.label || entry.action_type }}</div>
                <div class="history-item-meta">{{ formatHistoryMeta(entry) }}</div>
                <div class="history-item-value">
                  <template v-if="entry.action_type === 'task_assignee_changed'">
                    <span class="history-item-prev">{{ memberNameById(entry.previous_value) }}</span>
                    <span class="history-item-arrow">→</span>
                    <span class="history-item-next">{{ memberNameById(entry.next_value) }}</span>
                  </template>
                  <template v-else-if="entry.previous_value || entry.next_value">
                    <span v-if="entry.previous_value" class="history-item-prev">{{ entry.previous_value }}</span>
                    <span v-if="entry.previous_value || entry.next_value" class="history-item-arrow">→</span>
                    <span v-if="entry.next_value" class="history-item-next">{{ entry.next_value }}</span>
                  </template>
                </div>
              </div>
            </div>
            <div v-else class="history-empty">История изменений пока недоступна</div>
          </div>
        </div>

        <div class="view-sidebar">
          <div class="meta-group">
            <div class="meta-label">СТАТУС</div>
            <div class="badge-picker">
              <button
                v-for="s in statuses" :key="s"
                type="button"
                class="badge-option"
                :class="[statusClass(s), { 'badge-option--active': status === s }]"
                @click="status = s"
              >{{ statusIcon(s) }} {{ s }}</button>
            </div>
          </div>
          <div class="meta-group">
            <div class="meta-label-row">
              <div class="meta-label">ИСПОЛНИТЕЛЬ</div>
              <button v-if="canAssignToMe" type="button" class="assign-me-btn" @click="assignToMe">
                Назначить мне
              </button>
            </div>
            <select class="meta-select" v-model="assigneeUserId" :disabled="!props.canManageAssignee">
              <option :value="null">Не назначен</option>
              <option v-for="member in assigneeOptions" :key="member.userId" :value="member.userId">
                {{ member.name }} · {{ member.email }} · {{ member.role }}
              </option>
            </select>
          </div>
          <div class="meta-group">
            <div class="meta-label">ДЕДЛАЙН</div>
              <input 
                class="meta-input" 
                type="date" 
                v-model="deadline" 
                @change="onDeadlineChange"
                />
            <div class="deadline-indicator" :class="`deadline-indicator--${deadlineState}`">
              {{ deadline ? (deadlineState === 'overdue' ? 'Просрочено' : deadlineState === 'soon' ? 'Скоро дедлайн' : 'Дедлайн задан') : 'Без дедлайна' }}
            </div>
          </div>
          <div class="meta-group">
            <div class="meta-label">ТЕГИ</div>
            <div class="tag-picker tag-picker--sidebar">
              <button
                v-for="tag in availableTags"
                :key="tag"
                type="button"
                class="tag-option"
                :class="{ 'tag-option--active': selectedTags.includes(tag) }"
                @click="selectedTags.includes(tag) ? selectedTags = selectedTags.filter(item => item !== tag) : selectedTags = [...selectedTags, tag]"
              >
                #{{ tag }}
              </button>
            </div>
          </div>
          <div class="meta-group" v-if="canEditMeta">
            <div class="meta-label">ПРИОРИТЕТ</div>
            <div class="badge-picker">
              <button
                v-for="p in priorities" :key="p"
                type="button"
                class="badge-option"
                :class="[priorityClass(p), { 'badge-option--active': priority === p }]"
                @click="priority = p"
              >{{ priorityIcon(p) }} {{ p }}</button>
            </div>
          </div>
          <div class="meta-group" v-if="canEditMeta">
            <div class="meta-label">ВЕРСИЯ РЕЛИЗА</div>
            <input class="meta-input" v-model="releaseVer" placeholder="v1.0.0" />
          </div>
          <div class="meta-group">
            <div class="meta-label">СОЗДАНА</div>
            <div class="meta-value">{{ formatDate(task?.created_at || task?.createdAt) || '—' }}</div>
          </div>
          <div class="meta-group">
            <div class="meta-label">ОБНОВЛЕНА</div>
            <div class="meta-value">{{ formatDate(task?.updated_at || task?.updatedAt) || '—' }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Все стили остаются без изменений */
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500&display=swap');
* { box-sizing: border-box; }

.overlay {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.45);
  display: flex; justify-content: center; align-items: center;
  z-index: 1000; padding: 20px;
  font-family: 'DM Sans', sans-serif;
}

.modal {
  background: var(--surface-raised); border-radius: 16px;
  box-shadow: var(--shadow);
  overflow: hidden;
  animation: fadeUp 0.18s ease;
}

@keyframes fadeUp {
  from { opacity: 0; transform: translateY(10px); }
  to   { opacity: 1; transform: translateY(0); }
}

.modal--create { width: 100%; max-width: 520px; padding: 28px; }

.modal-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; }
.modal-header-title { font-size: 17px; font-weight: 500; color: var(--text); }

.field-group { margin-bottom: 16px; }
.field-group--half { flex: 1; }
.field-row { display: flex; gap: 16px; margin-bottom: 16px; }
.field-label { display: block; font-size: 10px; font-weight: 500; letter-spacing: 0.07em; color: var(--text-subtle); margin-bottom: 6px; }
.field-label-row,
.meta-label-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
.field-label-row .field-label,
.meta-label-row .meta-label { margin-bottom: 0; }
.assign-me-btn { background: none; border: none; padding: 0; font-size: 11px; font-family: inherit; color: var(--info); cursor: pointer; }
.assign-me-btn:hover { text-decoration: underline; }

.field-input, .field-select, .field-textarea {
  width: 100%; padding: 9px 12px;
  border: 1px solid var(--border); border-radius: 8px;
  font-size: 13px; font-family: inherit; color: var(--text); background: var(--surface-raised);
  outline: none; transition: border-color 0.15s;
}

.tag-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tag-picker--sidebar {
  margin-top: 6px;
}

.tag-option {
  border: 1px solid var(--violet);
  background: var(--violet-soft);
  color: var(--violet);
  border-radius: 999px;
  padding: 6px 10px;
  font-size: 11px;
  font-family: inherit;
  cursor: pointer;
}

.tag-option--active {
  background: #6c4ce3;
  color: #fff;
  border-color: var(--violet);
}

.deadline-indicator {
  margin-top: 8px;
  font-size: 11px;
  font-weight: 500;
}

.deadline-indicator--overdue { color: var(--danger); }
.deadline-indicator--soon { color: var(--warning); }
.deadline-indicator--normal { color: var(--success); }
.deadline-indicator--none { color: var(--text-subtle); }
.field-input:focus, .field-select:focus, .field-textarea:focus { border-color: var(--focus); }
.field-textarea { resize: none; line-height: 1.5; }
.field-range { width: 100%; margin-top: 6px; accent-color: var(--accent); cursor: pointer; }

.modal-footer { display: flex; justify-content: flex-end; gap: 10px; margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--border); }

.modal--view { width: 100%; max-width: 900px; max-height: 90vh; display: flex; flex-direction: column; }

.view-topbar { 
  display: flex; 
  align-items: center; 
  justify-content: space-between; 
  padding: 16px 24px; 
  border-bottom: 1px solid var(--border); 
  flex-shrink: 0; 
}

.view-topbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.view-id { font-size: 12px; font-weight: 500; color: var(--text-subtle); letter-spacing: 0.05em; }

.saving-indicator {
  font-size: 11px;
  color: var(--warning);
  background: var(--warning-soft);
  padding: 2px 8px;
  border-radius: 12px;
}

.saved-indicator {
  font-size: 11px;
  color: var(--success);
  background: var(--success-soft);
  padding: 2px 8px;
  border-radius: 12px;
}

.view-topbar-actions { display: flex; align-items: center; gap: 8px; }

.view-body { display: flex; flex: 1; overflow: hidden; }

.view-main { flex: 1; padding: 24px 28px; overflow-y: auto; border-right: 1px solid var(--border); }

.view-title-input {
  width: 100%; font-size: 22px; font-weight: 500; font-family: inherit; color: var(--text);
  border: none; outline: none; margin-bottom: 20px; letter-spacing: -0.02em; padding: 0; background: transparent;
}

.view-description {
  width: 100%; border: 1px solid transparent; border-radius: 6px; padding: 8px;
  font-size: 14px; font-family: inherit; color: var(--text); line-height: 1.6;
  resize: none; outline: none; transition: border-color 0.15s; background: transparent; margin-bottom: 4px;
}
.view-description:hover { border-color: var(--border); }
.view-description:focus { border-color: var(--focus); background: var(--surface-raised); }

.section-label { font-size: 10px; font-weight: 500; letter-spacing: 0.07em; color: var(--text-subtle); margin-bottom: 10px; display: flex; align-items: center; gap: 8px; }
.subtasks-counter { font-weight: 400; color: var(--text-subtle); font-size: 10px; letter-spacing: 0; margin-left: auto; }

.subtasks-progress-bar { height: 3px; background: var(--surface-soft); border-radius: 2px; margin-bottom: 12px; overflow: hidden; }
.subtasks-progress-fill { height: 100%; background: var(--accent); border-radius: 2px; transition: width 0.3s; }

.subtask-item { display: flex; align-items: center; gap: 10px; padding: 7px 8px; border-radius: 6px; transition: background 0.1s; }
.subtask-item:hover { background: var(--surface-soft); }
.subtask-checkbox { width: 15px; height: 15px; cursor: pointer; flex-shrink: 0; accent-color: var(--accent); }
.subtask-text { flex: 1; font-size: 13px; color: var(--text); }
.subtask-text--done { text-decoration: line-through; color: var(--text-subtle); }
.subtask-delete { background: none; border: none; color: var(--text-subtle); cursor: pointer; font-size: 11px; padding: 2px 4px; opacity: 0; transition: opacity 0.15s, color 0.15s; }
.subtask-item:hover .subtask-delete { opacity: 1; }
.subtask-delete:hover { color: var(--danger); }

.subtask-input { width: 100%; border: none; border-bottom: 1px solid var(--border); padding: 8px 0; font-size: 13px; font-family: inherit; color: var(--text); outline: none; background: transparent; margin-top: 4px; }
.subtask-input:focus { border-bottom-color: var(--focus); }
.subtask-add { margin-bottom: 28px; }

.activity-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; margin-top: 28px; }
.activity-tabs { display: flex; gap: 4px; }
.tab { background: none; border: none; font-size: 12px; font-family: inherit; color: var(--text-subtle); cursor: pointer; padding: 4px 8px; border-radius: 4px; transition: all 0.15s; }
.tab:hover { color: var(--text); }
.tab--active { color: var(--text); font-weight: 500; background: var(--surface-soft); }

.comment-compose { display: flex; gap: 10px; margin-bottom: 20px; }
.comment-compose-right { flex: 1; }
.comment-input { width: 100%; border: 1px solid var(--border); border-radius: 8px; padding: 9px 12px; font-size: 13px; font-family: inherit; color: var(--text); background: var(--surface-raised); resize: none; outline: none; line-height: 1.5; transition: border-color 0.15s; }
.comment-input:focus { border-color: var(--focus); }
.comment-compose-footer { display: flex; justify-content: flex-end; margin-top: 6px; }

.comment-item { display: flex; gap: 10px; margin-bottom: 16px; }
.comment-avatar { width: 28px; height: 28px; border-radius: 50%; background: conic-gradient(#a78bfa, #60a5fa, #f472b6, #a78bfa); display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: 500; color: white; flex-shrink: 0; }
.comment-body { flex: 1; }
.comment-meta { display: flex; align-items: baseline; gap: 8px; margin-bottom: 4px; }
.comment-author { font-size: 13px; font-weight: 500; color: var(--text); }
.comment-time { font-size: 11px; color: var(--text-subtle); }
.comment-text { font-size: 13px; color: var(--text); line-height: 1.5; background: var(--surface-soft); padding: 10px 12px; border-radius: 8px; }
.comment-actions { margin-top: 4px; }
.history-empty { font-size: 13px; color: var(--text-subtle); text-align: center; padding: 32px 0; }
.history-list { display: flex; flex-direction: column; gap: 10px; }
.history-item { border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; background: var(--surface-soft); }
.history-item-label { font-size: 12px; font-weight: 500; color: var(--text); margin-bottom: 4px; }
.history-item-meta { font-size: 11px; color: var(--text-subtle); margin-bottom: 6px; }
.history-item-value { font-size: 12px; color: var(--text-muted); display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.history-item-prev { color: var(--text-muted); }
.history-item-arrow { color: var(--text-subtle); }
.history-item-next { color: var(--text); font-weight: 500; }

.view-sidebar { width: 220px; flex-shrink: 0; padding: 24px 20px; overflow-y: auto; }
.meta-group { margin-bottom: 20px; }
.meta-label { font-size: 10px; font-weight: 500; letter-spacing: 0.07em; color: var(--text-subtle); margin-bottom: 6px; }
.meta-select {
  width: 100%;
  padding: 6px 28px 6px 10px; /* Увеличиваем padding-right */
  border: 1px solid var(--border);
  border-radius: 20px;
  font-size: 12px;
  font-family: inherit;
  color: var(--text);
  background: var(--surface-raised);
  outline: none;
  cursor: pointer;
  transition: border-color 0.15s;
  appearance: none;
  background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
  background-repeat: no-repeat;
  background-position: right 8px center;
  background-size: 14px;
}
.meta-select:hover { border-color: var(--border-strong); }
.meta-input { width: 100%; border: none; border-bottom: 1px solid var(--border); padding: 4px 0; font-size: 13px; font-family: inherit; color: var(--text); outline: none; background: transparent; }
.meta-input:focus { border-bottom-color: var(--focus); }
.meta-value { font-size: 12px; color: var(--text-muted); }

/* Бейджи */
.badge-picker {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.badge-picker--wrap {
  flex-direction: row;
  flex-wrap: wrap;
  gap: 4px;
}

.badge-option {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 500;
  font-family: inherit;
  padding: 4px 10px;
  border-radius: 20px;
  border: 1.5px solid transparent;
  cursor: pointer;
  transition: all 0.12s;
  opacity: 0.45;
  background: transparent;
  text-align: left;
}

.badge-option:hover { opacity: 0.8; }
.badge-option--active { opacity: 1; border-color: currentColor; }

.badge--critical { color: var(--danger); background: var(--danger-soft); }
.badge--high     { color: var(--warning); background: var(--warning-soft); }
.badge--medium   { color: var(--warning); background: var(--warning-soft); }
.badge--low      { color: var(--info); background: var(--info-soft); }
.badge--todo       { color: var(--text-muted);    background: var(--surface-hover); }
.badge--inprogress { color: var(--info); background: var(--info-soft); }
.badge--review     { color: var(--violet); background: var(--violet-soft); }
.badge--done       { color: var(--success); background: var(--success-soft); }

.btn-icon { background: none; border: none; font-size: 16px; color: var(--text-subtle); cursor: pointer; padding: 4px 6px; border-radius: 4px; transition: all 0.15s; line-height: 1; }
.btn-icon:hover { background: var(--surface-soft); color: var(--text); }
.btn-text { background: none; border: none; font-size: 13px; font-family: inherit; color: var(--danger); cursor: pointer; padding: 4px 8px; border-radius: 4px; transition: background 0.15s; }
.btn-text:hover { background: var(--danger-soft); }
.btn-text-sm { background: none; border: none; font-size: 11px; font-family: inherit; color: var(--text-subtle); cursor: pointer; padding: 2px 4px; transition: color 0.15s; }
.btn-text-sm:hover { color: var(--danger); }
.btn-cancel { background: none; border: 1px solid var(--border); padding: 8px 18px; border-radius: 8px; font-size: 13px; font-family: inherit; color: var(--text-muted); cursor: pointer; transition: all 0.15s; }
.btn-cancel:hover { border-color: var(--border-strong); color: var(--text); }
.btn-submit { background: var(--accent); color: var(--accent-text); border: none; padding: 9px 20px; border-radius: 8px; font-size: 13px; font-family: inherit; font-weight: 500; cursor: pointer; transition: background 0.15s; }
.btn-submit:hover:not(:disabled) { background: var(--accent-hover); }
.btn-submit:disabled { opacity: 0.4; cursor: not-allowed; }
.btn-submit--sm { padding: 6px 14px; font-size: 12px; }
.btn-submit--full { width: 100%; text-align: center; }

@media (max-width: 760px) {
  .overlay {
    padding: 12px;
    align-items: stretch;
  }

  .modal {
    max-height: calc(100vh - 24px);
    max-height: calc(100dvh - 24px);
  }

  .modal--create {
    overflow-y: auto;
  }

  .modal--view {
    max-width: none;
    max-height: calc(100vh - 24px);
    max-height: calc(100dvh - 24px);
  }

  .view-body {
    flex-direction: column;
    overflow-y: auto;
  }

  .view-main {
    overflow: visible;
    border-right: none;
    padding: 22px;
  }

  .view-sidebar {
    width: 100%;
    overflow: visible;
    border-top: 1px solid var(--border);
    padding: 20px 22px 22px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px;
  }

  .meta-group {
    margin-bottom: 0;
  }

  .view-sidebar .badge-picker {
    flex-direction: row;
    flex-wrap: wrap;
  }
}

@media (max-width: 560px) {
  .overlay {
    padding: 0;
  }

  .modal {
    width: 100%;
    max-height: 100vh;
    max-height: 100dvh;
    border-radius: 0;
  }

  .modal--create {
    max-width: none;
    min-height: 100vh;
    min-height: 100dvh;
    padding: 20px;
  }

  .field-row {
    flex-direction: column;
    gap: 0;
  }

  .modal-footer {
    flex-direction: column-reverse;
  }

  .btn-cancel,
  .btn-submit {
    width: 100%;
    text-align: center;
  }

  .view-topbar {
    align-items: flex-start;
    gap: 12px;
    padding: 14px 16px;
  }

  .view-topbar-left {
    min-width: 0;
    flex-wrap: wrap;
  }

  .view-main {
    padding: 18px 16px;
  }

  .view-title-input {
    font-size: 20px;
    line-height: 1.25;
  }

  .activity-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }

  .activity-tabs {
    width: 100%;
  }

  .tab {
    flex: 1;
  }

  .comment-compose {
    gap: 8px;
  }

  .comment-meta {
    flex-wrap: wrap;
  }

  .view-sidebar {
    grid-template-columns: 1fr;
    padding: 18px 16px 76px;
  }
}
</style>
