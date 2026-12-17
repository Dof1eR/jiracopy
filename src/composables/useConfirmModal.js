import { ref } from 'vue';

export const useConfirmModal = () => {
  const showConfirmModal = ref(false);
  const confirmConfig = ref({
    title: 'Delete this task?',
    message: 'This action cannot be undone. This will permanently delete the task and remove it from all associated sprints and reports.',
    confirmText: 'Delete Task',
    cancelText: 'Cancel',
    type: 'danger',
    showDontAskAgain: false,
    details: null,
    onConfirm: null
  });

  const showConfirm = (config) => {
    confirmConfig.value = {
      title: config.title || 'Удалить задачу?',
      message: config.message || 'Это действие нельзя отменить. Задача будет безвозвратно удалена.',
      confirmText: config.confirmText || 'Удалить',
      cancelText: config.cancelText || 'Отмена',
      details: config.details || null,
      onConfirm: config.onConfirm
    };
    showConfirmModal.value = true;
  };

  return {
    showConfirmModal,
    confirmConfig,
    showConfirm
  };
};
