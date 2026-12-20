import { Accessibility, DoorOpen, Flame, Snowflake } from 'lucide-react'
import { cx } from '../../components/ui'
import { SEATS_PER_TABLE } from '../../data/hall'
import type { DiffTag, Family, HallTable, SeatingPlan, ZoneId } from '../../types'

interface HallGridProps {
  hall: HallTable[]
  plan: SeatingPlan | null
  famById: Map<string, Family>
  zoneFilter: ZoneId | null
  heatmap: boolean
  diff: Record<number, DiffTag[]> | null
  onSelect: (tableId: number) => void
}

const DIFF_LABEL: Record<DiffTag, string> = {
  added: 'Late family added',
  'moved-in': 'Family moved in',
  'moved-out': 'Family moved out',
}

export function HallGrid({ hall, plan, famById, zoneFilter, heatmap, diff, onSelect }: HallGridProps) {
  const occupants = new Map<number, Array<{ name: string; size: number; elderly: number }>>()
  const fallbackSeatsByTable = new Map<number, number>()

  for (const p of Object.values(plan?.placements ?? {})) {
    const tableId = Number(p.tableId)
    if (!Number.isFinite(tableId)) continue

    const fam = famById.get(String(p.familyId))
    if (fam) {
      occupants.set(tableId, [
        ...(occupants.get(tableId) ?? []),
        { name: fam.name, size: fam.size, elderly: fam.elderly },
      ])
    } else {
      const size = Number((p as { size?: number; seats?: number }).size ?? (p as { seats?: number }).seats ?? 1)
      fallbackSeatsByTable.set(tableId, (fallbackSeatsByTable.get(tableId) ?? 0) + Math.max(1, size))
    }
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card p-4">
      <div className="flex min-w-[640px] flex-col gap-3">
        <div className="rounded-md bg-primary py-2 text-center font-serif text-sm font-semibold tracking-widest text-primary-foreground">
          MANDAP · STAGE
        </div>

        <div className="flex gap-2">
          <div className="flex w-6 flex-col items-center justify-center gap-2 rounded-md bg-muted text-muted-foreground" aria-hidden>
            <Snowflake className="size-3.5" />
            <span className="text-[10px] font-semibold tracking-widest [writing-mode:vertical-rl]">COURTYARD DOORS</span>
          </div>

          <div className="grid flex-1 grid-cols-10 gap-1.5">
            {hall.map((table) => {
              const fams = occupants.get(table.id) ?? []
              const usedFromFams = fams.reduce((s, f) => s + f.size, 0)
              const used = usedFromFams > 0 ? usedFromFams : (fallbackSeatsByTable.get(table.id) ?? 0)
              const dimmed = zoneFilter !== null && !table.zones.includes(zoneFilter)
              const tags = diff?.[table.id] ?? []
              const hasElderly = fams.some((f) => f.elderly > 0)
              const heatStyle = heatmap
                ? { backgroundColor: `color-mix(in oklab, var(--accent) ${Math.round(table.warmth * 0.7)}%, var(--card))` }
                : undefined
              const label = [
                `Table ${table.id}`,
                `${used} of ${SEATS_PER_TABLE} seats`,
                `warmth ${table.warmth}`,
                fams.map((f) => f.name).join(', '),
                ...tags.map((t) => DIFF_LABEL[t]),
              ]
                .filter(Boolean)
                .join('. ')

              return (
                <button
                  key={table.id}
                  type="button"
                  onClick={() => onSelect(table.id)}
                  aria-label={label}
                  title={label}
                  style={heatStyle}
                  className={cx(
                    'relative flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border text-foreground transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                    !heatmap && (used ? 'bg-background' : 'bg-card'),
                    tags.includes('added')
                      ? 'border-2 border-accent'
                      : tags.length
                        ? 'border-2 border-dashed border-primary'
                        : 'border-border',
                    dimmed ? 'opacity-25' : 'hover:-translate-y-0.5 hover:shadow-md',
                  )}
                >
                  <span className="font-serif text-sm font-semibold leading-none">{table.id}</span>
                  <span className="grid grid-cols-4 gap-0.5" aria-hidden>
                    {Array.from({ length: SEATS_PER_TABLE }, (_, i) => (
                      <span
                        key={i}
                        className={cx(
                          'size-1.5 rounded-full',
                          i < used ? 'bg-red-800 dark:bg-red-500' : 'bg-border',
                        )}
                      />
                    ))}
                  </span>
                  <span className="absolute left-1 top-1 flex gap-0.5 text-primary" aria-hidden>
                    {table.hasHeater && <Flame className="size-3 text-accent" />}
                    {table.accessible && <Accessibility className="size-3" />}
                  </span>
                  {hasElderly && heatmap && <span className="absolute bottom-1 right-1 size-1.5 rounded-full bg-foreground" aria-hidden />}
                  {tags.length > 0 && (
                    <span
                      className="absolute -right-1 -top-1 rounded-full bg-accent px-1 text-[9px] font-bold text-accent-foreground"
                      aria-hidden
                    >
                      {tags.includes('added') ? 'NEW' : 'MOVE'}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1">
              <Flame className="size-3 text-accent" aria-hidden /> Angithi
            </span>
            <span className="flex items-center gap-1">
              <Accessibility className="size-3 text-primary" aria-hidden /> Step-free aisle
            </span>
            {heatmap && (
              <span className="flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-foreground" aria-hidden /> Elders seated
              </span>
            )}
          </div>
          <span className="flex items-center gap-1 rounded-md bg-muted px-2 py-1 font-semibold">
            <DoorOpen className="size-3.5" aria-hidden /> MAIN ENTRANCE
          </span>
        </div>
      </div>
    </div>
  )
}
