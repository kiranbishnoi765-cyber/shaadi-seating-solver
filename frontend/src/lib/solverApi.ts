import type { Family, SeatingPlan } from '@/shaadi/types'

const RAW_SOLVER_URL =
  process.env.NEXT_PUBLIC_SOLVER_URL || 'http://127.0.0.1:8000'
const SOLVER_URL = RAW_SOLVER_URL.replace(/\/+$/, '')

export interface SolverTable {
  table_id: number
  zone: 'WARM' | 'STAGE' | 'ENTRANCE'
  capacity: number
  wheelchair_accessible: boolean
  occupied_seats: number
  assigned_groups: Array<{
    group_id: string
    name: string
    size: number
    elderly_count: number
    wheelchair_count: number
    keep_apart_from?: string[]
  }>
}

export interface SolveResponse {
  tables: SolverTable[]
  metrics: Record<string, unknown>
  conflicts: Array<Record<string, unknown>>
  unseated_count: number
}

export interface RepairMovedGroup {
  group_id?: string
  group_name: string
  from_table: number
  to_table: number
  reason?: string
}

export interface RepairDiffPayload {
  tables_changed?: number
  tables_untouched?: number
  moved_groups?: RepairMovedGroup[]
  added_family_ids?: string[]
  before_tables?: SolverTable[]
  after_tables?: SolverTable[]
  new_family?: Record<string, unknown>
}

export interface RepairResponse {
  tables: SolverTable[]
  metrics: Record<string, unknown>
  conflicts: Array<Record<string, unknown>>
  diff: RepairDiffPayload
}

export function tablesToSeatingPlan(
  tables: SolverTable[],
  families: Family[],
): SeatingPlan {
  const familyById = new Map(families.map((f) => [String(f.id), f]))
  const placements = {} as SeatingPlan['placements']
  const placedIds = new Set<string>()

  for (const t of tables ?? []) {
    const tableId = String(t.table_id)
    const groups = t.assigned_groups ?? []

    for (const g of groups) {
      const familyId = String(g.group_id)
      placedIds.add(familyId)
      const fam = familyById.get(familyId)

      // Agar placements key familyId hai:
      ;(placements as Record<string, unknown>)[familyId] = {
        familyId,
        tableId,
        size: Number(g.size ?? fam?.size ?? 1),
      }
    }
  }

  const unplaced = families
    .filter((f) => !placedIds.has(String(f.id)))
    .map((f) => ({
      familyId: String(f.id),
      reason: 'unseated_by_solver',
    })) as SeatingPlan['unplaced']

  return { placements, unplaced }
}



async function postSolver<T>(
  path: '/solve' | '/repair-rsvp',
  payload: unknown,
  timeoutMs = 20000,
): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(`${SOLVER_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })

    if (!res.ok) {
      const text = await res.text()
      throw new Error(`Solver ${path} failed (${res.status}): ${text}`)
    }

    return (await res.json()) as T
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(`Solver ${path} timed out after ${timeoutMs / 1000}s (${SOLVER_URL})`)
    }
    if (err instanceof TypeError) {
      throw new Error(
        `Cannot reach solver at ${SOLVER_URL}${path}. Check that FastAPI is running and CORS allows http://localhost:3000.`,
      )
    }
    throw err
  } finally {
    clearTimeout(timer)
  }
}

export async function runSolverPlan(
  eventId: string,
  families: Family[],
): Promise<{ plan: SeatingPlan; raw: SolveResponse }> {
  const payload = {
    event_id: eventId,
    groups: families.map((f) => ({
      group_id: f.id,
      name: f.name,
      size: f.size,
      elderly_count: f.elderly,
      wheelchair_count: f.wheelchair,
      keep_apart_from: f.keepApartWith ?? [],
    })),
  }

  const raw = await postSolver<SolveResponse>('/solve', payload)
  const plan = tablesToSeatingPlan(raw.tables ?? [], families)
  return { plan, raw }
}

export async function runRepairPlan(
  eventId: string,
  currentTables: SolverTable[],
  newGroup: Family,
): Promise<RepairResponse> {
  const payload = {
    event_id: eventId,
    current_tables: currentTables,
    new_group: {
      group_id: newGroup.id,
      name: newGroup.name,
      size: newGroup.size,
      elderly_count: newGroup.elderly,
      wheelchair_count: newGroup.wheelchair,
      keep_apart_from: newGroup.keepApartWith ?? [],
    },
  }

  return postSolver<RepairResponse>('/repair-rsvp', payload)
}
