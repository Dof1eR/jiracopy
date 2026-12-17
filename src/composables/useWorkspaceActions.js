export const useWorkspaceActions = ({
  authStore,
  workspaceStore,
  canManageWorkspace,
  isWorkspaceMembersModalOpen,
  showConfirm,
  showConfirmModal
}) => {
  const createWorkspacePrompt = async () => {
    if (!canManageWorkspace.value) return;

    const name = window.prompt('Название workspace');
    if (!name?.trim() || !authStore.user?.id) return;

    try {
      await workspaceStore.createNewWorkspace({
        name: name.trim(),
        userId: authStore.user.id
      });
    } catch (error) {
      console.error('createWorkspacePrompt error:', error);
      window.alert(error.message || 'Не удалось создать workspace');
    }
  };

  const deleteWorkspacePrompt = async () => {
    if (!canManageWorkspace.value || !workspaceStore.activeWorkspaceId || !authStore.user?.id) return;

    showConfirm({
      title: 'Удалить workspace?',
      message: `Вы действительно хотите удалить workspace "${workspaceStore.activeWorkspace?.name}" и все связанные данные? Это действие нельзя отменить.`,
      confirmText: 'Удалить',
      type: 'danger',
      onConfirm: async () => {
        try {
          await workspaceStore.removeWorkspace({
            workspaceId: workspaceStore.activeWorkspaceId,
            userId: authStore.user.id
          });
        } catch (error) {
          console.error('deleteWorkspacePrompt error:', error);
          window.alert(error.message || 'Не удалось удалить workspace');
        }
        showConfirmModal.value = false;
      }
    });
  };

  const openWorkspaceMembersModal = () => {
    if (!workspaceStore.activeWorkspaceId) return;
    isWorkspaceMembersModalOpen.value = true;
  };

  const addWorkspaceMemberLocal = async ({ mode, userId, email, role }) => {
    const workspaceId = workspaceStore.activeWorkspaceId;
    if (!workspaceId) return;

    try {
      if (mode === 'email') {
        await workspaceStore.inviteMemberByEmail({
          workspaceId,
          email,
          role
        });
      } else {
        await workspaceStore.inviteMember({
          workspaceId,
          userId,
          role
        });
      }
    } catch (error) {
      console.error('addWorkspaceMemberLocal error:', error);
      window.alert(error.message || 'Не удалось добавить участника');
    }
  };

  const removeWorkspaceMemberLocal = async ({ userId }) => {
    const workspaceId = workspaceStore.activeWorkspaceId;
    if (!workspaceId) return;

    const member = workspaceStore.members.find(m => m.user_id === userId);

    showConfirm({
      title: 'Удалить участника?',
      message: `Вы действительно хотите удалить участника ${member?.profile?.name || userId} из workspace?`,
      confirmText: 'Удалить',
      type: 'danger',
      onConfirm: async () => {
        try {
          await workspaceStore.removeMember({
            workspaceId,
            userId
          });
        } catch (error) {
          console.error('removeWorkspaceMemberLocal error:', error);
          window.alert(error.message || 'Не удалось удалить участника');
        }
        showConfirmModal.value = false;
      }
    });
  };

  return {
    createWorkspacePrompt,
    deleteWorkspacePrompt,
    openWorkspaceMembersModal,
    addWorkspaceMemberLocal,
    removeWorkspaceMemberLocal
  };
};
