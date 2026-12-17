// telegram-bot/server.js
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const supabase = createClient(
  process.env.SUPABASE_URL || 'https://tnkvlxhfxtqfcssztzlx.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN
const API_URL = `https://api.telegram.org/bot${BOT_TOKEN}`

// Хранилище сессий пользователей
const userSessions = new Map()
let offset = 0

// Доступные теги
const AVAILABLE_TAGS = [
  { id: 'bug', name: '🐛 Bug', emoji: '🐛' },
  { id: 'feature', name: '✨ Feature', emoji: '✨' },
  { id: 'frontend', name: '🎨 Frontend', emoji: '🎨' },
  { id: 'backend', name: '⚙️ Backend', emoji: '⚙️' }
]

// Статусы задач
const TASK_STATUSES = [
  { id: 'К выполнению', name: '📋 К выполнению', emoji: '📋' },
  { id: 'В работе', name: '🔄 В работе', emoji: '🔄' },
  { id: 'На проверке', name: '👀 На проверке', emoji: '👀' },
  { id: 'Готово', name: '✅ Готово', emoji: '✅' }
]

// ============ ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ============

async function sendMessage(chatId, text, options = {}) {
  try {
    const response = await fetch(`${API_URL}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: text,
        parse_mode: 'Markdown',
        ...options
      })
    })
    return response.json()
  } catch (error) {
    console.error('Error sending message:', error)
  }
}

async function answerCallbackQuery(callbackQueryId, text, showAlert = false) {
  try {
    const response = await fetch(`${API_URL}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        callback_query_id: callbackQueryId,
        text: text,
        show_alert: showAlert
      })
    })
    return response.json()
  } catch (error) {
    console.error('Error answering callback:', error)
  }
}

async function editMessage(chatId, messageId, text, options = {}) {
  try {
    const response = await fetch(`${API_URL}/editMessageText`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        message_id: messageId,
        text: text,
        parse_mode: 'Markdown',
        ...options
      })
    })
    return response.json()
  } catch (error) {
    console.error('Error editing message:', error)
  }
}

// ============ ФУНКЦИИ РАБОТЫ С ДАТАМИ ============

function parseDateString(dateStr) {
  if (!dateStr) return null
  
  let date = null
  
  if (dateStr.includes('.') || dateStr.includes('/')) {
    const parts = dateStr.split(/[.\/]/)
    if (parts.length === 3) {
      const day = parseInt(parts[0])
      const month = parseInt(parts[1]) - 1
      const year = parseInt(parts[2])
      if (!isNaN(day) && !isNaN(month) && !isNaN(year) && day >= 1 && day <= 31 && month >= 0 && month <= 11) {
        date = new Date(year, month, day)
      }
    }
  }
  else if (dateStr.includes('-')) {
    date = new Date(dateStr)
  }
  
  if (date && !isNaN(date.getTime())) {
    return date.toISOString().split('T')[0]
  }
  
  return null
}

// ============ ФУНКЦИИ РАБОТЫ С БАЗОЙ ДАННЫХ ============

async function checkUserConnected(telegramUserId) {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, telegram_chat_id')
    .eq('telegram_id', telegramUserId)
    .single()
  
  if (error && error.code !== 'PGRST116') {
    console.error('Error checking user connection:', error)
  }
  
  return profile || null
}

async function getUserProfileByTelegramId(telegramUserId) {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, name, email, telegram_chat_id')
    .eq('telegram_id', telegramUserId)
    .single()
  
  if (error) return null
  return profile
}

async function getUserWorkspaces(userId) {
  const { data: memberships, error } = await supabase
    .from('workspace_members')
    .select(`
      role,
      workspace:workspaces (
        id,
        name
      )
    `)
    .eq('user_id', userId)
  
  if (error) {
    console.error('Error getting workspaces:', error)
    return []
  }
  
  const availableWorkspaces = memberships
    ?.filter(m => m.role?.toLowerCase() !== 'member')
    .map(m => ({
      id: m.workspace.id,
      name: m.workspace.name,
      role: m.role
    }))
    .filter(Boolean) || []
  
  return availableWorkspaces
}

async function getWorkspaceColumns(workspaceId) {
  const { data: columns, error } = await supabase
    .from('columns')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('column_order', { ascending: true })
  
  if (error) {
    console.error('Error getting columns:', error)
    return []
  }
  
  return columns || []
}

async function getWorkspaceMembers(workspaceId) {
  const { data: members, error } = await supabase
    .from('workspace_members')
    .select('user_id, role')
    .eq('workspace_id', workspaceId)
  
  if (error) {
    console.error('Error getting members:', error)
    return []
  }
  
  if (!members || members.length === 0) {
    return []
  }
  
  const userIds = members.map(m => m.user_id)
  
  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id, name, email')
    .in('id', userIds)
  
  if (profilesError) {
    console.error('Error getting profiles:', profilesError)
    return members.map(m => ({ ...m, profile: { name: 'Пользователь', email: '' } }))
  }
  
  const profileMap = new Map()
  profiles?.forEach(p => profileMap.set(p.id, p))
  
  return members.map(m => ({
    user_id: m.user_id,
    role: m.role,
    profile: profileMap.get(m.user_id) || { name: 'Пользователь', email: '' }
  }))
}

