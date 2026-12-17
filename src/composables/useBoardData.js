import { ref } from 'vue';
import { createColumn, getColumns } from '@/services/columnService';
import { getTasks, updateTask } from '@/services/taskService';
import { subscribeToBoardRealtime } from '@/services/boardRealtimeService';

const DEFAULT_COLUMNS = [
  { title: 'К выполнению', column_order: 100 },
  { title: 'В работе', column_order: 200 },
  { title: 'На проверке', column_order: 300 },
  { title: 'Готово', column_order: 400 }
];

const sortTasksByOrder = (tasks) => {
  tasks.sort((a, b) => (a.task_order ?? 999999) - (b.task_order ?? 999999));
};

const sortColumnsByOrder = (cols) => {
  cols.sort((a, b) => (a.column_order ?? 999999) - (b.column_order ?? 999999));
};

const attachTasksToColumns = (columns, tasks) => columns.map(col => ({
  ...col,
  tasks: tasks
    .filter(t => t.column_id === col.id)
    .sort((a, b) => (a.task_order ?? 999999) - (b.task_order ?? 999999))
}));

export const applyBoardRealtimeEvent = ({ columns, allTasks, selectedTask, selectedTaskHistory, onSelectedTaskDeleted }, event) => {
  if (!event?.type) return;

  switch (event.type) {
    case 'task:created':
    case 'task:updated': {
      const task = event.task;
      if (!task?.id) return;
      const idx = allTasks.value.findIndex(t => t.id === task.id);
      if (idx !== -1) {
        allTasks.value[idx] = { ...allTasks.value[idx], ...task };
      } else {
        allTasks.value.push(task);
      }
      sortTasksByOrder(allTasks.value);
      if (selectedTask?.value?.id === task.id) {
        selectedTask.value = { ...selectedTask.value, ...task };
      }
      break;
    }

    case 'task:deleted': {
      if (event.taskId == null) return;
      const before = allTasks.value.length;
      allTasks.value = allTasks.value.filter(t => t.id !== event.taskId);
      if (allTasks.value.length === before) return;
      if (selectedTask?.value?.id === event.taskId) {
        onSelectedTaskDeleted?.();
      }
      break;
    }

    case 'tasks:synced': {
      const updates = Array.isArray(event.tasks) ? event.tasks : [];
      if (!updates.length) return;
      for (const task of updates) {
        if (!task?.id) continue;
        const idx = allTasks.value.findIndex(t => t.id === task.id);
        if (idx !== -1) {
          allTasks.value[idx] = { ...allTasks.value[idx], ...task };
        } else {
          allTasks.value.push(task);
        }
        if (selectedTask?.value?.id === task.id) {
          selectedTask.value = { ...selectedTask.value, ...task };
        }
      }
      sortTasksByOrder(allTasks.value);
      break;
    }

    case 'column:created':
    case 'column:updated': {
      const column = event.column;
      if (!column?.id) return;
      const idx = columns.value.findIndex(c => c.id === column.id);
      if (idx !== -1) {
        columns.value[idx] = { ...columns.value[idx], ...column };
      } else {
        columns.value.push({ ...column, tasks: [] });
      }
      sortColumnsByOrder(columns.value);
      break;
    }

    case 'column:deleted': {
      if (event.columnId == null) return;
      const hasColumn = columns.value.some(c => c.id === event.columnId);
      if (!hasColumn) return;
      const removedTaskIds = new Set(
        allTasks.value.filter(t => t.column_id === event.columnId).map(t => t.id)
      );
      columns.value = columns.value.filter(c => c.id !== event.columnId);
      allTasks.value = allTasks.value.filter(t => t.column_id !== event.columnId);
      if (selectedTask?.value?.id && removedTaskIds.has(selectedTask.value.id)) {
        onSelectedTaskDeleted?.();
      }
      break;
    }

    case 'columns:reordered': {
      const orderMap = new Map((event.columns || []).map(c => [c.id, c.column_order]));
      if (!orderMap.size) return;
      columns.value = columns.value.map(c =>
        orderMap.has(c.id) ? { ...c, column_order: orderMap.get(c.id) } : c
      );
      sortColumnsByOrder(columns.value);
      break;
    }

    case 'history:created': {
      const entries = Array.isArray(event.entries) ? event.entries : [];
      if (!selectedTask?.value?.id || !selectedTaskHistory) return;
      const matching = entries.filter(e => e?.task_id === selectedTask.value.id);
      if (!matching.length) return;
      const existingIds = new Set(selectedTaskHistory.value.map(item => item.id));
      const fresh = matching.filter(item => !item.id || !existingIds.has(item.id));
      if (fresh.length) {
        selectedTaskHistory.value = [...fresh, ...selectedTaskHistory.value];
      }
      return;
    }

    default:
      return;
  }

  columns.value = attachTasksToColumns(columns.value, allTasks.value);
};

export const useBoardData = ({
  columns,
  allTasks,
  loading,
  authStore,
  workspaceStore,
  selectedTask,
  selectedTaskHistory,
  onSelectedTaskDeleted
}) => {
  const realtimeStatus = ref('disconnected');
  let unsubscribeBoard = null;

  const ensureWorkspaceColumns = async (workspaceId, userId) => {
    let workspaceColumns = await getColumns(workspaceId);

    if (!workspaceColumns.length) {
      const createdColumns = [];
      for (const [index, col] of DEFAULT_COLUMNS.entries()) {
        const createdColumn = await createColumn({
          title: col.title?.trim(),
          user_id: userId,
          workspace_id: workspaceId,
          column_order: col.column_order ?? (index + 1) * 100
        });
        if (createdColumn) createdColumns.push(createdColumn);
      }
      workspaceColumns = createdColumns;
    }

    columns.value = workspaceColumns;
  };

  const cleanupBoardData = () => {
    if (unsubscribeBoard) {
      unsubscribeBoard();
      unsubscribeBoard = null;
    }
    realtimeStatus.value = 'disconnected';
  };

  const loadBoardData = async () => {
    const userId = authStore.user?.id;
    const workspaceId = workspaceStore.activeWorkspaceId;

    cleanupBoardData();

    if (!userId || !workspaceId) {
      columns.value = [];
      allTasks.value = [];
      loading.value = false;
      return;
    }

    await ensureWorkspaceColumns(workspaceId, userId);
    allTasks.value = await getTasks(workspaceId);
    sortTasksByOrder(allTasks.value);

    columns.value = attachTasksToColumns(columns.value, allTasks.value);

    const tasksWithoutColumn = allTasks.value.filter(t => t.column_id == null);
    if (tasksWithoutColumn.length > 0) {
      for (const task of tasksWithoutColumn) {
        const col = columns.value.find(c => c.title === task.status);
        const targetCol = col || columns.value[0];
        if (targetCol) {
          await updateTask(task.id, { column_id: targetCol.id });
          task.column_id = targetCol.id;
        }
      }
    }

    unsubscribeBoard = subscribeToBoardRealtime(workspaceId, {
      onEvent: (event) => {
        applyBoardRealtimeEvent(
          { columns, allTasks, selectedTask, selectedTaskHistory, onSelectedTaskDeleted },
          event
        );
      },
      onStatusChange: (status) => {
        realtimeStatus.value = status;
      }
    });

    loading.value = false;
  };

  return {
    realtimeStatus,
    loadBoardData,
    cleanupBoardData
  };
};
