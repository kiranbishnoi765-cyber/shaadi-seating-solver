import type { HallConditions, HallTable, WarmthFactor, ZoneId } from '../types'

export const ROWS = 5
export const COLS = 10
export const SEATS_PER_TABLE = 8
export const TABLE_COUNT = ROWS * COLS
export const TOTAL_SEATS = TABLE_COUNT * SEATS_PER_TABLE
export const WARM_THRESHOLD = 70
export const ACCESSIBLE_COLS = [4, 5]
export const ACCESSIBLE_SEATS = ACCESSIBLE_COLS.length * ROWS * SEATS_PER_TABLE

const BASE_HEATERS = [
  { row: 1, col: 5 },
  { row: 1, col: 8 },
  { row: 3, col: 5 },
  { row: 3, col: 8 },
]
const EXTRA_HEATER = { row: 2, col: 2 }

export const ZONE_LABELS: Record<ZoneId, string> = {
  warm: 'Warm Zone',
  stage: 'Stage View',
  entrance: 'Near Entrance',
  courtyard: 'Courtyard Side',
  accessible: 'Step-free Aisle',
}

export const ZONE_HINTS: Record<ZoneId, string> = {
  warm: `Warmth ${WARM_THRESHOLD}+ near the angithi heaters — reserved first for elders`,
  stage: 'Rows 1–2 facing the mandap — VIPs and close family',
  entrance: 'Next to the main doors — draughty when guests arrive',
  courtyard: 'West wall beside the open courtyard doors',
  accessible: 'Central aisle with ramp access — wheelchair users only here',
}

export const DEFAULT_CONDITIONS: HallConditions = {
  courtyardDoorsOpen: true,
  entranceCurtain: false,
  extraHeater: false,
}

function buildTable(row: number, col: number, conditions: HallConditions): HallTable {
  const heaters = conditions.extraHeater ? [...BASE_HEATERS, EXTRA_HEATER] : BASE_HEATERS
  const distance = Math.min(...heaters.map((h) => Math.hypot(h.row - row, h.col - col)))
  const heaterDelta = distance < 0.5 ? 4 : -Math.round(distance * 14)
  const factors: WarmthFactor[] = [
    {
      label: distance < 0.5 ? 'Angithi heater beside this table' : `${distance.toFixed(1)} tables from nearest angithi`,
      delta: heaterDelta,
    },
  ]

  if (col <= 1) {
    factors.push(
      conditions.courtyardDoorsOpen
        ? { label: 'Open courtyard doors on the west wall', delta: -28 }
        : { label: 'Courtyard doors closed (residual chill)', delta: -8 },
    )
  }
  if (row === 4 && col >= 7) {
    factors.push(
      conditions.entranceCurtain
        ? { label: 'Main entrance with heavy curtain', delta: -8 }
        : { label: 'Main entrance — doors open as guests arrive', delta: -22 },
    )
  }
  if (row === 0) factors.push({ label: 'Stage lighting spill', delta: 4 })

  const raw = 92 + factors.reduce((sum, f) => sum + f.delta, 0)
  const warmth = Math.max(15, Math.min(98, raw))
  const accessible = ACCESSIBLE_COLS.includes(col)

  const zones: ZoneId[] = []
  if (warmth >= WARM_THRESHOLD) zones.push('warm')
  if (row <= 1) zones.push('stage')
  if (row === 4 && col >= 7) zones.push('entrance')
  if (col <= 1) zones.push('courtyard')
  if (accessible) zones.push('accessible')

  return {
    id: row * COLS + col + 1,
    row,
    col,
    warmth,
    factors,
    zones,
    accessible,
    hasHeater: heaters.some((h) => h.row === row && h.col === col),
  }
}

export function buildHall(conditions: HallConditions): HallTable[] {
  const tables: HallTable[] = []
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) tables.push(buildTable(row, col, conditions))
  }
  return tables
}

export const tableDistance = (a: HallTable, b: HallTable) => Math.max(Math.abs(a.row - b.row), Math.abs(a.col - b.col))

export const neighborsOf = (hall: HallTable[], table: HallTable) =>
  hall.filter((t) => t.id !== table.id && tableDistance(t, table) === 1)
