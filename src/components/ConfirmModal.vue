<!-- components/ConfirmModal.vue -->
<template>
  <div class="confirm-overlay" @click.self="handleCancel">
    <div class="confirm-modal">
      <!-- Заголовок -->
      <div class="confirm-header">
        <h3 class="confirm-title">{{ title }}</h3>
        <button class="confirm-close" @click="handleCancel">×</button>
      </div>

      <!-- Сообщение -->
      <div class="confirm-body">
        <p class="confirm-message">{{ message }}</p>
      </div>

      <!-- Детали удаляемого объекта -->
      <div v-if="details" class="confirm-details">
        <div class="detail-item">
          <span class="detail-id">{{ details.id }}</span>
          <span class="detail-title">{{ details.title }}</span>
        </div>
        <div class="detail-meta">
          <span class="detail-status">{{ details.status }}</span>
        </div>
      </div>

      <!-- Кнопки -->
      <div class="confirm-footer">
        <button class="confirm-btn confirm-btn--cancel" @click="handleCancel">
          {{ cancelText }}
        </button>
        <button class="confirm-btn confirm-btn--confirm" @click="handleConfirm">
          {{ confirmText }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue'

const props = defineProps({
  title: {
    type: String,
    default: 'Удалить задачу?'
  },
  message: {
    type: String,
    default: 'Это действие нельзя отменить. Задача будет безвозвратно удалена.'
  },
  confirmText: {
    type: String,
    default: 'Удалить'
  },
  cancelText: {
    type: String,
    default: 'Отмена'
  },
  details: {
    type: Object,
    default: null
  }
})

const emit = defineEmits(['confirm', 'cancel'])

const handleConfirm = () => {
  emit('confirm')
}

const handleCancel = () => {
  emit('cancel')
}

const handleEscape = (e) => {
  if (e.key === 'Escape') {
    handleCancel()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleEscape)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleEscape)
})
</script>

<style scoped>
.confirm-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 2000;
  animation: fadeIn 0.2s ease;
}

.confirm-modal {
  width: 520px;
  max-width: 90%;
  background: var(--surface-raised);
  border-radius: 8px;
  box-shadow: var(--shadow);
  overflow: hidden;
  animation: slideUp 0.2s ease;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Заголовок */
.confirm-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px 8px 24px;
}

.confirm-title {
  font-size: 18px;
  font-weight: 500;
  color: var(--text);
  margin: 0;
}

.confirm-close {
  width: 28px;
  height: 28px;
  border-radius: 4px;
  background: transparent;
  border: none;
  font-size: 20px;
  color: var(--text-muted);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}

.confirm-close:hover {
  background: var(--surface-soft);
  color: var(--text);
}

/* Тело */
.confirm-body {
  padding: 0 24px 12px 24px;
}

.confirm-message {
  font-size: 14px;
  color: var(--text-muted);
  line-height: 1.5;
  margin: 0;
}

/* Детали удаляемого */
.confirm-details {
  background: var(--surface-soft);
  border: 1px solid var(--border);
  border-radius: 6px;
  margin: 12px 24px;
  padding: 12px 16px;
}

.detail-item {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 6px;
}

.detail-id {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-muted);
  font-family: monospace;
  background: var(--surface-raised);
  padding: 2px 6px;
  border-radius: 4px;
  border: 1px solid var(--border);
}

.detail-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text);
  overflow: hidden;
  overflow-wrap: anywhere;
}

.detail-meta {
  padding-left: 4px;
}

.detail-status {
  font-size: 12px;
  color: var(--text-muted);
}

/* Кнопки */
.confirm-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 16px 24px 24px 24px;
  border-top: 1px solid var(--border);
}

.confirm-btn {
  padding: 10px 16px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s, opacity 0.15s;
  border: none;
}

.confirm-btn--cancel {
  border-radius: 8px;
  border: 1px solid var(--border); 
  background: var(--surface-raised); 
  color: var(--text-muted);
}

.confirm-btn--cancel:hover {
  border-color: var(--border-strong);
  color: var(--text);
}

.confirm-btn--confirm {
  background: var(--accent);
  color: var(--accent-text);
}

.confirm-btn--confirm:hover {
  background: var(--accent-hover);
}

@media (max-width: 560px) {
  .confirm-overlay {
    padding: 12px;
    align-items: flex-end;
  }

  .confirm-modal {
    width: 100%;
    max-width: none;
  }

  .confirm-header {
    padding: 18px 18px 8px;
  }

  .confirm-body {
    padding: 0 18px 12px;
  }

  .confirm-details {
    margin: 12px 18px;
  }

  .detail-item {
    align-items: flex-start;
    flex-direction: column;
    gap: 6px;
  }

  .confirm-footer {
    flex-direction: column-reverse;
    padding: 16px 18px 18px;
  }

  .confirm-btn {
    width: 100%;
  }
}
</style>
