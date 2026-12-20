import { ArrowLeft, ArrowRight, Shuffle } from 'lucide-react'
import { Btn, Chip, FamilyBadges, Panel, cx } from '../components/ui'
import { SEATS_PER_TABLE, TABLE_COUNT, ZONE_HINTS, ZONE_LABELS, neighborsOf } from '../data/hall'
import { familiesConflict } from '../lib/solver'
import { useShaadi } from '../state/ShaadiContext'
import type { Family, HallTable, SeatingPlan, ZoneId } from '../types'

const familiesAt = (plan: SeatingPlan | null, famById: Map<string, Family>, tableId: number) =>
  Object.values(plan?.placements ?? {})
    .filter((p) => p.tableId === tableId)
    .map((p) => ({ placement: p, family: famById.get(p.familyId) }))
    .filter((x): x is { placement: typeof x.placement; family: Family } => Boolean(x.family))

function SeatRing({ families }: { families: Family[] }) {
  const seats = families.flatMap((f, fi) => Array.from({ length: f.size }, (_, i) => ({ f, fi, elder: i < f.elderly, wheel: i < f.wheelchair })))
  return (
    <div className="relative mx-auto aspect-square w-56" role="img" aria-label={`${seats.length} of ${SEATS_PER_TABLE} seats filled`}>
      <div className="absolute inset-12 flex items-center justify-center rounded-full border-2 border-accent bg-background font-serif text-3xl font-semibold">
        {seats.length}/{SEATS_PER_TABLE}
      </div>
      {Array.from({ length: SEATS_PER_TABLE }, (_, i) => {
        const angle = (i / SEATS_PER_TABLE) * Math.PI * 2 - Math.PI / 2
        const seat = seats[i]
        return (
          <span
            key={i}
            className={cx(
              'absolute flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-xs font-bold',
              !seat && 'border-dashed border-border bg-card text-muted-foreground',
              seat && (seat.fi % 2 === 0 ? 'border-primary bg-primary text-primary-foreground' : 'border-accent bg-accent text-accent-foreground'),
            )}
            style={{ left: `${50 + Math.cos(angle) * 42}%`, top: `${50 + Math.sin(angle) * 42}%` }}
            title={seat ? `${seat.f.name}${seat.wheel ? ' · wheelchair' : seat.elder ? ' · elderly' : ''}` : 'Empty seat'}
          >
            {seat ? (seat.wheel ? 'WC' : seat.elder ? 'E' : seat.f.name.charAt(0)) : ''}
          </span>
        )
      })}
    </div>
  )
}

