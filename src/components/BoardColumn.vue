<script setup>
const props = defineProps({
  column: {
    type: Object,
    required: true
  },
  userInitials: {
    type: String,
    default: ''
  },
  canManageColumns: {
    type: Boolean,
    default: true
  },
  canCreateTask: {
    type: Boolean,
    default: true
  },
  canDeleteTask: {
    type: Boolean,
    default: true
  },
  canManageAssignee: {
    type: Boolean,
    default: false
  },
  members: {
    type: Array,
    default: () => []
  },
  isColumnDragging: {
    type: Boolean,
    default: false
  },
  isDragOverLeft: {
    type: Boolean,
    default: false
  },
  isDragOverRight: {
    type: Boolean,
    default: false
  },
  isDragOverCenter: {
    type: Boolean,
    default: false
  },
  isEditingTitle: {
    type: Boolean,
    default: false
  },
  editingTitle: {
    type: String,
    default: ''
  },
  draggedTaskId: {
    type: [Number, String, null],
    default: null
  },
  dragOverTaskId: {
    type: [Number, String, null],
    default: null
  },
  dragOverTaskSide: {
    type: String,
    default: null
  },
  dragOverColumnForTask: {
    type: [String, Number, null],
    default: null
  },
  dragOverTaskListPosition: {
    type: String,
    default: null
  },
  priorityIcon: {
    type: Function,
    required: true
  },
  priorityClass: {
    type: Function,
    required: true
  },
  statusIcon: {
    type: Function,
    required: true
  },
  statusClass: {
    type: Function,
    required: true
  },
  deadlineState: {
    type: Function,
    required: true
  },
  formatDeadline: {
    type: Function,
    required: true
  },
  assigneeLabel: {
    type: Function,
    required: true
  },
  assigneeInitials: {
    type: Function,
    required: true
  }
})

const emit = defineEmits([
  'column-dragstart',
  'column-dragover',
  'column-dragleave',
  'column-drop',
  'column-dragend',
  'start-edit-title',
  'commit-edit-title',
  'cancel-edit-title',
  'update:editingTitle',
  'delete-column',
  'add-task',
  'task-dragstart',
  'task-dragend',
  'task-dragover',
  'task-list-dragover',
  'task-list-drag-leave',
  'task-drop',
  'open-task',
  'delete-task',
  'assign-task'
])

// Обработчики перетаскивания колонки
const onColumnDragStart = (event) => {
  // Если кликнули на кнопку удаления или редактирования - не перетаскиваем
  if (event.target.closest('.column-delete') || event.target.closest('.column-title-input')) {
    event.preventDefault();
    return false;
  }
  emit('column-dragstart', event, props.column);
};

const onColumnDragEnd = () => {
  emit('column-dragend');
};

const onColumnDragOver = (event) => {
  emit('column-dragover', event, props.column);
};

const onColumnDragLeave = (event) => {
  emit('column-dragleave', event, props.column);
};

const onColumnDrop = (event) => {
  emit('column-drop', event, props.column);
};
</script>

