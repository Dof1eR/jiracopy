import { supabase } from '@/lib/supabaseClient'

const TABLE = 'tasks'

export const getTasks = async (workspaceId) => {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('task_order', { ascending: true })

  if (error) {
    console.error('getTasks error:', error)
    return []
  }
  return data
}

export const createTask = async (task) => {
  const { data, error } = await supabase
    .from(TABLE)
    .insert([task])
    .select()
    .single()

  if (error) console.error('createTask error:', error)
  return data
}

export const updateTask = async (id, updates) => {
  const { data, error } = await supabase
    .from(TABLE)
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) console.error('updateTask error:', error)
  return data
}

export const deleteTask = async (id) => {
  const { error } = await supabase
    .from(TABLE)
    .delete()
    .eq('id', id)

  if (error) console.error('deleteTask error:', error)
  return !error
}

export const subscribeToTasks = (workspaceId, callback) => {
  return supabase
    .channel(`tasks-changes:${workspaceId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: TABLE, filter: `workspace_id=eq.${workspaceId}` },
      (payload) => callback(payload)
    )
    .subscribe()
}
