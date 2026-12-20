import { repair, solve } from '../lib/solver'
import type { Family, HallTable, RepairResult, SeatingPlan } from '../types'

/**
 * Point this at your Python solver to use it instead of the in-browser mock.
 * In Vite: `export const SOLVER_URL = import.meta.env.VITE_SOLVER_URL ?? null`
 */
export const SOLVER_URL: string | null = null

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${SOLVER_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`Solver responded ${res.status}: ${await res.text()}`)
  return res.json() as Promise<T>
}

export async function solveSeating(families: Family[], hall: HallTable[]): Promise<SeatingPlan> {
  if (SOLVER_URL) return post<SeatingPlan>('/solve', { families, hall })
  return solve(families, hall)
}

export async function repairSeating(
  families: Family[],
  plan: SeatingPlan,
  hall: HallTable[],
  lateIds: string[],
): Promise<RepairResult> {
  if (SOLVER_URL) return post<RepairResult>('/repair', { families, plan, hall, lateIds })
  return repair(families, plan, hall, lateIds)
}
