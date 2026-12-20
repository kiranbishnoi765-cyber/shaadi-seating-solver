import {
  type Dispatch,
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react'
import {
  type LiveWeddingEvent,
  deleteGuestGroup,
  fetchGuestGroups,
  fetchLatestSeatingPlan,
  fetchWeddingEvents,
  insertGuestGroup,
  isSupabaseConfigured,
  saveSeatingPlan,
  upsertGuestGroup,
  upsertGuestGroups,
  upsertWeddingEvent,
} from '@/src/lib/supabase'
import {
  type RepairResponse,
  type SolverTable,
  runRepairPlan,
  runSolverPlan,
  tablesToSeatingPlan,
} from '@/src/lib/solverApi'
import { repairSeating as fallbackRepairSeating } from '../api/solverClient'
import { DEFAULT_CONDITIONS, buildHall } from '../data/hall'
import type { Preset } from '../data/presets'
import { computeMetrics } from '../lib/metrics'
import type {
  DrillFocus,
  EventDetails,
  Family,
  HallConditions,
  HallTable,
  PlanMetrics,
  RepairResult,
  Screen,
  SeatingPlan,
} from '../types'

export interface ShaadiState {
  screen: Screen
  eventId: string | null
  presetId: string | null
  event: EventDetails
  families: Family[]
  conditions: HallConditions
  plan: SeatingPlan | null
  planSnapshot: string | null
  repair: RepairResult | null
  diffView: 'before' | 'after'
  focus: DrillFocus | null
  status: 'idle' | 'solving' | 'repairing'
  error: string | null
}

export type ShaadiAction =
  | { type: 'NAVIGATE'; screen: Screen }
  | { type: 'LOAD_PRESET'; preset: Preset; plannerName: string; families?: Family[] }
  | { type: 'LOAD_LIVE_EVENT'; live: LiveWeddingEvent; plannerName: string }
  | { type: 'SET_EVENT_ID'; eventId: string }
  | { type: 'HYDRATE_REMOTE'; families: Family[] | null; plan: SeatingPlan | null }
  | { type: 'SET_EVENT'; patch: Partial<EventDetails> }
  | { type: 'SET_CONDITIONS'; patch: Partial<HallConditions> }
  | { type: 'UPSERT_FAMILY'; family: Family }
  | { type: 'REMOVE_FAMILY'; id: string }
  | { type: 'IMPORT_FAMILIES'; families: Family[] }
  | { type: 'SOLVE_START' | 'REPAIR_START' }
  | { type: 'SOLVE_DONE'; plan: SeatingPlan; snapshot: string }
  | { type: 'REPAIR_DONE'; result: RepairResult }
  | { type: 'ACCEPT_REPAIR' }
  | { type: 'SET_DIFF_VIEW'; view: 'before' | 'after' }
  | { type: 'FOCUS'; focus: DrillFocus }
  | { type: 'ERROR'; message: string }

const initialState: ShaadiState = {
  screen: 'entry',
  eventId: null,
  presetId: null,
  event: { plannerName: '', coupleNames: '', functionName: 'Reception', date: '', venue: '' },
  families: [],
  conditions: DEFAULT_CONDITIONS,
  plan: null,
  planSnapshot: null,
  repair: null,
  diffView: 'after',
  focus: null,
  status: 'idle',
  error: null,
}

const regularSnapshot = (families: Family[]) => JSON.stringify(families.filter((f) => !f.isLate))

function reducer(state: ShaadiState, action: ShaadiAction): ShaadiState {
  switch (action.type) {
    case 'NAVIGATE':
      return { ...state, screen: action.screen, error: null }
    case 'LOAD_PRESET':
      return {
        ...initialState,
        screen: 'registration',
        presetId: action.preset.id,
        event: { ...action.preset.event, plannerName: action.plannerName || action.preset.event.plannerName },
        families: structuredClone(action.families ?? action.preset.families),
      }
    case 'LOAD_LIVE_EVENT':
      return {
        ...initialState,
        screen: 'registration',
        eventId: action.live.id,
        presetId: action.live.presetId ?? action.live.id,
        event: { ...action.live.event, plannerName: action.plannerName || action.live.event.plannerName },
        conditions: action.live.conditions,
        families: [],
      }
    case 'SET_EVENT_ID':
      return { ...state, eventId: action.eventId }
    case 'HYDRATE_REMOTE':
      return {
        ...state,
        families: action.families ?? state.families,
        plan: action.plan ?? state.plan,
        planSnapshot: action.plan ? regularSnapshot(action.families ?? state.families) : state.planSnapshot,
      }
    case 'SET_EVENT':
      return { ...state, event: { ...state.event, ...action.patch } }
    case 'SET_CONDITIONS':
      return { ...state, conditions: { ...state.conditions, ...action.patch } }
    case 'UPSERT_FAMILY': {
      const exists = state.families.some((f) => f.id === action.family.id)
      return {
        ...state,
        families: exists
          ? state.families.map((f) => (f.id === action.family.id ? action.family : f))
          : [...state.families, action.family],
      }
    }
    case 'REMOVE_FAMILY':
      return {
        ...state,
        families: state.families
          .filter((f) => f.id !== action.id)
          .map((f) => ({ ...f, keepApartWith: f.keepApartWith.filter((id) => id !== action.id) })),
      }
    case 'IMPORT_FAMILIES':
      return { ...state, families: [...state.families, ...action.families] }
    case 'SOLVE_START':
      return { ...state, status: 'solving', error: null }
    case 'REPAIR_START':
      return { ...state, status: 'repairing', error: null }
    case 'SOLVE_DONE':
      return {
        ...state,
        status: 'idle',
        plan: action.plan,
        planSnapshot: action.snapshot,
        repair: null,
        screen: 'floor',
      }
    case 'REPAIR_DONE':
      return { ...state, status: 'idle', repair: action.result, diffView: 'after', screen: 'floor' }
    case 'ACCEPT_REPAIR':
      return state.repair ? { ...state, plan: state.repair.after, repair: null } : state
    case 'SET_DIFF_VIEW':
      return { ...state, diffView: action.view }
    case 'FOCUS':
      return { ...state, focus: action.focus, screen: 'drilldown' }
    case 'ERROR':
      return { ...state, status: 'idle', error: action.message }
    default:
      return state
  }
}

interface ShaadiContextValue {
  state: ShaadiState
  dispatch: Dispatch<ShaadiAction>
  liveEvents: LiveWeddingEvent[]
  solverTables: SolverTable[]
  openPreset: (preset: Preset, plannerName: string) => Promise<void>
  openLiveEvent: (live: LiveWeddingEvent, plannerName: string) => Promise<void>
  saveFamily: (family: Family, isNew?: boolean) => Promise<void>
  hall: HallTable[]
  famById: Map<string, Family>
  /** Plan currently shown: the repair's before/after when a diff is open, else the committed plan. */
  activePlan: SeatingPlan | null
  pendingLate: Family[]
  planStale: boolean
  metrics: PlanMetrics
  runSolver: () => Promise<void>
  runRepair: () => Promise<void>
}

const ShaadiContext = createContext<ShaadiContextValue | null>(null)

export function ShaadiProvider({ children }: { children: ReactNode }) {
  const [state, rawDispatch] = useReducer(reducer, initialState)
  const [liveEvents, setLiveEvents] = useState<LiveWeddingEvent[]>([])
  const [solverTables, setSolverTables] = useState<SolverTable[]>([])
  const stateRef = useRef(state)
  stateRef.current = state
  const tablesRef = useRef(solverTables)
  tablesRef.current = solverTables

  useEffect(() => {
    if (!isSupabaseConfigured) return
    ;(async () => {
      try {
        const events = await fetchWeddingEvents()
        setLiveEvents(events)
        if (events.length > 0) {
          await fetchGuestGroups(events[0].id)
        }
      } catch (err) {
        console.error('[Supabase] Error loading wedding_events / guest_groups on mount:', err)
        rawDispatch({ type: 'ERROR', message: err instanceof Error ? err.message : 'Failed to load events' })
      }
    })()
  }, [])

  const reportError = useCallback((context: string, err: unknown) => {
    console.error(`[Supabase] ${context}:`, err)
    rawDispatch({ type: 'ERROR', message: err instanceof Error ? err.message : context })
  }, [])

  const dispatch: Dispatch<ShaadiAction> = useCallback(
    (action) => {
      rawDispatch(action)
      const cur = stateRef.current
      const eventId = cur.eventId
      if (!eventId) return

      if (action.type === 'UPSERT_FAMILY') {
        upsertGuestGroup(eventId, action.family).catch((e) => reportError('Failed to save family', e))
      } else if (action.type === 'REMOVE_FAMILY') {
        deleteGuestGroup(eventId, action.id).catch((e) => reportError('Failed to remove family', e))
      } else if (action.type === 'IMPORT_FAMILIES') {
        upsertGuestGroups(eventId, action.families).catch((e) => reportError('Failed to import families', e))
      } else if (action.type === 'SET_EVENT' || action.type === 'SET_CONDITIONS') {
        const nextEvent = action.type === 'SET_EVENT' ? { ...cur.event, ...action.patch } : cur.event
        const nextConditions = action.type === 'SET_CONDITIONS' ? { ...cur.conditions, ...action.patch } : cur.conditions
        if (cur.presetId) {
          upsertWeddingEvent({ eventId, presetId: cur.presetId, event: nextEvent, conditions: nextConditions }).catch(
            (e) => reportError('Failed to update event', e),
          )
        }
      } else if (action.type === 'ACCEPT_REPAIR' && cur.repair) {
        saveSeatingPlan(eventId, cur.repair.after, 'accepted').catch((e) => reportError('Failed to save plan', e))
      }
    },
    [reportError],
  )

  const openLiveEvent = useCallback(
    async (live: LiveWeddingEvent, plannerName: string) => {
      setSolverTables([])
      rawDispatch({ type: 'LOAD_LIVE_EVENT', live, plannerName })
      try {
        const [remoteGroups, remotePlan] = await Promise.all([
          fetchGuestGroups(live.id),
          fetchLatestSeatingPlan(live.id),
        ])
        rawDispatch({ type: 'HYDRATE_REMOTE', families: remoteGroups, plan: remotePlan })
      } catch (err) {
        reportError('Failed to load event data', err)
      }
    },
    [reportError],
  )

  const openPreset = useCallback(
    async (preset: Preset, plannerName: string) => {
      setSolverTables([])
      if (!isSupabaseConfigured) {
        rawDispatch({ type: 'LOAD_PRESET', preset, plannerName })
        const eventId = await upsertWeddingEvent({
          presetId: preset.id,
          event: { ...preset.event, plannerName: plannerName || preset.event.plannerName },
          conditions: DEFAULT_CONDITIONS,
        })
        rawDispatch({ type: 'SET_EVENT_ID', eventId })
        return
      }

      rawDispatch({ type: 'LOAD_PRESET', preset, plannerName, families: [] })
      try {
        const eventDetails = { ...preset.event, plannerName: plannerName || preset.event.plannerName }
        const eventId = await upsertWeddingEvent({
          presetId: preset.id,
          event: eventDetails,
          conditions: DEFAULT_CONDITIONS,
        })
        rawDispatch({ type: 'SET_EVENT_ID', eventId })
        const [remoteGroups, remotePlan] = await Promise.all([
          fetchGuestGroups(eventId),
          fetchLatestSeatingPlan(eventId),
        ])
        rawDispatch({ type: 'HYDRATE_REMOTE', families: remoteGroups, plan: remotePlan })
      } catch (err) {
        reportError('Failed to open wedding event', err)
      }
    },
    [reportError],
  )

  const saveFamily = useCallback(
    async (family: Family, isNew = false) => {
      const cur = stateRef.current
      const eventId = cur.eventId
      if (!isSupabaseConfigured) {
        const msg = 'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.'
        console.error(`[ShaadiContext] ${msg}`)
        rawDispatch({ type: 'ERROR', message: msg })
        throw new Error(msg)
      }
      if (!eventId) {
        const msg = 'No active wedding event (event_id) selected. Open an event first.'
        console.error(`[ShaadiContext] ${msg}`)
        rawDispatch({ type: 'ERROR', message: msg })
        throw new Error(msg)
      }
      try {
        if (isNew) {
          await insertGuestGroup(eventId, family)
        } else {
          await upsertGuestGroup(eventId, family)
        }
        const refreshed = await fetchGuestGroups(eventId)
        rawDispatch({ type: 'HYDRATE_REMOTE', families: refreshed, plan: cur.plan })
      } catch (err) {
        reportError('Failed to save family to public.guest_groups', err)
        throw err
      }
    },
    [reportError],
  )

  const hall = useMemo(() => buildHall(state.conditions), [state.conditions])
  const famById = useMemo(() => new Map(state.families.map((f) => [f.id, f])), [state.families])

  const latestPlan = state.repair?.after ?? state.plan
  const activePlan = state.repair
    ? state.diffView === 'before'
      ? state.repair.before
      : state.repair.after
    : state.plan
  const pendingLate = useMemo(
    () => state.families.filter((f) => f.isLate && !latestPlan?.placements[f.id]),
    [state.families, latestPlan],
  )
  const planStale = Boolean(state.plan) && state.planSnapshot !== regularSnapshot(state.families)
  const metrics = useMemo(
    () => computeMetrics(activePlan, state.families, hall),
    [activePlan, state.families, hall],
  )

  const runSolver = useCallback(async () => {
    rawDispatch({ type: 'SOLVE_START' })
    try {
      const cur = stateRef.current
      const regular = cur.families.filter((f) => !f.isLate)
      const eventId = cur.eventId ?? ''
      const { plan, raw } = await runSolverPlan(eventId, regular)

      const tables = raw.tables ?? []
      setSolverTables(tables)
      rawDispatch({ type: 'SOLVE_DONE', plan, snapshot: regularSnapshot(cur.families) })

      if (cur.eventId) {
        await saveSeatingPlan(cur.eventId, plan, 'solved')
      }
    } catch (err) {
      reportError('Solver failed', err)
    }
  }, [reportError])

  const runRepair = useCallback(async () => {
    const cur = stateRef.current
    const currentLatestPlan = cur.repair?.after ?? cur.plan

    if (!currentLatestPlan) {
      rawDispatch({
        type: 'ERROR',
        message: 'Run a seating plan first before repairing late RSVPs.',
      })
      return
    }

    const currentPendingLate = cur.families.filter(
      (f) => f.isLate && !currentLatestPlan.placements[f.id],
    )
    if (currentPendingLate.length === 0) {
      rawDispatch({
        type: 'ERROR',
        message: 'Add at least one late RSVP family first before running repair.',
      })
      return
    }

    rawDispatch({ type: 'REPAIR_START' })
    try {
      const lateGroup = currentPendingLate[0]
      let result: RepairResult

      if (tablesRef.current.length > 0 && typeof runRepairPlan === 'function') {
        const raw: RepairResponse = await runRepairPlan(
          cur.eventId ?? '',
          tablesRef.current,
          lateGroup,
        )
        const beforePlan = raw.diff?.before_tables
          ? tablesToSeatingPlan(raw.diff.before_tables, cur.families)
          : currentLatestPlan
        const afterPlan = tablesToSeatingPlan(raw.tables ?? [], cur.families)

        setSolverTables(raw.tables ?? [])

        const d = (raw.diff ?? {}) as Record<string, unknown>
        const movedGroups = Array.isArray(d.moved_groups ?? d.movedGroups)
          ? ((d.moved_groups ?? d.movedGroups) as Array<Record<string, unknown>>)
          : []

        const moves = movedGroups.map((m) => ({
          familyId: String(m.family_id ?? m.familyId ?? m.id ?? ''),
          fromTable: Number(m.from_table ?? m.fromTable ?? 0),
          toTable: Number(m.to_table ?? m.toTable ?? 0),
          reason: String(m.reason ?? 'Reseated to fit late RSVP'),
        }))

        const addedFamilyIds = Array.isArray(d.added_family_ids ?? d.addedFamilyIds)
          ? ((d.added_family_ids ?? d.addedFamilyIds) as string[])
          : [lateGroup.id]

        result = {
          before: beforePlan,
          after: afterPlan,
          addedFamilyIds,
          moves,
          diff: {
            ...d,
            tablesChanged: d.tables_changed ?? d.tablesChanged ?? 0,
            movedGroups,
          },
        } as unknown as RepairResult
      } else {
        result = await fallbackRepairSeating(
          cur.families,
          currentLatestPlan,
          hall,
          currentPendingLate.map((f) => f.id),
        )
      }

      rawDispatch({ type: 'REPAIR_DONE', result })
      if (cur.eventId) {
        await saveSeatingPlan(cur.eventId, result.after, 'repaired')
      }
    } catch (err) {
      reportError('Repair failed', err)
    }
  }, [hall, reportError])

  const value = useMemo(
    () => ({
      state,
      dispatch,
      liveEvents,
      solverTables,
      openPreset,
      openLiveEvent,
      saveFamily,
      hall,
      famById,
      activePlan,
      pendingLate,
      planStale,
      metrics,
      runSolver,
      runRepair,
    }),
    [
      state,
      dispatch,
      liveEvents,
      solverTables,
      openPreset,
      openLiveEvent,
      saveFamily,
      hall,
      famById,
      activePlan,
      pendingLate,
      planStale,
      metrics,
      runSolver,
      runRepair,
    ],
  )

  return <ShaadiContext.Provider value={value}>{children}</ShaadiContext.Provider>
}

export function useShaadi() {
  const ctx = useContext(ShaadiContext)
  if (!ctx) throw new Error('useShaadi must be used inside <ShaadiProvider>')
  return ctx
}
