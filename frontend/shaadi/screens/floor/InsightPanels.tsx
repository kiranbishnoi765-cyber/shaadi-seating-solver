import { ArrowRight, Check, RefreshCw, Sparkles, TriangleAlert } from 'lucide-react'
import { Btn, Toggle } from '../../components/ui'
import { TABLE_COUNT, WARM_THRESHOLD } from '../../data/hall'
import { describeNeeds } from '../../lib/solver'
import { useShaadi } from '../../state/ShaadiContext'

export function RipplePanel({ onSelect }: { onSelect: (tableId: number) => void }) {
  const { state, dispatch, famById, pendingLate, runRepair } = useShaadi()
  const { repair } = state

  if (!repair) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm leading-relaxed text-muted-foreground">
          {"When a late family arrives, the solver fills open seats first. If needed, it moves at most one flexible family so the rest of the hall stays untouched."}
        </p>
        {pendingLate.length > 0 ? (
          <>
            <ul className="flex flex-col gap-2">
              {pendingLate.map((f) => (
                <li key={f.id} className="rounded-md bg-muted px-3 py-2 text-sm">
                  <span className="font-medium">{f.name}</span>
                  <span className="text-muted-foreground"> · {describeNeeds(f)}</span>
                </li>
              ))}
            </ul>
            <Btn variant="gold" onClick={runRepair} disabled={state.status !== 'idle'}>
              <Sparkles className="size-4" aria-hidden />
              {state.status === 'repairing' ? 'Repairing…' : 'Seat late RSVPs'}
            </Btn>
          </>
        ) : (
          <Btn variant="secondary" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'registration' })}>
            Add a late RSVP
          </Btn>
        )}
      </div>
    )
  }

  const addedFamilyIds = repair.addedFamilyIds ?? []
  const moves = repair.moves ?? []
  const touchedTables = repair.touchedTables ?? []
  const placements = repair.after?.placements ?? {}
  const unplaced = repair.after?.unplaced ?? []

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ['Added', addedFamilyIds.length],
          ['Moved', moves.length],
          ['Untouched', Math.max(0, TABLE_COUNT - touchedTables.length)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md bg-muted py-2">
            <div className="font-serif text-2xl font-semibold">{value}</div>
            <div className="text-xs text-muted-foreground">{label}</div>
          </div>
        ))}
      </div>

      <ol className="flex flex-col gap-2">
        {addedFamilyIds.map((id) => {
          const p = placements[id]
          const f = famById.get(id)
          if (!p || !f) return null
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onSelect(p.tableId)}
                className="flex w-full flex-col gap-1 rounded-md border-2 border-accent p-3 text-left hover:bg-muted"
              >
                <span className="flex items-center justify-between text-sm font-semibold">
                  {f.name}
                  <span className="rounded bg-accent px-1.5 text-xs text-accent-foreground">Table {p.tableId}</span>
                </span>
                <span className="text-xs leading-relaxed text-muted-foreground">{p.reasons?.[0]}</span>
              </button>
            </li>
          )
        })}
        {moves.map((m) => (
          <li key={m.familyId}>
            <button
              type="button"
              onClick={() => onSelect(m.toTable)}
              className="flex w-full flex-col gap-1 rounded-md border-2 border-dashed border-primary p-3 text-left hover:bg-muted"
            >
              <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                {famById.get(m.familyId)?.name}
                <span className="flex items-center gap-1 text-xs">
                  T{m.fromTable} <ArrowRight className="size-3" aria-hidden /> T{m.toTable}
                </span>
              </span>
              <span className="text-xs leading-relaxed text-muted-foreground">{m.reason}</span>
            </button>
          </li>
        ))}
      </ol>

      {unplaced
        .filter((u) => famById.get(u.familyId)?.isLate)
        .map((u) => (
          <p key={u.familyId} className="flex gap-2 text-xs text-destructive" role="alert">
            <TriangleAlert className="size-4 shrink-0" aria-hidden />
            {famById.get(u.familyId)?.name}: {u.reason}
          </p>
        ))}

      <Btn onClick={() => dispatch({ type: 'ACCEPT_REPAIR' })}>
        <Check className="size-4" aria-hidden />
        Confirm updated seating
      </Btn>
    </div>
  )
}

