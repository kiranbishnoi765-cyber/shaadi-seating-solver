import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { isSupabaseConfigured } from '@/src/lib/supabase'
import { useShaadi } from '../state/ShaadiContext'
import type { Screen } from '../types'
import { StatusMetricsBar } from './StatusMetricsBar'
import { cx } from './ui'

const STEPS: { screen: Screen; label: string }[] = [
  { screen: 'entry', label: 'Choose shaadi' },
  { screen: 'registration', label: 'Guests & RSVPs' },
  { screen: 'floor', label: 'Hall floor plan' },
  { screen: 'drilldown', label: 'Table detail' },
]

export function AppShell({ children }: { children: ReactNode }) {
  const {
    state,
    dispatch,
    metrics,
    planStale,
    pendingLate,
    runSolver,
    runRepair,
  } = useShaadi()

  const currentIndex = STEPS.findIndex((s) => s.screen === state.screen)

  const canVisit = (screen: Screen) => {
    if (screen === 'entry') return true
    if (screen === 'registration') return state.presetId !== null
    if (screen === 'floor') return state.plan !== null
    return state.focus !== null && state.plan !== null
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-baseline gap-3">
            <span className="font-serif text-2xl font-semibold text-primary">Shaadi Seating Solver</span>
            {state.event.coupleNames && (
              <span className="hidden text-sm text-muted-foreground sm:inline">
                {state.event.coupleNames} · {state.event.functionName}
              </span>
            )}
          </div>
          <nav aria-label="Planner steps">
            <ol className="flex flex-wrap items-center gap-1">
              {STEPS.map((step, i) => {
                const active = step.screen === state.screen
                const done = i < currentIndex
                const enabled = canVisit(step.screen)
                return (
                  <li key={step.screen} className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!enabled}
                      aria-current={active ? 'step' : undefined}
                      onClick={() => dispatch({ type: 'NAVIGATE', screen: step.screen })}
                      className={cx(
                        'flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                        active ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted',
                      )}
                    >
                      <span
                        className={cx(
                          'flex size-5 items-center justify-center rounded-full text-[11px]',
                          active ? 'bg-accent text-accent-foreground' : 'border border-border',
                        )}
                      >
                        {done ? <Check className="size-3" aria-hidden /> : i + 1}
                      </span>
                      {step.label}
                    </button>
                    {i < STEPS.length - 1 && <span className="h-px w-3 bg-border" aria-hidden />}
                  </li>
                )
              })}
            </ol>
          </nav>
        </div>
      </header>

      {state.screen !== 'entry' && (
        <StatusMetricsBar
          eventTitle={state.event.coupleNames || state.event.functionName}
          supabaseConnected={isSupabaseConfigured}
          solverReady={true}
          planStale={planStale}
          status={state.status}
          metrics={metrics}
          hasRepairDiff={Boolean(state.repair)}
          diffView={state.diffView}
          onToggleDiffView={(view) => dispatch({ type: 'SET_DIFF_VIEW', view })}
          onRunSolver={runSolver}
          onRunRepair={runRepair}
          canRepair={Boolean(state.plan) && pendingLate.length > 0}
        />
      )}

      <main className="flex-1">{children}</main>
    </div>
  )
}
