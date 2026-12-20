import { SEATS_PER_TABLE, TOTAL_SEATS, WARM_THRESHOLD, tableDistance } from '../data/hall'
import type { Family, HallTable, KeepApartPair, PlanMetrics, SeatingPlan } from '../types'

export function keepApartPairs(families: Family[], plan: SeatingPlan | null, hall: HallTable[]): KeepApartPair[] {
  const byId = new Map(families.map((f) => [f.id, f]))
  const seen = new Set<string>()
  const pairs: KeepApartPair[] = []

  for (const a of families) {
    for (const bId of a.keepApartWith) {
      const b = byId.get(bId)
      if (!b) continue
      const key = [a.id, b.id].sort().join('|')
      if (seen.has(key)) continue
      seen.add(key)
      const tableA = plan?.placements[a.id]?.tableId ?? null
      const tableB = plan?.placements[b.id]?.tableId ?? null
      const distance = tableA && tableB ? tableDistance(hall[tableA - 1], hall[tableB - 1]) : null
      pairs.push({ a, b, tableA, tableB, distance })
    }
  }
  return pairs
}

export function computeMetrics(plan: SeatingPlan | null, families: Family[], hall: HallTable[]): PlanMetrics {
  const totalGuests = families.reduce((s, f) => s + f.size, 0)
  const pairs = keepApartPairs(families, plan, hall)
  const base: PlanMetrics = {
    totalGuests,
    seatedGuests: 0,
    tablesUsed: 0,
    freeSeats: TOTAL_SEATS,
    elderlyTotal: families.reduce((s, f) => s + f.elderly, 0),
    elderlyInWarm: 0,
    avgElderlyWarmth: 0,
    wheelchairTotal: families.reduce((s, f) => s + f.wheelchair, 0),
    wheelchairOnAisle: 0,
    keepApartPairs: pairs,
    nearMisses: 0,
    sideHomeRate: 0,
    brideGuests: families.filter((f) => f.side === 'bride').reduce((s, f) => s + f.size, 0),
    groomGuests: families.filter((f) => f.side === 'groom').reduce((s, f) => s + f.size, 0),
    unplacedFamilies: plan?.unplaced.length ?? 0,
  }
  if (!plan) return base

  const byId = new Map(families.map((f) => [f.id, f]))
  const tables = new Set<number>()
  let seated = 0
  let seatedElderly = 0
  let warmthSum = 0
  let homeCount = 0
  let familyCount = 0

  for (const p of Object.values(plan.placements)) {
    const fam = byId.get(p.familyId)
    if (!fam) continue
    const table = hall[p.tableId - 1]
    tables.add(p.tableId)
    seated += fam.size
    familyCount++
    if (fam.side === 'bride' ? table.col < 5 : table.col >= 5) homeCount++
    if (fam.elderly) {
      seatedElderly += fam.elderly
      warmthSum += fam.elderly * table.warmth
      if (table.warmth >= WARM_THRESHOLD) base.elderlyInWarm += fam.elderly
    }
    if (fam.wheelchair && table.accessible) base.wheelchairOnAisle += fam.wheelchair
  }

  return {
    ...base,
    seatedGuests: seated,
    tablesUsed: tables.size,
    freeSeats: hall.length * SEATS_PER_TABLE - seated,
    avgElderlyWarmth: seatedElderly ? Math.round(warmthSum / seatedElderly) : 0,
    nearMisses: pairs.filter((p) => p.distance !== null && p.distance <= 1).length,
    sideHomeRate: familyCount ? Math.round((homeCount / familyCount) * 100) : 0,
  }
}
