import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { DEFAULT_CONDITIONS } from '@/shaadi/data/hall'
import type { EventDetails, Family, HallConditions, SeatingPlan } from '@/shaadi/types'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl as string, supabaseAnonKey as string)
  : null

const mockStore = {
  events: new Map<string, { event: EventDetails; conditions: HallConditions }>(),
  groups: new Map<string, Family[]>(),
  plans: new Map<string, SeatingPlan>(),
}

export interface LiveWeddingEvent {
  id: string
  presetId: string | null
  event: EventDetails
  conditions: HallConditions
}

type SupabaseLikeError = {
  message?: string
  code?: string
  details?: string
  hint?: string
  status?: number
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function ensureUuid(id?: string): string {
  return id && UUID_RE.test(id) ? id : crypto.randomUUID()
}

function throwSbError(context: string, error: unknown): never {
  const err = (error && typeof error === 'object' ? error : {}) as SupabaseLikeError
  const serialized = (() => {
    try {
      return JSON.stringify(error, Object.getOwnPropertyNames(err))
    } catch {
      return String(error)
    }
  })()

  const summary =
    err.message ||
    err.details ||
    err.hint ||
    err.code ||
    (serialized && serialized !== '{}' ? serialized : 'Empty error object (check URL, key, RLS, or columns)')

  console.error(`[Supabase] ${context}:`, {
    message: err.message,
    code: err.code,
    details: err.details,
    hint: err.hint,
    status: err.status,
    serialized,
  })

  throw new Error(`${context}: ${summary}`)
}

export async function fetchWeddingEvents(): Promise<LiveWeddingEvent[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('wedding_events')
    .select('id, preset_id, planner_name, couple_names, function_name, event_date, venue, conditions')
    .order('created_at', { ascending: false })

  if (error) throwSbError('Failed to load wedding_events', error)
  return (data ?? []).map((row) => ({
    id: String(row.id),
    presetId: row.preset_id ? String(row.preset_id) : null,
    event: {
      plannerName: String(row.planner_name ?? ''),
      coupleNames: String(row.couple_names ?? ''),
      functionName: (row.function_name as EventDetails['functionName']) || 'Reception',
      date: row.event_date ? String(row.event_date) : '',
      venue: String(row.venue ?? ''),
    },
    conditions: (row.conditions as HallConditions) ?? DEFAULT_CONDITIONS,
  }))
}

export async function upsertWeddingEvent(params: {
  eventId?: string | null
  presetId: string
  event: EventDetails
  conditions: HallConditions
}): Promise<string> {
  const { eventId, presetId, event, conditions } = params
  if (!supabase) {
    const id = eventId || `mock-${presetId}`
    mockStore.events.set(id, { event, conditions })
    return id
  }

  if (eventId) {
    const { error } = await supabase
      .from('wedding_events')
      .update({
        planner_name: event.plannerName,
        couple_names: event.coupleNames,
        function_name: event.functionName,
        event_date: event.date || null,
        venue: event.venue,
        conditions,
      })
      .eq('id', eventId)
    if (error) throwSbError('Failed to update wedding_events', error)
    return eventId
  }

  const { data: existing, error: selErr } = await supabase
    .from('wedding_events')
    .select('id')
    .eq('preset_id', presetId)
    .limit(1)
    .maybeSingle()

  if (selErr) throwSbError('Failed to query wedding_events', selErr)
  if (existing?.id) return String(existing.id)

  const { data, error: insErr } = await supabase
    .from('wedding_events')
    .insert({
      event_name: event.coupleNames || event.functionName || 'Wedding Event',
      preset_id: presetId,
      planner_name: event.plannerName,
      couple_names: event.coupleNames,
      function_name: event.functionName,
      event_date: event.date || null,
      venue: event.venue,
      conditions,
    })
    .select('id')
    .single()

  if (insErr || !data?.id) {
    throwSbError('Failed to create wedding_events row', insErr ?? { message: 'Missing id' })
  }
  return String(data.id)
}

function toGroupRow(eventId: string, f: Family) {
  return {
    id: ensureUuid(f.id),
    event_id: eventId,
    name: f.name,
    family_name: f.name,
    side: f.side,
    size: Number(f.size) || 1,
    headcount: Number(f.size) || 1,
    elderly_count: Number(f.elderly) || 0,
    wheelchair_count: Number(f.wheelchair) || 0,
    vip: Boolean(f.vip),
    keep_apart_with: Array.isArray(f.keepApartWith) ? f.keepApartWith : [],
    is_late_rsvp: Boolean(f.isLate),
    note: f.note ?? '',
  }
}

function fromGroupRow(row: Record<string, unknown>): Family {
  return {
    id: String(row.id),
    name: String(row.name ?? row.family_name ?? ''),
    side: row.side === 'groom' ? 'groom' : 'bride',
    size: Number(row.size ?? row.headcount ?? 1),
    elderly: Number(row.elderly_count ?? 0),
    wheelchair: Number(row.wheelchair_count ?? 0),
    vip: Boolean(row.vip),
    keepApartWith: Array.isArray(row.keep_apart_with) ? row.keep_apart_with.map(String) : [],
    isLate: Boolean(row.is_late_rsvp),
    note: String(row.note ?? ''),
  }
}

export async function fetchGuestGroups(eventId: string): Promise<Family[]> {
  if (!supabase) {
    return mockStore.groups.get(eventId) ?? []
  }
  const { data, error } = await supabase
    .from('guest_groups')
    .select('*')
    .eq('event_id', eventId)
    .order('created_at', { ascending: true })

  if (error) throwSbError('Failed to load guest_groups', error)
  return (data ?? []).map((r) => fromGroupRow(r as Record<string, unknown>))
}

export async function insertGuestGroup(eventId: string, family: Family): Promise<Family> {
  if (!supabase) {
    const msg =
      'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.'
    console.error(`[Supabase] insertGuestGroup: ${msg}`)
    throw new Error(msg)
  }
  const row = toGroupRow(eventId, family)
  const { data, error } = await supabase
    .from('guest_groups')
    .insert(row)
    .select('*')
    .single()
  if (error) throwSbError('Failed to insert into public.guest_groups', error)
  return fromGroupRow(data as Record<string, unknown>)
}

export async function upsertGuestGroup(eventId: string, family: Family): Promise<void> {
  if (!supabase) {
    const msg =
      'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.'
    console.error(`[Supabase] upsertGuestGroup: ${msg}`)
    throw new Error(msg)
  }
  const row = toGroupRow(eventId, family)
  const { error } = await supabase
    .from('guest_groups')
    .upsert(row, { onConflict: 'id' })
  if (error) throwSbError('Failed to update public.guest_groups', error)
}

export async function upsertGuestGroups(eventId: string, families: Family[]): Promise<void> {
  if (families.length === 0) return
  const normalized = families.map((f) => ({ ...f, id: ensureUuid(f.id) }))
  if (!supabase) {
    mockStore.groups.set(eventId, normalized)
    return
  }

  const chunkSize = 25
  for (let i = 0; i < normalized.length; i += chunkSize) {
    const chunk = normalized.slice(i, i + chunkSize).map((f) => toGroupRow(eventId, f))
    const { error } = await supabase
      .from('guest_groups')
      .upsert(chunk, { onConflict: 'id' })
    if (error) throwSbError('Failed to batch save guest_groups', error)
  }
}

export async function deleteGuestGroup(eventId: string, familyId: string): Promise<void> {
  if (!supabase) {
    const cur = mockStore.groups.get(eventId) ?? []
    mockStore.groups.set(eventId, cur.filter((f) => f.id !== familyId))
    return
  }
  const { error } = await supabase
    .from('guest_groups')
    .delete()
    .eq('event_id', eventId)
    .eq('id', familyId)
  if (error) throwSbError('Failed to delete guest_groups row', error)
}

export async function fetchLatestSeatingPlan(eventId: string): Promise<SeatingPlan | null> {
  if (!supabase) {
    return mockStore.plans.get(eventId) ?? null
  }
  const { data, error } = await supabase
    .from('seating_plans')
    .select('placements, unplaced')
    .eq('event_id', eventId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) throwSbError('Failed to load seating_plans', error)
  if (!data) return null
  return {
    placements: (data.placements as SeatingPlan['placements']) ?? {},
    unplaced: (data.unplaced as SeatingPlan['unplaced']) ?? [],
  }
}

export async function saveSeatingPlan(
  eventId: string,
  plan: SeatingPlan,
  status = 'solved',
): Promise<void> {
  if (!supabase) {
    mockStore.plans.set(eventId, plan)
    return
  }
  const { error } = await supabase.from('seating_plans').upsert(
    {
      event_id: eventId,
      status,
      placements: plan.placements,
      unplaced: plan.unplaced,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'event_id' },
  )
  if (error) throwSbError('Failed to save seating_plans', error)
}