export function RishtedarPanel({ onSelect }: { onSelect: (tableId: number) => void }) {
  const { metrics } = useShaadi()
  const total = metrics.brideGuests + metrics.groomGuests || 1
  const bridePct = Math.round((metrics.brideGuests / total) * 100)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex justify-between text-xs font-semibold">
          <span>Bride side · {metrics.brideGuests}</span>
          <span>Groom side · {metrics.groomGuests}</span>
        </div>
        <div className="flex h-3 overflow-hidden rounded-full" aria-label={`Bride side ${bridePct} percent of guests`} role="img">
          <div className="bg-accent" style={{ width: `${bridePct}%` }} />
          <div className="flex-1 bg-primary" />
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {metrics.sideHomeRate}% of families sit on their own half (bride left of the mandap, groom right). Tables are never mixed unless space
          forces it.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Keep-apart pairs ({metrics.keepApartPairs.length})</h3>
        {metrics.keepApartPairs.length === 0 && <p className="text-sm text-muted-foreground">No conflicts registered.</p>}
        <ul className="flex flex-col gap-2">
          {metrics.keepApartPairs.map(({ a, b, tableA, tableB, distance }) => {
            const close = distance !== null && distance <= 1
            return (
              <li key={`${a.id}-${b.id}`} className="flex flex-col gap-1.5 rounded-md bg-muted p-3 text-sm">
                <span className="font-medium">
                  {a.name} <span className="text-muted-foreground">vs</span> {b.name}
                </span>
                {tableA && tableB ? (
                  <span className="flex flex-wrap items-center gap-2 text-xs">
                    <button type="button" className="font-semibold underline underline-offset-2" onClick={() => onSelect(tableA)}>
                      Table {tableA}
                    </button>
                    <span>and</span>
                    <button type="button" className="font-semibold underline underline-offset-2" onClick={() => onSelect(tableB)}>
                      Table {tableB}
                    </button>
                    <span className={close ? 'font-semibold text-destructive' : 'text-muted-foreground'}>
                      {close ? `Neighbouring tables: within earshot` : `${distance} tables apart`}
                    </span>
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">Not both seated yet</span>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

export function ComfortPanel({ onSelect }: { onSelect: (tableId: number) => void }) {
  const { state, dispatch, hall, activePlan, famById, metrics, runSolver } = useShaadi()
  const set = (patch: Partial<typeof state.conditions>) => dispatch({ type: 'SET_CONDITIONS', patch })

  const coldElders = Object.values(activePlan?.placements ?? {})
    .map((p) => ({ p, f: famById.get(p.familyId), t: hall[p.tableId - 1] }))
    .filter(({ f, t }) => f && t && f.elderly > 0 && t.warmth < WARM_THRESHOLD)
    .sort((x, y) => x.t.warmth - y.t.warmth)

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-md bg-muted p-3">
          <div className="font-serif text-2xl font-semibold">{metrics.avgElderlyWarmth}</div>
          <div className="text-xs text-muted-foreground">Avg elder warmth</div>
        </div>
        <div className="rounded-md bg-muted p-3">
          <div className="font-serif text-2xl font-semibold">
            {metrics.elderlyInWarm}/{metrics.elderlyTotal}
          </div>
          <div className="text-xs text-muted-foreground">Elders in Warm Zone</div>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold">Hall conditions</h3>
        <Toggle checked={state.conditions.courtyardDoorsOpen} onChange={(v) => set({ courtyardDoorsOpen: v })} label="Courtyard doors open" />
        <Toggle checked={state.conditions.entranceCurtain} onChange={(v) => set({ entranceCurtain: v })} label="Curtain at entrance" />
        <Toggle checked={state.conditions.extraHeater} onChange={(v) => set({ extraHeater: v })} label="Fifth angithi (west side)" />
        <p className="text-xs leading-relaxed text-muted-foreground">
          {"Warmth scores update on the floor plan. Re-solve to re-seat elders for these conditions."}
        </p>
        <Btn variant="secondary" onClick={runSolver} disabled={state.status !== 'idle'}>
          <RefreshCw className="size-4" aria-hidden />
          Re-solve for these conditions
        </Btn>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Elders outside the Warm Zone ({coldElders.length})</h3>
        {coldElders.length === 0 ? (
          <p className="text-sm text-muted-foreground">Every elder is seated at warmth {WARM_THRESHOLD}+.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {coldElders.slice(0, 6).map(({ p, f, t }) => (
              <li key={p.familyId}>
                <button type="button" onClick={() => onSelect(t.id)} className="flex w-full justify-between rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted">
                  <span>
                    {f?.name} <span className="text-muted-foreground">· T{t.id}</span>
                  </span>
                  <span className="font-semibold tabular-nums">{t.warmth}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
