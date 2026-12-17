import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const DEFAULT_SUPABASE_URL = 'https://tnkvlxhfxtqfcssztzlx.supabase.co'
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_K1BN2pvEfh2TmsOIdZwa1A_oU1wvi1h'

const STATUS_ALIASES = new Map([
  ['к выполнению', 'К выполнению'],
  ['todo', 'К выполнению'],
  ['to_do', 'К выполнению'],
  ['backlog', 'К выполнению'],
  ['в работе', 'В работе'],
  ['in_progress', 'В работе'],
  ['inprogress', 'В работе'],
  ['doing', 'В работе'],
  ['на проверке', 'На проверке'],
  ['review', 'На проверке'],
  ['in_review', 'На проверке'],
  ['готово', 'Готово'],
  ['done', 'Готово'],
  ['completed', 'Готово']
])

const PRIORITY_ALIASES = new Map([
  ['низкий', 'Низкий'],
  ['low', 'Низкий'],
  ['средний', 'Средний'],
  ['medium', 'Средний'],
  ['высокий', 'Высокий'],
  ['high', 'Высокий'],
  ['критический', 'Критический'],
  ['critical', 'Критический']
])

export function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return
  const content = fs.readFileSync(filePath, 'utf8')
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIndex = line.indexOf('=')
    if (eqIndex <= 0) continue
    const key = line.slice(0, eqIndex).trim()
    let value = line.slice(eqIndex + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (process.env[key] === undefined) {
      process.env[key] = value
    }
  }
}

export function parseArgs(argv) {
  const positional = []
  const flags = {}

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (!arg.startsWith('--')) {
      positional.push(arg)
      continue
    }

    const eqIndex = arg.indexOf('=')
    if (eqIndex !== -1) {
      flags[arg.slice(2, eqIndex)] = arg.slice(eqIndex + 1)
      continue
    }

    const key = arg.slice(2)
    const next = argv[i + 1]
    if (next !== undefined && !next.startsWith('--')) {
      flags[key] = next
      i += 1
    } else {
      flags[key] = true
    }
  }

  return { command: positional[0] || 'help', positional: positional.slice(1), flags }
}

export function normalizeStatus(input) {
  if (!input) return null
  const normalized = STATUS_ALIASES.get(String(input).trim().toLowerCase())
  if (!normalized) {
    throw new Error(
      `Неизвестный статус "${input}". Допустимые: К выполнению (todo), В работе (in_progress), На проверке (review), Готово (done).`
    )
  }
  return normalized
}

export function normalizePriority(input) {
  if (!input) return 'Средний'
  const normalized = PRIORITY_ALIASES.get(String(input).trim().toLowerCase())
  if (!normalized) {
    throw new Error(
      `Неизвестный приоритет "${input}". Допустимые: Низкий (low), Средний (medium), Высокий (high), Критический (critical).`
    )
  }
  return normalized
}

export function resolveWorkspace(workspaces, selector) {
  if (!workspaces.length) {
    throw new Error('Аккаунт агента не состоит ни в одном workspace.')
  }

  if (!selector) {
    if (workspaces.length === 1) return workspaces[0]
    const list = workspaces.map(w => `  - ${w.name} (${w.role}) [${w.id}]`).join('\n')
    throw new Error(`Найдено несколько workspace. Укажите --workspace или AGENT_WORKSPACE в .env:\n${list}`)
  }

  const trimmed = String(selector).trim()
  const byId = workspaces.find(w => String(w.id) === trimmed)
  if (byId) return byId

  const lower = trimmed.toLowerCase()
  const byName = workspaces.filter(w => w.name?.trim().toLowerCase() === lower)
  if (byName.length === 1) return byName[0]
  if (byName.length > 1) {
    const list = byName.map(w => `  - ${w.name} (${w.role}) [${w.id}]`).join('\n')
    throw new Error(`Найдено несколько workspace с названием "${selector}". Укажите точный ID:\n${list}`)
  }

  const list = workspaces.map(w => `  - ${w.name} (${w.role}) [${w.id}]`).join('\n')
  throw new Error(`Workspace "${selector}" не найден. Доступные:\n${list}`)
}

