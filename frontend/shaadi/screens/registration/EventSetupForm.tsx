import { Panel, Toggle } from '../../components/ui'
import { ACCESSIBLE_SEATS, SEATS_PER_TABLE, TABLE_COUNT, TOTAL_SEATS } from '../../data/hall'
import { useShaadi } from '../../state/ShaadiContext'
import type { EventDetails, FunctionName } from '../../types'

const FUNCTIONS: FunctionName[] = ['Reception', 'Sangeet', 'Mehendi', 'Phera Dinner']
const inputClass = 'rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary'

export function EventSetupForm() {
  const { state, dispatch } = useShaadi()
  const { event, conditions } = state
  const set = (patch: Partial<EventDetails>) => dispatch({ type: 'SET_EVENT', patch })

  return (
    <div className="flex flex-col gap-5">
      <Panel title="Shaadi details">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Couple</span>
            <input value={event.coupleNames} onChange={(e) => set({ coupleNames: e.target.value })} placeholder="Aanya & Kabir" className={inputClass} />
            {!event.coupleNames.trim() && <span className="text-xs text-muted-foreground">Shown on the floor plan header</span>}
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Function</span>
            <select value={event.functionName} onChange={(e) => set({ functionName: e.target.value as FunctionName })} className={inputClass}>
              {FUNCTIONS.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Date</span>
            <input type="date" value={event.date} onChange={(e) => set({ date: e.target.value })} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Venue</span>
            <input value={event.venue} onChange={(e) => set({ venue: e.target.value })} placeholder="Haveli Banquets, Amritsar" className={inputClass} />
          </label>
        </div>
      </Panel>

      <Panel title="Hall layout">
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            ['Tables', TABLE_COUNT],
            ['Seats each', SEATS_PER_TABLE],
            ['Total seats', TOTAL_SEATS],
            ['Step-free seats', ACCESSIBLE_SEATS],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col">
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
              <dd className="font-serif text-2xl font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm leading-relaxed text-muted-foreground">
          5 rows × 10 columns. Mandap at the front, courtyard doors on the west wall, main entrance at the back-right, four angithi heaters
          in the centre-right.
        </p>
      </Panel>

      <Panel title="Winter conditions">
        <div className="flex flex-col gap-3">
          <Toggle
            checked={conditions.courtyardDoorsOpen}
            onChange={(v) => dispatch({ type: 'SET_CONDITIONS', patch: { courtyardDoorsOpen: v } })}
            label="Courtyard doors open"
            description="Caterers use them. Costs west-wall tables 28 warmth points."
          />
          <Toggle
            checked={conditions.entranceCurtain}
            onChange={(v) => dispatch({ type: 'SET_CONDITIONS', patch: { entranceCurtain: v } })}
            label="Heavy curtain at main entrance"
            description="Cuts the entrance draught from −22 to −8."
          />
          <Toggle
            checked={conditions.extraHeater}
            onChange={(v) => dispatch({ type: 'SET_CONDITIONS', patch: { extraHeater: v } })}
            label="Rent a fifth angithi (west side)"
            description="Adds a heater near Table 23 and warms the bride's side."
          />
        </div>
      </Panel>
    </div>
  )
}
