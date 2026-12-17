import { createColumn, getColumns } from '@/services/columnService';
import { getTasks, subscribeToTasks, updateTask } from '@/services/taskService';

const DEFAULT_COLUMNS = [
  { title: 'К выполнению', column_order: 100 },
  { title: 'В работе', column_order: 200 },
  { title: 'На проверке', column_order: 300 },
  { title: 'Готово', column_order: 400 }
];

const sortTasksByOrder = (tasks) => {
  tasks.sort((a, b) => {
    const orderA = a.task_order ?? 999999;
    const orderB = b.task_order ?? 999999;
    return orderA - orderB;
  });
};

const attachTasksToColumns = (columns, tasks) => columns.map(col => ({
  ...col,
  tasks: tasks
    .filter(t => t.column_id === col.id)
    .sort((a, b) => {
      const orderA = a.task_order ?? 999999;
      const orderB = b.task_order ?? 999999;
      return orderA - orderB;
    })
}));

export const useBoardData = ({ columns, allTasks, loading, authStore, workspaceStore, activeWorkspaceRole }) => {
  let taskChannel = null;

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

  const subscribeToWorkspaceTasks = (workspaceId, userId) => {
    if (taskChannel) {
      taskChannel.unsubscribe();
    }

    taskChannel = subscribeToTasks(workspaceId, (payload) => {
      console.log('Realtime event:', payload.eventType, payload);
      if (payload.eventType === 'INSERT' && payload.new?.id) {
        const shouldInclude = activeWorkspaceRole.value !== 'member' || payload.new.assignee_user_id === userId;
        if (shouldInclude) {
          allTasks.value.push(payload.new);
          sortTasksByOrder(allTasks.value);
        }
      } else if (payload.eventType === 'UPDATE' && payload.new?.id) {
        const idx = allTasks.value.findIndex(t => t.id === payload.new.id);
        const shouldInclude = activeWorkspaceRole.value !== 'member' || payload.new.assignee_user_id === userId;

        if (idx !== -1 && shouldInclude) {
          allTasks.value[idx] = payload.new;
          sortTasksByOrder(allTasks.value);
        } else if (idx !== -1 && !shouldInclude) {
          allTasks.value.splice(idx, 1);
        } else if (idx === -1 && shouldInclude) {
          allTasks.value.push(payload.new);
          sortTasksByOrder(allTasks.value);
        }
      } else if (payload.eventType === 'DELETE' && payload.old?.id) {
        allTasks.value = allTasks.value.filter(t => t.id !== payload.old.id);
      } else { // фолбек на всякий
        getTasks(workspaceId, {
          currentUserRole: activeWorkspaceRole.value,
          currentUserId: userId
        }).then(tasks => {
          allTasks.value = tasks;
          sortTasksByOrder(allTasks.value);
        });
      }

      columns.value = attachTasksToColumns(columns.value, allTasks.value);
    });
  };

  const loadBoardData = async () => {
    const userId = authStore.user?.id;
    const workspaceId = workspaceStore.activeWorkspaceId;

    if (!userId || !workspaceId) {
      columns.value = [];
      allTasks.value = [];
      loading.value = false;
      return;
    }

    await ensureWorkspaceColumns(workspaceId, userId);
    allTasks.value = await getTasks(workspaceId, {
      currentUserRole: activeWorkspaceRole.value,
      currentUserId: userId
    });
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

    subscribeToWorkspaceTasks(workspaceId, userId);
    loading.value = false;
  };

  const cleanupBoardData = () => {
    if (taskChannel) {
      taskChannel.unsubscribe();
      taskChannel = null;
    }
  };

  return {
    loadBoardData,
    cleanupBoardData
  };
};
