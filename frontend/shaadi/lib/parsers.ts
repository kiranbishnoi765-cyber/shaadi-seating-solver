import type { Family, Side } from '../types'
import { type FamilyDraft, emptyDraft, newFamilyId, validateFamily } from './validation'

const findByName = (families: Family[], query: string) => {
  const q = query.trim().toLowerCase()
  return families.find((f) => f.name.toLowerCase() === q) ?? families.find((f) => f.name.toLowerCase().includes(q))
}

const countOf = (text: string, words: string) => {
  const numbered = text.match(new RegExp(`(\\d+)\\s*(?:${words})`, 'i'))
  if (numbered) return Number(numbered[1])
  return new RegExp(`\\b(?:${words})\\b`, 'i').test(text) ? 1 : 0
}

export interface QuickParse {
  draft: FamilyDraft | null
  error: string | null
  unresolvedKeepApart: string | null
}

/** Parses shorthand like "+4 Gupta Family, 1 elderly, groom side, keep apart from Sharma". */
export function parseLateRsvp(input: string, families: Family[]): QuickParse {
  const match = input.match(/^\s*\+?\s*(\d+)\s+([^,]+)/)
  if (!match) return { draft: null, error: 'Start with the head-count, e.g. "+4 Gupta Family, 1 elderly"', unresolvedKeepApart: null }

  const rest = input.slice(match[0].length)
  const sideMatch = rest.match(/\b(bride|groom|ladkiwale|ladkewale)\b/i)
  const side: Side = sideMatch && /groom|ladkewale/i.test(sideMatch[1]) ? 'groom' : 'bride'
  const apartMatch = rest.match(/keep\s+apart\s+from\s+([^,]+)/i)
  const partner = apartMatch ? findByName(families, apartMatch[1]) : undefined

  return {
    draft: {
      ...emptyDraft(true),
      name: match[2].trim(),
      size: Number(match[1]),
      side,
      elderly: countOf(rest, 'elderly|senior|buzurg|nani|nana|dadi|dada'),
      wheelchair: countOf(rest, 'wheelchairs?'),
      vip: /\bvip\b/i.test(rest),
      keepApartWith: partner ? [partner.id] : [],
    },
    error: null,
    unresolvedKeepApart: apartMatch && !partner ? apartMatch[1].trim() : null,
  }
}

export const CSV_HEADER = 'name,side,size,elderly,wheelchair,vip,keep_apart,late'

export const SAMPLE_CSV = `${CSV_HEADER}
Bhalla Parivar,groom,8,2,0,yes,,no
Anand Cousins,bride,6,0,0,no,,no
Rekha Bua (Bhalla),groom,3,1,0,no,Sunita Mami (Anand),no
Sunita Mami (Anand),bride,4,1,0,no,,no
Saini Family (Dubai),groom,5,1,1,no,,yes`

export interface CsvResult {
  families: Family[]
  errors: string[]
}

export function parseCsv(text: string, existing: Family[]): CsvResult {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const errors: string[] = []
  const rows = lines[0]?.toLowerCase().startsWith('name,') ? lines.slice(1) : lines
  const imported: Family[] = []
  const pendingApart: { family: Family; names: string[] }[] = []
  const yes = (v = '') => /^(y|yes|true|1)$/i.test(v.trim())

  rows.forEach((line, index) => {
    const [name = '', side = '', size = '', elderly = '0', wheelchair = '0', vip = '', apart = '', late = ''] = line
      .split(',')
      .map((c) => c.trim())
    const draft: FamilyDraft = {
      ...emptyDraft(yes(late)),
      id: newFamilyId(yes(late) ? 'late' : 'csv'),
      name,
      side: /groom/i.test(side) ? 'groom' : 'bride',
      size: Number(size),
      elderly: Number(elderly || 0),
      wheelchair: Number(wheelchair || 0),
      vip: yes(vip),
    }
    const fieldErrors = validateFamily(draft, [...existing, ...imported])
    const messages = Object.values(fieldErrors)
    if (messages.length) {
      errors.push(`Row ${index + 1} (${name || 'unnamed'}): ${messages.join('; ')}`)
      return
    }
    const family = draft as Family
    imported.push(family)
    if (apart) pendingApart.push({ family, names: apart.split('|') })
  })

  const pool = [...existing, ...imported]
  for (const { family, names } of pendingApart) {
    for (const n of names) {
      const partner = findByName(pool, n)
      if (partner && partner.id !== family.id) family.keepApartWith.push(partner.id)
      else errors.push(`${family.name}: keep-apart "${n}" not found, skipped`)
    }
  }
  return { families: imported, errors }
}
