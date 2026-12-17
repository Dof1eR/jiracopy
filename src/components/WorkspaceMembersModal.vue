<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  },
  workspace: {
    type: Object,
    default: null
  },
  members: {
    type: Array,
    default: () => []
  },
  loading: {
    type: Boolean,
    default: false
  },
  currentUserId: {
    type: String,
    default: ''
  },
  canManageMembers: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['close', 'add-member', 'remove-member'])

const inviteMode = ref('email')
const memberEmail = ref('')
const memberUserId = ref('')
const memberRole = ref('member')
const roles = ['member', 'admin']

watch(() => props.isOpen, (isOpen) => {
  if (isOpen) {
    inviteMode.value = 'email'
    memberEmail.value = ''
    memberUserId.value = ''
    memberRole.value = 'member'
  }
})

const sortedMembers = computed(() => {
  const roleWeight = { owner: 0, admin: 1, member: 2 }
  return [...props.members].sort((a, b) => {
    const roleDiff = (roleWeight[a.role] ?? 99) - (roleWeight[b.role] ?? 99)
    if (roleDiff !== 0) return roleDiff

    const aLabel = a.profile?.name || a.profile?.email || a.user_id || ''
    const bLabel = b.profile?.name || b.profile?.email || b.user_id || ''
    return aLabel.localeCompare(bLabel)
  })
})

const submit = () => {
  if (!props.canManageMembers) return

  if (inviteMode.value === 'email') {
    if (!memberEmail.value.trim()) return
    emit('add-member', {
      mode: 'email',
      email: memberEmail.value.trim(),
      role: memberRole.value
    })
    return
  }

  if (!memberUserId.value.trim()) return
  emit('add-member', {
    mode: 'user_id',
    userId: memberUserId.value.trim(),
    role: memberRole.value
  })
}

const removeMember = (member) => {
  if (!props.canManageMembers) return
  if (member.role === 'owner') return
  if (!window.confirm('Удалить участника из workspace?')) return

  emit('remove-member', {
    userId: member.user_id
  })
}
</script>

<template>
  <div v-if="props.isOpen" class="overlay" @click.self="emit('close')">
    <div class="modal">
      <div class="modal-header">
        <div>
          <div class="modal-kicker">WORKSPACE</div>
          <h2 class="modal-title">Участники workspace</h2>
          <div class="modal-subtitle">{{ props.workspace?.name || '—' }}</div>
        </div>
        <button class="close-btn" @click="emit('close')">×</button>
      </div>

      <div class="modal-body">
        <div v-if="props.canManageMembers">
          <div class="section-title">Добавить участника</div>

          <div class="invite-mode-switcher">
            <button
              type="button"
              class="invite-mode-btn"
              :class="{ 'invite-mode-btn--active': inviteMode === 'email' }"
              @click="inviteMode = 'email'"
            >
              По email
            </button>
            <button
              type="button"
              class="invite-mode-btn"
              :class="{ 'invite-mode-btn--active': inviteMode === 'user_id' }"
              @click="inviteMode = 'user_id'"
            >
              По user_id
            </button>
          </div>

          <div class="field-grid">
            <div class="field-group field-group--grow">
              <label class="field-label">{{ inviteMode === 'email' ? 'EMAIL' : 'USER ID' }}</label>
              <input
                v-if="inviteMode === 'email'"
                v-model="memberEmail"
                class="field-input"
                placeholder="user@example.com"
                @keyup.enter="submit"
              />
              <input
                v-else
                v-model="memberUserId"
                class="field-input"
                placeholder="UUID пользователя из auth.users"
                @keyup.enter="submit"
              />
            </div>
            <div class="field-group field-group--role">
              <label class="field-label">РОЛЬ</label>
              <select v-model="memberRole" class="field-select">
                <option v-for="role in roles" :key="role" :value="role">{{ role }}</option>
              </select>
            </div>
          </div>

          <div class="actions-row">
            <button
              class="btn-submit"
              :disabled="props.loading || (inviteMode === 'email' ? !memberEmail.trim() : !memberUserId.trim())"
              @click="submit"
            >
              {{ props.loading ? 'Добавление...' : 'Добавить участника' }}
            </button>
          </div>

          <div class="section-divider"></div>
        </div>

        <div class="section-title">Текущие участники</div>
        <div v-if="sortedMembers.length" class="member-list">
          <div v-for="member in sortedMembers" :key="`${member.workspace_id}-${member.user_id}`" class="member-card">
            <div class="member-main">
              <div class="member-user-name">{{ member.profile?.name || 'Без имени' }}</div>
              <div class="member-user-email">{{ member.profile?.email || member.user_id }}</div>
              <div class="member-meta">
                <span class="role-badge" :class="`role-badge--${member.role}`">{{ member.role }}</span>
                <span v-if="member.user_id === props.currentUserId" class="self-badge">это вы</span>
              </div>
            </div>
            <button
              v-if="props.canManageMembers && member.role !== 'owner' && member.user_id !== props.currentUserId"
              class="member-remove-btn"
              @click="removeMember(member)"
            >
              Удалить
            </button>
          </div>
        </div>
        <div v-else class="empty-state">В этом workspace пока только базовые участники.</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(17, 17, 17, 0.5);
  backdrop-filter: blur(6px);
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 24px;
  z-index: 1100;
}