<template>
  <div
    class="column"
    :class="{
      'column-dragging': props.isColumnDragging,
      'drag-over-left': props.isDragOverLeft,
      'drag-over-right': props.isDragOverRight,
      'drag-over-center': props.isDragOverCenter,
      'column-drag-over-task': props.dragOverColumnForTask === props.column.id
    }"
    @dragover="onColumnDragOver($event)"
    @dragleave="onColumnDragLeave($event)"
    @drop="onColumnDrop($event)"
  >
    <div v-if="props.isDragOverCenter" class="column-swap-indicator">
      Поменять местами
    </div>

    <div class="column-header"
      draggable="true"
      @dragstart="onColumnDragStart($event)"
      @dragend="onColumnDragEnd">
      <!-- Убираем drag-handle -->
      <template v-if="props.isEditingTitle">
        <input
          class="column-title-input"
          :value="props.editingTitle"
          autofocus
          @input="emit('update:editingTitle', $event.target.value)"
          @blur="emit('commit-edit-title', props.column)"
          @keydown.enter="emit('commit-edit-title', props.column)"
          @keydown.escape="emit('cancel-edit-title')"
        />
      </template>
      <template v-else>
        <span class="column-title" @dblclick="emit('start-edit-title', props.column)" title="Двойной клик — переименовать">
          {{ props.column.title.toUpperCase() }}
        </span>
      </template>
      <span class="column-count">{{ props.column.tasks.length }}</span>
      <button v-if="props.canManageColumns" class="column-delete" @click.stop="emit('delete-column', props.column.id)">×</button>
    </div>

    <div
      class="tasks-list"
      @dragover="emit('task-list-dragover', $event, props.column.id)"
      @dragleave="emit('task-list-drag-leave', $event, props.column.id)"
      @drop="emit('task-drop', $event, props.column.id)"
    >
      <div
        v-if="props.dragOverColumnForTask === props.column.id && !props.dragOverTaskId && props.dragOverTaskListPosition === 'top'"
        class="task-list-edge-indicator task-list-edge-indicator--top"
      ></div>

      <div
        v-for="(task, taskIndex) in props.column.tasks"
        :key="task.id"
        class="task-card-wrapper"
        :class="{
          'task-card-wrapper--first-drop-target': taskIndex === 0 && props.dragOverTaskId === task.id && props.dragOverTaskSide === 'top'
        }"
      >
        <div v-if="props.dragOverTaskId === task.id && props.dragOverTaskSide === 'top'" class="task-drop-indicator task-drop-indicator--top"></div>

        <div
          class="task-card"
          :class="{ 
            'task-dragging': props.draggedTaskId === task.id,
            'task-card--overdue': props.deadlineState(task.deadline) === 'overdue'
          }"
          draggable="true"
          @dragstart="emit('task-dragstart', $event, task, props.column.id)"
          @dragend="emit('task-dragend', $event)"
          @dragover="emit('task-dragover', $event, props.column.id, task.id)"
          @drop="emit('task-drop', $event, props.column.id, task.id)"
          @click="emit('open-task', task)"
        >
          <button 
            v-if="props.canDeleteTask" 
            class="task-delete-btn" 
            @click.stop="emit('delete-task', task.id, props.column.id)"
            title="Удалить задачу"
          >×</button>

          <div class="task-card-top">
            <span class="task-card-title">{{ task.title }}</span>
          </div>

          <div class="task-card-badges">
            <span v-if="task.priority" class="badge" :class="props.priorityClass(task.priority)">
              {{ props.priorityIcon(task.priority) }} {{ task.priority }}
            </span>
            <span v-if="task.status" class="badge" :class="props.statusClass(task.status)">
              {{ props.statusIcon(task.status) }} {{ task.status }}
            </span>
            <span v-if="task.deadline" class="badge" :class="`badge--deadline-${props.deadlineState(task.deadline)}`">
              ⏰ {{ props.formatDeadline(task.deadline) }}
            </span>
            <span v-for="tag in task.tags || []" :key="tag" class="badge badge--tag">
              #{{ tag }}
            </span>
          </div>

          <template v-if="task.description">
            <div class="task-card-meta-label">ОПИСАНИЕ</div>
            <div class="task-card-meta-value">
              {{ task.description.substring(0, 50) }}{{ task.description.length > 50 ? '...' : '' }}
            </div>
          </template>

          <div class="task-card-footer">
            <div
              class="task-card-assignee"
              :class="{ 'task-card-assignee--unassigned': !task.assignee_user_id }"
              @click.stop
              @dragstart.stop.prevent
            >
              <div
                class="task-card-avatar"
                :class="{ 'task-card-avatar--unassigned': !task.assignee_user_id }"
                :title="props.assigneeLabel(task)"
              >
                {{ task.assignee_user_id ? props.assigneeInitials(task) : '?' }}
              </div>
              <select
                v-if="props.canManageAssignee"
                class="task-card-assignee-select"
                :value="task.assignee_user_id || ''"
                :title="props.assigneeLabel(task)"
                aria-label="Исполнитель задачи"
                @mousedown.stop
                @change="emit('assign-task', task.id, $event.target.value || null)"
              >
                <option value="">Не назначен</option>
                <option
                  v-if="task.assignee_user_id && !props.members.some(m => m.user_id === task.assignee_user_id)"
                  :value="task.assignee_user_id"
                >
                  {{ props.assigneeLabel(task) }}
                </option>
                <option
                  v-for="member in props.members"
                  :key="member.user_id"
                  :value="member.user_id"
                >
                  {{ member.profile?.name || member.profile?.email || member.user_id }}
                </option>
              </select>
              <span v-else class="task-card-assignee-label" :title="props.assigneeLabel(task)">
                {{ props.assigneeLabel(task) }}
              </span>
            </div>
          </div>
        </div>

        <div v-if="props.dragOverTaskId === task.id && props.dragOverTaskSide === 'bottom'" class="task-drop-indicator task-drop-indicator--bottom"></div>
      </div>

      <div
        v-if="props.dragOverColumnForTask === props.column.id && !props.dragOverTaskId && props.dragOverTaskListPosition === 'bottom'"
        class="task-list-edge-indicator task-list-edge-indicator--bottom"
      ></div>

      <div v-if="props.column.tasks.length === 0" class="empty-col">
        Нет задач
      </div>
    </div>

    <button v-if="props.canCreateTask" class="add-task-btn" @click="emit('add-task', props.column.id)">
      + Новая задача
    </button>
  </div>
