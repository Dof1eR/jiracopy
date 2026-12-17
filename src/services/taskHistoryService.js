import { supabase } from '@/lib/supabaseClient'

const TABLE = 'task_history'

export const getTaskHistory = async (taskId) => {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('task_id', taskId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('getTaskHistory error:', error)
    return []
  }

  return data || []
}

export const createTaskHistoryEntry = async (entry) => {
  const { data, error } = await supabase
    .from(TABLE)
    .insert([entry])
    .select()
    .single()

  if (error) {
    console.error('createTaskHistoryEntry error:', error)
    return null
  }

  return data
}

export const createTaskHistoryEntries = async (entries) => {
  if (!entries.length) return []

  const { data, error } = await supabase
    .from(TABLE)
    .insert(entries)
    .select()

  if (error) {
    console.error('createTaskHistoryEntries error:', error)
    return []
  }

  return data || []
}
