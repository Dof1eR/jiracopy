import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ensureDefaultWorkspace, createWorkspace, getWorkspaceMembers, getProfilesByIds, addWorkspaceMember, addWorkspaceMemberByEmail, removeWorkspaceMember, deleteWorkspace, subscribeToWorkspaceChanges, subscribeToWorkspaceMembers } from '@/services/workspaceService'

export const useWorkspaceStore = defineStore('workspace', () => {
  const workspaces = ref([])
  const activeWorkspaceId = ref(null)
  const members = ref([])
  const loading = ref(false)
  const membersLoading = ref(false)
  const initialized = ref(false)
  let workspaceDirectoryChannel = null
  let workspaceMembersChannel = null
  let initializePromise = null
  let initializingUserId = null
  let initializedUserId = null
  let initializeVersion = 0

  const activeWorkspace = computed(() =>
    workspaces.value.find(workspace => workspace.id === activeWorkspaceId.value) || null
  )

  const storageKey = (userId) => `active-workspace:${userId}`

  const restoreActiveWorkspace = (userId) => {
    const savedWorkspaceId = localStorage.getItem(storageKey(userId))

    if (savedWorkspaceId && workspaces.value.some(workspace => workspace.id === savedWorkspaceId)) {
      activeWorkspaceId.value = savedWorkspaceId
      return
    }

    activeWorkspaceId.value = workspaces.value[0]?.id ?? null
    if (activeWorkspaceId.value) {
      localStorage.setItem(storageKey(userId), activeWorkspaceId.value)
    }
  }

  const loadMembers = async (workspaceId) => {
    if (!workspaceId) {
      members.value = []
      return []
    }

    membersLoading.value = true
    const list = await getWorkspaceMembers(workspaceId)
    const profiles = await getProfilesByIds(list.map(member => member.user_id))
    const profileMap = new Map(profiles.map(profile => [profile.id, profile]))

    members.value = list.map(member => ({
      ...member,
      profile: profileMap.get(member.user_id) || null
    }))

    membersLoading.value = false
    return members.value
  }

  const attachDirectoryRealtime = (userId) => {
    if (workspaceDirectoryChannel) {
      workspaceDirectoryChannel.unsubscribe()
    }

    workspaceDirectoryChannel = subscribeToWorkspaceChanges(userId, async () => {
      const nextWorkspaces = await ensureDefaultWorkspace()
      workspaces.value = nextWorkspaces
      restoreActiveWorkspace(userId)
    })
  }

  const attachMembersRealtime = (workspaceId) => {
    if (workspaceMembersChannel) {
      workspaceMembersChannel.unsubscribe()
    }

    if (!workspaceId) {
      members.value = []
      return
    }

    workspaceMembersChannel = subscribeToWorkspaceMembers(workspaceId, async () => {
      await loadMembers(workspaceId)
    })
  }

  const setActiveWorkspace = async (workspaceId, userId) => {
    activeWorkspaceId.value = workspaceId
    if (workspaceId && userId) {
      localStorage.setItem(storageKey(userId), workspaceId)
    }
    await loadMembers(workspaceId)
    attachMembersRealtime(workspaceId)
  }

  const createNewWorkspace = async ({ name, userId }) => {
    const workspace = await createWorkspace({ name })

    if (!workspaces.value.some(item => item.id === workspace.id)) {
      workspaces.value.push(workspace)
    }
    await setActiveWorkspace(workspace.id, userId)
    return workspace
  }

  const inviteMember = async ({ workspaceId, userId, role }) => {
    const member = await addWorkspaceMember({ workspaceId, userId, role })
    await loadMembers(workspaceId)
    return member
  }

  const inviteMemberByEmail = async ({ workspaceId, email, role }) => {
    const member = await addWorkspaceMemberByEmail({ workspaceId, email, role })
    await loadMembers(workspaceId)
    return member
  }

  const removeMember = async ({ workspaceId, userId }) => {
    await removeWorkspaceMember({ workspaceId, userId })
    await loadMembers(workspaceId)
    return true
  }

  const removeWorkspace = async ({ workspaceId, userId }) => {
    await deleteWorkspace(workspaceId)
    workspaces.value = workspaces.value.filter(workspace => workspace.id !== workspaceId)

    if (activeWorkspaceId.value === workspaceId) {
      const nextWorkspaceId = workspaces.value[0]?.id ?? null
      activeWorkspaceId.value = nextWorkspaceId
      if (nextWorkspaceId && userId) {
        localStorage.setItem(storageKey(userId), nextWorkspaceId)
      }
      await loadMembers(nextWorkspaceId)
      attachMembersRealtime(nextWorkspaceId)
    }
  }

  const initialize = async (userId) => {
    if (!userId) return
    if (initialized.value && initializedUserId === userId) return
    if (initializePromise && initializingUserId === userId) return initializePromise

    if (initializePromise) {
      await initializePromise
      if (initialized.value && initializedUserId === userId) return
    }

    loading.value = true
    initializingUserId = userId
    const currentInitializeVersion = ++initializeVersion

    initializePromise = (async () => {
      const workspaceList = await ensureDefaultWorkspace()
      if (currentInitializeVersion !== initializeVersion) return

      workspaces.value = workspaceList
      restoreActiveWorkspace(userId)
      await loadMembers(activeWorkspaceId.value)
      if (currentInitializeVersion !== initializeVersion) return

      attachDirectoryRealtime(userId)
      attachMembersRealtime(activeWorkspaceId.value)
      initializedUserId = userId
      initialized.value = true
    })()

    try {
      await initializePromise
    } finally {
      if (currentInitializeVersion === initializeVersion) {
        initializePromise = null
        initializingUserId = null
        loading.value = false
      }
    }
  }

  const clear = () => {
    if (workspaceDirectoryChannel) {
      workspaceDirectoryChannel.unsubscribe()
      workspaceDirectoryChannel = null
    }

    if (workspaceMembersChannel) {
      workspaceMembersChannel.unsubscribe()
      workspaceMembersChannel = null
    }

    workspaces.value = []
    activeWorkspaceId.value = null
    members.value = []
    loading.value = false
    membersLoading.value = false
    initialized.value = false
    initializedUserId = null
    initializingUserId = null
    initializePromise = null
    initializeVersion += 1
  }

  return {
    workspaces,
    activeWorkspaceId,
    activeWorkspace,
    members,
    loading,
    membersLoading,
    initialized,
    initialize,
    loadMembers,
    setActiveWorkspace,
    createNewWorkspace,
    inviteMember,
    inviteMemberByEmail,
    removeMember,
    removeWorkspace,
    clear
  }
})
