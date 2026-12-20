/**
 * TypeScript mirror of the Python solver contract. Used as the offline mock
 * when no SOLVER_URL is configured, so demos never depend on the backend.
 */
import { SEATS_PER_TABLE, WARM_THRESHOLD, tableDistance } from '../data/hall'
import type { DiffTag, Family, HallTable, Move, Placement, RepairResult, SeatingPlan, Unplaced } from '../types'

type Occupancy = Map<number, Family[]>

interface Ctx {
  hall: HallTable[]
  famById: Map<string, Family>
  occ: Occupancy
  tableOf: Map<string, number>
}

interface Candidate {
  table: HallTable
  score: number
  reasons: string[]
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export const familiesConflict = (a: Family, b: Family) =>
  a.keepApartWith.includes(b.id) || b.keepApartWith.includes(a.id)

export const byPriority = (a: Family, b: Family) =>
  Number(b.wheelchair > 0) - Number(a.wheelchair > 0) ||
  b.elderly - a.elderly ||
  Number(b.vip) - Number(a.vip) ||
  b.size - a.size ||
  a.name.localeCompare(b.name)

export const describeNeeds = (f: Family) =>
  [
    plural(f.size, 'guest'),
    f.elderly ? `${f.elderly} elderly` : '',
    f.wheelchair ? `${f.wheelchair} wheelchair` : '',
    f.vip ? 'VIP' : '',
  ]
    .filter(Boolean)
    .join(', ')

const homeHalf = (f: Family, t: HallTable) => (f.side === 'bride' ? t.col < 5 : t.col >= 5)

const seatsUsed = (occ: Occupancy, tableId: number) =>
  (occ.get(tableId) ?? []).reduce((sum, f) => sum + f.size, 0)

function createCtx(hall: HallTable[], families: Family[], plan?: SeatingPlan): Ctx {
  const ctx: Ctx = { hall, famById: new Map(families.map((f) => [f.id, f])), occ: new Map(), tableOf: new Map() }
  if (plan) {
    for (const p of Object.values(plan.placements)) {
      const fam = ctx.famById.get(p.familyId)
      if (fam) place(ctx, fam, p.tableId)
    }
  }
  return ctx
}

function place(ctx: Ctx, fam: Family, tableId: number) {
  ctx.occ.set(tableId, [...(ctx.occ.get(tableId) ?? []), fam])
  ctx.tableOf.set(fam.id, tableId)
}

function unplace(ctx: Ctx, fam: Family) {
  const tableId = ctx.tableOf.get(fam.id)
  if (tableId === undefined) return
  ctx.occ.set(
    tableId,
    (ctx.occ.get(tableId) ?? []).filter((f) => f.id !== fam.id),
  )
  ctx.tableOf.delete(fam.id)
}

function conflictPartners(fam: Family, ctx: Ctx) {
  return [...ctx.famById.values()].filter((other) => other.id !== fam.id && familiesConflict(fam, other))
}

export function hardBlock(fam: Family, table: HallTable, occ: Occupancy): string | null {
  const free = SEATS_PER_TABLE - seatsUsed(occ, table.id)
  if (fam.size > free) return `only ${free} seats free`
  if (fam.wheelchair > 0 && !table.accessible) return 'not on the step-free aisle'
  const clash = (occ.get(table.id) ?? []).find((o) => familiesConflict(fam, o))
  if (clash) return `${clash.name} is seated here (keep-apart)`
  return null
}

function evaluate(fam: Family, table: HallTable, ctx: Ctx, origin?: HallTable): Candidate {
  let score = 0
  const reasons: string[] = []
  const occupants = (ctx.occ.get(table.id) ?? []).filter((o) => o.id !== fam.id)

  if (fam.elderly > 0) {
    score += fam.elderly * (table.warmth - 50) * 0.8
    reasons.push(
      table.warmth >= WARM_THRESHOLD
        ? `Warm Zone priority: ${fam.elderly} elderly at warmth ${table.warmth}/100, away from open doors`
        : `Warmest seat left for elders (warmth ${table.warmth}/100)`,
    )
  } else if (table.warmth >= WARM_THRESHOLD) {
    score -= (table.warmth - WARM_THRESHOLD) * 0.4
  }

  if (fam.wheelchair > 0) reasons.push(`Step-free aisle table for ${plural(fam.wheelchair, 'wheelchair user')}`)
  else if (table.accessible) score -= 10

  if (table.zones.includes('stage')) {
    if (fam.vip) {
      score += 30
      reasons.push('VIP: clear view of the mandap')
    } else if (fam.elderly === 0) {
      score -= 4
    }
  }

  if (homeHalf(fam, table)) {
    score += 8
    reasons.push(`On the ${fam.side}'s side of the hall`)
  }

  const otherSide = occupants.filter((o) => o.side !== fam.side)
  score -= otherSide.length * 10
  if (occupants.length) {
    score += 4
    reasons.push(`Shares the table with ${occupants.map((o) => o.name).join(', ')}`)
  }

  for (const partner of conflictPartners(fam, ctx)) {
    const partnerTableId = ctx.tableOf.get(partner.id)
    if (partnerTableId === undefined) continue
    const d = tableDistance(table, ctx.hall[partnerTableId - 1])
    if (d <= 1) score -= 25
    reasons.push(`Kept apart from ${partner.name}: ${plural(d, 'table')} away`)
  }

  if (origin) {
    const d = tableDistance(origin, table)
    score -= d * 6
    reasons.unshift(`Moved ${plural(d, 'table')} from Table ${origin.id}, the closest valid seat`)
  }

  return { table, score, reasons }
}

function pickBest(fam: Family, ctx: Ctx, opts: { exclude?: Set<number>; origin?: HallTable } = {}): Candidate | null {
  let best: Candidate | null = null
  for (const table of ctx.hall) {
    if (opts.exclude?.has(table.id)) continue
    if (hardBlock(fam, table, ctx.occ)) continue
    const candidate = evaluate(fam, table, ctx, opts.origin)
    if (!best || candidate.score > best.score) best = candidate
  }
  return best
}

function explainUnplaced(fam: Family): string {
  if (fam.wheelchair > 0) return `No step-free aisle table has ${fam.size} free seats`
  return `No table has ${fam.size} free seats without breaking a keep-apart rule`
}

export function solve(families: Family[], hall: HallTable[]): SeatingPlan {
  const ctx = createCtx(hall, families)
  const placements: Record<string, Placement> = {}
  const unplaced: Unplaced[] = []

  for (const fam of [...families].sort(byPriority)) {
    const best = pickBest(fam, ctx)
    if (!best) {
      unplaced.push({ familyId: fam.id, reason: explainUnplaced(fam) })
      continue
    }
    place(ctx, fam, best.table.id)
    placements[fam.id] = { familyId: fam.id, tableId: best.table.id, reasons: best.reasons }
  }
  return { placements, unplaced }
}

interface MoveOption {
  target: HallTable
  mover: Family
  dest: Candidate
  cost: number
}

function findSingleMove(fam: Family, ctx: Ctx): MoveOption | null {
  let best: MoveOption | null = null
  for (const target of ctx.hall) {
    if (fam.wheelchair > 0 && !target.accessible) continue
    const occupants = ctx.occ.get(target.id) ?? []
    const used = seatsUsed(ctx.occ, target.id)

    for (const mover of occupants) {
      if (mover.wheelchair > 0) continue
      if (used - mover.size + fam.size > SEATS_PER_TABLE) continue
      if (occupants.some((o) => o.id !== mover.id && familiesConflict(o, fam))) continue

      unplace(ctx, mover)
      const dest = pickBest(mover, ctx, { exclude: new Set([target.id]), origin: target })
      place(ctx, mover, target.id)
      if (!dest) continue

      const cost = mover.size + mover.elderly * 4 + tableDistance(target, dest.table) * 2
      if (!best || cost < best.cost) best = { target, mover, dest, cost }
    }
  }
  return best
}

export function repair(
  families: Family[],
  basePlan: SeatingPlan,
  hall: HallTable[],
  lateIds: string[],
): RepairResult {
  const ctx = createCtx(hall, families, basePlan)
  const placements: Record<string, Placement> = structuredClone(basePlan.placements)
  const unplaced = basePlan.unplaced.filter((u) => !lateIds.includes(u.familyId))
  const moves: Move[] = []
  const addedFamilyIds: string[] = []
  const touched = new Set<number>()

  const late = lateIds
    .map((id) => ctx.famById.get(id))
    .filter((f): f is Family => Boolean(f))
    .sort(byPriority)

  for (const fam of late) {
    const direct = pickBest(fam, ctx)
    if (direct) {
      place(ctx, fam, direct.table.id)
      placements[fam.id] = {
        familyId: fam.id,
        tableId: direct.table.id,
        reasons: ['Slotted into free seats: nobody else moved', ...direct.reasons],
      }
      addedFamilyIds.push(fam.id)
      touched.add(direct.table.id)
      continue
    }

    const option = findSingleMove(fam, ctx)
    if (!option) {
      unplaced.push({ familyId: fam.id, reason: `${explainUnplaced(fam)}, even after trying one shift` })
      continue
    }

    const { target, mover, dest } = option
    unplace(ctx, mover)
    place(ctx, mover, dest.table.id)
    placements[mover.id] = { familyId: mover.id, tableId: dest.table.id, reasons: dest.reasons }
    moves.push({
      familyId: mover.id,
      fromTable: target.id,
      toTable: dest.table.id,
      reason: `Shifted so ${fam.name} (${describeNeeds(fam)}) could sit at Table ${target.id}. ${mover.name} stays together on a valid table.`,
    })

    const evaluation = evaluate(fam, target, ctx)
    place(ctx, fam, target.id)
    placements[fam.id] = {
      familyId: fam.id,
      tableId: target.id,
      reasons: [`Needed one shift: ${mover.name} moved to Table ${dest.table.id}`, ...evaluation.reasons],
    }
    addedFamilyIds.push(fam.id)
    touched.add(target.id)
    touched.add(dest.table.id)
  }

  return {
    before: basePlan,
    after: { placements, unplaced },
    moves,
    addedFamilyIds,
    touchedTables: [...touched].sort((a, b) => a - b),
  }
}

export function diffTags(result?: Partial<RepairResult> | null): Record<number, DiffTag[]> {
  const tags: Record<number, DiffTag[]> = {}
  if (!result) return tags

  const add = (tableId: number, tag: DiffTag) => {
    tags[tableId] = [...new Set([...(tags[tableId] ?? []), tag])]
  }

  const addedIds = Array.isArray(result.addedFamilyIds) ? result.addedFamilyIds : []
  const placements = result.after?.placements ?? {}
  for (const id of addedIds) {
    const p = placements[id]
    if (p) add(p.tableId, 'added')
  }

  const moves = Array.isArray(result.moves) ? result.moves : []
  for (const m of moves) {
    if (m.fromTable != null) add(m.fromTable, 'moved-out')
    if (m.toTable != null) add(m.toTable, 'moved-in')
  }

  return tags
}
