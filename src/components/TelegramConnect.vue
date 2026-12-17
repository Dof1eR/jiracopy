<!-- Components/TelegramConnect.vue -->
<template>
  <div class="telegram-connect">
    <!-- АККОРДЕОН ДЛЯ ПРИВЯЗКИ -->
    <div class="accordion" :class="{ expanded: isExpanded }">
      <div class="accordion-header" @click="toggleAccordion">
        <div class="accordion-header-left">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
          </svg>
          <span>TELEGRAM БОТ</span>
        </div>
        <span class="accordion-arrow" :class="{ rotated: isExpanded }">❯</span>
      </div>

      <div class="accordion-content" v-show="isExpanded">
        <div v-if="!isConnected" class="connect-section">
          <p class="connect-description">
            Привяжите Telegram чтобы создавать задачи через бота
          </p>

          <!-- Информация о правах -->
          <div class="info-note">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <span>Только владельцы и администраторы workspace могут создавать задачи через бота</span>
          </div>

          <!-- Информация о боте -->
          <div class="bot-info">
            <span class="bot-label">БОТ</span>
            <code class="bot-name">@{{ BOT_USERNAME }}</code>
            <button class="icon-btn" :class="{ copied: copiedBotName }" @click="copyBotName">
              {{ copiedBotName ? '✓' : '⎘' }}
            </button>
          </div>

          <!-- Шаги (вложенный аккордеон) -->
          <div class="steps-accordion">
            <div class="steps-header" @click="toggleSteps">
              <span class="steps-header-text">📋 Как привязать аккаунт?</span>
              <span class="steps-arrow" :class="{ rotated: stepsExpanded }">❯</span>
            </div>
            <div class="steps-content" v-show="stepsExpanded">
              <div class="step">
                <span class="step-num">1</span>
                <span>Найдите бота <strong>@{{ BOT_USERNAME }}</strong> в Telegram</span>
              </div>

              <div class="step">
                <span class="step-num">2</span>
                <span>Отправьте команду:</span>
              </div>

              <div class="command-block" @click="copyCommand">
                <code>{{ commandText }}</code>
                <span class="copy-hint">{{ copiedCommand ? 'Скопировано!' : 'Нажмите чтобы скопировать' }}</span>
              </div>

              <div class="step">
                <span class="step-num">3</span>
                <span>Нажмите «Проверить» после отправки</span>
              </div>
            </div>
          </div>

          <!-- Кнопки -->
          <div class="actions">
            <button class="btn-secondary" :disabled="generating" @click="generateConnectCode">
              {{ generating ? '...' : 'Новый код' }}
            </button>
            <button class="btn-primary" :disabled="checking" @click="verifyConnection">
              {{ checking ? 'Проверка...' : 'Проверить' }}
            </button>
          </div>

          <!-- Таймер -->
          <div v-if="connectCode" class="code-timer">
            Код действителен {{ timeLeft }}
          </div>

          <!-- Ошибка -->
          <div v-if="checkError" class="status-error">
            {{ checkError }}
          </div>
        </div>

        <div v-else class="connected-section">
          <div class="connected-header">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M20 6L9 17l-5-5"/>
            </svg>
            <span>TELEGRAM ПРИВЯЗАН</span>
          </div>

          <div class="connected-info">
            <p>Теперь вы можете создавать задачи через бота</p>

            <div class="commands-accordion">
              <div class="commands-header" @click="toggleCommands">
                <span class="commands-header-text">Команды бота</span>
                <span class="commands-arrow" :class="{ rotated: commandsExpanded }">❯</span>
              </div>
              <div class="commands-content" v-show="commandsExpanded">
                <div class="command-item">
                  <code>/newtask</code>
                  <span>— создать задачу</span>
                </div>
                <div class="command-item">
                  <code>/cancel</code>
                  <span>— отменить</span>
                </div>
              </div>
            </div>

            <!-- Список доступных workspace -->
            <div class="workspaces-accordion" v-if="availableWorkspaces.length > 0">
              <div class="workspaces-header" @click="toggleWorkspaces">
                <span class="workspaces-header-text">Доступные workspace</span>
                <span class="workspaces-arrow" :class="{ rotated: workspacesExpanded }">❯</span>
              </div>
              <div class="workspaces-content" v-show="workspacesExpanded">
                <div v-for="ws in availableWorkspaces" :key="ws.id" class="workspace-item">
                  <span class="workspace-name">{{ ws.name }}</span>
                  <span class="workspace-role" :class="`role-${ws.role}`">{{ ws.role === 'owner' ? 'owner' : 'admin' }}</span>
                </div>
              </div>
            </div>
          </div>

          <button class="btn-danger" @click="disconnect">
            Отвязать
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { useAuthStore } from '../stores/authStore'
import { supabase } from '@/lib/supabaseClient'

const authStore = useAuthStore()

// Состояния
const isConnected = ref(false)
const connectCode = ref('')
const copiedBotName = ref(false)
const copiedCommand = ref(false)
const generating = ref(false)
const checking = ref(false)
const checkError = ref('')
const expiresAt = ref(null)
const availableWorkspaces = ref([])
let timerInterval = null