function TableDetail({ table }: { table: HallTable }) {
  const { state, dispatch, hall, famById, activePlan } = useShaadi()
  const seated = familiesAt(activePlan, famById, table.id)
  const move = state.repair?.moves.find((m) => m.toTable === table.id || m.fromTable === table.id)
  const go = (id: number) => dispatch({ type: 'FOCUS', focus: { kind: 'table', tableId: id } })
  const neighbours = neighborsOf(hall, table)

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="font-serif text-4xl font-semibold">Table {table.id}</h1>
          <div className="flex flex-wrap gap-1.5">
            {table.zones.map((z) => (
              <Chip key={z} tone={z === 'warm' ? 'gold' : 'muted'}>
                {ZONE_LABELS[z]}
              </Chip>
            ))}
            <Chip tone="outline">
              Row {table.row + 1}, {table.col < 5 ? "bride's half" : "groom's half"}
            </Chip>
          </div>
        </div>
        <div className="flex gap-2">
          <Btn variant="secondary" disabled={table.id === 1} onClick={() => go(table.id - 1)} aria-label="Previous table">
            <ArrowLeft className="size-4" aria-hidden />
          </Btn>
          <Btn variant="secondary" disabled={table.id === TABLE_COUNT} onClick={() => go(table.id + 1)} aria-label="Next table">
            <ArrowRight className="size-4" aria-hidden />
          </Btn>
        </div>
      </div>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="flex w-full flex-col gap-5 lg:w-80">
          <Panel>
            <SeatRing families={seated.map((s) => s.family)} />
          </Panel>
          <Panel title={`Warmth ${table.warmth}/100`}>
            <ul className="flex flex-col gap-2 text-sm">
              <li className="flex justify-between text-muted-foreground">
                <span>Base hall temperature</span>
                <span className="tabular-nums">92</span>
              </li>
              {table.factors.map((f) => (
                <li key={f.label} className="flex justify-between gap-3">
                  <span>{f.label}</span>
                  <span className={cx('font-semibold tabular-nums', f.delta < 0 ? 'text-primary' : 'text-accent')}>
                    {f.delta > 0 ? `+${f.delta}` : f.delta}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-5">
          {move && (
            <div className="flex gap-3 rounded-xl border-2 border-dashed border-primary bg-card p-4 text-sm">
              <Shuffle className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <p className="leading-relaxed">
                <span className="font-semibold">
                  Moved for late RSVP: {famById.get(move.familyId)?.name} (Table {move.fromTable} → Table {move.toTable}).
                </span>{' '}
                {move.reason}
              </p>
            </div>
          )}

          <Panel title={seated.length ? `Seated here (${seated.length} ${seated.length === 1 ? 'family' : 'families'})` : 'Empty table'}>
            {seated.length === 0 && <p className="text-sm text-muted-foreground">No families seated here yet. All 8 seats are open for late RSVPs.</p>}
            <ul className="flex flex-col gap-4">
              {seated.map(({ family, placement }) => {
                const conflictNames = state.families.filter((o) => o.id !== family.id && familiesConflict(family, o)).map((o) => o.name)
                return (
                  <li key={family.id} className="flex flex-col gap-2 border-b border-border pb-4 last:border-0 last:pb-0">
                    <span className="font-serif text-lg font-semibold">
                      {family.name} <span className="font-sans text-sm font-normal text-muted-foreground">· {family.size} guests</span>
                    </span>
                    <FamilyBadges family={family} conflictNames={conflictNames} />
                    <ul className="flex flex-col gap-1 text-sm leading-relaxed">
                      {placement.reasons.map((r) => (
                        <li key={r} className="flex gap-2">
                          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                          {r}
                        </li>
                      ))}
                    </ul>
                  </li>
                )
              })}
            </ul>
          </Panel>

          <Panel title="Neighbouring tables">
            <div className="flex flex-wrap gap-2">
              {neighbours.map((n) => {
                const names = familiesAt(activePlan, famById, n.id).map((s) => s.family.name)
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => go(n.id)}
                    className="flex flex-col rounded-md border border-border px-3 py-2 text-left text-xs hover:bg-muted"
                  >
                    <span className="font-semibold">Table {n.id}</span>
                    <span className="max-w-40 truncate text-muted-foreground">{names.join(', ') || 'Empty'}</span>
                  </button>
                )
              })}
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}

function ZoneDetail({ zone }: { zone: ZoneId }) {
  const { dispatch, hall, famById, activePlan } = useShaadi()
  const tables = hall.filter((t) => t.zones.includes(zone))
  const rows = tables.map((t) => ({ t, seated: familiesAt(activePlan, famById, t.id) }))
  const guests = rows.reduce((s, r) => s + r.seated.reduce((a, x) => a + x.family.size, 0), 0)
  const elders = rows.reduce((s, r) => s + r.seated.reduce((a, x) => a + x.family.elderly, 0), 0)
  const avgWarmth = tables.length ? Math.round(tables.reduce((s, t) => s + t.warmth, 0) / tables.length) : 0

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="font-serif text-4xl font-semibold">{ZONE_LABELS[zone]}</h1>
        <p className="text-muted-foreground">{ZONE_HINTS[zone]}</p>
        <p className="text-sm font-medium">
          {tables.length} tables · {guests}/{tables.length * SEATS_PER_TABLE} seats · {elders} elders · avg warmth {avgWarmth}
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(({ t, seated }) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => dispatch({ type: 'FOCUS', focus: { kind: 'table', tableId: t.id } })}
              className="flex w-full flex-col gap-2 rounded-xl border border-border bg-card p-4 text-left hover:border-primary"
            >
              <span className="flex justify-between">
                <span className="font-serif text-lg font-semibold">Table {t.id}</span>
                <span className="text-sm tabular-nums text-muted-foreground">warmth {t.warmth}</span>
              </span>
              {seated.length ? (
                seated.map(({ family }) => (
                  <span key={family.id} className="text-sm">
                    {family.name} <span className="text-muted-foreground">· {family.size}</span>
                  </span>
                ))
              ) : (
                <span className="text-sm text-muted-foreground">Open (0/8 seated)</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

export function DrillDownScreen() {
  const { state, dispatch, hall } = useShaadi()
  const focus = state.focus

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6">
      <button
        type="button"
        onClick={() => dispatch({ type: 'NAVIGATE', screen: 'floor' })}
        className="flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> Back to hall
      </button>
      {focus?.kind === 'table' && <TableDetail table={hall[focus.tableId - 1]} />}
      {focus?.kind === 'zone' && <ZoneDetail zone={focus.zone} />}
    </div>
  )
}
