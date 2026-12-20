import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Btn, FamilyBadges, Panel } from '../../components/ui'
import { familiesConflict } from '../../lib/solver'
import { emptyDraft } from '../../lib/validation'
import { useShaadi } from '../../state/ShaadiContext'
import { FamilyForm } from './FamilyForm'

export function FamilyList() {
  const { state, dispatch } = useShaadi()
  const [query, setQuery] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const regular = state.families.filter((f) => !f.isLate)
  const visible = regular.filter((f) => f.name.toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <div className="flex flex-col gap-5">
      <Panel
        title={adding ? 'Add a family' : undefined}
        action={
          !adding && (
            <Btn onClick={() => setAdding(true)}>
              <Plus className="size-4" aria-hidden />
              Add family
            </Btn>
          )
        }
      >
        {adding ? (
          <FamilyForm initial={emptyDraft(false)} submitLabel="Add family" onDone={() => setAdding(false)} onCancel={() => setAdding(false)} />
        ) : (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Groups of up to 8 sit together. Split big parivars into branches (Nani side, Dada side) and the solver keeps them on the same side of the
            hall.
          </p>
        )}
      </Panel>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-semibold">
            {regular.length} families · {regular.reduce((s, f) => s + f.size, 0)} guests
          </h2>
          <label className="sr-only" htmlFor="family-search">
            Search families
          </label>
          <input
            id="family-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search families"
            className="w-48 rounded-md border border-border bg-card px-3 py-1.5 text-sm outline-none focus:border-primary"
          />
        </div>

        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
          {visible.length === 0 && <li className="p-5 text-sm text-muted-foreground">No families yet.</li>}
          {visible.map((family) => {
            const conflicts = state.families.filter((o) => o.id !== family.id && familiesConflict(family, o)).map((o) => o.name)
            return (
              <li key={family.id} className="flex flex-col gap-3 p-4">
                {editingId === family.id ? (
                  <FamilyForm initial={family} submitLabel="Save changes" onDone={() => setEditingId(null)} onCancel={() => setEditingId(null)} />
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <span className="font-medium">
                        {family.name} <span className="text-sm font-normal text-muted-foreground">· {family.size} guests</span>
                      </span>
                      <FamilyBadges family={family} conflictNames={conflicts} />
                      {family.note && <span className="text-xs italic text-muted-foreground">{family.note}</span>}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Btn variant="ghost" className="px-2" onClick={() => setEditingId(family.id)} aria-label={`Edit ${family.name}`}>
                        <Pencil className="size-4" aria-hidden />
                      </Btn>
                      <Btn
                        variant="ghost"
                        className="px-2"
                        onClick={() => dispatch({ type: 'REMOVE_FAMILY', id: family.id })}
                        aria-label={`Remove ${family.name}`}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </Btn>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
