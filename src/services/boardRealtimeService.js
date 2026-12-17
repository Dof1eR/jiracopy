import { supabase } from '@/lib/supabaseClient'

const activeChannels = new Map()

export const getBoardChannelName = (workspaceId) => `board-live:${workspaceId}`

export const subscribeToBoardRealtime = (workspaceId, { onEvent, onStatusChange }) => {
  const existing = activeChannels.get(workspaceId)
  if (existing) {
    supabase.removeChannel(existing)
    activeChannels.delete(workspaceId)
  }

  onStatusChange?.('connecting')

  const channel = supabase
    .channel(getBoardChannelName(workspaceId), {
      config: { broadcast: { self: false } }
    })
    .on('broadcast', { event: 'board-event' }, ({ payload }) => {
      if (payload?.type) {
        onEvent?.(payload)
      }
    })
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'tasks', filter: `workspace_id=eq.${workspaceId}` },
      (payload) => payload.new?.id && onEvent?.({ type: 'task:created', task: payload.new })
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'tasks', filter: `workspace_id=eq.${workspaceId}` },
      (payload) => payload.new?.id && onEvent?.({ type: 'task:updated', task: payload.new })
    )
    // DELETE слушается без фильтра workspace_id, т.к. при REPLICA IDENTITY DEFAULT в payload.old приходит только id
    .on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'tasks' },
      (payload) => payload.old?.id && onEvent?.({ type: 'task:deleted', taskId: payload.old.id })
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'columns', filter: `workspace_id=eq.${workspaceId}` },
      (payload) => payload.new?.id && onEvent?.({ type: 'column:created', column: payload.new })
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'columns', filter: `workspace_id=eq.${workspaceId}` },
      (payload) => payload.new?.id && onEvent?.({ type: 'column:updated', column: payload.new })
    )
    .on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'columns' },
      (payload) => payload.old?.id && onEvent?.({ type: 'column:deleted', columnId: payload.old.id })
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'task_history', filter: `workspace_id=eq.${workspaceId}` },
      (payload) => payload.new?.id && onEvent?.({ type: 'history:created', entries: [payload.new] })
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        onStatusChange?.('connected')
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        onStatusChange?.('disconnected')
      } else {
        onStatusChange?.('connecting')
      }
    })

  activeChannels.set(workspaceId, channel)

  return () => {
    if (activeChannels.get(workspaceId) === channel) {
      activeChannels.delete(workspaceId)
    }
    supabase.removeChannel(channel)
  }
}

export const broadcastBoardEvent = async (workspaceId, type, data = {}) => {
  if (!workspaceId || !type) return
  const channel = activeChannels.get(workspaceId)
  if (!channel) return

  try {
    await channel.send({
      type: 'broadcast',
      event: 'board-event',
      payload: { type, ...data }
    })
  } catch (error) {
    console.error('broadcastBoardEvent error:', error)
  }
}
