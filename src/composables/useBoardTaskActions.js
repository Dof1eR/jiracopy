import { createTask, deleteTask, updateTask } from '@/services/taskService';
import { createTaskHistoryEntry, createTaskHistoryEntries, getTaskHistory } from '@/services/taskHistoryService';
import { broadcastBoardEvent } from '@/services/boardRealtimeService';

export const useBoardTaskActions = ({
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
}) => {
  const openTaskById = async (taskId) => {
    if (!taskId) return;

    if (loading.value || allTasks.value.length === 0) {
      console.log('Waiting for data to load...');
      setTimeout(() => openTaskById(taskId), 500);
      return;
    }

    const task = allTasks.value.find(t => String(t.id) === String(taskId));

    if (task) {
      selectedTask.value = { ...task };
      try {
        selectedTaskHistory.value = await getTaskHistory(task.id);
      } catch (error) {
        console.error('Failed to load task history:', error);
        selectedTaskHistory.value = [];
      }
      isModalOpen.value = true;
    }
  };

  const addTask = async (task) => {
    const userId = authStore.user?.id;
    const workspaceId = workspaceStore.activeWorkspaceId;
    if (!canCreateTask.value || !userId || !workspaceId) return;

    const newTask = await createTask({
      ...task,
      user_id: userId,
      workspace_id: workspaceId,
      column_id: selectedColumnId.value,
      assignee_user_id: task.assignee_user_id || null,
      deadline: task.deadline || null,
      tags: task.tags || [],
      subtasks: task.subtasks || [],
      comments: task.comments || []
    });

    if (newTask) {
      if (!allTasks.value.some(t => t.id === newTask.id)) {
        allTasks.value.push(newTask);
      }

      const historyPayload = [
        {
          task_id: newTask.id,
          workspace_id: workspaceId,
          actor_user_id: userId,
          action_type: 'task_created',
          label: 'Задача создана',
          previous_value: null,
          next_value: newTask.title
        }
      ];

      if (newTask.assignee_user_id) {
        historyPayload.push({
          task_id: newTask.id,
          workspace_id: workspaceId,
          actor_user_id: userId,
          action_type: 'task_assignee_changed',
          label: 'Исполнитель',
          previous_value: null,
          next_value: newTask.assignee_user_id
        });
      }

      const createdHistory = await createTaskHistoryEntries(historyPayload);
      await broadcastBoardEvent(workspaceId, 'task:created', { task: newTask });
      if (createdHistory.length) {
        await broadcastBoardEvent(workspaceId, 'history:created', { entries: createdHistory });
      }
    }

    isModalOpen.value = false;
    selectedColumnId.value = null;
  };

  const openAddTaskModal = (columnId) => {
    if (!canCreateTask.value) return;
    selectedColumnId.value = columnId;
    selectedTask.value = null;
    isModalOpen.value = true;
  };

  const openTask = async (task) => {
    if (!canOpenTask(task)) return;
    selectedTask.value = { ...task };
    selectedTaskHistory.value = await getTaskHistory(task.id);
    isModalOpen.value = true;
    router.push(`/task/${task.id}`);
  };

  const closeModal = () => {
    isModalOpen.value = false;
    selectedTask.value = null;
    selectedTaskHistory.value = [];
    selectedColumnId.value = null;

    if (route.params.taskId) {
      router.push({ name: 'board' });
    }
  };

  const updateTaskLocal = async (updatedTask, shouldClose = true) => {
    const col = columns.value.find(c => c.title === updatedTask._columnName)
      || columns.value.find(c => c.id === updatedTask.column_id);

    const previousTask = allTasks.value.find(task => task.id === updatedTask.id) || selectedTask.value || {};
    const nextColumnId = col?.id ?? updatedTask.column_id;
    const nextComments = updatedTask.comments || [];

    const currentUserId = authStore.user?.id;
    const isMember = activeWorkspaceRole.value === 'member';

    const baseUpdates = {
      status: updatedTask.status,
      column_id: nextColumnId,
      assignee_user_id: updatedTask.assignee_user_id || null,
      comments: nextComments
    };

    const fullUpdates = {
      title: updatedTask.title,
      description: updatedTask.description,
      priority: updatedTask.priority,
      status: updatedTask.status,
      release_ver: updatedTask.release_ver,
      assignee_user_id: updatedTask.assignee_user_id || null,
      deadline: updatedTask.deadline || null,
      tags: updatedTask.tags || [],
      column_id: nextColumnId,
      subtasks: updatedTask.subtasks || [],
      comments: nextComments,
      task_order: updatedTask.task_order
    };

    const payload = isMember ? baseUpdates : fullUpdates;
    const result = await updateTask(updatedTask.id, payload);
    if (!result) return;

    const historyEntries = [];
    const pushHistory = (actionType, label, previousValue, nextValue) => {
      if (previousValue === nextValue) return;
      historyEntries.push({
        task_id: updatedTask.id,
        workspace_id: workspaceStore.activeWorkspaceId,
        actor_user_id: currentUserId,
        action_type: actionType,
        label,
        previous_value: previousValue == null ? null : String(previousValue),
        next_value: nextValue == null ? null : String(nextValue)
      });
    };

    if (!isMember) {
      pushHistory('task_title_changed', 'Название', previousTask.title, updatedTask.title);
      pushHistory('task_description_changed', 'Описание', previousTask.description, updatedTask.description);
      pushHistory('task_priority_changed', 'Приоритет', previousTask.priority, updatedTask.priority);
      pushHistory('task_release_changed', 'Версия релиза', previousTask.release_ver, updatedTask.release_ver);
      pushHistory('task_deadline_changed', 'Дедлайн', previousTask.deadline, updatedTask.deadline || null);
      pushHistory('task_tags_changed', 'Теги', JSON.stringify(previousTask.tags || []), JSON.stringify(updatedTask.tags || []));
    }

    pushHistory('task_assignee_changed', 'Исполнитель', previousTask.assignee_user_id || null, updatedTask.assignee_user_id || null);
    pushHistory('task_status_changed', 'Статус', previousTask.status, updatedTask.status);
    pushHistory('task_column_changed', 'Колонка', previousTask.column_id, nextColumnId);

    const previousComments = Array.isArray(previousTask.comments) ? previousTask.comments : [];
    const latestComment = nextComments.find(comment => !previousComments.some(prev => prev.id === comment.id));
    if (latestComment) {
      historyEntries.push({
        task_id: updatedTask.id,
        workspace_id: workspaceStore.activeWorkspaceId,
        actor_user_id: currentUserId,
        action_type: 'task_comment_added',
        label: 'Комментарий',
        previous_value: null,
        next_value: latestComment.text
      });
    }

    const createdHistory = await createTaskHistoryEntries(historyEntries);

    const taskIndex = allTasks.value.findIndex(t => t.id === updatedTask.id);
    if (taskIndex !== -1) {
      allTasks.value[taskIndex] = { ...allTasks.value[taskIndex], ...result };
    } else {
      allTasks.value.push(result);
    }

    const workspaceId = workspaceStore.activeWorkspaceId;
    if (selectedTask.value?.id === updatedTask.id && !shouldClose) {
      selectedTask.value = { ...selectedTask.value, ...result };
      if (createdHistory.length) {
        selectedTaskHistory.value = [...createdHistory, ...selectedTaskHistory.value];
      }
    }

    if (workspaceId) {
      await broadcastBoardEvent(workspaceId, 'task:updated', { task: result });
      if (createdHistory.length) {
        await broadcastBoardEvent(workspaceId, 'history:created', { entries: createdHistory });
      }
    }

    if (shouldClose) {
      closeModal();
    }
  };

  const assignTask = async (taskId, nextAssigneeId) => {
    if (!canManageAssignee.value) return;
    const workspaceId = workspaceStore.activeWorkspaceId;
    const currentUserId = authStore.user?.id;
    const task = allTasks.value.find(t => t.id === taskId);
    if (!task || !workspaceId) return;

    const normalizedNext = nextAssigneeId || null;
    const previousAssigneeId = task.assignee_user_id || null;
    if (previousAssigneeId === normalizedNext) return;

    task.assignee_user_id = normalizedNext;

    const result = await updateTask(taskId, { assignee_user_id: normalizedNext });
    if (!result) {
      task.assignee_user_id = previousAssigneeId;
      window.alert('Не удалось изменить исполнителя. Проверьте права доступа (RLS) для таблицы tasks в Supabase.');
      return;
    }

    Object.assign(task, result);
    if (selectedTask.value?.id === taskId) {
      selectedTask.value = { ...selectedTask.value, ...result };
    }

    const historyEntry = await createTaskHistoryEntry({
      task_id: taskId,
      workspace_id: workspaceId,
      actor_user_id: currentUserId,
      action_type: 'task_assignee_changed',
      label: 'Исполнитель',
      previous_value: previousAssigneeId,
      next_value: normalizedNext
    });

    if (selectedTask.value?.id === taskId && historyEntry) {
      selectedTaskHistory.value = [historyEntry, ...selectedTaskHistory.value];
    }

    await broadcastBoardEvent(workspaceId, 'task:updated', { task: result });
    if (historyEntry) {
      await broadcastBoardEvent(workspaceId, 'history:created', { entries: [historyEntry] });
    }
  };

  const showDeleteTaskConfirm = () => {
    if (!selectedTask.value) return;

    showConfirm({
      title: 'Удалить задачу?',
      message: 'Это действие нельзя отменить. Задача будет безвозвратно удалена.',
      confirmText: 'Удалить',
      cancelText: 'Отмена',
      details: {
        id: `${String(selectedTask.value.id).slice(-3)}`,
        title: selectedTask.value.title,
        status: selectedTask.value.status || 'В работе'
      },
      onConfirm: async () => {
        const deletedId = selectedTask.value.id;
        const success = await deleteTask(deletedId);
        if (success) {
          allTasks.value = allTasks.value.filter(t => t.id !== deletedId);
          columns.value = columns.value.map(col => ({
            ...col,
            tasks: col.tasks.filter(t => t.id !== deletedId)
          }));
          await broadcastBoardEvent(workspaceStore.activeWorkspaceId, 'task:deleted', { taskId: deletedId });
        }
        closeModal();
        showConfirmModal.value = false;
      }
    });
  };

  const performDeleteTask = async () => {
    if (!selectedTask.value) return;

    const deletedId = selectedTask.value.id;
    const success = await deleteTask(deletedId);
    if (success) {
      allTasks.value = allTasks.value.filter(t => t.id !== deletedId);
      columns.value = columns.value.map(col => ({
        ...col,
        tasks: col.tasks.filter(t => t.id !== deletedId)
      }));
      await broadcastBoardEvent(workspaceStore.activeWorkspaceId, 'task:deleted', { taskId: deletedId });
    }
    closeModal();
  };

  const deleteTaskFromBoard = async (taskId) => {
    if (!canDeleteTask.value) return;

    const task = allTasks.value.find(t => t.id === taskId);
    if (!task) return;

    showConfirm({
      title: 'Удалить задачу?',
      message: 'Это действие нельзя отменить. Задача будет безвозвратно удалена.',
      confirmText: 'Удалить',
      cancelText: 'Отмена',
      details: {
        id: `${String(task.id).slice(-3)}`,
        title: task.title,
        status: task.status || 'В работе'
      },
      onConfirm: async () => {
        const success = await deleteTask(taskId);
        if (success) {
          allTasks.value = allTasks.value.filter(t => t.id !== taskId);
          columns.value = columns.value.map(col => ({
            ...col,
            tasks: col.tasks.filter(t => t.id !== taskId)
          }));
          await broadcastBoardEvent(workspaceStore.activeWorkspaceId, 'task:deleted', { taskId });
        }
        showConfirmModal.value = false;
      }
    });
  };

  return {
    openTaskById,
    addTask,
    openAddTaskModal,
    openTask,
    closeModal,
    updateTaskLocal,
    assignTask,
    showDeleteTaskConfirm,
    performDeleteTask,
    deleteTaskFromBoard
  };
};