// Состояния аккордеонов
const isExpanded = ref(false)  // ИЗМЕНЕНО: true -> false (закрыт по умолчанию)
const stepsExpanded = ref(false)
const commandsExpanded = ref(false)
const workspacesExpanded = ref(false)

// Конфигурация
const BOT_USERNAME = 'jiracopy'

// Вычисляемые свойства
const commandText = computed(() => `/start connect_${connectCode.value}`)

const timeLeft = computed(() => {
  if (!expiresAt.value) return '5:00'
  const diff = expiresAt.value - Date.now()
  if (diff <= 0) return '0:00'
  const minutes = Math.floor(diff / 60000)
  const seconds = Math.floor((diff % 60000) / 1000)
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
})

// Функции аккордеона
function toggleAccordion() {
  isExpanded.value = !isExpanded.value
}

function toggleSteps() {
  stepsExpanded.value = !stepsExpanded.value
}

function toggleCommands() {
  commandsExpanded.value = !commandsExpanded.value
}

function toggleWorkspaces() {
  workspacesExpanded.value = !workspacesExpanded.value
}

async function checkTelegramConnection() {
  if (!authStore.user?.id) return
  const { data: profile } = await supabase
    .from('profiles')
    .select('telegram_id')
    .eq('id', authStore.user.id)
    .single()
  isConnected.value = !!profile?.telegram_id
  if (isConnected.value) {
    connectCode.value = ''
    expiresAt.value = null
    await fetchAvailableWorkspaces()
  }
}

async function fetchAvailableWorkspaces() {
  if (!authStore.user?.id) return []
  
  const { data: memberships } = await supabase
    .from('workspace_members')
    .select(`
      role,
      workspace:workspaces (
        id,
        name
      )
    `)
    .eq('user_id', authStore.user.id)
  
  const available = memberships
    ?.filter(m => m.role !== 'member')
    .map(m => ({
      id: m.workspace.id,
      name: m.workspace.name,
      role: m.role
    }))
    .filter(Boolean) || []
  
  availableWorkspaces.value = available
  return available
}

async function generateConnectCode() {
  if (isConnected.value) return
  generating.value = true
  try {
    const newCode = Math.random().toString(36).substring(2, 15) + Date.now().toString(36)
    connectCode.value = newCode
    const expires = new Date(Date.now() + 5 * 60000)
    expiresAt.value = expires
    await supabase
      .from('profiles')
      .update({ 
        telegram_connect_code: newCode,
        telegram_connect_expires: expires.toISOString()
      })
      .eq('id', authStore.user.id)
  } catch (error) {
    console.error(error)
  } finally {
    generating.value = false
  }
}

async function copyBotName() {
  try {
    await navigator.clipboard.writeText(`@${BOT_USERNAME}`)
    copiedBotName.value = true
    setTimeout(() => (copiedBotName.value = false), 2000)
  } catch (err) {}
}

async function copyCommand() {
  try {
    await navigator.clipboard.writeText(commandText.value)
    copiedCommand.value = true
    setTimeout(() => (copiedCommand.value = false), 2000)
  } catch (err) {}
}

async function verifyConnection() {
  if (!authStore.user?.id) return
  checking.value = true
  checkError.value = ''
  try {
    const { data: profile } = await supabase
      .from('profiles')
      .select('telegram_id')
      .eq('id', authStore.user.id)
      .single()
    if (profile?.telegram_id) {
      isConnected.value = true
      connectCode.value = ''
      expiresAt.value = null
      await fetchAvailableWorkspaces()
    } else {
      checkError.value = 'Ещё не привязан. Отправьте команду боту.'
      setTimeout(() => (checkError.value = ''), 3000)
    }
  } catch (error) {
    checkError.value = 'Ошибка проверки'
  } finally {
    checking.value = false
  }
}

async function disconnect() {
  if (confirm('Отвязать Telegram?')) {
    await supabase
      .from('profiles')
      .update({ 
        telegram_id: null,
        telegram_chat_id: null,
        telegram_connect_code: null,
        telegram_connect_expires: null
      })
      .eq('id', authStore.user.id)
    isConnected.value = false
    await generateConnectCode()
  }
}

onMounted(async () => {
  await checkTelegramConnection()
  await generateConnectCode()
  timerInterval = setInterval(() => {
    if (expiresAt.value && expiresAt.value <= Date.now() && !isConnected.value) {
      generateConnectCode()
    }
  }, 1000)
})

onUnmounted(() => {
  if (timerInterval) clearInterval(timerInterval)
})
</script>

<style scoped>
.telegram-connect {
  background: var(--surface-raised);
  border-top: 1px solid var(--border);
  overflow: hidden;
}

/* ============ АККОРДЕОН ============ */
.accordion {
  width: 100%;
}

.accordion-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  cursor: pointer;
  transition: background 0.15s;
  border-bottom: 1px solid var(--border);
}

.accordion-header:hover {
  background: var(--surface-soft);
}

.accordion-header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: var(--text-subtle);
}

