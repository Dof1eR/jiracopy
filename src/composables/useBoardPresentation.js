import { computed } from 'vue';

const priorityWeight = { 'Критический': 4, 'Высокий': 3, 'Средний': 2, 'Низкий': 1 };
const statusWeight = { 'К выполнению': 1, 'В работе': 2, 'На проверке': 3, 'Готово': 4 };
const tagWeight = { bug: 1, feature: 2, frontend: 3, backend: 4 };

export const useBoardPresentation = ({ authStore, workspaceStore, activeWorkspaceRole, sortKey }) => {
  const deadlineState = (deadline) => {
    if (!deadline) return 'none';
    const now = new Date();
    const dueDate = new Date(deadline);
    const diffHours = (dueDate.getTime() - now.getTime()) / 36e5;
    if (diffHours < 0) return 'overdue';
    if (diffHours <= 24) return 'soon';
    return 'normal';
  };

  const compareTasks = (a, b) => {
    if (sortKey.value === 'order') {
      const orderA = a.task_order ?? Number.MAX_SAFE_INTEGER;
      const orderB = b.task_order ?? Number.MAX_SAFE_INTEGER;
      return orderA - orderB;
    }

    switch (sortKey.value) {
      case 'priority_desc':
        return (priorityWeight[b.priority] ?? 0) - (priorityWeight[a.priority] ?? 0);
      case 'assignee_asc': {
        const hasA = Boolean(a.assignee_user_id);
        const hasB = Boolean(b.assignee_user_id);
        if (hasA !== hasB) return hasA ? -1 : 1;
        return assigneeLabel(a).localeCompare(assigneeLabel(b), 'ru');
      }
      case 'deadline_asc': {
        const aTime = a.deadline ? new Date(a.deadline).getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.deadline ? new Date(b.deadline).getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      }
      case 'updated_desc':
        return new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime();
      case 'status_asc':
        return (statusWeight[a.status] ?? 99) - (statusWeight[b.status] ?? 99);
      case 'tags_asc': {
        const aTag = (a.tags || [])[0] || '';
        const bTag = (b.tags || [])[0] || '';
        return (tagWeight[aTag] ?? 99) - (tagWeight[bTag] ?? 99) || aTag.localeCompare(bTag);
      }
      case 'created_desc':
      default:
        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    }
  };

  const formatDeadline = (deadline) => {
    if (!deadline) return 'Без дедлайна';
    return new Date(deadline).toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' });
  };

  const userName = computed(() => {
    if (authStore.user?.user_metadata?.full_name) return authStore.user.user_metadata.full_name;
    if (authStore.user?.user_metadata?.name) return authStore.user.user_metadata.name;
    if (authStore.user?.email) return authStore.user.email;
    return 'Пользователь';
  });

  const userInitials = computed(() => {
    const name = userName.value;
    if (name && name !== 'Пользователь' && name !== authStore.user?.email) {
      return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
    }
    if (authStore.user?.email) {
      return authStore.user.email.slice(0, 2).toUpperCase();
    }
    return 'U';
  });

  const priorityIcon = (p) => ({ 'Критический': '▲▲', 'Высокий': '▲', 'Средний': '●', 'Низкий': '▼' }[p] || '●');
  const priorityClass = (p) => ({ 'Критический': 'badge--critical', 'Высокий': 'badge--high', 'Средний': 'badge--medium', 'Низкий': 'badge--low' }[p] || '');
  const statusIcon = (s) => ({ 'К выполнению': '○', 'В работе': '◑', 'На проверке': '◕', 'Готово': '●' }[s] || '○');
  const statusClass = (s) => ({ 'К выполнению': 'badge--todo', 'В работе': 'badge--inprogress', 'На проверке': 'badge--review', 'Готово': 'badge--done' }[s] || '');

  const assigneeLabel = (task) => {
    if (!task?.assignee_user_id) return 'Не назначен';
    const member = workspaceStore.members.find(m => m.user_id === task.assignee_user_id);
    if (!member) return 'Неизвестный участник';
    return member.profile?.name || member.profile?.email || member.user_id;
  };

  const assigneeInitials = (task) => {
    if (!task?.assignee_user_id) return '';
    const member = workspaceStore.members.find(m => m.user_id === task.assignee_user_id);
    if (!member) return '?';
    const name = member.profile?.name || '';
    if (name) {
      return name.split(/\s+/).filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 2);
    }
    return member.profile?.email?.slice(0, 2).toUpperCase() || '?';
  };

  const canOpenTask = () => true;

  return {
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
  };
};
