import { ref } from 'vue';
import { broadcastBoardEvent } from '@/services/boardRealtimeService';

const KNOWN_STATUSES = new Set(['К выполнению', 'В работе', 'На проверке', 'Готово']);

export const useTaskDrag = ({ columns, allTasks, workspaceStore, updateTask }) => {
  const draggedTask = ref(null);
  const draggedTaskColumnId = ref(null);
  const dragOverTaskId = ref(null);
  const dragOverTaskSide = ref(null);
  const dragOverColumnForTask = ref(null);
  const dragOverTaskListPosition = ref(null);

  const resetTaskDragState = () => {
    draggedTask.value = null;
    draggedTaskColumnId.value = null;
    dragOverTaskId.value = null;
    dragOverTaskSide.value = null;
    dragOverColumnForTask.value = null;
    dragOverTaskListPosition.value = null;
  };

  const handleTaskListDragLeave = () => {
    dragOverColumnForTask.value = null;
    dragOverTaskListPosition.value = null;
  };

  const handleTaskDragStart = (event, task, columnId) => {
    event.stopPropagation();
    draggedTask.value = task;
    draggedTaskColumnId.value = columnId;
    event.dataTransfer.setData('text/plain', JSON.stringify({ taskId: task.id, fromColumnId: columnId, type: 'task' }));
    event.dataTransfer.effectAllowed = 'move';
    event.target.style.opacity = '0.4';
    document.body.classList.add('dragging-task');
  };

  const handleTaskDragEnd = (event) => {
    event.target.style.opacity = '';
    resetTaskDragState();
    document.body.classList.remove('dragging-task');
  };

  const handleTaskDragOver = (event, columnId, overTaskId) => {
    if (!draggedTask.value) return;
    event.preventDefault();
    event.stopPropagation();

    dragOverColumnForTask.value = columnId;
    dragOverTaskListPosition.value = null;

    if (overTaskId) {
      const rect = event.currentTarget.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      dragOverTaskId.value = overTaskId;
      dragOverTaskSide.value = event.clientY < midY ? 'top' : 'bottom';
    } else {
      dragOverTaskId.value = null;
      dragOverTaskSide.value = null;
    }
  };

  const handleTaskListDragOver = (event, columnId) => {
    if (!draggedTask.value) return;
    event.preventDefault();
    event.stopPropagation();
    dragOverTaskId.value = null;
    dragOverTaskSide.value = null;
    dragOverColumnForTask.value = columnId;

    const firstTaskWrapper = event.currentTarget.querySelector('.task-card-wrapper');
    if (!firstTaskWrapper) {
      dragOverTaskListPosition.value = 'top';
      return;
    }

    const firstTaskRect = firstTaskWrapper.getBoundingClientRect();
    dragOverTaskListPosition.value = event.clientY < firstTaskRect.top + firstTaskRect.height / 2
      ? 'top'
      : 'bottom';
  };

  const handleTaskDrop = async (event, toColumnId, overTaskId = null) => {
    if (!draggedTask.value) return;
    event.preventDefault();
    event.stopPropagation();

    const fromColumnId = draggedTaskColumnId.value;
    const movedId = draggedTask.value.id;
    const newColumns = JSON.parse(JSON.stringify(columns.value));
    const fromCol = newColumns.find(c => c.id === fromColumnId);
    const toCol = newColumns.find(c => c.id === toColumnId);

    if (!fromCol || !toCol) {
      console.error('Column not found', { fromColumnId, toColumnId });
      return;
    }

    const taskIdxInFrom = fromCol.tasks.findIndex(t => t.id === movedId);
    if (taskIdxInFrom === -1) {
      console.error('Task not found in source column');
      return;
    }

    const [movedTaskData] = fromCol.tasks.splice(taskIdxInFrom, 1);

    if (overTaskId) {
      const overIdx = toCol.tasks.findIndex(t => t.id === overTaskId);
      if (overIdx === -1) {
        toCol.tasks.push(movedTaskData);
      } else {
        const insertIdx = dragOverTaskSide.value === 'bottom' ? overIdx + 1 : overIdx;
        toCol.tasks.splice(insertIdx, 0, movedTaskData);
      }
    } else if (dragOverTaskListPosition.value === 'top') {
      toCol.tasks.splice(0, 0, movedTaskData);
    } else {
      toCol.tasks.push(movedTaskData);
    }

    if (fromColumnId !== toColumnId && KNOWN_STATUSES.has(toCol.title)) {
      movedTaskData.status = toCol.title;
    }

    for (let i = 0; i < toCol.tasks.length; i++) {
      toCol.tasks[i].task_order = (i + 1) * 100;
      toCol.tasks[i].column_id = toColumnId;
    }

    if (fromColumnId !== toColumnId) {
      for (let i = 0; i < fromCol.tasks.length; i++) {
        fromCol.tasks[i].task_order = (i + 1) * 100;
        fromCol.tasks[i].column_id = fromColumnId;
      }
    }

    columns.value = newColumns;

    const newAllTasks = [];
    for (const col of newColumns) {
      newAllTasks.push(...col.tasks);
    }
    allTasks.value = newAllTasks;

    setTimeout(async () => {
      const syncedTasks = [];
      for (const task of toCol.tasks) {
        const updates = {
          task_order: task.task_order,
          column_id: toColumnId
        };
        if (task.id === movedId && fromColumnId !== toColumnId && KNOWN_STATUSES.has(toCol.title)) {
          updates.status = toCol.title;
        }
        const updated = await updateTask(task.id, updates);
        if (updated) syncedTasks.push(updated);
      }
      if (fromColumnId !== toColumnId) {
        for (const task of fromCol.tasks) {
          const updated = await updateTask(task.id, {
            task_order: task.task_order,
            column_id: fromColumnId
          });
          if (updated) syncedTasks.push(updated);
        }
      }
      if (syncedTasks.length && workspaceStore?.activeWorkspaceId) {
        await broadcastBoardEvent(workspaceStore.activeWorkspaceId, 'tasks:synced', { tasks: syncedTasks });
      }
    }, 0);

    resetTaskDragState();
  };

  return {
    draggedTask,
    draggedTaskColumnId,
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
  };
};
