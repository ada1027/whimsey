// Game-level operations on top of db.js (works the same in Supabase and local mode).
import { GROUP_QUESTS, MAX_PARTY_SIZE, MAX_REROLLS } from '../data/seed.js'
import { fallbackCompanionName, normalizeLook } from '../data/companion.js'
import { db } from './db.js'

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`)

/* ---------- missing-table detection ---------- */
export const isMissingTable = (e) =>
  ['PGRST205', 'PGRST202', '42P01', '42883'].includes(e?.code) ||
  e?.status === 404 ||
  /schema cache|does not exist|could not find the (table|function)/i.test(e?.message ?? '')

const offline = { feed: false, notifications: false }
export const offlineTables = () => ({ ...offline })
let warned = false
function goOffline(kind, e) {
  offline[kind] = true
  if (!warned) {
    warned = true
    console.warn(`[whimsey] Supabase table missing (${e?.code ?? e?.status ?? 'unknown'}). Run supabase_schema.sql in the Supabase SQL Editor to enable it.`)
  }
}
const uniq = (xs) => [...new Set(xs)]

/* ---------- avatar encoding ---------- */

/** profiles.avatar stores JSON: { look: { colorway, accessory, outfit }, equipped: { slot: itemId }, name: companion name } */
export const encodeAvatar = (look, equipped, name) =>
  JSON.stringify({ look: { colorway: look.colorway, accessory: look.accessory, outfit: look.outfit ?? 'none' }, equipped, name })

export function parseAvatar(text) {
  let v = null
  try { v = JSON.parse(text) } catch { /* ignore */ }
  return { look: normalizeLook(v?.look), equipped: v?.equipped ?? null, name: v?.name || null }
}

/** Companion look for any profile row, evolved to match their level. */
export const lookOf = (profile) => ({ ...parseAvatar(profile?.avatar).look, level: profile?.level ?? 1 })
export const companionNameOf = (profile) => parseAvatar(profile?.avatar).name || fallbackCompanionName(profile?.username)

/* ---------- profiles ---------- */

export async function findProfileByUsername(username) {
  const rows = await db.select('profiles', { ilike: { username: escapeLike(username.trim()) }, limit: 1 })
  return rows[0] ?? null
}

export const getProfile = async (id) => (await db.select('profiles', { eq: { id } }))[0] ?? null

export const createProfile = async (row) => (await db.insert('profiles', row))[0]

export const updateProfile = (id, patch) => db.update('profiles', patch, { eq: { id } })

/** All registered users for the friend recommendation list. */
export const listRecentUsers = () =>
  db.select('profiles', { eq: { is_bot: false }, order: ['created_at', { ascending: false }], limit: 50 })

export async function searchProfiles(query, excludeId) {
  const q = query.trim()
  const rows = await db.select('profiles', {
    ilike: q ? { username: `%${escapeLike(q)}%` } : {},
    order: ['username', { ascending: true }],
    limit: 25,
  })
  return rows.filter((r) => r.id !== excludeId)
}

/* ---------- friends ---------- */

export async function sendFriendRequest(me, target) {
  // If they already asked us, accept instead of creating a second row.
  const reverse = (await db.select('friendships', { eq: { user_id: target.id, friend_id: me } }))[0]
  if (reverse) return db.update('friendships', { status: 'accepted' }, { eq: { id: reverse.id } })
  const [row] = await db.insert('friendships', { user_id: me, friend_id: target.id, status: 'pending' })
  if (row?.status === 'pending') await notify(target.id, me, 'friend_request', { friendship_id: row.id })
  return row
}

export async function acceptFriendRequest(id) {
  const [row] = await db.update('friendships', { status: 'accepted' }, { eq: { id } })
  if (row) await notify(row.user_id, row.friend_id, 'friend_accepted', {})
  return row
}
export const removeFriendship = (id) => db.remove('friendships', { eq: { id } })

/* ---------- loading everything the Social screen needs ---------- */

export async function loadSocial(me) {
  const [mine, theirs, membership] = await Promise.all([
    db.select('friendships', { eq: { user_id: me } }),
    db.select('friendships', { eq: { friend_id: me } }),
    db.select('party_members', { eq: { user_id: me } }),
  ])
  const friendships = [...mine, ...theirs]
  const other = (f) => (f.user_id === me ? f.friend_id : f.user_id)
  const acceptedIds = friendships.filter((f) => f.status === 'accepted').map(other)

  let party = null
  let members = []
  if (membership[0]) {
    party = (await db.select('parties', { eq: { id: membership[0].party_id } }))[0] ?? null
    if (party) members = await db.select('party_members', { eq: { party_id: party.id }, order: ['joined_at', { ascending: true }] })
  }

  // Friends' open lobbies you could join
  let lobbies = acceptedIds.length ? await db.select('parties', { in: { leader_id: acceptedIds }, eq: { status: 'lobby' } }) : []
  lobbies = lobbies.filter((p) => p.id !== party?.id)
  const lobbyMembers = lobbies.length ? await db.select('party_members', { in: { party_id: lobbies.map((p) => p.id) } }) : []

  // Feed: you, accepted friends, your party
  const authors = uniq([me, ...acceptedIds, ...members.map((m) => m.user_id)])
  const feed = await loadFeed(authors, 30)
  const notifications = await loadNotifications(me)

  const ids = uniq([me, ...friendships.map(other), ...members.map((m) => m.user_id), ...lobbyMembers.map((m) => m.user_id),
    ...feed.map((p) => p.user_id), ...notifications.map((n) => n.actor_id).filter(Boolean)])
  const profiles = await db.select('profiles', { in: { id: ids } })

  return { friendships, party, members, lobbies, lobbyMembers, profiles, feed, notifications, offline: offlineTables() }
}

/* ---------- parties ---------- */

export async function createParty(me) {
  const party = (await db.insert('parties', { leader_id: me, status: 'lobby', votes: {}, rerolls_used: 0 }))[0]
  await db.insert('party_members', { party_id: party.id, user_id: me, is_ready: true })
  return party
}

async function memberCount(partyId) {
  return (await db.select('party_members', { eq: { party_id: partyId } })).length
}

/** Leader pulls someone into the party. */
export async function addMember(partyId, userId) {
  if ((await memberCount(partyId)) >= MAX_PARTY_SIZE) throw new Error('Party is full')
  try {
    await db.insert('party_members', { party_id: partyId, user_id: userId, is_ready: false })
  } catch (e) {
    if (e.code === '23505') throw new Error('Already in a party', { cause: e })
    throw e
  }
}

export async function joinParty(partyId, me) {
  const party = (await db.select('parties', { eq: { id: partyId } }))[0]
  if (!party) throw new Error('That party has closed')
  if (party.status !== 'lobby') throw new Error('That party is already on a quest')
  if ((await memberCount(partyId)) >= MAX_PARTY_SIZE) throw new Error('That party is full')
  await db.insert('party_members', { party_id: partyId, user_id: me, is_ready: false })
}

/** Leave; if the leader leaves, the next member takes over, or the party closes. */
export async function leaveParty(party, members, profilesById, me) {
  await db.remove('party_members', { eq: { party_id: party.id, user_id: me } })
  if (party.leader_id !== me) return
  const others = members.filter((m) => m.user_id !== me)
  if (others.length) await db.update('parties', { leader_id: others[0].user_id }, { eq: { id: party.id } })
  else await db.remove('parties', { eq: { id: party.id } })
}

export const kickMember = (partyId, userId) => db.remove('party_members', { eq: { party_id: partyId, user_id: userId } })

export const setReady = (partyId, userId, isReady) =>
  db.update('party_members', { is_ready: isReady }, { eq: { party_id: partyId, user_id: userId } })

/* ---------- group quest voting ---------- */

function randomQuest(excludeKey) {
  const pool = GROUP_QUESTS.filter((q) => q.key !== excludeKey)
  const q = pool[Math.floor(Math.random() * pool.length)]
  return { ...q, round: crypto.randomUUID?.() ?? String(Date.now()), poppedAt: new Date().toISOString() }
}

export const startVote = (partyId) =>
  db.update('parties', { status: 'voting', current_quest: randomQuest(), votes: {}, rerolls_used: 0 }, { eq: { id: partyId } })

export const castVote = (partyId, me, vote) => db.castVote(partyId, me, vote)

/** Leader resolves a finished vote: majority reroll → new quest (if rerolls left), otherwise start it. */
export async function resolveVote(party, memberIds) {
  const votes = memberIds.map((id) => party.votes?.[id])
  const rerolls = votes.filter((v) => v === 'reroll').length
  const accepts = votes.filter((v) => v === 'accept').length
  if (rerolls > accepts && party.rerolls_used < MAX_REROLLS) {
    return db.update('parties',
      { current_quest: randomQuest(party.current_quest?.key), votes: {}, rerolls_used: party.rerolls_used + 1 },
      { eq: { id: party.id } })
  }
  await db.update('party_members', { has_completed: false, completion_mode: null, proof_url: null }, { eq: { party_id: party.id } })
  return db.update('parties',
    { status: 'active_quest', current_quest: { ...party.current_quest, acceptedAt: new Date().toISOString() } },
    { eq: { id: party.id } })
}

/* ---------- completion + proof ---------- */

/** Uploads a proof file to the quest-proofs bucket under `folder/` and returns its URL. */
export async function uploadProof(folder, me, file) {
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '')
  return db.upload(`${folder}/${me}-${Date.now()}.${ext}`, file)
}

/** mode 'together' completes the quest for the whole party with one proof; 'separate' only for you. */
export function submitGroupCompletion(partyId, me, mode, proofUrl) {
  const patch = { has_completed: true, completion_mode: mode, proof_url: proofUrl }
  return mode === 'together'
    ? db.update('party_members', patch, { eq: { party_id: partyId } })
    : db.update('party_members', patch, { eq: { party_id: partyId, user_id: me } })
}

export const markCompleted = (partyId) => db.update('parties', { status: 'completed' }, { eq: { id: partyId } })

export async function resetToLobby(partyId, leaderId) {
  await db.update('party_members', { is_ready: false, has_completed: false, completion_mode: null, proof_url: null }, { eq: { party_id: partyId } })
  await db.update('party_members', { is_ready: true }, { eq: { party_id: partyId, user_id: leaderId } })
  return db.update('parties', { status: 'lobby', current_quest: null, votes: {}, rerolls_used: 0 }, { eq: { id: partyId } })
}

/* ---------- friend activity feed ---------- */

/**
 * Shares a completed quest. `ref` (the local quest id) makes posting idempotent per user.
 * post: { ref, title, type: 'daily'|'random'|'group', category, proofUrl, tag, durationSeconds, party }
 */
export async function postToFeed(userId, post) {
  const row = {
    user_id: userId,
    quest_ref: post.ref,
    quest_title: post.title,
    quest_type: post.type,
    category: post.category ?? null,
    proof_url: post.proofUrl ?? null,
    completion_tag: post.tag ?? null,
    duration_seconds: post.durationSeconds ?? null,
    party: post.party ?? null,
    reactions: {},
  }
  try {
    return await db.insertIgnore('quest_feed', row, 'user_id,quest_ref')
  } catch (e) {
    if (!isMissingTable(e)) throw e
    goOffline('feed', e)
    return []
  }
}

/** Latest posts from the given authors, newest first. */
export async function loadFeed(authorIds, limit = 30) {
  if (!authorIds.length) return []
  try {
    const rows = await db.select('quest_feed', { in: { user_id: authorIds }, order: ['created_at', { ascending: false }], limit })
    offline.feed = false
    return rows
  } catch (e) {
    if (!isMissingTable(e)) throw e
    goOffline('feed', e)
    return []
  }
}

export async function toggleReaction(postId, userId, kind) {
  try {
    await db.toggleReaction(postId, userId, kind)
  } catch (e) {
    if (!isMissingTable(e)) throw e
    goOffline('feed', e)
  }
}

/** All of one adventurer's posts, for their profile grid. */
export async function loadUserPosts(userId, limit = 60) {
  try {
    return await db.select('quest_feed', { eq: { user_id: userId }, order: ['created_at', { ascending: false }], limit })
  } catch (e) {
    if (!isMissingTable(e)) throw e
    goOffline('feed', e)
    return []
  }
}

/* ---------- notifications ---------- */

/**
 * type: 'reaction' | 'group_tag' | 'friend_request' | 'friend_accepted' | 'party_invite'
 * payload examples: { kind, quest_title, post_id } · { quest_title } · { friendship_id } · { party_id }
 */
export async function notify(userId, actorId, type, payload = {}) {
  if (!userId || userId === actorId || String(userId).startsWith('sample-') || String(actorId).startsWith('sample-')) return null
  try {
    return await db.insert('notifications', { user_id: userId, actor_id: actorId, type, payload, read: false })
  } catch (e) {
    if (!isMissingTable(e)) throw e
    goOffline('notifications', e)
    return null
  }
}

export async function loadNotifications(me) {
  try {
    const rows = await db.select('notifications', { eq: { user_id: me }, order: ['created_at', { ascending: false }], limit: 40 })
    offline.notifications = false
    return rows
  } catch (e) {
    if (!isMissingTable(e)) throw e
    goOffline('notifications', e)
    return []
  }
}

export async function markAllNotificationsRead(me) {
  try {
    await db.update('notifications', { read: true }, { eq: { user_id: me, read: false } })
  } catch (e) {
    if (!isMissingTable(e)) throw e
    goOffline('notifications', e)
  }
}
