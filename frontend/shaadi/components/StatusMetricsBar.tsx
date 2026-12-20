import type { PlanMetrics } from '../types'

interface StatusMetricsBarProps {
  eventTitle: string
  supabaseConnected: boolean
  solverReady: boolean
  planStale: boolean
  status: 'idle' | 'solving' | 'repairing'
  metrics: PlanMetrics
  hasRepairDiff: boolean
  diffView: 'before' | 'after'
  onToggleDiffView: (view: 'before' | 'after') => void
  onRunSolver: () => void
  onRunRepair: () => void
  canRepair: boolean
}

export function StatusMetricsBar({
  eventTitle,
  supabaseConnected,
  solverReady,
  planStale,
  status,
  metrics,
  hasRepairDiff,
  diffView,
  onToggleDiffView,
  onRunSolver,
  onRunRepair,
  canRepair,
}: StatusMetricsBarProps) {
  const isBusy = status !== 'idle'
  const m = metrics as unknown as Record<string, unknown>

  const seated = String(m.totalSeated ?? m.total_seated ?? m.seated ?? 0)
  const warmth = `${m.warmthScorePct ?? m.warmth_score_pct ?? m.warmth ?? 100}%`
  const wheelchair = String(
    m.wheelchairSatisfied ??
      m.wheelchair_satisfied ??
      (m.wheelchairOk != null && m.wheelchairTotal != null
        ? `${m.wheelchairOk}/${m.wheelchairTotal}`
        : '0/0'),
  )
  const conflicts = Number(m.hardConflicts ?? m.hard_conflicts ?? m.conflicts ?? 0)

  return (
    <header className="sticky top-0 z-20 border-b border-stone-200/90 bg-[#FAF7F2]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        {/* Left: Title + Live Status Chips */}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-base font-semibold tracking-tight text-stone-900">
            {eventTitle || 'Shaadi Seating Solver'}
          </h1>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                supabaseConnected ? 'bg-emerald-600' : 'bg-stone-400'
              }`}
            />
            {supabaseConnected ? 'Supabase Live' : 'Local Mock'}
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-xs font-medium text-stone-700">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                solverReady ? 'bg-amber-600' : 'bg-rose-500'
              }`}
            />
            Solver :8000
          </span>

          {planStale && (
            <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-100/80 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
              Plan Stale
            </span>
          )}
        </div>

        {/* Right: Diff Toggle + Primary Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {hasRepairDiff && (
            <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 text-xs">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onToggleDiffView('before')}
                className={`rounded-md px-2.5 py-1 font-medium transition disabled:opacity-50 ${
                  diffView === 'before' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
                }`}
              >
                Before
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onToggleDiffView('after')}
                className={`rounded-md px-2.5 py-1 font-medium transition disabled:opacity-50 ${
                  diffView === 'after' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
                }`}
              >
                After
              </button>
            </div>
          )}

          {canRepair && (
            <button
              type="button"
              disabled={isBusy}
              onClick={onRunRepair}
              className="rounded-lg border border-amber-700/20 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
            >
              {status === 'repairing' ? 'Repairing…' : 'Repair Late RSVP'}
            </button>
          )}

          <button
            type="button"
            disabled={isBusy}
            onClick={onRunSolver}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
              planStale
                ? 'bg-stone-900 text-[#FAF7F2] ring-2 ring-amber-400/70 hover:bg-stone-800'
                : 'bg-stone-900 text-[#FAF7F2] hover:bg-stone-800'
            }`}
          >
            {status === 'solving' ? 'Solving…' : 'Run Seating Plan'}
          </button>
        </div>
      </div>

      {/* Compact KPI Strip with tabular-nums */}
      <div className="border-t border-stone-200/70 bg-white/70">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-2 px-4 py-2 sm:grid-cols-4">
          <MetricTile label="Seated" value={seated} />
          <MetricTile label="Warmth" value={warmth} />
          <MetricTile label="Wheelchair" value={wheelchair} />
          <MetricTile label="Conflicts" value={String(conflicts)} alert={conflicts > 0} />
        </div>
      </div>
    </header>
  )
}

function MetricTile({
  label,
  value,
  alert = false,
}: {
  label: string
  value: string
  alert?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between rounded-lg border border-stone-200/70 bg-[#FAF7F2]/70 px-3 py-1.5">
      <span className="text-[11px] uppercase tracking-wider text-stone-500">{label}</span>
      <span
        className={`text-sm font-semibold tabular-nums ${
          alert ? 'text-rose-700' : 'text-stone-900'
        }`}
      >
        {value}
      </span>
    </div>
  )
}
