// services/telegramBotService.js
import { supabase } from '@/lib/supabaseClient'

// Конфигурация бота
const BOT_TOKEN = '8670208720:AAH_rgxjTSuFNLXTW19ZvhEivBpY4Ghc8S0'
const BOT_API_URL = `https://api.telegram.org/bot${BOT_TOKEN}`

// Хранилище временных сессий пользователей
const userSessions = new Map() // userId -> { step, taskData, workspaceId, columnId }

// Webhook URL (ваш сервер + /webhook/telegram)
// Например: https://your-domain.com/webhook/telegram

export const telegramBotService = {
  // Обработка входящих сообщений
  async handleWebhook(update) {
    if (!update.message) return

    const chatId = update.message.chat.id
    const userId = update.message.from.id.toString()
    const text = update.message.text
    const userName = update.message.from.username || update.message.from.first_name

    // Получаем или создаем сессию пользователя
    let session = userSessions.get(userId)

    // Команды
    if (text === '/start') {
      await this.sendStartMessage(chatId, userName)
      return
    }

    if (text === '/cancel') {
      userSessions.delete(userId)
      await this.sendMessage(chatId, '❌ Действие отменено.')
      return
    }

    // Если нет активной сессии - показываем меню
    if (!session) {
      await this.showMainMenu(chatId, userId)
      return
    }

    // Обработка шагов создания задачи
    await this.handleTaskCreation(chatId, userId, session, text)
  },

  async sendStartMessage(chatId, userName) {
    const message = `
🤖 *Привет, ${userName}!*

Я бот для управления задачами в вашей Kanban-доске.

✅ *Что я умею:*
• Создавать новые задачи
• Просматривать ваши задачи
• Обновлять статус задач

🚀 *Как начать:*
Используйте кнопки меню ниже для навигации.

❓ *Нужна помощь?*
Напишите /help
    `
    await this.sendMessage(chatId, message, {
      reply_markup: {
        keyboard: [
          [{ text: '➕ Создать задачу' }, { text: '📋 Мои задачи' }],
          [{ text: '📊 Статистика' }, { text: '❓ Помощь' }]
        ],
        resize_keyboard: true
      }
    })
  },

  async showMainMenu(chatId, userId) {
    // Проверяем, есть ли у пользователя workspace
    const userWorkspaces = await this.getUserWorkspaces(userId)

    if (!userWorkspaces.length) {
      await this.sendMessage(chatId, '❌ У вас нет активных workspace. Пожалуйста, создайте workspace через веб-приложение.')
      return
    }

    const message = `
🏠 *Главное меню*

Выберите действие:
    `

    await this.sendMessage(chatId, message, {
      reply_markup: {
        keyboard: [
          [{ text: '➕ Создать задачу' }, { text: '📋 Мои задачи' }],
          [{ text: '📊 Статистика' }, { text: '⚙️ Настройки' }],
          [{ text: '❓ Помощь' }]
        ],
        resize_keyboard: true
      }
    })
  },

  async handleTaskCreation(chatId, userId, session, text) {
    switch (session.step) {
      case 'select_workspace':
        const workspaces = await this.getUserWorkspaces(userId)
        const selectedWorkspace = workspaces[parseInt(text) - 1]
        
        if (!selectedWorkspace) {
          await this.sendMessage(chatId, '❌ Неверный выбор. Пожалуйста, выберите номер из списка.')
          return
        }
        
        session.workspaceId = selectedWorkspace.id
        session.step = 'select_column'
        
        // Получаем колонки для выбранного workspace
        const columns = await this.getWorkspaceColumns(selectedWorkspace.id)
        session.columns = columns
        
        const columnsList = columns.map((col, idx) => `${idx + 1}. ${col.title} (${col.tasks?.length || 0} задач)`).join('\n')
        await this.sendMessage(chatId, `📋 Выбран workspace: *${selectedWorkspace.name}*\n\nВыберите колонку:\n${columnsList}\n\nВведите номер колонки:`)
        break

      case 'select_column':
        const selectedColumn = session.columns[parseInt(text) - 1]
        
        if (!selectedColumn) {
          await this.sendMessage(chatId, '❌ Неверный выбор. Пожалуйста, выберите номер из списка.')
          return
        }
        
        session.columnId = selectedColumn.id
        session.step = 'enter_title'
        await this.sendMessage(chatId, '✏️ Введите название задачи:')
        break

      case 'enter_title':
        session.title = text
        session.step = 'enter_description'
        await this.sendMessage(chatId, '📝 Введите описание задачи (или отправьте "-" чтобы пропустить):')
        break

      case 'enter_description':
        session.description = text === '-' ? '' : text
        session.step = 'select_priority'
        
        await this.sendMessage(chatId, '🎯 Выберите приоритет:', {
          reply_markup: {
            inline_keyboard: [
              [
                { text: '🔴 Критический', callback_data: 'priority_critical' },
                { text: '🟠 Высокий', callback_data: 'priority_high' }
              ],
              [
                { text: '🟡 Средний', callback_data: 'priority_medium' },
                { text: '🟢 Низкий', callback_data: 'priority_low' }
              ]
            ]
          }
        })
        break

      case 'select_priority':
        // Обработка через callback_query
        break

      case 'select_assignee':
        if (text !== '-') {
          const members = await this.getWorkspaceMembers(session.workspaceId)
          const selectedMember = members[parseInt(text) - 1]
          if (selectedMember) {
            session.assigneeUserId = selectedMember.user_id
          }
        }
        session.step = 'enter_deadline'
        await this.sendMessage(chatId, '📅 Введите дедлайн в формате ДД.ММ.ГГГГ (или отправьте "-" чтобы пропустить):')
        break

      case 'enter_deadline':
        if (text !== '-') {
          const parts = text.split('.')
          if (parts.length === 3) {
            const deadline = `${parts[2]}-${parts[1]}-${parts[0]}`
            session.deadline = deadline
          } else {
            await this.sendMessage(chatId, '❌ Неверный формат. Используйте ДД.ММ.ГГГГ или "-" для пропуска:')
            return
          }
        }
        
        // Создаем задачу
        await this.createTaskInDB(session, userId)
        
        // Очищаем сессию
        userSessions.delete(userId)
        
        await this.sendMessage(chatId, '✅ Задача успешно создана!', {
          reply_markup: {
            keyboard: [
              [{ text: '➕ Создать задачу' }, { text: '📋 Мои задачи' }],
              [{ text: '📊 Статистика' }, { text: '❓ Помощь' }]
            ],
            resize_keyboard: true
          }
        })
        break
    }
  },

  async handleCallbackQuery(chatId, userId, callbackData) {
    const session = userSessions.get(userId)
    if (!session) return

    if (callbackData.startsWith('priority_')) {
      const priority = {
        'priority_critical': 'Критический',
        'priority_high': 'Высокий',
        'priority_medium': 'Средний',
        'priority_low': 'Низкий'
      }[callbackData]

      session.priority = priority
      session.step = 'select_assignee'

      // Получаем участников workspace
      const members = await this.getWorkspaceMembers(session.workspaceId)
      
      if (members.length > 0) {
        const membersList = members.map((member, idx) => 
          `${idx + 1}. ${member.profile?.name || 'Без имени'} (${member.role})`
        ).join('\n')
        
        await this.sendMessage(chatId, `👤 Выберите исполнителя (или отправьте "-" чтобы пропустить):\n\n${membersList}`)
      } else {
        session.step = 'enter_deadline'
        await this.sendMessage(chatId, '📅 Введите дедлайн в формате ДД.ММ.ГГГГ (или отправьте "-" чтобы пропустить):')
      }
    }
  },

  async getUserWorkspaces(telegramUserId) {
    // Сначала находим пользователя в базе по telegram_id
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('telegram_id', telegramUserId)
      .single()

    if (!profile) return []

    // Получаем workspace пользователя
    const { data: memberships } = await supabase
      .from('workspace_members')
      .select(`
        workspace:workspaces (
          id,
          name,
          slug
        )
      `)
      .eq('user_id', profile.id)

    return memberships?.map(m => m.workspace).filter(Boolean) || []
  },

  async getWorkspaceColumns(workspaceId) {
    const { data: columns, error } = await supabase
      .from('columns')
      .select(`
        *,
        tasks:tasks(count)
      `)
      .eq('workspace_id', workspaceId)
      .order('column_order')

    if (error) return []
    return columns || []
  },

  async getWorkspaceMembers(workspaceId) {
    const { data: members } = await supabase
      .from('workspace_members')
      .select(`
        user_id,
        role,
        profile:profiles(id, name, email)
      `)
      .eq('workspace_id', workspaceId)

    return members || []
  },

  async createTaskInDB(session, telegramUserId) {
    // Получаем реальный user_id из profiles
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('telegram_id', telegramUserId)
      .single()

    if (!profile) throw new Error('User not found')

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
      tags: [],
      subtasks: [],
      comments: [],
      task_order: 99999
    }

    const { data, error } = await supabase
      .from('tasks')
      .insert([task])
      .select()
      .single()

    if (error) throw error

    // Создаем запись в истории
    await supabase
      .from('task_history')
      .insert([{
        task_id: data.id,
        workspace_id: session.workspaceId,
        actor_user_id: profile.id,
        action_type: 'task_created',
        label: 'Задача создана через Telegram',
        previous_value: null,
        next_value: session.title
      }])

    return data
  },

  async sendMessage(chatId, text, options = {}) {
    const response = await fetch(`${BOT_API_URL}/sendMessage`, {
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
  }
}