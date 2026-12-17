<script setup>
import { ref, watch, onMounted, onUnmounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import TaskModal from './TaskModal.vue';
import ColumnModal from './ColumnModal.vue';
import ConfirmModal from './ConfirmModal.vue';
import BoardSidebar from './BoardSidebar.vue';
import BoardHeader from './BoardHeader.vue';
import BoardColumn from './BoardColumn.vue';
import WorkspaceMembersModal from './WorkspaceMembersModal.vue';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { deleteTask, updateTask } from '@/services/taskService';
import { createColumn as createBoardColumn, updateColumn, deleteColumn as deleteBoardColumn } from '@/services/columnService';
import { broadcastBoardEvent } from '@/services/boardRealtimeService';
import { useBoardPresentation } from '@/composables/useBoardPresentation';
import { useBoardData } from '@/composables/useBoardData';
import { useBoardTaskActions } from '@/composables/useBoardTaskActions';
import { useColumnDrag } from '@/composables/useColumnDrag';
import { useConfirmModal } from '@/composables/useConfirmModal';
import { useTaskDrag } from '@/composables/useTaskDrag';
import { useWorkspaceActions } from '@/composables/useWorkspaceActions';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const workspaceStore = useWorkspaceStore();

const isModalOpen = ref(false);
const isColumnModalOpen = ref(false);
const isWorkspaceMembersModalOpen = ref(false);
const selectedTask = ref(null);
const selectedTaskHistory = ref([]);
const selectedColumnId = ref(null);
const columns = ref([]);
const allTasks = ref([]);
const loading = ref(true);
const sortKey = ref('order');
const filterKey = ref('all');
const assigneeFilter = ref('all');

// Поиск
const searchQuery = ref('');
const isSearchOpen = ref(false);

// Инлайн-редактирование названия колонки
const editingColumnId = ref(null);
const editingColumnTitle = ref('');

const { showConfirmModal, confirmConfig, showConfirm } = useConfirmModal();


// Инициализация
onMounted(async () => {
    await loadBoardData();
    
    // Проверяем URL только после полной загрузки
    const taskId = route.params.taskId;
    if (taskId && allTasks.value.length > 0) {                //чтобы открывать задачи по ссылке
        await openTaskById(taskId);
    } else if (taskId) {
        // Если задачи еще не загружены, ждем
        const waitForTasks = setInterval(() => {
            if (allTasks.value.length > 0) {
                clearInterval(waitForTasks);
                openTaskById(taskId);
            }
        }, 100);
    }
});

// Следим за изменением URL
watch(() => route.params.taskId, async (newTaskId) => {
    if (newTaskId && !isModalOpen.value && !loading.value) {
        await openTaskById(newTaskId);
    } else if (!newTaskId && isModalOpen.value) {
        closeModal();
    }
});

watch(() => authStore.user?.id, async (newUserId, oldUserId) => {
    if (newUserId === oldUserId) return;
    if (!newUserId) {
        router.replace({ name: 'landing' });
        return;
    }
    loading.value = true;
    await loadBoardData();
});

watch(() => workspaceStore.activeWorkspaceId, async (newWorkspaceId, oldWorkspaceId) => {
    if (newWorkspaceId === oldWorkspaceId) return;
    assigneeFilter.value = 'all';
    loading.value = true;
    await loadBoardData();
});

onUnmounted(() => {
    cleanupBoardData();
});

const activeWorkspaceRole = computed(() => {
    const currentWorkspace = workspaceStore.workspaces.find(workspace => workspace.id === workspaceStore.activeWorkspaceId);
    return currentWorkspace?.role || '';
});

const { realtimeStatus, loadBoardData, cleanupBoardData } = useBoardData({
    columns,
    allTasks,
    loading,
    authStore,
    workspaceStore,
    selectedTask,
    selectedTaskHistory,
    onSelectedTaskDeleted: () => closeModal()
});

const handleLogout = async () => {
    await authStore.logout();
    router.replace({ name: 'landing' });
};

const {
    deadlineState,
    compareTasks,
    formatDeadline,
    userName,
    userInitials,
    priorityIcon,
    priorityClass,
    statusIcon,
    statusClass,
    assigneeLabel,
    assigneeInitials,
    canOpenTask
} = useBoardPresentation({
    authStore,
    workspaceStore,
    activeWorkspaceRole,
    sortKey
});

const setAssigneeFilter = (nextValue) => {
    assigneeFilter.value = nextValue;
    if (nextValue !== 'all' && filterKey.value === 'mine') {
        filterKey.value = 'all';
    }
};

const setFilterKey = (nextValue) => {
    filterKey.value = nextValue;
    if (nextValue === 'mine') {
        assigneeFilter.value = 'all';
    }
};

const assigneeItems = computed(() => {
    const counts = new Map();
    let unassignedCount = 0;

    for (const task of allTasks.value) {
        if (!task.assignee_user_id) {
            unassignedCount += 1;
        } else {
            counts.set(task.assignee_user_id, (counts.get(task.assignee_user_id) || 0) + 1);
        }
    }

    const currentUserId = authStore.user?.id;
    const members = workspaceStore.members
        .map(member => ({
            userId: member.user_id,
            name: member.profile?.name || member.profile?.email || member.user_id,
            email: member.profile?.email || '',
            initials: assigneeInitials({ assignee_user_id: member.user_id }),
            count: counts.get(member.user_id) || 0,
            isCurrentUser: member.user_id === currentUserId
        }))
        .sort((a, b) => Number(b.isCurrentUser) - Number(a.isCurrentUser) || b.count - a.count || a.name.localeCompare(b.name, 'ru'));

    return {
        totalCount: allTasks.value.length,
        unassignedCount,
        members
    };
});

// Группировка задач по колонкам
const visibleTasks = computed(() => {
    const currentUserId = authStore.user?.id;

    return allTasks.value.filter(task => {
        if (assigneeFilter.value === 'unassigned' && task.assignee_user_id) {
            return false;
        }
        if (assigneeFilter.value !== 'all' && assigneeFilter.value !== 'unassigned' && task.assignee_user_id !== assigneeFilter.value) {
            return false;
        }

        switch (filterKey.value) {
            case 'mine':
                return task.assignee_user_id === currentUserId;
            case 'overdue':
                return deadlineState(task.deadline) === 'overdue';
            case 'bug':
            case 'feature':
            case 'frontend':
            case 'backend':
                return (task.tags || []).includes(filterKey.value);
            case 'all':
            default:
                return true;
        }
    });
});

const groupedTasks = computed(() => {
    return columns.value.map(col => ({
        ...col,
        tasks: [...visibleTasks.value.filter(t => t.column_id === col.id)].sort(compareTasks)
    }));
});

const filteredColumns = computed(() => {
    const sourceColumns = groupedTasks.value;

    if (!searchQuery.value.trim()) return sourceColumns;
    const q = searchQuery.value.toLowerCase();
    return sourceColumns.map(col => ({
        ...col,
        tasks: col.tasks.filter(t =>
            t.title.toLowerCase().includes(q) ||
            (t.description || '').toLowerCase().includes(q) ||
            assigneeLabel(t).toLowerCase().includes(q)
        )
    }));
});

const canManageWorkspace = computed(() => ['owner', 'admin'].includes(activeWorkspaceRole.value));
const canManageAssignee = computed(() => ['owner', 'admin', 'member'].includes(activeWorkspaceRole.value));
const canCreateTask = computed(() => ['owner', 'admin'].includes(activeWorkspaceRole.value));
const canDeleteTask = computed(() => ['owner', 'admin'].includes(activeWorkspaceRole.value));
const canDeleteColumn = computed(() => ['owner', 'admin'].includes(activeWorkspaceRole.value));

const {
    draggedColumn,
    dragOverColumnId,
    dragOverSide,
    shouldShowColumnDropLeft,
    shouldShowColumnDropRight,
    handleColumnDragStart,
    handleColumnDragOver,
    handleColumnDragLeave,
    handleColumnDrop,
    handleColumnDragEnd
} = useColumnDrag({
    columns,
    filteredColumns,
    workspaceStore,
    updateColumn
});

const {
    draggedTask,
    dragOverTaskId,
    dragOverTaskSide,
    dragOverColumnForTask,
    dragOverTaskListPosition,
    handleTaskListDragLeave,
    handleTaskDragStart,
    handleTaskDragEnd,
    handleTaskDragOver,
    handleTaskListDragOver,
    handleTaskDrop
} = useTaskDrag({
    columns,
    allTasks,
    workspaceStore,
    updateTask
});

const {
    openTaskById,
    addTask,
    openAddTaskModal,
    openTask,
    closeModal,
    updateTaskLocal,
    assignTask,
    showDeleteTaskConfirm,
    deleteTaskFromBoard
} = useBoardTaskActions({
    route,
    router,
    authStore,
    workspaceStore,
    columns,
    allTasks,
    loading,
    selectedTask,
    selectedTaskHistory,
    selectedColumnId,
    isModalOpen,
    activeWorkspaceRole,
    canManageAssignee,
    canCreateTask,
    canDeleteTask,
    canOpenTask,
    showConfirm,
    showConfirmModal
});

const addColumn = async (columnTitle) => {
    const userId = authStore.user?.id;
    const workspaceId = workspaceStore.activeWorkspaceId;
    if (!canDeleteColumn.value || !userId || !workspaceId || !columnTitle || !columnTitle.trim()) return;

    const createdColumn = await createBoardColumn({
        title: columnTitle.trim(),
        user_id: userId,
        workspace_id: workspaceId,
        column_order: (columns.value.length + 1) * 100
    });

    if (createdColumn) {
        columns.value.push(createdColumn);
        columns.value.sort((a, b) => (a.column_order ?? 0) - (b.column_order ?? 0));
        isColumnModalOpen.value = false;
        
        // важно: обновляем структуру колонок в allTasks
        // создаем пустой массив задач для новой колонки
        const newColumns = columns.value.map(col => ({
            ...col,
            tasks: allTasks.value.filter(t => t.column_id === col.id)
        }));
        columns.value = newColumns;
        await broadcastBoardEvent(workspaceId, 'column:created', { column: createdColumn });
    }
};

const deleteColumn = async (columnId) => {
    if (!canDeleteColumn.value) return;

    const column = columns.value.find(c => c.id === columnId);
    if (!column) return;

    showConfirm({
    title: 'Удалить колонку?',
    message: `Это действие нельзя отменить. Колонка "${column.title}" и все задачи в ней будут безвозвратно удалены.`,
    confirmText: 'Удалить',
    cancelText: 'Отмена',
    details: null,
    onConfirm: async () => {
    const tasksInCol = allTasks.value.filter(t => t.column_id === columnId);
    for (const task of tasksInCol) {
        await deleteTask(task.id);
    }

    const success = await deleteBoardColumn(columnId);
    if (success) {
        allTasks.value = allTasks.value.filter(t => t.column_id !== columnId);
        columns.value = columns.value.filter(c => c.id !== columnId);
        await broadcastBoardEvent(workspaceStore.activeWorkspaceId, 'column:deleted', { columnId });
    }
    showConfirmModal.value = false;
    }
});
};

const startEditColumnTitle = (column) => {
    if (!canDeleteColumn.value) return;
    editingColumnId.value = column.id;
    editingColumnTitle.value = column.title;
};

const commitEditColumnTitle = async (column) => {
    if (!canDeleteColumn.value) return;
    const nextTitle = editingColumnTitle.value.trim();
    if (nextTitle) {
        const updatedColumn = await updateColumn(column.id, { title: nextTitle });
        if (updatedColumn) {
            column.title = updatedColumn.title;
            await broadcastBoardEvent(workspaceStore.activeWorkspaceId, 'column:updated', { column: updatedColumn });
        }
    }
    editingColumnId.value = null;
};


const closeSearch = () => {
    isSearchOpen.value = false;
    searchQuery.value = '';
};

const {
    createWorkspacePrompt,
    deleteWorkspacePrompt,
    openWorkspaceMembersModal,
    addWorkspaceMemberLocal,
    removeWorkspaceMemberLocal
} = useWorkspaceActions({
    authStore,
    workspaceStore,
    canManageWorkspace,
    isWorkspaceMembersModalOpen,
    showConfirm,
    showConfirmModal
});
</script>

<template>
<div class="app-shell">

    <BoardSidebar
        :user-name="userName"
        :user-initials="userInitials"
        :workspaces="workspaceStore.workspaces"
        :active-workspace-id="workspaceStore.activeWorkspaceId"
        :active-workspace-name="workspaceStore.activeWorkspace?.name"
        :active-workspace-role="activeWorkspaceRole"
        :members-count="workspaceStore.members.length"
        :can-manage-workspace="canManageWorkspace"
        @logout="handleLogout"
        @select-workspace="workspaceStore.setActiveWorkspace($event, authStore.user?.id)"
        @create-workspace="createWorkspacePrompt"
        @manage-members="openWorkspaceMembersModal"
        @delete-workspace="deleteWorkspacePrompt"
    />

    <main class="main">
        <BoardHeader
            :is-search-open="isSearchOpen"
            :search-query="searchQuery"
            :can-create-column="canDeleteColumn"
            :sort-key="sortKey"
            :filter-key="filterKey"
            :assignee-filter="assigneeFilter"
            :assignee-items="assigneeItems"
            :realtime-status="realtimeStatus"
            @toggle-search="isSearchOpen = !isSearchOpen"
            @update:search-query="searchQuery = $event"
            @update:sort-key="sortKey = $event"
            @update:filter-key="setFilterKey"
            @update:assignee-filter="setAssigneeFilter"
            @close-search="closeSearch"
            @open-column-modal="isColumnModalOpen = true"
        />

        <div v-if="loading" class="loading-state">
            Загрузка...
        </div>
        <div v-else class="scroll-container">
            <div class="columns-wrapper">
                <BoardColumn
                    v-for="column in filteredColumns"
                    :key="column.id"
                    :column="column"
                    :user-initials="userInitials"
                    :can-manage-columns="canDeleteColumn"
                    :can-create-task="canCreateTask"
                    :can-delete-task="canDeleteTask"
                    :can-manage-assignee="canManageAssignee"
                    :members="workspaceStore.members"
                    :is-column-dragging="draggedColumn?.id === column.id"
                    :is-drag-over-left="shouldShowColumnDropLeft(column)"
                    :is-drag-over-right="shouldShowColumnDropRight(column)"
                    :is-drag-over-center="dragOverColumnId === column.id && dragOverSide === 'center'"
                    :is-editing-title="editingColumnId === column.id"
                    :editing-title="editingColumnTitle"
                    :dragged-task-id="draggedTask?.id"
                    :drag-over-task-id="dragOverTaskId"
                    :drag-over-task-side="dragOverTaskSide"
                    :drag-over-column-for-task="dragOverColumnForTask"
                    :drag-over-task-list-position="dragOverTaskListPosition"
                    :priority-icon="priorityIcon"
                    :priority-class="priorityClass"
                    :status-icon="statusIcon"
                    :status-class="statusClass"
                    :deadline-state="deadlineState"
                    :format-deadline="formatDeadline"
                    :assignee-label="assigneeLabel"
                    :assignee-initials="assigneeInitials"
                    @column-dragstart="handleColumnDragStart"
                    @column-dragover="handleColumnDragOver"
                    @column-dragleave="handleColumnDragLeave"
                    @column-drop="handleColumnDrop"
                    @column-dragend="handleColumnDragEnd"
                    @start-edit-title="startEditColumnTitle"
                    @commit-edit-title="commitEditColumnTitle"
                    @cancel-edit-title="editingColumnId = null"
                    @update:editing-title="editingColumnTitle = $event"
                    @delete-column="deleteColumn"
                    @add-task="openAddTaskModal"
                    @delete-task="deleteTaskFromBoard"
                    @task-dragstart="handleTaskDragStart"
                    @task-dragend="handleTaskDragEnd"
                    @task-dragover="handleTaskDragOver"
                    @task-list-dragover="handleTaskListDragOver"
                    @task-list-drag-leave="handleTaskListDragLeave"
                    @task-drop="handleTaskDrop"
                    @open-task="openTask"
                    @assign-task="assignTask"
                />
            </div>
        </div>
    </main>

    <!-- Модалки -->
    <TaskModal
        v-if="isModalOpen"
        :task="selectedTask"
        :column-id="selectedColumnId"
        :columns="columns"
        :members="workspaceStore.members"
        :history-items="selectedTaskHistory"
        :active-workspace-role="activeWorkspaceRole"
        :can-manage-assignee="canManageAssignee"
        :can-delete-task="canDeleteTask"
        @close="closeModal"
        @save="(task) => {
            if (selectedTask) {
                updateTaskLocal({ ...task, id: selectedTask.id, column_id: selectedTask.column_id }, true)
            } else {
                addTask(task)
            }
        }"
        @auto-save="(task) => {
            if (selectedTask) {
                updateTaskLocal({ ...task, id: selectedTask.id, column_id: selectedTask.column_id }, false)
            }
        }"
        @delete-request="showDeleteTaskConfirm"
    />

    <ColumnModal
        v-if="isColumnModalOpen"
        @close="isColumnModalOpen = false"
        @save="addColumn"
    />

    <WorkspaceMembersModal
        :is-open="isWorkspaceMembersModalOpen"
        :workspace="workspaceStore.activeWorkspace"
        :members="workspaceStore.members"
        :loading="workspaceStore.membersLoading"
        :current-user-id="authStore.user?.id"
        :can-manage-members="canManageWorkspace"
        @close="isWorkspaceMembersModalOpen = false"
        @add-member="addWorkspaceMemberLocal"
        @remove-member="removeWorkspaceMemberLocal"
    />

    <ConfirmModal
        v-if="showConfirmModal"
        :title="confirmConfig.title"
        :message="confirmConfig.message"
        :confirm-text="confirmConfig.confirmText"
        :cancel-text="confirmConfig.cancelText"
        :details="confirmConfig.details"
        @confirm="confirmConfig.onConfirm"
        @cancel="showConfirmModal = false"
    />
