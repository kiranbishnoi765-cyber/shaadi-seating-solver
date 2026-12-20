export type Side = 'bride' | 'groom'
export type ZoneId = 'warm' | 'stage' | 'entrance' | 'courtyard' | 'accessible'
export type FunctionName = 'Reception' | 'Sangeet' | 'Mehendi' | 'Phera Dinner'
export type Screen = 'entry' | 'registration' | 'floor' | 'drilldown'

export interface Family {
  id: string
  name: string
  side: Side
  size: number
  elderly: number
  wheelchair: number
  vip: boolean
  keepApartWith: string[]
  isLate: boolean
  note: string
}

export interface EventDetails {
  plannerName: string
  coupleNames: string
  functionName: FunctionName
  date: string
  venue: string
}

export interface HallConditions {
  courtyardDoorsOpen: boolean
  entranceCurtain: boolean
  extraHeater: boolean
}

export interface WarmthFactor {
  label: string
  delta: number
}

export interface HallTable {
  id: number
  row: number
  col: number
  warmth: number
  factors: WarmthFactor[]
  zones: ZoneId[]
  accessible: boolean
  hasHeater: boolean
}

export interface Placement {
  familyId: string
  tableId: number
  reasons: string[]
}

export interface Unplaced {
  familyId: string
  reason: string
}

export interface SeatingPlan {
  placements: Record<string, Placement>
  unplaced: Unplaced[]
}

export interface Move {
  familyId: string
  fromTable: number
  toTable: number
  reason: string
}

export interface RepairResult {
  before: SeatingPlan
  after: SeatingPlan
  moves: Move[]
  addedFamilyIds: string[]
  touchedTables: number[]
}

export type DiffTag = 'added' | 'moved-in' | 'moved-out'

export type DrillFocus = { kind: 'table'; tableId: number } | { kind: 'zone'; zone: ZoneId }

export interface KeepApartPair {
  a: Family
  b: Family
  tableA: number | null
  tableB: number | null
  distance: number | null
}

export interface PlanMetrics {
  totalGuests: number
  seatedGuests: number
  tablesUsed: number
  freeSeats: number
  elderlyTotal: number
  elderlyInWarm: number
  avgElderlyWarmth: number
  wheelchairTotal: number
  wheelchairOnAisle: number
  keepApartPairs: KeepApartPair[]
  nearMisses: number
  sideHomeRate: number
  brideGuests: number
  groomGuests: number
  unplacedFamilies: number
}