</template>

<style scoped>
.column {
  flex: 1;
  min-width: 220px;
  max-width: 340px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  align-content: stretch;
  border-right: 1px solid var(--border);
  padding: 0 16px 24px;
  transition: box-shadow 0.18s ease, transform 0.18s ease, background-color 0.18s ease;
  height: 100%;
  position: relative;
}

.column-dragging {
  opacity: 0.55;
  transform: scale(0.98);
}

.drag-over-left, .drag-over-right {
  background: linear-gradient(180deg, rgba(0, 82, 204, 0.04), rgba(0, 82, 204, 0.01));
}

.drag-over-center {
  background: linear-gradient(180deg, rgba(0, 82, 204, 0.045), rgba(0, 82, 204, 0.015));
  box-shadow: inset 0 0 0 2px rgba(0, 82, 204, 0.2);
}

.column-swap-indicator {
  position: absolute;
  top: 42px;
  left: 50%;
  z-index: 12;
  transform: translateX(-50%);
  padding: 6px 10px;
  border-radius: 999px;
  background: #0052cc;
  color: #fff;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  box-shadow: 0 8px 24px rgba(0, 82, 204, 0.24);
  pointer-events: none;
}

.drag-over-left::before {
    content: '';
    position: absolute;
    left: -1px;
    top: 8px;
    bottom: 8px;
    width: 4px;
    background: #0052cc;
    border-radius: 999px;
    box-shadow: 0 0 0 4px rgba(0, 82, 204, 0.12);
}

.drag-over-right::before {
    content: '';
    position: absolute;
    right: -1px;
    top: 8px;
    bottom: 8px;
    width: 4px;
    background: #0052cc;
    border-radius: 999px;
    box-shadow: 0 0 0 4px rgba(0, 82, 204, 0.12);
}

.drag-over-left {
  transform: none;
}

.drag-over-right {
  transform: none;
}

.column:first-child.drag-over-left::before {
    left: 0;
}

.column:last-child.drag-over-right::before {
    right: 0;
}

/* Drag handle стили */
.drag-handle {
  padding: 4px 8px;
  color: var(--text-muted);
  font-size: 16px;
  user-select: none;
  transition: all 0.15s;
  border-radius: 4px;
}

.drag-handle:hover {
  background: var(--surface-soft);
  color: var(--text);
}

.drag-handle:active {
  cursor: grabbing;
}