export function resolveMember(members, query) {
  if (query == null) return null
  const trimmed = String(query).trim()
  if (!trimmed || ['none', 'null', 'unassigned', '-'].includes(trimmed.toLowerCase())) {
    return null
  }

  const lower = trimmed.toLowerCase()
  const exact = members.find(m =>
    String(m.user_id) === trimmed ||
    m.profile?.email?.trim().toLowerCase() === lower ||
    m.profile?.name?.trim().toLowerCase() === lower
  )
  if (exact) return exact

  const partial = members.filter(m =>
    m.profile?.name?.toLowerCase().includes(lower) ||
    m.profile?.email?.toLowerCase().includes(lower)
  )
  if (partial.length === 1) return partial[0]

  const available = members
    .map(m => `  - ${m.profile?.name || 'Без имени'} <${m.profile?.email || m.user_id}> [${m.user_id}]`)
    .join('\n')
  throw new Error(
    partial.length > 1
      ? `Найдено несколько участников по "${query}". Уточните email или user_id:\n${available}`
      : `Участник "${query}" не найден в workspace. Доступные:\n${available}`
  )
}

function validateDeadline(deadline) {
  if (!deadline) return null
  const trimmed = String(deadline).trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed) || Number.isNaN(Date.parse(trimmed))) {
    throw new Error(`Неверный формат дедлайна "${deadline}". Используйте YYYY-MM-DD.`)
  }
  return trimmed
}

function formatSupabaseError(action, error) {
  const hint =
    error?.code === '42501'
      ? ' Проверьте роль аккаунта агента в workspace (рекомендуется admin) или RLS-политики в Supabase.'
      : ''
  return new Error(`Ошибка ${action}: ${error?.message || String(error)}.${hint}`)
}

async function createAuthedClient() {
  const email = process.env.AGENT_EMAIL?.trim()
  const password = process.env.AGENT_PASSWORD

  if (!email || !password) {
    throw new Error(
      'Не заданы AGENT_EMAIL и AGENT_PASSWORD. Скопируйте .env-example в .env и заполните учётные данные аккаунта агента.'
    )
  }

  const supabase = createClient(
    process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error || !data?.user) {
    throw new Error(`Не удалось войти под ${email}: ${error?.message || 'проверьте логин и пароль'}`)
  }

  return { supabase, user: data.user }
}

async function fetchWorkspaces(supabase, userId) {
  const { data, error } = await supabase
    .from('workspace_members')
    .select('role, workspace:workspaces (id, name, slug, created_at)')
    .eq('user_id', userId)

  if (error) throw formatSupabaseError('чтения workspace', error)

  const unique = new Map()
  for (const row of data || []) {
    if (!row.workspace?.id) continue
    if (!unique.has(row.workspace.id)) {
      unique.set(row.workspace.id, { ...row.workspace, role: row.role })
    }
  }

  return [...unique.values()].sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
}

async function fetchColumns(supabase, workspaceId) {
  const { data, error } = await supabase
    .from('columns')
    .select('id, title, column_order')
    .eq('workspace_id', workspaceId)
    .order('column_order', { ascending: true })

  if (error) throw formatSupabaseError('чтения колонок', error)
  return data || []
}

async function fetchMembers(supabase, workspaceId) {
  const { data: list, error } = await supabase
    .from('workspace_members')
    .select('workspace_id, user_id, role')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: true })

  if (error) throw formatSupabaseError('чтения участников', error)
  const userIds = [...new Set((list || []).map(m => m.user_id).filter(Boolean))]
  if (!userIds.length) return []

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, name, email')
    .in('id', userIds)

  const profileMap = new Map((profiles || []).map(p => [p.id, p]))
  return (list || []).map(m => ({ ...m, profile: profileMap.get(m.user_id) || null }))
}

function findColumnForStatus(columns, status, explicitColumn) {
  if (!columns.length) return null
  if (explicitColumn) {
    const trimmed = String(explicitColumn).trim()
    const byId = columns.find(c => String(c.id) === trimmed)
    if (byId) return byId
    const byTitle = columns.find(c => c.title?.trim().toLowerCase() === trimmed.toLowerCase())
    if (byTitle) return byTitle
    throw new Error(`Колонка "${explicitColumn}" не найдена. Доступные: ${columns.map(c => c.title).join(', ')}`)
  }
  const byStatus = columns.find(c => c.title?.trim().toLowerCase() === status.toLowerCase())
  return byStatus || columns[0]
}

