import { useRef, useState } from 'react'
import { AlertCircle, ArrowRight, Upload } from 'lucide-react'
import { Btn, Panel, cx } from '../components/ui'
import { ACCESSIBLE_SEATS, SEATS_PER_TABLE, TOTAL_SEATS } from '../data/hall'
import { useShaadi } from '../state/ShaadiContext'
import { CsvImport } from './registration/CsvImport'
import { EventSetupForm } from './registration/EventSetupForm'
import { FamilyList } from './registration/FamilyList'
import { LateRsvpPanel } from './registration/LateRsvpPanel'

const TABS = [
  { id: 'event', label: 'Event & hall' },
  { id: 'families', label: 'Families' },
  { id: 'late', label: 'Late RSVPs' },
  { id: 'csv', label: 'Import CSV' },
] as const
type TabId = (typeof TABS)[number]['id']

function Meter({ label, used, total }: { label: string; used: number; total: number }) {
  const safeTotal = Math.max(total, 1)
  const pct = Math.min(100, Math.round((used / safeTotal) * 100))
  const over = used > total
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className={cx('tabular-nums', over ? 'font-semibold text-destructive' : 'text-muted-foreground')}>
          {used} / {total}
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={used}
        aria-valuemax={total}
        aria-label={label}
      >
        <div
          className={cx('h-full rounded-full transition-all', over ? 'bg-destructive' : 'bg-primary')}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

export function RegistrationScreen() {
  const { state, dispatch, hall, pendingLate, planStale, runSolver } = useShaadi()
  const [tab, setTab] = useState<TabId>('families')
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const regular = state.families.filter((f) => !f.isLate)
  const allGuests = state.families.reduce((s, f) => s + f.size, 0)
  const elderly = state.families.reduce((s, f) => s + f.elderly, 0)
  const hallCapacity = hall.length * SEATS_PER_TABLE || TOTAL_SEATS
  const warmSeats = hall.filter((t) => t.zones.includes('warm')).length * SEATS_PER_TABLE
  const aisleDemand = state.families.filter((f) => f.wheelchair > 0).reduce((s, f) => s + f.size, 0)

  const overCapacity = allGuests > hallCapacity
  const blocked = regular.length === 0 || overCapacity

  const triggerCsvPicker = () => {
    setTab('csv')
    window.setTimeout(() => {
      const csvInput = document.getElementById('csv-file-input') as HTMLInputElement | null
      if (csvInput) {
        csvInput.click()
      } else {
        fileInputRef.current?.click()
      }
    }, 0)
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 lg:flex-row lg:items-start">
      <section className="flex min-w-0 flex-1 flex-col gap-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1">
            <h1 className="font-serif text-4xl font-semibold">Shaadi & guest registration</h1>
            <p className="text-muted-foreground">
              {state.event.coupleNames || 'Your shaadi'} · {state.event.functionName}
              {state.event.venue && ` · ${state.event.venue}`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Btn type="button" variant="secondary" onClick={triggerCsvPicker}>
              <Upload className="size-4" aria-hidden />
              Import CSV
            </Btn>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                setTab('csv')
                window.setTimeout(() => {
                  window.dispatchEvent(new CustomEvent('shaadi:csv-file-selected', { detail: file }))
                }, 0)
                e.currentTarget.value = ''
              }}
            />
          </div>
        </div>

        <div role="tablist" aria-label="Registration sections" className="flex flex-wrap gap-1 border-b border-border">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              onClick={() => setTab(t.id)}
              className={cx(
                '-mb-px border-b-2 px-4 py-2 text-sm font-semibold transition-colors',
                tab === t.id
                  ? 'border-accent text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {t.label}
              {t.id === 'late' && pendingLate.length > 0 && (
                <span className="ml-2 rounded-full bg-accent px-1.5 text-xs tabular-nums text-accent-foreground">
                  {pendingLate.length}
                </span>
              )}
            </button>
          ))}
        </div>

        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === 'event' && <EventSetupForm />}
          {tab === 'families' && <FamilyList />}
          {tab === 'late' && <LateRsvpPanel />}
          {tab === 'csv' && <CsvImport />}
        </div>
      </section>

      <aside className="flex w-full flex-col gap-4 lg:sticky lg:top-28 lg:w-80">
        <Panel title="Capacity check">
          <Meter label="Guests incl. late" used={allGuests} total={hallCapacity} />
          <Meter label="Elders vs. Warm Zone seats" used={elderly} total={warmSeats} />
          <Meter label="Wheelchair groups vs. step-free seats" used={aisleDemand} total={ACCESSIBLE_SEATS} />
          <p className="text-xs leading-relaxed text-muted-foreground tabular-nums">
            {regular.length} registered {regular.length === 1 ? 'family' : 'families'} · {pendingLate.length} late RSVP
            {pendingLate.length === 1 ? '' : 's'} pending.
          </p>
        </Panel>

        {overCapacity && (
          <p
            role="status"
            className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
            Guest count exceeds hall capacity ({hallCapacity} seats). Trim a group or adjust hall conditions before solving.
          </p>
        )}

        {state.error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-700"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {state.error}
          </p>
        )}

        {state.plan && !planStale ? (
          <Btn onClick={() => dispatch({ type: 'NAVIGATE', screen: 'floor' })} className="py-3">
            Open hall floor plan
            <ArrowRight className="size-4" aria-hidden />
          </Btn>
        ) : (
          <Btn onClick={runSolver} disabled={blocked || state.status !== 'idle'} className="py-3">
            {state.status === 'solving' ? 'Solving…' : state.plan ? 'Guest list changed: re-solve' : 'Solve seating'}
            <ArrowRight className="size-4" aria-hidden />
          </Btn>
        )}
        {planStale && (
          <Btn variant="secondary" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'floor' })}>
            View previous plan
          </Btn>
        )}
      </aside>
    </div>
  )
}
