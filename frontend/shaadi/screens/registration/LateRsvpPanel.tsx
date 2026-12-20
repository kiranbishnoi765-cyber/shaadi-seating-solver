import { type KeyboardEvent, useState } from 'react'
import { Sparkles, Trash2, Wand2 } from 'lucide-react'
import { Btn, FamilyBadges, Panel } from '../../components/ui'
import { parseLateRsvp } from '../../lib/parsers'
import { describeNeeds } from '../../lib/solver'
import { type FamilyDraft, emptyDraft } from '../../lib/validation'
import { useShaadi } from '../../state/ShaadiContext'
import { FamilyForm } from './FamilyForm'

const EXAMPLES = ['+4 Gupta Family, 1 elderly', '+3 Saini cousins, groom side', '+5 Kaur Nani-ghar, 2 elderly, 1 wheelchair, keep apart from Ramesh']

export function LateRsvpPanel() {
  const { state, dispatch, pendingLate, runRepair } = useShaadi()
  const [quick, setQuick] = useState('')
  const [parseError, setParseError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [draft, setDraft] = useState<FamilyDraft>(() => emptyDraft(true))
  const [formKey, setFormKey] = useState(0)

  const latePlan = state.repair?.after ?? state.plan
  const late = state.families.filter((f) => f.isLate)

  const parse = () => {
    const result = parseLateRsvp(quick, state.families)
    setParseError(result.error)
    setWarning(result.unresolvedKeepApart ? `Couldn't find "${result.unresolvedKeepApart}" — pick the family below` : null)
    if (result.draft) {
      setDraft(result.draft)
      setFormKey((k) => k + 1)
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return
    e.preventDefault()
    parse()
  }

  return (
    <div className="flex flex-col gap-5">
      <Panel title="Quick-add a late RSVP">
        <div className="flex flex-col gap-2">
          <label htmlFor="quick-rsvp" className="text-sm font-medium">
            Type it like a WhatsApp message
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="quick-rsvp"
              value={quick}
              onChange={(e) => setQuick(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="+4 Gupta Family, 1 elderly"
              aria-describedby={parseError ? 'quick-rsvp-error' : undefined}
              className="flex-1 rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
            />
            <Btn variant="secondary" onClick={parse}>
              <Wand2 className="size-4" aria-hidden />
              Parse
            </Btn>
          </div>
          {parseError && (
            <p id="quick-rsvp-error" role="alert" className="text-xs font-medium text-destructive">
              {parseError}
            </p>
          )}
          {warning && <p className="text-xs font-medium text-primary">{warning}</p>}
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setQuick(ex)}
                className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
        <div className="border-t border-border pt-4">
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">Review before adding</p>
          <FamilyForm
            key={formKey}
            initial={draft}
            submitLabel="Add late RSVP"
            onDone={() => {
              setQuick('')
              setDraft(emptyDraft(true))
              setFormKey((k) => k + 1)
            }}
          />
        </div>
      </Panel>

      <Panel
        title={`Late RSVPs (${late.length})`}
        action={
          latePlan &&
          pendingLate.length > 0 && (
            <Btn variant="gold" onClick={runRepair} disabled={state.status !== 'idle'}>
              <Sparkles className="size-4" aria-hidden />
              {state.status === 'repairing' ? 'Repairing…' : `Seat ${pendingLate.length} late RSVP${pendingLate.length === 1 ? '' : 's'}`}
            </Btn>
          )
        }
      >
        {!latePlan && late.length > 0 && (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Solve the main hall seating first, then slot in late RSVPs without reshuffling existing tables.
          </p>
        )}
        <ul className="flex flex-col divide-y divide-border">
          {late.length === 0 && <li className="text-sm text-muted-foreground">No late RSVPs added yet.</li>}
          {late.map((f) => {
            const placement = latePlan?.placements[f.id]
            return (
              <li key={f.id} className="flex items-start justify-between gap-3 py-3">
                <div className="flex flex-col gap-1.5">
                  <span className="font-medium">
                    {f.name} <span className="text-sm font-normal text-muted-foreground">· {describeNeeds(f)}</span>
                  </span>
                  <FamilyBadges family={f} />
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">{placement ? `Table ${placement.tableId}` : 'Pending'}</span>
                  <Btn variant="ghost" className="px-2" aria-label={`Remove ${f.name}`} onClick={() => dispatch({ type: 'REMOVE_FAMILY', id: f.id })}>
                    <Trash2 className="size-4" aria-hidden />
                  </Btn>
                </div>
              </li>
            )
          })}
        </ul>
      </Panel>
    </div>
  )
}