async function resolveTask(supabase, workspaceId, rawId) {
  if (!rawId) throw new Error('Укажите ID задачи.')
  const trimmed = String(rawId).trim()

  const { data: exact } = await supabase
    .from('tasks')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('id', trimmed)
    .maybeSingle()

  if (exact) return exact

  // Позволяем указывать короткий суффикс (например, последние 3–6 символов или TAS-123)
  const suffix = trimmed.replace(/^TAS-/i, '').toLowerCase()
  const { data: tasks, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('workspace_id', workspaceId)

  if (error) throw formatSupabaseError('поиска задачи', error)

  const matches = (tasks || []).filter(t => String(t.id).toLowerCase().endsWith(suffix))
  if (matches.length === 1) return matches[0]
  if (matches.length > 1) {
    throw new Error(`Найдено несколько задач по суффиксу "${rawId}". Укажите полный ID.`)
  }
  throw new Error(`Задача "${rawId}" не найдена в выбранном workspace.`)
}

function printOutput(data, asJson, formatter) {
  if (asJson) {
    console.log(JSON.stringify(data, null, 2))
    return
  }
  console.log(formatter(data))
}

async function publishBoardEvents(supabase, workspaceId, events) {
  if (!workspaceId || !events.length) return
  const channel = supabase.channel(`board-live:${workspaceId}`)

  try {
    const subscribed = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), 2500)
      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          clearTimeout(timer)
          resolve(true)
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          clearTimeout(timer)
          resolve(false)
        }
      })
    })

    if (subscribed) {
      for (const payload of events) {
        await channel.send({ type: 'broadcast', event: 'board-event', payload })
      }
    }
  } finally {
    await supabase.removeChannel(channel)
    await supabase.realtime.disconnect()
  }
}

function printHelp() {
  console.log(`Управление задачами доски для ИИ-агента (через аккаунт из .env)

Команды:
  npm run task -- workspaces [--json]
  npm run task -- list [--workspace <id|name>] [--status <status>] [--assignee <name|email|unassigned>] [--json]
  npm run task -- create --title "Название" [--description "..."] [--status "К выполнению|В работе|На проверке|Готово"] [--priority "Низкий|Средний|Высокий|Критический"] [--assignee <name|email|id>] [--deadline YYYY-MM-DD] [--tags bug,frontend] [--workspace <id|name>] [--json]
  npm run task -- status <task_id> "<новый статус>" [--workspace <id|name>] [--json]
  npm run task -- assign <task_id> <name|email|id|none> [--workspace <id|name>] [--json]
  npm run task -- delete <task_id> [--workspace <id|name>] [--json]

Алиасы статусов: todo, in_progress, review, done.
Алиасы приоритетов: low, medium, high, critical.`)
}

