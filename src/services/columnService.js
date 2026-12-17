import { supabase } from '@/lib/supabaseClient'

const TABLE = 'columns'

export const getColumns = async (workspaceId) => {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('column_order', { ascending: true })

  if (error) {
    console.error('getColumns error:', error)
    return []
  }
  return data
}

export const createColumn = async (col) => {
  const { data, error } = await supabase
    .from(TABLE)
    .insert([col])
    .select()
    .single()

  if (error) console.error('createColumn error:', error)
  return data
}

export const updateColumn = async (id, updates) => {
  const { data, error } = await supabase
    .from(TABLE)
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) console.error('updateColumn error:', error)
  return data
}

export const deleteColumn = async (id) => {
  const { error } = await supabase
    .from(TABLE)
    .delete()
    .eq('id', id)

  if (error) console.error('deleteColumn error:', error)
  return !error
}

export const subscribeToColumns = (workspaceId, callback) => {
  return supabase
    .channel(`columns-changes:${workspaceId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: TABLE, filter: `workspace_id=eq.${workspaceId}` },
      (payload) => callback(payload)
    )
    .subscribe()
}
