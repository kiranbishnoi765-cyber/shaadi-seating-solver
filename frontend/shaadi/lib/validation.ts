import { ACCESSIBLE_SEATS, SEATS_PER_TABLE, TOTAL_SEATS } from '../data/hall'
import type { Family } from '../types'

export type FamilyDraft = Omit<Family, 'id'> & { id?: string }
export type FamilyField = 'name' | 'size' | 'elderly' | 'wheelchair' | 'keepApartWith'
export type FieldErrors = Partial<Record<FamilyField, string>>

const isWhole = (n: number) => Number.isInteger(n) && n >= 0

export function validateFamily(draft: FamilyDraft, families: Family[]): FieldErrors {
  const errors: FieldErrors = {}
  const others = families.filter((f) => f.id !== draft.id)
  const name = draft.name.trim()

  if (name.length < 2) errors.name = 'Enter a family or group name (at least 2 characters)'
  else if (name.length > 60) errors.name = 'Keep the name under 60 characters'
  else if (others.some((f) => f.name.trim().toLowerCase() === name.toLowerCase()))
    errors.name = 'A family with this name already exists — add a suffix like "(Nani side)"'

  if (!isWhole(draft.size) || draft.size < 1) errors.size = 'Enter a whole number of guests'
  else if (draft.size > SEATS_PER_TABLE)
    errors.size = `One table seats ${SEATS_PER_TABLE}. Split larger groups into sub-families so they can sit at neighbouring tables`
  else {
    const seatsLeft = TOTAL_SEATS - others.reduce((s, f) => s + f.size, 0)
    if (draft.size > seatsLeft) errors.size = `The hall is full: only ${seatsLeft} of ${TOTAL_SEATS} seats left`
  }

  if (!isWhole(draft.elderly)) errors.elderly = 'Enter 0 or a whole number'
  else if (draft.elderly > draft.size) errors.elderly = 'Cannot exceed the group size'

  if (!isWhole(draft.wheelchair)) errors.wheelchair = 'Enter 0 or a whole number'
  else if (draft.wheelchair > draft.size) errors.wheelchair = 'Cannot exceed the group size'
  else if (draft.wheelchair > 0) {
    const aisleDemand = others.filter((f) => f.wheelchair > 0).reduce((s, f) => s + f.size, 0) + draft.size
    if (aisleDemand > ACCESSIBLE_SEATS)
      errors.wheelchair = `Step-free aisle tables seat ${ACCESSIBLE_SEATS}; wheelchair groups would need ${aisleDemand}`
  }

  if (draft.id && draft.keepApartWith.includes(draft.id)) errors.keepApartWith = 'A family cannot be kept apart from itself'

  return errors
}

export const newFamilyId = (prefix = 'fam') => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export const emptyDraft = (isLate = false): FamilyDraft => ({
  name: '',
  side: 'bride',
  size: 4,
  elderly: 0,
  wheelchair: 0,
  vip: false,
  keepApartWith: [],
  isLate,
  note: '',
})
