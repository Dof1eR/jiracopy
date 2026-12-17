import { supabase } from '@/lib/supabaseClient'

const rolePriority = { owner: 3, admin: 2, member: 1 }

const workspaceIdentity = (workspace) => {
  const slug = workspace.slug?.trim().toLowerCase()
  if (slug) return `slug:${slug}`

  const name = workspace.name?.trim().toLowerCase()
  return name ? `name:${name}` : `id:${workspace.id}`
}

const pickPreferredWorkspace = (currentWorkspace, nextWorkspace) => {
  if (!currentWorkspace) return nextWorkspace

  const currentRolePriority = rolePriority[currentWorkspace.role] ?? 0
  const nextRolePriority = rolePriority[nextWorkspace.role] ?? 0

  if (nextRolePriority !== currentRolePriority) {
    return nextRolePriority > currentRolePriority ? nextWorkspace : currentWorkspace
  }

  const currentCreatedAt = new Date(currentWorkspace.created_at || 0).getTime()
  const nextCreatedAt = new Date(nextWorkspace.created_at || 0).getTime()

  return nextCreatedAt < currentCreatedAt ? nextWorkspace : currentWorkspace
}

// сортировка на запрос воркспейсов из бд, чтобы не было повторов
export const getWorkspaces = async () => {
  const { data, error } = await supabase
    .from('workspace_members')
    .select(`
      role,
      workspace:workspaces (
        id,
        name,
        slug,
        created_at
      )
    `)

  if (error) {
    console.error('getWorkspaces error:', error)
    return []
  }

  const uniqueWorkspaces = new Map()
  const uniqueWorkspaceIdentities = new Map()

  for (const row of data || []) {
    if (!row.workspace?.id) continue

    const existingWorkspace = uniqueWorkspaces.get(row.workspace.id)
    const nextWorkspace = {
      ...row.workspace,
      role: row.role
    }

    if (!existingWorkspace) {
      uniqueWorkspaces.set(row.workspace.id, nextWorkspace)
      continue
    }

    if ((rolePriority[nextWorkspace.role] ?? 0) > (rolePriority[existingWorkspace.role] ?? 0)) {
      uniqueWorkspaces.set(row.workspace.id, nextWorkspace)
    }
  }

  for (const workspace of uniqueWorkspaces.values()) {
    const identity = workspaceIdentity(workspace)
    uniqueWorkspaceIdentities.set(
      identity,
      pickPreferredWorkspace(uniqueWorkspaceIdentities.get(identity), workspace)
    )
  }

  return [...uniqueWorkspaceIdentities.values()]
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
}

// создание нового воркспейса

export const createWorkspace = async ({ name }) => {
  const trimmedName = name?.trim()
  if (!trimmedName) {
    throw new Error('Название workspace не может быть пустым')
  }

  const { data: currentUserData } = await supabase.auth.getUser()
  const userId = currentUserData.user?.id
  if (!userId) {
    throw new Error('Пользователь не авторизован')
  }

  const { data: workspace, error: workspaceError } = await supabase
    .from('workspaces')
    .insert([{
      name: trimmedName,
      created_by: userId
    }])
    .select()
    .single()

  if (workspaceError) {
    console.error('createWorkspace error:', workspaceError)
    throw new Error(workspaceError.message || 'Не удалось создать workspace')
  }

  const { error: memberError } = await supabase
    .from('workspace_members')
    .insert([{
      workspace_id: workspace.id,
      user_id: userId,
      role: 'owner',
      invited_by: userId
    }])

  if (memberError) {
    console.error('createWorkspace member error:', memberError)
    throw new Error(memberError.message || 'Не удалось добавить пользователя в workspace')
  }

  return { ...workspace, role: 'owner' }
}

//дефолтный воркспейс

export const ensureDefaultWorkspace = async () => {
  const existing = await getWorkspaces()
  if (existing.length) return existing

  const { error } = await supabase.rpc('create_default_workspace_for_user')
  if (error) {
    console.error('ensureDefaultWorkspace error:', error)
    return []
  }

  return await getWorkspaces()
}

//получение участников воркспейса

export const getWorkspaceMembers = async (workspaceId) => {
  const { data, error } = await supabase
    .from('workspace_members')
    .select('workspace_id, user_id, role, invited_by, created_at')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: true })

  if (error) {
    console.error('getWorkspaceMembers error:', error)
    return []
  }

  return data || []
}

//получение участников воркспейса по id

export const getProfilesByIds = async (userIds) => {
  const uniqueIds = [...new Set((userIds || []).filter(Boolean))]
  if (!uniqueIds.length) return []

  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, name')
    .in('id', uniqueIds)

  if (error) {
    console.error('getProfilesByIds error:', error)
    return []
  }

  return data || []
}

//добавление участника в воркспейс по id

export const addWorkspaceMember = async ({ workspaceId, userId, role = 'member' }) => {
  const { data: currentUserData } = await supabase.auth.getUser()
  const invitedBy = currentUserData.user?.id ?? null

  const { data, error } = await supabase
    .from('workspace_members')
    .insert([{
      workspace_id: workspaceId,
      user_id: userId,
      role,
      invited_by: invitedBy
    }])
    .select()
    .single()

  if (error) {
    console.error('addWorkspaceMember error:', error)
    throw new Error(error.message || 'Не удалось добавить участника')
  }

  return data
}

//добавление участника по емейлу

export const addWorkspaceMemberByEmail = async ({ workspaceId, email, role = 'member' }) => {
  const normalizedEmail = email?.trim().toLowerCase()
  if (!normalizedEmail) {
    throw new Error('Email не может быть пустым')
  }

  const { data, error } = await supabase.rpc('add_workspace_member_by_email', {
    p_workspace_id: workspaceId,
    p_email: normalizedEmail,
    p_role: role
  })

  if (error) {
    console.error('addWorkspaceMemberByEmail error:', error)
    throw new Error(error.message || 'Не удалось добавить участника по email')
  }

  return data
}

//удаление участника из воркспейса

export const removeWorkspaceMember = async ({ workspaceId, userId }) => {
  const { error } = await supabase
    .from('workspace_members')
    .delete()
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)

  if (error) {
    console.error('removeWorkspaceMember error:', error)
    throw new Error(error.message || 'Не удалось удалить участника')
  }

  return true
}

//удаление воркспейса

export const deleteWorkspace = async (workspaceId) => {
  const { error } = await supabase
    .from('workspaces')
    .delete()
    .eq('id', workspaceId)

  if (error) {
    console.error('deleteWorkspace error:', error)
    throw new Error(error.message || 'Не удалось удалить workspace')
  }

  return true
}

//реалтайм апдейт на изменения воркспейса в бд

export const subscribeToWorkspaceChanges = (userId, callback) => {
  return supabase
    .channel(`workspace-directory:${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'workspace_members', filter: `user_id=eq.${userId}` },
      callback
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'workspaces' },
      callback
    )
    .subscribe()
}

//реалтайм апдейт на изменения участников воркспейса в бд у конкретного пользователя

export const subscribeToWorkspaceMembers = (workspaceId, callback) => {
  return supabase
    .channel(`workspace-members:${workspaceId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'workspace_members', filter: `workspace_id=eq.${workspaceId}` },
      callback
    )
    .subscribe()
}