.column-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 0 16px 0;
  border-bottom: 1px solid var(--border);
  margin-bottom: 16px;
  position: sticky;
  top: 0;
  background: var(--surface-raised);
  z-index: 1;
  flex-shrink: 0;
}

.column-header:active {
  cursor: grabbing;
}

.column-title {
  flex: 1;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.07em;
  color: var(--text-muted);
  user-select: none;
  min-width: 0;
  overflow-wrap: anywhere;
}

.column-title-input {
  flex: 1;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.07em;
  color: var(--text);
  border: none;
  border-bottom: 1.5px solid var(--focus);
  outline: none;
  background: transparent;
  font-family: inherit;
  padding: 0 0 2px 0;
  width: 100%;
}

.column-count {
  font-size: 11px;
  font-weight: 500;
  color: var(--text-subtle);
}

.column-delete {
  background: none;
  border: none;
  font-size: 16px;
  color: var(--text-subtle);
  cursor: pointer;
  padding: 0 2px;
  line-height: 1;
  transition: color 0.15s;
}

.column-delete:hover { color: var(--danger); }

.task-card-wrapper {
  position: relative;
}

.task-card-wrapper--first-drop-target {
  padding-top: 12px;
}

.tasks-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  overflow-x: hidden;
  min-height: 60px;
  padding-right: 4px;
}

.tasks-list::-webkit-scrollbar {
  width: 4px;
}

.tasks-list::-webkit-scrollbar-track {
  background: var(--surface-soft);
  border-radius: 2px;
}

.tasks-list::-webkit-scrollbar-thumb {
  background: var(--scrollbar);
  border-radius: 2px;
}

.tasks-list::-webkit-scrollbar-thumb:hover {
  background: var(--scrollbar-hover);
}

.task-card {
  background: var(--surface-raised);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 14px;
  cursor: pointer;
  transition: border-color 0.15s, box-shadow 0.15s;
  position: relative;
}

.task-delete-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 20px;
  height: 20px;
  border-radius: 4px;
  background: transparent;
  border: none;
  font-size: 14px;
  color: var(--text-subtle);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: all 0.15s;
  z-index: 2;
}

.task-card:hover .task-delete-btn {
  opacity: 1;
}

.task-delete-btn:hover {
  color: var(--danger);
}

.task-card--overdue {
  border-color: #f2b8c2;
  box-shadow: inset 3px 0 0 #e11d48;
}

.task-card[draggable="true"]:active { opacity: 0.5; }

.task-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
  margin-right: 20px;
  overflow-wrap: break-word;
  word-wrap: break-word;
}

.task-card-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
  line-height: 1.4;
  min-width: 0;
  overflow-wrap: anywhere;
}

.task-card-meta-label {
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0.07em;
  color: var(--text-subtle);
  margin-bottom: 3px;
}

.task-card-meta-value {
  font-size: 12px;
  color: var(--text-muted);
  margin-bottom: 12px;
  line-height: 1.4;
  overflow-wrap: break-word;
  word-wrap: break-word;
}

.task-card-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}

.task-card-assignee {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  min-width: 0;
}

.task-card-assignee-label {
  max-width: 160px;
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.task-card-assignee--unassigned .task-card-assignee-label,
.task-card-assignee--unassigned .task-card-assignee-select {
  color: var(--text-subtle);
}

.task-card-assignee-select {
  max-width: 170px;
  min-width: 0;
  padding: 2px 18px 2px 6px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--text-muted);
  font-size: 11px;
  font-family: inherit;
  cursor: pointer;
  outline: none;
  text-overflow: ellipsis;
  appearance: none;
  background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888888' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
  background-repeat: no-repeat;
  background-position: right 4px center;
  background-size: 11px;
  transition: border-color 0.15s, background-color 0.15s, color 0.15s;
}

.task-card-assignee-select:hover,
.task-card-assignee-select:focus {
  border-color: var(--border);
  background-color: var(--surface-soft);
  color: var(--text);
}

