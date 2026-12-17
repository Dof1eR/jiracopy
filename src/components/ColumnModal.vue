<script setup>
import { ref, onMounted, onUnmounted } from 'vue'

const emit = defineEmits(['close', 'save'])

const columnTitle = ref('')
const titleInputRef = ref(null)

// Автофокус на поле ввода при открытии
onMounted(() => {
    if (titleInputRef.value) {
        titleInputRef.value.focus()
    }
    window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
    window.removeEventListener('keydown', handleKeydown)
})

const handleKeydown = (e) => {
    if (e.key === 'Escape') {
        emit('close')
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        // Ctrl+Enter или Cmd+Enter для сохранения
        saveColumn()
    }
}

const saveColumn = () => {
    if (columnTitle.value.trim()) {
        emit('save', columnTitle.value.trim())
    }
}

const closeModal = () => {
    emit('close')
}
</script>

<template>
  <div class="overlay" @click.self="closeModal">
    <div class="modal">
      <div class="modal-header">
        <div>
          <div class="modal-kicker">ДОСКА</div>
          <h2 class="modal-title">Новая колонка</h2>
        </div>
        <button class="close-btn" @click="closeModal">×</button>
      </div>

      <div class="modal-body">
        <label class="field-label" for="columnTitle">НАЗВАНИЕ КОЛОНКИ</label>
        <input
          ref="titleInputRef"
          id="columnTitle"
          v-model="columnTitle"
          type="text"
          placeholder="Например: Бэклог"
          class="column-input"
          @keyup.enter="saveColumn"
        />
        <div class="field-hint">Enter — создать колонку, Esc — закрыть окно</div>
      </div>

      <div class="modal-footer">
        <button class="cancel-btn" @click="closeModal">
          Отмена
        </button>
        <button
          class="save-btn"
          @click="saveColumn"
          :disabled="!columnTitle.trim()"
        >
          Создать колонку
        </button>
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
  z-index: 1000;
  animation: fadeIn 0.18s ease;
}

.modal {
  width: 100%;
  max-width: 480px;
  background: var(--surface-raised);
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: var(--shadow);
  overflow: hidden;
  animation: slideIn 0.22s ease;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes slideIn {
  from {
    transform: translateY(10px) scale(0.98);
    opacity: 0;
  }
  to {
    transform: translateY(0) scale(1);
    opacity: 1;
  }
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 24px 24px 18px;
  border-bottom: 1px solid var(--border);
}

.modal-kicker {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: var(--text-subtle);
  margin-bottom: 6px;
}

.modal-title {
  margin: 0;
  font-size: 24px;
  font-weight: 500;
  letter-spacing: -0.02em;
  color: var(--text);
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
  line-height: 1;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}

.close-btn:hover {
  background: var(--surface-hover);
  border-color: var(--border);
  color: var(--text);
}

.modal-body {
  padding: 24px;
}

.field-label {
  display: block;
  margin-bottom: 10px;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: #8f8f8f;
}

.column-input {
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

.column-input::placeholder {
  color: #b0b0b0;
}

.column-input:focus {
  outline: none;
  background: var(--surface-raised);
  border-color: var(--focus);
  box-shadow: 0 0 0 3px rgba(17, 17, 17, 0.06);
}

.field-hint {
  margin-top: 10px;
  font-size: 12px;
  color: #9a9a9a;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 18px 24px 24px;
  border-top: 1px solid var(--border);
}

.cancel-btn,
.save-btn {
  border-radius: 8px;
  padding: 10px 16px;
  font-size: 13px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s, opacity 0.15s;
}

.cancel-btn {
  border: 1px solid var(--border);
  background: var(--surface-raised);
  color: var(--text-muted);
}

.cancel-btn:hover {
  border-color: var(--border-strong);
  color: var(--text);
}

.save-btn {
  border: 1px solid #111;
  background: var(--accent);
  color: var(--accent-text);
}

.save-btn:hover:not(:disabled) {
  background: var(--accent-hover);
  border-color: #2a2a2a;
}

.save-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

@media (max-width: 560px) {
  .overlay {
    padding: 12px;
    align-items: flex-end;
  }

  .modal {
    max-width: none;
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

  .modal-footer {
    flex-direction: column-reverse;
    padding: 16px 18px 18px;
  }

  .cancel-btn,
  .save-btn {
    width: 100%;
  }
}
</style>