export async function runCli(argv) {
  const { command, positional, flags } = parseArgs(argv)
  if (command === 'help' || flags.help) {
    printHelp()
    return
  }

  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  loadDotEnv(path.join(rootDir, '.env'))

  const { supabase, user } = await createAuthedClient()
  const workspaces = await fetchWorkspaces(supabase, user.id)
  const asJson = Boolean(flags.json)

  if (command === 'workspaces') {
    const detailed = []
    for (const ws of workspaces) {
      const [columns, members] = await Promise.all([
        fetchColumns(supabase, ws.id),
        fetchMembers(supabase, ws.id)
      ])
      detailed.push({ ...ws, columns, members })
    }
    printOutput(detailed, asJson, (items) =>
      items
        .map(ws => {
          const cols = ws.columns.map(c => c.title).join(', ') || 'нет'
          const mems = ws.members.map(m => `${m.profile?.name || m.profile?.email || m.user_id} (${m.role})`).join(', ') || 'нет'
          return `${ws.name} (${ws.role}) [${ws.id}]\n  Колонки: ${cols}\n  Участники: ${mems}`
        })
        .join('\n\n')
    )
    return
  }

  const workspace = resolveWorkspace(workspaces, flags.workspace || process.env.AGENT_WORKSPACE)
  const [columns, members] = await Promise.all([
    fetchColumns(supabase, workspace.id),
    fetchMembers(supabase, workspace.id)
  ])
  const memberName = (userId) => {
    if (!userId) return 'Не назначен'
    const m = members.find(item => item.user_id === userId)
    return m?.profile?.name || m?.profile?.email || userId
  }

  if (command === 'list') {
    const statusFilter = flags.status ? normalizeStatus(flags.status) : null
    const assigneeRaw = flags.assignee
    let assigneeFilterId
    let onlyUnassigned = false
    if (assigneeRaw) {
      if (['none', 'unassigned', 'null'].includes(String(assigneeRaw).toLowerCase())) {
        onlyUnassigned = true
      } else {
        assigneeFilterId = resolveMember(members, assigneeRaw).user_id
      }
    }

    let query = supabase
      .from('tasks')
      .select('*')
      .eq('workspace_id', workspace.id)
      .order('task_order', { ascending: true })

    if (statusFilter) query = query.eq('status', statusFilter)
    if (onlyUnassigned) query = query.is('assignee_user_id', null)
    if (assigneeFilterId) query = query.eq('assignee_user_id', assigneeFilterId)

    const { data: tasks, error } = await query
    if (error) throw formatSupabaseError('чтения задач', error)

    const enriched = (tasks || []).map(t => ({
      id: t.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      assignee_user_id: t.assignee_user_id,
      assignee_name: memberName(t.assignee_user_id),
      deadline: t.deadline,
      tags: t.tags || []
    }))

    printOutput(enriched, asJson, (items) => {
      if (!items.length) return `В workspace "${workspace.name}" задач не найдено.`
      return items
        .map(t => `[${t.id}] ${t.title} | ${t.status} | ${t.priority} | ${t.assignee_name}`)
        .join('\n')
    })
    return
  }

  if (command === 'create') {
    const title = (flags.title || positional[0] || '').trim()
    if (!title) throw new Error('Укажите название задачи через --title "..."')

    const status = flags.status ? normalizeStatus(flags.status) : 'К выполнению'
    const priority = normalizePriority(flags.priority)
    const column = findColumnForStatus(columns, status, flags.column)
    const assignee = flags.assignee ? resolveMember(members, flags.assignee) : null
    const deadline = validateDeadline(flags.deadline)
    const tags = flags.tags
      ? String(flags.tags).split(',').map(t => t.trim()).filter(Boolean)
      : []

    const payload = {
      title,
      description: flags.description ? String(flags.description) : '',
      priority,
      status,
      release_ver: flags.release ? String(flags.release) : '',
      workspace_id: workspace.id,
      column_id: column?.id ?? null,
      user_id: user.id,
      assignee_user_id: assignee?.user_id ?? null,
      deadline,
      tags,
      subtasks: [],
      comments: [],
      task_order: 99999
    }

    const { data: created, error } = await supabase
      .from('tasks')
      .insert([payload])
      .select()
      .single()

    if (error) throw formatSupabaseError('создания задачи', error)

    const historyEntries = [
      {
        task_id: created.id,
        workspace_id: workspace.id,
        actor_user_id: user.id,
        action_type: 'task_created',
        label: 'Задача создана',
        previous_value: null,
        next_value: created.title
      }
    ]
    if (created.assignee_user_id) {
      historyEntries.push({
        task_id: created.id,
        workspace_id: workspace.id,
        actor_user_id: user.id,
        action_type: 'task_assignee_changed',
        label: 'Исполнитель',
        previous_value: null,
        next_value: created.assignee_user_id
      })
    }
    const { data: createdHistory } = await supabase
      .from('task_history')
      .insert(historyEntries)
      .select()

    const wsEvents = [{ type: 'task:created', task: created }]
    if (createdHistory?.length) {
      wsEvents.push({ type: 'history:created', entries: createdHistory })
    }
    await publishBoardEvents(supabase, workspace.id, wsEvents)

    printOutput(created, asJson, (t) =>
      `Создана задача [${t.id}] "${t.title}" | статус: ${t.status} | приоритет: ${t.priority} | исполнитель: ${memberName(t.assignee_user_id)}`
    )
    return
  }

  if (command === 'status') {
    const taskId = flags.id || positional[0]
    const rawStatus = flags.status || positional[1]
    if (!taskId || !rawStatus) {
      throw new Error('Использование: npm run task -- status <task_id> "<новый статус>"')
    }

    const nextStatus = normalizeStatus(rawStatus)
    const task = await resolveTask(supabase, workspace.id, taskId)
    const targetColumn = findColumnForStatus(columns, nextStatus, flags.column)
    const nextColumnId = targetColumn?.id ?? task.column_id

    const { data: updated, error } = await supabase
      .from('tasks')
      .update({ status: nextStatus, column_id: nextColumnId })
      .eq('id', task.id)
      .select()
      .single()

    if (error) throw formatSupabaseError('обновления статуса', error)

    const historyEntries = []
    if (task.status !== nextStatus) {
      historyEntries.push({
        task_id: task.id,
        workspace_id: workspace.id,
        actor_user_id: user.id,
        action_type: 'task_status_changed',
        label: 'Статус',
        previous_value: task.status || null,
        next_value: nextStatus
      })
    }
    if (task.column_id !== nextColumnId) {
      historyEntries.push({
        task_id: task.id,
        workspace_id: workspace.id,
        actor_user_id: user.id,
        action_type: 'task_column_changed',
        label: 'Колонка',
        previous_value: task.column_id == null ? null : String(task.column_id),
        next_value: nextColumnId == null ? null : String(nextColumnId)
      })
    }
    const wsEvents = [{ type: 'task:updated', task: updated }]
    if (historyEntries.length) {
      const { data: createdHistory } = await supabase
        .from('task_history')
        .insert(historyEntries)
        .select()
      if (createdHistory?.length) {
        wsEvents.push({ type: 'history:created', entries: createdHistory })
      }
    }
    await publishBoardEvents(supabase, workspace.id, wsEvents)

    printOutput(updated, asJson, (t) =>
      `Статус задачи [${t.id}] "${t.title}" изменён: ${task.status} → ${t.status}`
    )
    return
  }

  if (command === 'assign') {
    const taskId = flags.id || positional[0]
    const rawAssignee = flags.assignee !== undefined ? flags.assignee : positional[1]
    if (!taskId || rawAssignee === undefined) {
      throw new Error('Использование: npm run task -- assign <task_id> <name|email|id|none>')
    }

    const task = await resolveTask(supabase, workspace.id, taskId)
    const nextMember = resolveMember(members, rawAssignee)
    const nextAssigneeId = nextMember?.user_id ?? null

    const { data: updated, error } = await supabase
      .from('tasks')
      .update({ assignee_user_id: nextAssigneeId })
      .eq('id', task.id)
      .select()
      .single()

    if (error) throw formatSupabaseError('назначения исполнителя', error)

    const wsEvents = [{ type: 'task:updated', task: updated }]
    if ((task.assignee_user_id || null) !== nextAssigneeId) {
      const { data: createdHistory } = await supabase.from('task_history').insert([{
        task_id: task.id,
        workspace_id: workspace.id,
        actor_user_id: user.id,
        action_type: 'task_assignee_changed',
        label: 'Исполнитель',
        previous_value: task.assignee_user_id || null,
        next_value: nextAssigneeId
      }]).select()
      if (createdHistory?.length) {
        wsEvents.push({ type: 'history:created', entries: createdHistory })
      }
    }
    await publishBoardEvents(supabase, workspace.id, wsEvents)

    printOutput(updated, asJson, (t) =>
      `Исполнитель задачи [${t.id}] "${t.title}": ${memberName(task.assignee_user_id)} → ${memberName(t.assignee_user_id)}`
    )
    return
  }

  if (command === 'delete') {
    const taskId = flags.id || positional[0]
    if (!taskId) {
      throw new Error('Использование: npm run task -- delete <task_id>')
    }

    const task = await resolveTask(supabase, workspace.id, taskId)
    const { error } = await supabase.from('tasks').delete().eq('id', task.id)
    if (error) throw formatSupabaseError('удаления задачи', error)

    await publishBoardEvents(supabase, workspace.id, [{ type: 'task:deleted', taskId: task.id }])

    printOutput({ deleted: true, id: task.id, title: task.title }, asJson, (t) =>
      `Удалена задача [${t.id}] "${t.title}"`
    )
    return
  }

  throw new Error(`Неизвестная команда "${command}". Запустите "npm run task -- help".`)
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
if (isMain) {
  runCli(process.argv.slice(2))
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err.message || err)
      process.exit(1)
    })
}
