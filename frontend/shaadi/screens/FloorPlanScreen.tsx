import { useMemo, useState } from 'react'
import { ArrowLeft, Maximize2, TriangleAlert } from 'lucide-react'
import { Btn, Stat, cx } from '../components/ui'
import { ZONE_HINTS, ZONE_LABELS } from '../data/hall'
import { diffTags } from '../lib/solver'
import { useShaadi } from '../state/ShaadiContext'
import type { ZoneId } from '../types'
import { HallGrid } from './floor/HallGrid'
import { ComfortPanel, RipplePanel, RishtedarPanel } from './floor/InsightPanels'

const ZONES = Object.keys(ZONE_LABELS) as ZoneId[]
const INSIGHTS = [
  { id: 'ripple', label: 'Late RSVP diff' },
  { id: 'rishtedar', label: 'Rishtedar balancer' },
  { id: 'comfort', label: 'Winter comfort' },
] as const
type InsightId = (typeof INSIGHTS)[number]['id']

export function FloorPlanScreen() {
  const { state, dispatch, hall, famById, activePlan, metrics, pendingLate } = useShaadi()
  const [zone, setZone] = useState<ZoneId | null>(null)
  const [heatmap, setHeatmap] = useState(false)
  const [insight, setInsight] = useState<InsightId>(
    pendingLate.length || state.repair ? 'ripple' : 'rishtedar',
  )

  const diff = useMemo(() => {
    if (!state.repair || state.diffView !== 'after') return null
    try {
      return diffTags(state.repair)
    } catch {
      return null
    }
  }, [state.repair, state.diffView])

  const selectTable = (tableId: number) =>
    dispatch({ type: 'FOCUS', focus: { kind: 'table', tableId } })

  const showHeat = heatmap || insight === 'comfort'
  const unplaced = activePlan?.unplaced ?? []

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => dispatch({ type: 'NAVIGATE', screen: 'registration' })}
            className="flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden /> Guests & RSVPs
          </button>
          <h1 className="font-serif text-4xl font-semibold">Main hall floor plan</h1>
        </div>
        {state.repair && (
          <div
            className="flex rounded-md border border-border bg-card p-0.5"
            role="group"
            aria-label="Compare late RSVP repair"
          >
            {(['before', 'after'] as const).map((view) => (
              <button
                key={view}
                type="button"
                aria-pressed={state.diffView === view}
                onClick={() => dispatch({ type: 'SET_DIFF_VIEW', view })}
                className={cx(
                  'rounded px-4 py-1.5 text-sm font-semibold capitalize',
                  state.diffView === view
                    ? 'bg-primary text-primary-foreground'
                    : 'text-foreground',
                )}
              >
                {view} late RSVPs
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-3 lg:grid-cols-6">
        <Stat
          label="Seated"
          value={`${metrics.seatedGuests}/${metrics.totalGuests}`}
          hint={`${metrics.freeSeats} seats free`}
        />
        <Stat label="Tables used" value={`${metrics.tablesUsed}/50`} />
        <Stat
          label="Elder warmth"
          value={metrics.avgElderlyWarmth}
          hint={`${metrics.elderlyInWarm}/${metrics.elderlyTotal} in Warm Zone`}
        />
        <Stat
          label="Wheelchair"
          value={`${metrics.wheelchairOnAisle}/${metrics.wheelchairTotal}`}
          hint="on step-free aisle"
        />
        <Stat
          label="Keep-apart"
          value={metrics.keepApartPairs.length}
          hint={
            metrics.nearMisses
              ? `${metrics.nearMisses} on neighbouring tables`
              : 'none at the same table'
          }
        />
        <Stat
          label="Home side"
          value={`${metrics.sideHomeRate}%`}
          hint="families on own half"
        />
      </div>

      {unplaced.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive p-3 text-sm text-destructive"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {unplaced.length} {unplaced.length === 1 ? 'family' : 'families'} could not be seated:{' '}
            {unplaced
              .map((u) => `${famById.get(u.familyId)?.name ?? u.familyId} (${u.reason})`)
              .join('; ')}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Zones
        </span>
        {ZONES.map((z) => (
          <button
            key={z}
            type="button"
            aria-pressed={zone === z}
            title={ZONE_HINTS[z]}
            onClick={() => setZone(zone === z ? null : z)}
            className={cx(
              'rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
              zone === z
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card hover:bg-muted',
            )}
          >
            {ZONE_LABELS[z]}
          </button>
        ))}
        {zone && (
          <Btn
            variant="ghost"
            className="px-2 py-1 text-xs"
            onClick={() => dispatch({ type: 'FOCUS', focus: { kind: 'zone', zone } })}
          >
            <Maximize2 className="size-3.5" aria-hidden /> Open {ZONE_LABELS[zone]}
          </Btn>
        )}
        <label className="ml-auto flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={showHeat}
            disabled={insight === 'comfort'}
            onChange={(e) => setHeatmap(e.target.checked)}
            className="size-4 accent-primary"
          />
          Warmth heatmap
        </label>
      </div>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          <HallGrid
            hall={hall}
            plan={activePlan}
            famById={famById}
            zoneFilter={zone}
            heatmap={showHeat}
            diff={diff}
            onSelect={selectTable}
          />
        </div>

        <aside className="flex w-full flex-col rounded-xl border border-border bg-card lg:w-96">
          <div role="tablist" aria-label="Seating checks" className="flex border-b border-border">
            {INSIGHTS.map((i) => (
              <button
                key={i.id}
                role="tab"
                aria-selected={insight === i.id}
                onClick={() => setInsight(i.id)}
                className={cx(
                  '-mb-px flex-1 border-b-2 px-2 py-3 text-xs font-semibold',
                  insight === i.id
                    ? 'border-accent text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {i.label}
              </button>
            ))}
          </div>
          <div role="tabpanel" className="p-4">
            {insight === 'ripple' && <RipplePanel onSelect={selectTable} />}
            {insight === 'rishtedar' && <RishtedarPanel onSelect={selectTable} />}
            {insight === 'comfort' && <ComfortPanel onSelect={selectTable} />}
          </div>
        </aside>
      </div>
    </div>
  )
}