.task-card-avatar {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: conic-gradient(#a78bfa, #60a5fa, #f472b6, #a78bfa);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 8px;
  font-weight: 500;
  color: white;
}

.task-card-avatar--unassigned {
  background: transparent;
  border: 1px dashed var(--border-strong);
  color: var(--text-subtle);
  font-size: 10px;
}

.task-card-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 8px;
}

.badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-weight: 500;
  padding: 2px 7px;
  border-radius: 20px;
  white-space: nowrap;
  max-width: 100%;
}

.badge--critical { background: var(--danger-soft); color: var(--danger); }
.badge--high     { background: var(--warning-soft); color: var(--warning); }
.badge--medium   { background: var(--warning-soft); color: var(--warning); }
.badge--low      { background: var(--info-soft); color: var(--info); }
.badge--todo       { background: var(--surface-hover); color: var(--text-muted); }
.badge--inprogress { background: var(--info-soft); color: var(--info); }
.badge--review     { background: var(--violet-soft); color: var(--violet); }
.badge--done       { background: var(--success-soft); color: var(--success); }
.badge--deadline-overdue { background: var(--danger-soft); color: var(--danger); }
.badge--deadline-soon { background: var(--warning-soft); color: var(--warning); }
.badge--deadline-normal { background: var(--success-soft); color: var(--success); }
.badge--deadline-none { background: var(--surface-hover); color: var(--text-muted); }
.badge--tag { background: var(--violet-soft); color: var(--violet); }

.task-dragging { opacity: 0.4; }

.task-drop-indicator {
  position: absolute;
  left: 0;
  right: 0;
  height: 4px;
  background: #0052cc;
  border-radius: 999px;
  box-shadow: 0 0 0 4px rgba(0, 82, 204, 0.12);
  z-index: 10;
  animation: fadeIn 0.1s ease;
}

.task-drop-indicator--top {
  top: -5px;
}

.task-card-wrapper--first-drop-target .task-drop-indicator--top {
  top: 2px;
}

.task-drop-indicator--bottom {
  bottom: -5px;
}

.task-list-edge-indicator {
  height: 12px;
  width: 100%;
  flex-shrink: 0;
  background: transparent;
  animation: fadeIn 0.1s ease;
  position: relative;
  z-index: 10;
}

.task-list-edge-indicator::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 4px;
  transform: translateY(-50%);
  background: #0052cc;
  border-radius: 999px;
  box-shadow: 0 0 0 4px rgba(0, 82, 204, 0.12);
}

.task-list-edge-indicator--top {
  margin: 0 0 2px;
}

.task-list-edge-indicator--bottom {
  margin: 2px 0 0;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.empty-col {
  font-size: 12px;
  color: var(--text-subtle);
  padding: 16px 0;
  text-align: center;
}

.add-task-btn {
  margin-top: 12px;
  padding: 7px 0;
  background: none;
  border: none;
  font-size: 12px;
  font-family: inherit;
  color: var(--text-subtle);
  cursor: pointer;
  text-align: left;
  transition: color 0.15s;
  flex-shrink: 0;
}

.add-task-btn:hover { color: var(--text); }

.column-drag-over-task {
  position: relative;
}

.column-drag-over-task::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  border: 2px solid #0052cc;
  border-radius: 10px;
  pointer-events: none;
  animation: pulse 0.5s ease;
}

@keyframes pulse {
  0% {
    opacity: 0;
    transform: scale(0.98);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}

@media (max-width: 640px) {
  .column {
    padding: 14px 12px 18px;
    height: auto;
    background: var(--surface-raised);
  }

  .column-header {
    top: 0;
    padding-bottom: 12px;
    margin-bottom: 12px;
  }

  .tasks-list {
    padding-right: 2px;
  }

  .task-card {
    padding: 12px;
  }

  .task-delete-btn {
    opacity: 1;
  }

  .badge {
    white-space: normal;
    overflow-wrap: anywhere;
  }

  .add-task-btn {
    border: 1px dashed var(--border);
    border-radius: 8px;
    padding: 9px 10px;
    text-align: center;
  }
}
</style>