async function getUserTasks(userId, limit = 10) {
  console.log(`🔍 Поиск задач для assignee_user_id: ${userId}`)
  
  const { data: tasks, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('assignee_user_id', userId)
    .order('created_at', { ascending: false })
  
  if (error) {
    console.error('Error getting user tasks:', error)
    return []
  }
  
  console.log(`✅ Найдено задач: ${tasks?.length || 0}`)
  
  // Выводим первые 3 задачи для проверки
  if (tasks && tasks.length > 0) {
    tasks.slice(0, 3).forEach(t => {
      console.log(`   - ${t.title} (status: ${t.status})`)
    })
  }
  
  return tasks || []
}

async function updateTaskStatus(taskId, newStatus) {
  const { data, error } = await supabase
    .from('tasks')
    .update({ status: newStatus })
    .eq('id', taskId)
    .select()
    .single()
  
  if (error) {
    console.error('Error updating task status:', error)
    return null
  }
  
  return data
}

async function getTaskById(taskId) {
  const { data, error } = await supabase
    .from('tasks')
    .select('*, assignee:profiles!assignee_user_id(id, name, email, telegram_chat_id)')
    .eq('id', taskId)
    .single()
  
  if (error) {
    console.error('Error getting task:', error)
    return null
  }
  
  return data
}

async function createTaskInDB(session, telegramUserId) {
  const profile = await getUserProfileByTelegramId(telegramUserId)
  if (!profile) return null
  
  const task = {
    title: session.title,
    description: session.description || '',
    priority: session.priority || 'Средний',
    status: 'К выполнению',
    column_id: session.columnId,
    workspace_id: session.workspaceId,
    user_id: profile.id,
    assignee_user_id: session.assigneeUserId || null,
    deadline: session.deadline || null,
    tags: session.selectedTags || [],
    subtasks: [],
    comments: [],
    task_order: 99999
  }
  
  const { data, error } = await supabase
    .from('tasks')
    .insert([task])
    .select()
    .single()
  
  if (error) {
    console.error('Error creating task:', error)
    return null
  }
  
  await supabase
    .from('task_history')
    .insert([{
      task_id: data.id,
      workspace_id: session.workspaceId,
      actor_user_id: profile.id,
      action_type: 'task_created',
      label: 'Задача создана через Telegram бота',
      previous_value: null,
      next_value: session.title
    }])
  
  // ОТПРАВКА УВЕДОМЛЕНИЯ - ПРЯМО ЗДЕСЬ
  if (session.assigneeUserId) {
    console.log('========== ОТПРАВКА УВЕДОМЛЕНИЯ ==========')
    console.log('Assignee user_id:', session.assigneeUserId)
    
    // Получаем chat_id исполнителя
    const { data: assigneeProfile } = await supabase
      .from('profiles')
      .select('telegram_chat_id, name')
      .eq('id', session.assigneeUserId)
      .single()
    
    console.log('Assignee profile:', assigneeProfile)
    
    if (assigneeProfile?.telegram_chat_id) {
      const tagsText = session.selectedTags && session.selectedTags.length > 0
        ? `\n🏷️ Теги: ${session.selectedTags.join(', ')}`
        : ''
      
      const message = `
🔔 *Вам назначена новая задача!*

📌 *Название:* ${session.title}
👤 *Создал:* ${profile.name || 'Пользователь'}
🎯 *Приоритет:* ${session.priority}
📅 *Дедлайн:* ${session.deadline ? new Date(session.deadline).toLocaleDateString('ru-RU') : 'не указан'}${tagsText}

Используйте /mytasks для просмотра всех задач
      `
      console.log('Sending to chat_id:', assigneeProfile.telegram_chat_id)
      const result = await sendMessage(assigneeProfile.telegram_chat_id, message)
      console.log('Send result:', result)
    } else {
      console.log('No telegram_chat_id found for assignee')
    }
  }
  
  return data
}

// ============ УВЕДОМЛЕНИЯ ============

async function sendNotificationToAssignee(task, creatorName) {
  console.log('========== ОТПРАВКА УВЕДОМЛЕНИЯ ==========')
  console.log('Task:', task.title)
  console.log('Assignee user_id:', task.assignee_user_id)
  
  // Получаем профиль исполнителя
  const { data: assigneeProfile, error } = await supabase
    .from('profiles')
    .select('telegram_chat_id, name, email')
    .eq('id', task.assignee_user_id)
    .single()
  
  console.log('Assignee profile:', assigneeProfile)
  console.log('Error:', error)
  
  if (assigneeProfile?.telegram_chat_id) {
    const tagsText = task.tags && task.tags.length > 0
      ? `\n🏷️ Теги: ${task.tags.join(', ')}`
      : ''
    
    const message = `
🔔 *Вам назначена новая задача!*

📌 *Название:* ${task.title}
👤 *Создал:* ${creatorName || 'Пользователь'}
🎯 *Приоритет:* ${task.priority}
📅 *Дедлайн:* ${task.deadline ? new Date(task.deadline).toLocaleDateString('ru-RU') : 'не указан'}${tagsText}

Используйте /mytasks для просмотра всех задач
    `
    console.log('Sending notification to:', assigneeProfile.telegram_chat_id)
    const result = await sendMessage(assigneeProfile.telegram_chat_id, message)
    console.log('Send result:', result)
  } else {
    console.log('No telegram_chat_id found for assignee')
  }
}

async function subscribeToNewTasks(telegramUserId) {
  const profile = await getUserProfileByTelegramId(telegramUserId)
  if (!profile) return
  
  const channel = supabase
    .channel(`tasks-notify-${profile.id}`)
    .on('postgres_changes', 
      { event: 'INSERT', schema: 'public', table: 'tasks', filter: `assignee_user_id=eq.${profile.id}` },
      async (payload) => {
        const task = payload.new
        const { data: creator } = await supabase
          .from('profiles')
          .select('name')
          .eq('id', task.user_id)
          .single()
        
        const tagsText = task.tags && task.tags.length > 0
          ? `\n🏷️ Теги: ${task.tags.map(t => AVAILABLE_TAGS.find(tag => tag.id === t)?.name || t).join(', ')}`
          : ''
        
        const message = `
🔔 *Вам назначена новая задача!*

📌 *Название:* ${task.title}
👤 *Создал:* ${creator?.name || 'Пользователь'}
🎯 *Приоритет:* ${task.priority}
📅 *Дедлайн:* ${task.deadline ? new Date(task.deadline).toLocaleDateString('ru-RU') : 'не указан'}${tagsText}

Используйте /mytasks для просмотра
        `
        await sendMessage(profile.telegram_chat_id, message)
      }
    )
    .subscribe()
  
  return channel
}

// ============ ПРОСМОТР ЗАДАЧ ============

async function showMyTasks(chatId, telegramUserId, page = 1) {
  console.log('========== SHOW MY TASKS ==========')
  
  const profile = await getUserProfileByTelegramId(telegramUserId)
  if (!profile) {
    await sendMessage(chatId, '❌ Профиль не найден')
    return
  }
  
  const tasks = await getUserTasks(profile.id, 20)
  
  if (!tasks || tasks.length === 0) {
    await sendMessage(chatId, '📋 У вас нет активных задач')
    return
  }
  
  // Пагинация
  const itemsPerPage = 5
  const totalPages = Math.ceil(tasks.length / itemsPerPage)
  const startIndex = (page - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const pageTasks = tasks.slice(startIndex, endIndex)
  
  let message = '*📋 Мои задачи:*\n\n'
  for (const task of pageTasks) {
    const statusEmoji = TASK_STATUSES.find(s => s.id === task.status)?.emoji || '📌'
    const deadlineText = task.deadline ? new Date(task.deadline).toLocaleDateString('ru-RU') : 'без дедлайна'
    const tagsText = task.tags && task.tags.length > 0 
      ? ` [${task.tags.join(', ')}]` 
      : ''
    
    message += `${statusEmoji} *${task.title}*${tagsText}\n`
    message += `   🎯 ${task.priority} | 📅 ${deadlineText}\n`
    message += `   ID: \`${task.id}\`\n\n`
  }
  
  // Кнопки навигации
  const buttons = []
  const navButtons = []
  if (page > 1) navButtons.push({ text: '◀️ Назад', callback_data: `tasks_page_${page - 1}` })
  if (page < totalPages) navButtons.push({ text: 'Вперед ▶️', callback_data: `tasks_page_${page + 1}` })
  if (navButtons.length > 0) buttons.push(navButtons)
  
  // Кнопка изменения статуса
  buttons.push([{ text: '✏️ Изменить статус', callback_data: 'change_status_start' }])
  buttons.push([{ text: '🏠 Главное меню', callback_data: 'menu' }])
  
  await sendMessage(chatId, message, {
    reply_markup: { inline_keyboard: buttons }
  })
}

async function showTaskDetail(chatId, telegramUserId, taskIndex) {
  const session = userSessions.get(`tasks_${telegramUserId}`)
  if (!session || !session.tasks[taskIndex]) return
  
  const task = session.tasks[taskIndex]
  session.currentTaskIndex = taskIndex
  
  const statusEmoji = TASK_STATUSES.find(s => s.id === task.status)?.emoji || '📌'
  const deadlineText = task.deadline ? new Date(task.deadline).toLocaleDateString('ru-RU') : 'не указан'
  const tagsText = task.tags && task.tags.length > 0 
    ? `\n🏷️ *Теги:* ${task.tags.join(', ')}` 
    : ''
  const descriptionText = task.description 
    ? `\n📝 *Описание:* ${task.description.substring(0, 200)}${task.description.length > 200 ? '...' : ''}` 
    : ''
  
  const message = `
${statusEmoji} *${task.title}*

🎯 *Приоритет:* ${task.priority}
📅 *Дедлайн:* ${deadlineText}
📊 *Статус:* ${task.status}${tagsText}${descriptionText}

ID: \`${task.id}\`
  `
  
  // Кнопки навигации и действий
  const buttons = []
  
  // Навигация (если больше одной задачи)
  if (session.tasks.length > 1) {
    const navButtons = []
    if (taskIndex > 0) navButtons.push({ text: '◀️ Предыдущая', callback_data: `task_prev_${taskIndex - 1}` })
    if (taskIndex < session.tasks.length - 1) navButtons.push({ text: 'Следующая ▶️', callback_data: `task_next_${taskIndex + 1}` })
    if (navButtons.length > 0) buttons.push(navButtons)
  }
  
  // Кнопки изменения статуса
  buttons.push([
    { text: '📋 К выполнению', callback_data: `status_to_${task.id}_К выполнению` },
    { text: '🔄 В работе', callback_data: `status_to_${task.id}_В работе` }
  ])
  buttons.push([
    { text: '👀 На проверке', callback_data: `status_to_${task.id}_На проверке` },
    { text: '✅ Готово', callback_data: `status_to_${task.id}_Готово` }
  ])
  buttons.push([{ text: '🏠 Главное меню', callback_data: 'menu' }])
  
  await sendMessage(chatId, message, {
    reply_markup: { inline_keyboard: buttons }
  })
}

// ============ ИЗМЕНЕНИЕ СТАТУСА ЗАДАЧИ ============

async function showTasksForStatusChange(chatId, telegramUserId) {
  const profile = await getUserProfileByTelegramId(telegramUserId)
  if (!profile) return
  
  const tasks = await getUserTasks(profile.id, 20)
  
  if (!tasks || tasks.length === 0) {
    await sendMessage(chatId, '📋 У вас нет задач для изменения статуса')
    return
  }
  
  const buttons = []
  for (const task of tasks.slice(0, 10)) {
    const title = task.title.length > 30 ? task.title.substring(0, 27) + '...' : task.title
    buttons.push([{
      text: `${task.status === 'Готово' ? '✅' : '📌'} ${title}`,
      callback_data: `status_task_${task.id}`  // task.id это строка (UUID)
    }])
  }
  buttons.push([{ text: '❌ Отмена', callback_data: 'menu' }])
  
  await sendMessage(chatId, '*✏️ Выберите задачу для изменения статуса:*', {
    reply_markup: { inline_keyboard: buttons }
  })
}

async function showStatusOptions(chatId, userId, taskId) {
  console.log('========== SHOW STATUS OPTIONS ==========')
  console.log('taskId:', taskId)
  
  const { data: task, error } = await supabase
    .from('tasks')
    .select('id, title, status')
    .eq('id', taskId)
    .single()
  
  if (error || !task) {
    console.log('Task not found!')
    await sendMessage(chatId, '❌ Задача не найдена')
    return
  }
  
  console.log('Task found:', task.title)
  
  // Используем английские названия для callback_data
  const statusMap = {
    'К выполнению': 'todo',
    'В работе': 'inprogress',
    'На проверке': 'review',
    'Готово': 'done'
  }
  
  const keyboard = {
    inline_keyboard: [
      [
        { text: '📋 К выполнению', callback_data: `status_${statusMap['К выполнению']}_${task.id}` },
        { text: '🔄 В работе', callback_data: `status_${statusMap['В работе']}_${task.id}` }
      ],
      [
        { text: '👀 На проверке', callback_data: `status_${statusMap['На проверке']}_${task.id}` },
        { text: '✅ Готово', callback_data: `status_${statusMap['Готово']}_${task.id}` }
      ],
      [
        { text: '❌ Отмена', callback_data: 'menu' }
      ]
    ]
  }
  
  const messageText = `*✏️ Изменение статуса*\n\n📌 Задача: ${task.title}\n🎯 Текущий статус: ${task.status}\n\nВыберите новый статус:`
  
  await sendMessage(chatId, messageText, {
    reply_markup: keyboard
  })
}

async function changeTaskStatus(chatId, userId, newStatus, taskId) {
  console.log('changeTaskStatus called:', { newStatus, taskId })
  
  const { error } = await supabase
    .from('tasks')
    .update({ status: newStatus })
    .eq('id', taskId)
  
  if (error) {
    console.error('Error updating status:', error)
    await sendMessage(chatId, '❌ Ошибка при изменении статуса')
  } else {
    await sendMessage(chatId, `✅ Статус задачи изменен на "${newStatus}"`)
  }
  
  // Показываем обновленный список задач
  await showMyTasks(chatId, userId)
}

// ============ ПРИВЯЗКА АККАУНТА ============

async function connectTelegramAccount(chatId, telegramUserId, connectCode) {
  console.log('========== ПРИВЯЗКА АККАУНТА ==========')
  
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, name, email')
    .eq('telegram_connect_code', connectCode)
    .single()
  
  if (error || !profile) {
    await sendMessage(chatId, '❌ Неверный код привязки. Сгенерируйте новый код в веб-приложении.')
    return
  }
  
  const { error: updateError } = await supabase
    .from('profiles')
    .update({ 
      telegram_id: telegramUserId,
      telegram_chat_id: String(chatId),
      telegram_connect_code: null
    })
    .eq('id', profile.id)
  
  if (updateError) {
    await sendMessage(chatId, '❌ Ошибка при привязке аккаунта.')
    return
  }
  
  // Подписываемся на уведомления о новых задачах
  await subscribeToNewTasks(telegramUserId)
  
  await sendMessage(chatId, `✅ Аккаунт успешно привязан!\n\nДобро пожаловать, ${profile.name || profile.email}!\n\nИспользуйте кнопки ниже для управления задачами.`, {
    reply_markup: {
      keyboard: [
        [{ text: '➕ Создать задачу' }],
        [{ text: '📋 Мои задачи' }],
        [{ text: '❓ Помощь' }]
      ],
      resize_keyboard: true
    }
  })
}

// ============ СОЗДАНИЕ ЗАДАЧИ ============

async function showMainMenu(chatId) {
  await sendMessage(chatId, '🏠 *Главное меню*\n\nВыберите действие:', {
    reply_markup: {
      keyboard: [
        [{ text: '➕ Создать задачу' }],
        [{ text: '📋 Мои задачи' }],
        [{ text: '❓ Помощь' }]
      ],
      resize_keyboard: true
    }
  })
}

async function startTaskCreation(chatId, telegramUserId, messageId = null) {
  console.log(`🚀 Начало создания задачи для ${telegramUserId}`)
  
  const profile = await getUserProfileByTelegramId(telegramUserId)
  if (!profile) {
    await sendMessage(chatId, '❌ Ошибка: профиль не найден')
    return
  }
  
  const workspaces = await getUserWorkspaces(profile.id)
  
  if (workspaces.length === 0) {
    await sendMessage(chatId, '❌ У вас нет доступных workspace для создания задач.\n\nТолько владельцы и администраторы могут создавать задачи через бота.')
    return
  }
  
  userSessions.set(telegramUserId, {
    step: 'select_workspace',
    workspaces: workspaces,
    userId: profile.id,
    lastMessageId: messageId,
    selectedTags: []
  })
  
  const buttons = workspaces.map(w => [{
    text: `${w.role === 'owner' ? '👑' : '⚡'} ${w.name}`,
    callback_data: `ws_${w.id}`
  }])
  
  const text = '📁 *Выберите workspace:*\n\nВыберите workspace в котором хотите создать задачу.'
  
  if (messageId) {
    await editMessage(chatId, messageId, text, {
      reply_markup: { inline_keyboard: buttons }
    })
  } else {
    const msg = await sendMessage(chatId, text, {
      reply_markup: { inline_keyboard: buttons }
    })
    if (msg && msg.result) {
      const session = userSessions.get(telegramUserId)
      if (session) session.lastMessageId = msg.result.message_id
    }
  }
}

async function selectColumn(chatId, userId, workspaceId, messageId) {
  const columns = await getWorkspaceColumns(workspaceId)
  const session = userSessions.get(userId)
  
  if (!session) return
  
  session.columns = columns
  session.workspaceId = workspaceId
  session.step = 'select_column'
  
  const buttons = columns.map(c => [{
    text: `📋 ${c.title}`,
    callback_data: `col_${c.id}`
  }])
  
  const text = `📋 *Выберите колонку*\n\nВ какую колонку поместить задачу?`
  
  await editMessage(chatId, messageId, text, {
    reply_markup: { inline_keyboard: buttons }
  })
}

async function askForTitle(chatId, userId, columnId, messageId) {
  const session = userSessions.get(userId)
  if (!session) return
  
  session.columnId = columnId
  session.step = 'waiting_for_title'
  session.lastMessageId = messageId
  
  await editMessage(chatId, messageId, '✏️ *Введите название задачи*\n\nНапишите название задачи одним сообщением.\n\n_Чтобы отменить создание, отправьте /cancel_', {
    reply_markup: { inline_keyboard: [[{ text: '❌ Отмена', callback_data: 'cancel' }]] }
  })
}

async function askForDescription(chatId, userId, title, messageId) {
  const session = userSessions.get(userId)
  if (!session) return
  
  session.title = title
  session.step = 'waiting_for_description'
  
  await editMessage(chatId, messageId, `📝 *Введите описание задачи*\n\n📌 Название: "${title}"\n\nОпишите задачу подробнее или нажмите "Пропустить".`, {
    reply_markup: { inline_keyboard: [[{ text: '⏭️ Пропустить', callback_data: 'skip_description' }]] }
  })
}

async function askForPriority(chatId, userId, description, messageId) {
  const session = userSessions.get(userId)
  if (!session) return
  
  if (description !== 'skip') {
    session.description = description === '-' ? '' : description
  } else {
    session.description = ''
  }
  
  session.step = 'select_priority'
  
  const buttons = [
    [{ text: '🔴 Критический', callback_data: 'priority_critical' }],
    [{ text: '🟠 Высокий', callback_data: 'priority_high' }],
    [{ text: '🟡 Средний', callback_data: 'priority_medium' }],
    [{ text: '🟢 Низкий', callback_data: 'priority_low' }]
  ]
  
  await editMessage(chatId, messageId, '🎯 *Выберите приоритет задачи:*', {
    reply_markup: { inline_keyboard: buttons }
  })
}

async function askForAssignee(chatId, userId, priority, messageId) {
  const session = userSessions.get(userId)
  if (!session) return
  
  session.priority = priority
  session.step = 'select_assignee'
  
  const members = await getWorkspaceMembers(session.workspaceId)
  
  if (members.length === 0) {
    await askForTags(chatId, userId, messageId)
    return
  }
  
  const buttons = []
  for (const member of members) {
    const name = member.profile?.name || member.profile?.email || 'Пользователь'
    const displayName = name.length > 25 ? name.substring(0, 22) + '...' : name
    
    buttons.push([{
      text: `👤 ${displayName} (${member.role})`,
      callback_data: `assign_${member.user_id}`
    }])
  }
  buttons.push([{ text: '⏭️ Пропустить (не назначать)', callback_data: 'assign_skip' }])
  
  await editMessage(chatId, messageId, '👤 *Выберите исполнителя*\n\nКто будет выполнять задачу?', {
    reply_markup: { inline_keyboard: buttons }
  })
}

async function askForTags(chatId, userId, messageId) {
  const session = userSessions.get(userId)
  if (!session) return
  
  if (!session.selectedTags) {
    session.selectedTags = []
  }
  
  session.step = 'select_tags'
  
  const buttons = []
  for (const tag of AVAILABLE_TAGS) {
    const isSelected = session.selectedTags.includes(tag.id)
    const buttonText = isSelected ? `✅ ${tag.name}` : `☐ ${tag.name}`
    buttons.push([{
      text: buttonText,
      callback_data: `tag_${tag.id}_${isSelected ? 'remove' : 'add'}`
    }])
  }
  
  buttons.push([
    { text: '✅ Готово', callback_data: 'tags_done' },
    { text: '⏭️ Пропустить', callback_data: 'tags_skip' }
  ])
  
  const selectedText = session.selectedTags.length > 0 
    ? `\n\n*Выбрано:* ${session.selectedTags.map(t => AVAILABLE_TAGS.find(tag => tag.id === t)?.name || t).join(', ')}`
    : ''
  
  await editMessage(chatId, messageId, `🏷️ *Выберите теги для задачи*${selectedText}\n\nНажмите на тег чтобы выбрать/убрать, затем нажмите "Готово".`, {
    reply_markup: { inline_keyboard: buttons }
  })
}

async function handleTagSelection(chatId, userId, tagId, action, messageId, callbackQueryId) {
  const session = userSessions.get(userId)
  if (!session) return
  
  if (!session.selectedTags) {
    session.selectedTags = []
  }
  
  if (action === 'add') {
    if (!session.selectedTags.includes(tagId)) {
      session.selectedTags.push(tagId)
    }
  } else {
    session.selectedTags = session.selectedTags.filter(t => t !== tagId)
  }
  
  const buttons = []
  for (const tag of AVAILABLE_TAGS) {
    const isSelected = session.selectedTags.includes(tag.id)
    const buttonText = isSelected ? `✅ ${tag.name}` : `☐ ${tag.name}`
    buttons.push([{
      text: buttonText,
      callback_data: `tag_${tag.id}_${isSelected ? 'remove' : 'add'}`
    }])
  }
  
  buttons.push([
    { text: '✅ Готово', callback_data: 'tags_done' },
    { text: '⏭️ Пропустить', callback_data: 'tags_skip' }
  ])
  
  const selectedText = session.selectedTags.length > 0 
    ? `\n\n*Выбрано:* ${session.selectedTags.map(t => AVAILABLE_TAGS.find(tag => tag.id === t)?.name || t).join(', ')}`
    : ''
  
  await editMessage(chatId, messageId, `🏷️ *Выберите теги для задачи*${selectedText}\n\nНажмите на тег чтобы выбрать/убрать, затем нажмите "Готово".`, {
    reply_markup: { inline_keyboard: buttons }
  })
  
  await answerCallbackQuery(callbackQueryId, action === 'add' ? '✅ Тег добавлен' : '❌ Тег убран')
}

async function finishTagsSelection(chatId, userId, messageId, skipped = false) {
  const session = userSessions.get(userId)
  if (!session) return
  
  if (skipped) {
    session.selectedTags = []
  }
  
  session.step = 'waiting_for_deadline'
  
  const buttons = [
    [{ text: '📅 Сегодня', callback_data: 'deadline_today' }],
    [{ text: '📅 Завтра', callback_data: 'deadline_tomorrow' }],
    [{ text: '📅 Через 3 дня', callback_data: 'deadline_3days' }],
    [{ text: '📅 Через неделю', callback_data: 'deadline_week' }],
    [{ text: '✏️ Ввести вручную', callback_data: 'deadline_manual' }],
    [{ text: '⏭️ Без дедлайна', callback_data: 'deadline_none' }]
  ]
  
  const tagsText = session.selectedTags.length > 0 
    ? `\n\n🏷️ *Теги:* ${session.selectedTags.map(t => AVAILABLE_TAGS.find(tag => tag.id === t)?.name || t).join(', ')}`
    : ''
  
  await editMessage(chatId, messageId, `📅 *Установите дедлайн*${tagsText}\n\nВыберите срок выполнения задачи или введите дату вручную.\n\n_Формат ручного ввода: ДД.ММ.ГГГГ (например, 25.12.2024)_`, {
    reply_markup: { inline_keyboard: buttons }
  })
}

async function askForDeadline(chatId, userId, assigneeId, messageId) {
  const session = userSessions.get(userId)
  if (!session) return
  
  if (assigneeId && assigneeId !== 'skip') {
    session.assigneeUserId = assigneeId
  } else {
    session.assigneeUserId = null
  }
  
  await askForTags(chatId, userId, messageId)
}

async function finishTaskCreation(chatId, userId, messageId) {
  const session = userSessions.get(userId)
  if (!session) return
  
  const task = await createTaskInDB(session, userId)
  
  if (task) {
    const deadlineText = session.deadline 
      ? new Date(session.deadline).toLocaleDateString('ru-RU')
      : 'не указан'
    
    const assigneeText = session.assigneeUserId ? 'назначен' : 'не назначен'
    const tagsText = session.selectedTags && session.selectedTags.length > 0
      ? `🏷️ *Теги:* ${session.selectedTags.map(t => AVAILABLE_TAGS.find(tag => tag.id === t)?.name || t).join(', ')}\n`
      : ''
    
    const summary = `
✅ *Задача успешно создана!*

📌 *Название:* ${session.title}
${session.description ? `📝 *Описание:* ${session.description.substring(0, 100)}${session.description.length > 100 ? '...' : ''}\n` : ''}
🎯 *Приоритет:* ${session.priority}
👤 *Исполнитель:* ${assigneeText}
${tagsText}📅 *Дедлайн:* ${deadlineText}
    `
    await editMessage(chatId, messageId, summary, {
      reply_markup: { inline_keyboard: [[{ text: '➕ Еще одну задачу', callback_data: 'new_task' }, { text: '🏠 Главное меню', callback_data: 'menu' }]] }
    })
  } else {
    await editMessage(chatId, messageId, '❌ Ошибка при создании задачи. Попробуйте позже.', {
      reply_markup: { inline_keyboard: [[{ text: '🔁 Попробовать снова', callback_data: 'new_task' }]] }
    })
  }
  
  userSessions.delete(userId)
}

async function handleDeadlineSelection(chatId, userId, deadlineValue, messageId) {
  const session = userSessions.get(userId)
  if (!session) return
  
  if (deadlineValue === 'manual') {
    session.step = 'waiting_for_manual_deadline'
    await editMessage(chatId, messageId, '✏️ *Введите дату вручную*\n\nВведите дату в формате:\n• ДД.ММ.ГГГГ (например, 25.12.2024)\n• ДД/ММ/ГГГГ (например, 25/12/2024)\n\n_Или нажмите "Отмена"_', {
      reply_markup: { inline_keyboard: [[{ text: '❌ Отмена', callback_data: 'cancel_deadline' }]] }
    })
    return
  }
  
  if (deadlineValue === 'none') {
    session.deadline = null
  } else {
    const date = new Date()
    switch (deadlineValue) {
      case 'today':
        break
      case 'tomorrow':
        date.setDate(date.getDate() + 1)
        break
      case '3days':
        date.setDate(date.getDate() + 3)
        break
      case 'week':
        date.setDate(date.getDate() + 7)
        break
    }
    session.deadline = date.toISOString().split('T')[0]
  }
  
  await finishTaskCreation(chatId, userId, messageId)
}

// ============ ОБРАБОТКА СООБЩЕНИЙ ============

async function handleMessage(message) {
  const chatId = message.chat.id
  const telegramUserId = message.from.id.toString()
  const text = message.text
  const userName = message.from.first_name

  console.log(`📩 Сообщение от ${userName}: ${text}`)

  if (text && text.startsWith('/start')) {
    const parts = text.split(' ')
    
    if (parts[1] && parts[1].startsWith('connect_')) {
      const connectCode = parts[1].replace('connect_', '')
      await connectTelegramAccount(chatId, telegramUserId, connectCode)
    } else {
      await sendMessage(chatId, `🤖 Привет, ${userName}!\n\nПривяжите аккаунт в веб-приложении, затем используйте кнопки для создания задач.`)
    }
    return
  }

  const profile = await checkUserConnected(telegramUserId)
  
  if (!profile) {
    await sendMessage(chatId, '❌ Аккаунт не привязан. Привяжите его в веб-приложении.')
    return
  }

  const session = userSessions.get(telegramUserId)
  
  if (text === '➕ Создать задачу') {
    await startTaskCreation(chatId, telegramUserId)
    return
  }
  
  if (text === '📋 Мои задачи' || text === '/mytasks') {
    await showMyTasks(chatId, telegramUserId)
    return
  }
  




// В handleMessage добавьте
if (text === '/test_notify') {
  const profile = await getUserProfileByTelegramId(telegramUserId)
  if (profile) {
    const testMessage = `
🔔 *Тестовое уведомление!*

Это проверка системы уведомлений.

Если вы видите это сообщение - всё работает!
    `
    await sendMessage(chatId, testMessage)
  }
  return
}

// В handleMessage добавьте
if (text === '/check_subscription') {
  const profile = await getUserProfileByTelegramId(telegramUserId)
  if (profile) {
    // Проверяем, есть ли активная подписка
    const { data: channels } = await supabase
      .from('realtime.subscription')
      .select('*')
      .limit(1)
    
    await sendMessage(chatId, `🔍 Проверка подписки...\n\nВаш ID: ${profile.id}\nTelegram Chat ID: ${profile.telegram_chat_id || 'не указан'}\n\nСоздайте новую задачу и назначьте себя исполнителем, чтобы проверить уведомления.`)
  }
  return
}










  if (text === '❓ Помощь') {
    await sendMessage(chatId, `❓ *Помощь*\n\n*Доступные команды:*\n• /start - начать\n• /mytasks - мои задачи\n• /cancel - отменить создание задачи\n\n*Как создать задачу:*\n1. Нажмите "➕ Создать задачу"\n2. Выберите workspace\n3. Выберите колонку\n4. Введите название\n5. Введите описание\n6. Выберите приоритет\n7. Выберите исполнителя\n8. Выберите теги\n9. Выберите дедлайн\n\nЗадача будет создана автоматически!\n\n*Управление задачами:*\n• "📋 Мои задачи" - просмотр\n• Выберите задачу → "✏️ Изменить статус"`)
    return
  }

  if (text === '/cancel') {
    userSessions.delete(telegramUserId)
    await sendMessage(chatId, '❌ Действие отменено.', {
      reply_markup: {
        keyboard: [[{ text: '➕ Создать задачу' }]],
        resize_keyboard: true
      }
    })
    return
  }

  if (session) {
    const lastMessageId = session.lastMessageId
    
    if (session.step === 'waiting_for_title') {
      await askForDescription(chatId, telegramUserId, text, lastMessageId)
    } else if (session.step === 'waiting_for_description') {
      await askForPriority(chatId, telegramUserId, text, lastMessageId)
    } else if (session.step === 'waiting_for_manual_deadline') {
      const parsedDate = parseDateString(text)
      if (parsedDate) {
        session.deadline = parsedDate
        await finishTaskCreation(chatId, telegramUserId, lastMessageId)
      } else {
        await sendMessage(chatId, '❌ Неверный формат даты. Используйте ДД.ММ.ГГГГ (например, 25.12.2024)')
      }
    }
  } else {
    await showMainMenu(chatId)
  }
}

async function handleCallbackQuery(callbackQuery) {
  const chatId = callbackQuery.message.chat.id
  const userId = callbackQuery.from.id.toString()
  const data = callbackQuery.data
  const messageId = callbackQuery.message.message_id

  console.log(`🔘 Callback: ${data} от ${userId}`)

  // ============ ПАГИНАЦИЯ ЗАДАЧ ============
  if (data.startsWith('tasks_page_')) {
    const page = parseInt(data.replace('tasks_page_', ''))
    await showMyTasks(chatId, userId, page)
    await answerCallbackQuery(callbackQuery.id, `📄 Страница ${page}`)
    return
  }

  // ============ ПРОСМОТР ЗАДАЧ ============
  if (data === 'view_my_tasks') {
    await showMyTasks(chatId, userId)
    await answerCallbackQuery(callbackQuery.id, '📋 Список задач')
    return
  }

  // ============ НАЧАЛО ИЗМЕНЕНИЯ СТАТУСА ============
  if (data === 'change_status_start') {
    await showTasksForStatusChange(chatId, userId)
    await answerCallbackQuery(callbackQuery.id, '✏️ Выберите задачу')
    return
  }

  // ============ ВЫБОР ЗАДАЧИ ДЛЯ ИЗМЕНЕНИЯ СТАТУСА ============
  if (data.startsWith('status_task_')) {
    const taskId = data.replace('status_task_', '')
    await showStatusOptions(chatId, userId, taskId)
    await answerCallbackQuery(callbackQuery.id, '✅ Задача выбрана')
    return
  }

  // ============ УСТАНОВКА НОВОГО СТАТУСА ============
  if (data.startsWith('status_') && !data.startsWith('status_task_')) {
    const parts = data.split('_')
    const statusCode = parts[1]
    const taskId = parts[2]
    
    const statusMap = {
      'todo': 'К выполнению',
      'inprogress': 'В работе',
      'review': 'На проверке',
      'done': 'Готово'
    }
    
    const newStatus = statusMap[statusCode]
    console.log('Updating status:', { taskId, newStatus })
    
    const { error } = await supabase
      .from('tasks')
      .update({ status: newStatus })
      .eq('id', taskId)
    
    if (error) {
      console.error('Error updating status:', error)
      await sendMessage(chatId, '❌ Ошибка при изменении статуса')
    } else {
      await sendMessage(chatId, `✅ Статус задачи изменен на "${newStatus}"`)
    }
    
    await answerCallbackQuery(callbackQuery.id, `✅ Статус изменен`)
    await showMyTasks(chatId, userId)
    return
  }

  // ============ ОТМЕНА ИЗМЕНЕНИЯ СТАТУСА ============
  if (data === 'cancel_status_change') {
    userSessions.delete(`status_change_${userId}`)
    await sendMessage(chatId, '❌ Изменение статуса отменено.')
    await answerCallbackQuery(callbackQuery.id, '❌ Отменено')
    return
  }

  // ============ ВЫБОР WORKSPACE ============
  if (data.startsWith('ws_')) {
    const workspaceId = data.replace('ws_', '')
    await selectColumn(chatId, userId, workspaceId, messageId)
    await answerCallbackQuery(callbackQuery.id, '✅ Выбрано')
    return
  }

  // ============ ВЫБОР КОЛОНКИ ============
  if (data.startsWith('col_')) {
    const columnId = data.replace('col_', '')
    await askForTitle(chatId, userId, columnId, messageId)
    await answerCallbackQuery(callbackQuery.id, '✅ Выбрано')
    return
  }

  // ============ ПРОПУСК ОПИСАНИЯ ============
  if (data === 'skip_description') {
    await askForPriority(chatId, userId, 'skip', messageId)
    await answerCallbackQuery(callbackQuery.id, '⏭️ Пропущено')
    return
  }

  // ============ ВЫБОР ПРИОРИТЕТА ============
  if (data.startsWith('priority_')) {
    const priorityMap = {
      'priority_critical': 'Критический',
      'priority_high': 'Высокий',
      'priority_medium': 'Средний',
      'priority_low': 'Низкий'
    }
    await askForAssignee(chatId, userId, priorityMap[data], messageId)
    await answerCallbackQuery(callbackQuery.id, `✅ Приоритет: ${priorityMap[data]}`)
    return
  }

  // ============ ВЫБОР ИСПОЛНИТЕЛЯ ============
  if (data.startsWith('assign_')) {
    const assigneeId = data.replace('assign_', '')
    await askForDeadline(chatId, userId, assigneeId, messageId)
    await answerCallbackQuery(callbackQuery.id, '✅ Выбрано')
    return
  }

  // ============ ВЫБОР ТЕГА ============
  if (data.startsWith('tag_')) {
    const parts = data.split('_')
    const tagId = parts[1]
    const action = parts[2]
    await handleTagSelection(chatId, userId, tagId, action, messageId, callbackQuery.id)
    return
  }

  // ============ ГОТОВО С ТЕГАМИ ============
  if (data === 'tags_done') {
    await finishTagsSelection(chatId, userId, messageId, false)
    await answerCallbackQuery(callbackQuery.id, '✅ Теги сохранены')
    return
  }

  // ============ ПРОПУСК ТЕГОВ ============
  if (data === 'tags_skip') {
    await finishTagsSelection(chatId, userId, messageId, true)
    await answerCallbackQuery(callbackQuery.id, '⏭️ Теги пропущены')
    return
  }

  // ============ ВЫБОР ДЕДЛАЙНА ============
  if (data.startsWith('deadline_')) {
    const deadlineValue = data.replace('deadline_', '')
    await handleDeadlineSelection(chatId, userId, deadlineValue, messageId)
    await answerCallbackQuery(callbackQuery.id, '✅ Выбрано')
    return
  }

  // ============ ОТМЕНА РУЧНОГО ВВОДА ДЕДЛАЙНА ============
  if (data === 'cancel_deadline') {
    const session = userSessions.get(userId)
    if (session) {
      await askForTags(chatId, userId, messageId)
    }
    await answerCallbackQuery(callbackQuery.id, '❌ Отменено')
    return
  }

  // ============ ОТМЕНА СОЗДАНИЯ ЗАДАЧИ ============
  if (data === 'cancel') {
    userSessions.delete(userId)
    await editMessage(chatId, messageId, '❌ Создание задачи отменено.', {
      reply_markup: { inline_keyboard: [] }
    })
    await answerCallbackQuery(callbackQuery.id, '❌ Отменено')
    await showMainMenu(chatId)
    return
  }

  // ============ НОВАЯ ЗАДАЧА ============
  if (data === 'new_task') {
    await startTaskCreation(chatId, userId, messageId)
    await answerCallbackQuery(callbackQuery.id, '➕ Начинаем новую задачу')
    return
  }

  // ============ ГЛАВНОЕ МЕНЮ ============
  if (data === 'menu') {
    userSessions.delete(userId)
    userSessions.delete(`tasks_${userId}`)
    userSessions.delete(`status_change_${userId}`)
    await showMainMenu(chatId)
    await answerCallbackQuery(callbackQuery.id, '🏠 Главное меню')
    return
  }
  
  // ============ ЕСЛИ НИЧЕГО НЕ ПОДОШЛО ============
  console.log('Unknown callback data:', data)
  await answerCallbackQuery(callbackQuery.id, '❓ Неизвестная команда')
}

// Подписка на новые задачи для всех пользователей
async function subscribeToAllTasks() {
  console.log('📡 Подписка на новые задачи...')
  
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, telegram_id, telegram_chat_id')
    .not('telegram_id', 'is', null)
  
  console.log(`👥 Найдено ${profiles?.length || 0} пользователей с привязанным Telegram`)
  
  for (const profile of profiles || []) {
    if (profile.telegram_chat_id) {
      const channel = supabase
        .channel(`tasks-notify-${profile.id}`)
        .on('postgres_changes', 
          { 
            event: 'INSERT', 
            schema: 'public', 
            table: 'tasks',
            filter: `assignee_user_id=eq.${profile.id}`
          },
          async (payload) => {
            console.log(`🔔 Новая задача для пользователя ${profile.id}:`, payload.new.title)
            
            const { data: creator } = await supabase
              .from('profiles')
              .select('name')
              .eq('id', payload.new.user_id)
              .single()
            
            const tagsText = payload.new.tags && payload.new.tags.length > 0
              ? `\n🏷️ Теги: ${payload.new.tags.join(', ')}`
              : ''
            
            const message = `
🔔 *Вам назначена новая задача!*

📌 *Название:* ${payload.new.title}
👤 *Создал:* ${creator?.name || 'Пользователь'}
🎯 *Приоритет:* ${payload.new.priority}
📅 *Дедлайн:* ${payload.new.deadline ? new Date(payload.new.deadline).toLocaleDateString('ru-RU') : 'не указан'}${tagsText}

Используйте /mytasks для просмотра всех задач
            `
            await sendMessage(profile.telegram_chat_id, message)
          }
        )
        .subscribe()
      
      console.log(`✅ Подписка создана для пользователя ${profile.id}`)
    }
  }
}

// Запускаем подписку после инициализации бота
setTimeout(() => {
  subscribeToAllTasks()
}, 2000)



// Добавьте ЭТУ ФУНКЦИЮ в ваш server.js (перед getUpdates())

let lastCheckedTaskId = null;
let lastCheckTime = Date.now();

async function checkForNewTasks() {
    try {
        console.log('🔍 Проверка новых задач...')
        
        // Получаем задачи, созданные после последней проверки
        const { data: newTasks, error } = await supabase
            .from('tasks')
            .select('*')
            .gte('created_at', new Date(lastCheckTime).toISOString())
            .not('assignee_user_id', 'is', null)
            .order('created_at', { ascending: false })
            .limit(10);
        
        if (error) {
            console.error('Ошибка проверки задач:', error);
            return;
        }
        
        console.log(`📋 Найдено новых задач: ${newTasks?.length || 0}`);
        
        if (newTasks && newTasks.length > 0) {
            for (const task of newTasks) {
                // Пропускаем уже обработанные задачи
                if (lastCheckedTaskId === task.id) continue;
                
                console.log(`📌 Обработка задачи: ${task.title}, исполнитель: ${task.assignee_user_id}`);
                
                // Получаем Telegram Chat ID исполнителя и имя создателя
                const { data: assigneeProfile } = await supabase
                    .from('profiles')
                    .select('telegram_chat_id, name')
                    .eq('id', task.assignee_user_id)
                    .single();
                
                console.log('Профиль исполнителя:', assigneeProfile);
                
                if (assigneeProfile?.telegram_chat_id) {
                    // Получаем имя создателя задачи
                    const { data: creatorProfile } = await supabase
                        .from('profiles')
                        .select('name')
                        .eq('id', task.user_id)
                        .single();
                    
                    const tagsText = task.tags && task.tags.length > 0
                        ? `\n🏷️ Теги: ${task.tags.join(', ')}`
                        : '';
                    
                    const deadlineText = task.deadline 
                        ? new Date(task.deadline).toLocaleDateString('ru-RU') 
                        : 'не указан';
                    
                    const message = `
🔔 *Вам назначена новая задача!*

📌 *Название:* ${task.title}
👤 *Создал:* ${creatorProfile?.name || 'Пользователь'}
🎯 *Приоритет:* ${task.priority}
📅 *Дедлайн:* ${deadlineText}${tagsText}

Используйте /mytasks для просмотра всех задач
                    `;
                    
                    console.log(`📤 Отправка уведомления в чат: ${assigneeProfile.telegram_chat_id}`);
                    const result = await sendMessage(assigneeProfile.telegram_chat_id, message);
                    console.log('Результат отправки:', result?.ok ? '✅ Успешно' : '❌ Ошибка');
                    
                    lastCheckedTaskId = task.id;
                } else {
                    console.log(`⚠️ У исполнителя ${task.assignee_user_id} нет telegram_chat_id`);
                }
            }
        }
        
        // Обновляем время последней проверки
        lastCheckTime = Date.now();
        
    } catch (error) {
        console.error('Ошибка в checkForNewTasks:', error);
    }
}

// Запускаем проверку каждые 10 секунд
setInterval(checkForNewTasks, 10000);
console.log('✅ Система уведомлений запущена (проверка каждые 10 секунд)');











// ============ ПОЛУЧЕНИЕ ОБНОВЛЕНИЙ ============

async function getUpdates() {
  try {
    const response = await fetch(`${API_URL}/getUpdates?timeout=30&offset=${offset}`)
    const data = await response.json()
    
    if (data.ok && data.result) {
      for (const update of data.result) {
        if (update.message) {
          await handleMessage(update.message)
        } else if (update.callback_query) {
          await handleCallbackQuery(update.callback_query)
        }
        offset = update.update_id + 1
      }
    }
  } catch (error) {
    console.error('Error getting updates:', error)
  }
  
  setTimeout(getUpdates, 1000)
}

// ============ ЗАПУСК БОТА ============

console.log('🤖 Telegram Bot Starting...')
console.log('========================')

if (!BOT_TOKEN) {
  console.error('❌ TELEGRAM_BOT_TOKEN not set in .env')
  process.exit(1)
}

if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ SUPABASE_SERVICE_ROLE_KEY not set in .env')
  process.exit(1)
}

console.log('✅ Bot configured successfully')
console.log('========================')

getUpdates()