</div>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500&display=swap');

* { box-sizing: border-box; }

.app-shell {
    display: flex;
    min-height: 100vh;
    min-height: 100dvh;
    height: 100vh;
    height: 100dvh;
    background: var(--surface-raised);
    font-family: 'DM Sans', sans-serif;
    color: var(--text);
    overflow: hidden;
}

/* Main */
.main {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    padding: 32px 32px 0;
    min-width: 0;
}

.loading-state {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 50vh;
    font-size: 16px;
    color: var(--text-subtle);
}

/* Контейнер для скролла */
.scroll-container {
    flex: 1;
    overflow-y: auto;
    overflow-x: auto;
    min-height: 0;
    margin-top: 20px;
    padding-bottom: 20px;
    -webkit-overflow-scrolling: touch;
}

/* Стили для скроллбара */
.scroll-container::-webkit-scrollbar {
    width: 8px;
}

.scroll-container::-webkit-scrollbar-track {
    background: var(--surface-soft);
    border-radius: 4px;
}

.scroll-container::-webkit-scrollbar-thumb {
    background: var(--scrollbar);
    border-radius: 4px;
}

.scroll-container::-webkit-scrollbar-thumb:hover {
    background: var(--scrollbar-hover);
}

/* Columns wrapper */
.columns-wrapper {
    display: flex;
    gap: 0;
    align-items: stretch;
    min-height: 100%;
    min-width: min-content;
}

/* Колонки должны растягиваться */
.columns-wrapper > :deep(.column) {
    flex: 1;
    min-width: 280px;
    max-width: 340px;
    height: auto;
    display: flex;
    flex-direction: column;
}

.columns-wrapper > :deep(.column:last-child) {
    border-right: none;
}

@media (max-width: 1100px) {
    .main {
        padding: 28px 24px 0;
    }

    .columns-wrapper > :deep(.column) {
        flex: 0 0 300px;
        max-width: 300px;
    }
}

@media (max-width: 900px) {
    .app-shell {
        flex-direction: column;
    }

    .main {
        flex: 1;
        min-height: 0;
        padding: 24px 20px 0;
    }

    .scroll-container {
        margin-top: 12px;
    }
}

@media (max-width: 640px) {
    .main {
        padding: 18px 12px 0;
    }

    .loading-state {
        height: 40vh;
    }

    .columns-wrapper {
        gap: 12px;
        padding-right: 12px;
    }

    .columns-wrapper > :deep(.column) {
        flex-basis: min(86vw, 320px);
        min-width: min(86vw, 320px);
        max-width: min(86vw, 320px);
        border: 1px solid var(--border);
        border-radius: 10px;
    }
}
</style>