.accordion-arrow {
  display: inline-block;
  transition: transform 0.2s ease;
  font-size: 14px;
  color: var(--text-subtle);
}

.accordion-arrow.rotated {
  transform: rotate(90deg);
}

.accordion-content {
  padding: 0 20px 20px 20px;
  border-top: none;
  animation: slideDown 0.2s ease;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* ============ ВЛОЖЕННЫЕ АККОРДЕОНЫ ============ */
.steps-accordion,
.commands-accordion,
.workspaces-accordion {
  margin-bottom: 16px;
  border: 1px solid var(--border);
  border-radius: 8px;
  overflow: hidden;
}

.steps-header,
.commands-header,
.workspaces-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  background: var(--surface-soft);
  cursor: pointer;
  font-size: 12px;
  color: var(--text-muted);
  transition: background 0.15s;
}

.steps-header:hover,
.commands-header:hover,
.workspaces-header:hover {
  background: var(--surface-hover);
}

.steps-header-text,
.commands-header-text,
.workspaces-header-text {
  font-weight: 500;
}

.steps-arrow,
.commands-arrow,
.workspaces-arrow {
  display: inline-block;
  transition: transform 0.2s ease;
  font-size: 14px;
  color: var(--text-subtle);
}

.steps-arrow.rotated,
.commands-arrow.rotated,
.workspaces-arrow.rotated {
  transform: rotate(90deg);
}

.steps-content,
.commands-content,
.workspaces-content {
  padding: 12px;
  border-top: 1px solid var(--border);
  animation: slideDown 0.2s ease;
}

/* ============ ОСТАЛЬНЫЕ СТИЛИ ============ */
.connect-description {
  font-size: 13px;
  color: var(--text-muted);
  margin: 0 0 16px 0;
}

.info-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  background: var(--surface-soft);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px 12px;
  margin-bottom: 16px;
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.4;
}

.bot-info {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--surface-soft);
  border-radius: 8px;
  margin-bottom: 16px;
}

.bot-label {
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: var(--text-subtle);
}

.bot-name {
  font-size: 12px;
  font-family: monospace;
  color: var(--text);
  background: var(--surface-raised);
  padding: 4px 8px;
  border-radius: 4px;
  border: 1px solid var(--border);
}

.icon-btn {
  background: none;
  border: none;
  font-size: 14px;
  color: var(--text-subtle);
  cursor: pointer;
  padding: 4px 6px;
  border-radius: 4px;
  transition: all 0.15s;
}

.icon-btn:hover {
  background: #e5e5e5;
  color: var(--text);
}

.icon-btn.copied {
  color: var(--success);
}

.step {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--text-muted);
  margin-bottom: 12px;
}

.step-num {
  width: 20px;
  height: 20px;
  background: var(--surface-soft);
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 500;
  color: var(--text-muted);
  flex-shrink: 0;
}

.command-block {
  background: var(--surface-soft);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 12px;
  margin: 8px 0 12px 30px;
  cursor: pointer;
  transition: all 0.15s;
}

.command-block:hover {
  border-color: var(--border-strong);
  background: var(--surface-hover);
}

.command-block code {
  font-size: 12px;
  font-family: monospace;
  color: var(--text);
  display: block;
  margin-bottom: 6px;
  word-break: break-all;
}

.copy-hint {
  font-size: 10px;
  color: var(--text-subtle);
}

.actions {
  display: flex;
  gap: 8px;
  margin: 16px 0 12px;
}

.btn-primary {
  flex: 1;
  background: var(--accent);
  color: var(--accent-text);
  border: none;
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 12px;
  font-family: inherit;
  font-weight: 500;
  cursor: pointer;
}

.btn-primary:hover:not(:disabled) {
  background: var(--accent-hover);
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-secondary {
  flex: 1;
  background: var(--surface-raised);
  color: var(--text-muted);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
}

.btn-secondary:hover:not(:disabled) {
  border-color: var(--border-strong);
  color: var(--text);
}

.btn-secondary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-danger {
  width: 100%;
  background: var(--danger-soft);
  color: var(--danger);
  border: 1px solid #ffe0e6;
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
  margin-top: 16px;
}

.code-timer {
  font-size: 11px;
  color: var(--text-muted);
  text-align: center;
}

.status-error {
  font-size: 12px;
  color: var(--danger);
  text-align: center;
  margin-top: 8px;
}

.connected-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: var(--success);
  margin-bottom: 16px;
}

.connected-info p {
  font-size: 13px;
  color: var(--text-muted);
  margin: 0 0 16px 0;
}

.command-item {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 12px;
  color: var(--text-muted);
  padding: 6px 0;
}

.command-item code {
  background: #e5e5e5;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-family: monospace;
}

.workspace-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid var(--border);
}

.workspace-item:last-child {
  border-bottom: none;
}

.workspace-name {
  font-size: 12px;
  color: var(--text);
}

.workspace-role {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
}

.role-owner {
  background: var(--success-soft);
  color: var(--success);
}

.role-admin {
  background: var(--info-soft);
  color: var(--info);
}
</style>