.modal {
  width: 100%;
  max-width: 760px;
  background: var(--surface-raised);
  border: 1px solid var(--border);
  border-radius: 18px;
  box-shadow: var(--shadow);
  overflow: hidden;
  max-height: calc(100vh - 48px);
  max-height: calc(100dvh - 48px);
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 24px 24px 18px;
  border-bottom: 1px solid var(--border);
}

.modal-kicker,
.field-label,
.section-title {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: #8f8f8f;
}

.modal-title {
  margin: 6px 0 4px;
  font-size: 24px;
  font-weight: 500;
  letter-spacing: -0.02em;
  color: var(--text);
}

.modal-subtitle {
  font-size: 13px;
  color: #6f6f6f;
}

.close-btn {
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--text-subtle);
  font-size: 22px;
  cursor: pointer;
}

.close-btn:hover {
  background: var(--surface-hover);
  border-color: var(--border);
  color: var(--text);
}

.modal-body {
  padding: 24px;
  overflow-y: auto;
}

.invite-mode-switcher {
  display: inline-flex;
  gap: 6px;
  margin: 12px 0 16px;
  padding: 4px;
  background: var(--surface-hover);
  border-radius: 10px;
}

.invite-mode-btn {
  border: none;
  background: transparent;
  color: var(--text-muted);
  border-radius: 8px;
  padding: 8px 12px;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.invite-mode-btn--active {
  background: var(--surface-raised);
  color: var(--text);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

.field-grid {
  display: flex;
  gap: 12px;
  align-items: end;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.field-group--grow { flex: 1; }
.field-group--role { width: 150px; }

.field-input,
.field-select {
  width: 100%;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface-soft);
  color: var(--text);
  font-size: 14px;
  font-family: inherit;
  padding: 12px 14px;
  transition: border-color 0.15s, background 0.15s, box-shadow 0.15s;
  box-sizing: border-box;
}

.field-input:focus,
.field-select:focus {
  outline: none;
  background: var(--surface-raised);
  border-color: var(--focus);
  box-shadow: 0 0 0 3px rgba(17, 17, 17, 0.06);
}

.actions-row {
  margin-top: 16px;
}

.btn-submit {
  border: 1px solid #111;
  background: var(--accent);
  color: var(--accent-text);
  border-radius: 8px;
  padding: 10px 16px;
  font-size: 13px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
}

.btn-submit:hover:not(:disabled) {
  background: var(--accent-hover);
  border-color: #2a2a2a;
}

.btn-submit:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.section-divider {
  margin: 24px 0;
  border-top: 1px solid var(--border);
}

.member-list {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.member-card {
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 14px 16px;
  background: var(--surface-soft);
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
}

.member-main {
  min-width: 0;
}

.member-user-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
}

.member-user-email {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-muted);
  word-break: break-all;
}

.member-meta {
  margin-top: 8px;
  display: flex;
  gap: 8px;
  align-items: center;
}

.role-badge,
.self-badge {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 11px;
  font-weight: 500;
}

.role-badge--owner { background: var(--success-soft); color: var(--success); }
.role-badge--admin { background: var(--info-soft); color: var(--info); }
.role-badge--member { background: var(--surface-hover); color: var(--text-muted); }
.self-badge { background: var(--warning-soft); color: var(--warning); }

.member-remove-btn {
  border: 1px solid #ffe0e6;
  background: var(--danger-soft);
  color: var(--danger);
  border-radius: 8px;
  padding: 8px 12px;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  flex-shrink: 0;
}

.empty-state {
  margin-top: 14px;
  font-size: 13px;
  color: #9a9a9a;
}

@media (max-width: 640px) {
  .overlay {
    padding: 12px;
    align-items: stretch;
  }

  .modal {
    max-height: calc(100vh - 24px);
    max-height: calc(100dvh - 24px);
    border-radius: 14px;
  }

  .modal-header {
    padding: 20px 18px 16px;
  }

  .modal-title {
    font-size: 21px;
  }

  .modal-body {
    padding: 18px;
  }

  .field-grid {
    flex-direction: column;
    align-items: stretch;
  }

  .field-group--role {
    width: 100%;
  }

  .btn-submit {
    width: 100%;
  }

  .member-card {
    align-items: stretch;
    flex-direction: column;
  }

  .member-remove-btn {
    width: 100%;
  }
}
</style>
