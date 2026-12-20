import { type FormEvent, useState } from 'react'
import { X } from 'lucide-react'
import { Btn, cx } from '../../components/ui'
import { type FamilyDraft, type FamilyField, type FieldErrors, newFamilyId, validateFamily } from '../../lib/validation'
import { useShaadi } from '../../state/ShaadiContext'
import type { Family, Side } from '../../types'

interface FormValues {
  name: string
  side: Side
  size: string
  elderly: string
  wheelchair: string
  vip: boolean
  keepApartWith: string[]
  note: string
}

const toValues = (d: FamilyDraft): FormValues => ({
  name: d.name,
  side: d.side,
  size: String(d.size),
  elderly: String(d.elderly),
  wheelchair: String(d.wheelchair),
  vip: d.vip,
  keepApartWith: d.keepApartWith,
  note: d.note,
})

const toNumber = (v: string) => (v.trim() === '' ? Number.NaN : Number(v))

interface FamilyFormProps {
  initial: FamilyDraft
  submitLabel: string
  onDone: (family: Family) => void
  onCancel?: () => void
}

export function FamilyForm({ initial, submitLabel, onDone, onCancel }: FamilyFormProps) {
  const { state, saveFamily } = useShaadi()
  const [values, setValues] = useState<FormValues>(() => toValues(initial))
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [touched, setTouched] = useState(false)

  const toDraft = (v: FormValues): FamilyDraft => ({
    id: initial.id,
    isLate: initial.isLate,
    name: v.name,
    side: v.side,
    size: toNumber(v.size),
    elderly: toNumber(v.elderly),
    wheelchair: toNumber(v.wheelchair),
    vip: v.vip,
    keepApartWith: v.keepApartWith,
    note: v.note.trim(),
  })
  const draft = toDraft(values)

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    const next = { ...values, [key]: value }
    setValues(next)
    if (touched) setErrors(validateFamily(toDraft(next), state.families))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTouched(true)
    setSubmitError(null)
    const found = validateFamily(draft, state.families)
    setErrors(found)
    if (Object.keys(found).length) return
    const isNew = !initial.id
    const family: Family = { ...draft, id: draft.id ?? newFamilyId(draft.isLate ? 'late' : 'fam'), name: draft.name.trim() }
    setSaving(true)
    try {
      await saveFamily(family, isNew)
      onDone(family)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save family'
      console.error('[FamilyForm] Save error:', err)
      setSubmitError(msg)
    } finally {
      setSaving(false)
    }
  }

  const others = state.families.filter((f) => f.id !== initial.id && !values.keepApartWith.includes(f.id))
  const prefix = initial.id ?? (initial.isLate ? 'new-late' : 'new')
  const fieldId = (f: string) => `${prefix}-${f}`

  const fieldError = (field: FamilyField) =>
    errors[field] ? (
      <p id={fieldId(`${field}-error`)} className="text-xs font-medium text-destructive" role="alert">
        {errors[field]}
      </p>
    ) : null

  const inputClass = (field: FamilyField) =>
    cx(
      'w-full rounded-md border bg-card px-3 py-2 text-sm outline-none focus:border-primary',
      errors[field] ? 'border-destructive' : 'border-border',
    )

  const numberField = (field: 'size' | 'elderly' | 'wheelchair', label: string, hint: string) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId(field)} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={fieldId(field)}
        type="number"
        inputMode="numeric"
        min={field === 'size' ? 1 : 0}
        max={8}
        value={values[field]}
        onChange={(e) => set(field, e.target.value)}
        aria-invalid={Boolean(errors[field])}
        aria-describedby={errors[field] ? fieldId(`${field}-error`) : undefined}
        className={inputClass(field)}
      />
      <span className="text-xs text-muted-foreground">{hint}</span>
      {fieldError(field)}
    </div>
  )

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 md:flex-row">
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor={fieldId('name')} className="text-sm font-medium">
            Family or group name
          </label>
          <input
            id={fieldId('name')}
            value={values.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="e.g. Gupta Family (Nani side)"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? fieldId('name-error') : undefined}
            className={inputClass('name')}
          />
          {fieldError('name')}
        </div>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Side</legend>
          <div className="flex rounded-md border border-border bg-muted p-0.5">
            {(['bride', 'groom'] as const).map((side) => (
              <label
                key={side}
                className={cx(
                  'cursor-pointer rounded px-3 py-1.5 text-sm font-medium capitalize',
                  values.side === side ? 'bg-primary text-primary-foreground' : 'text-foreground',
                )}
              >
                <input
                  type="radio"
                  name={fieldId('side')}
                  value={side}
                  checked={values.side === side}
                  onChange={() => set('side', side)}
                  className="sr-only"
                />
                {side}
                {"'s side"}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {numberField('size', 'Guests', 'Max 8 — one table')}
        {numberField('elderly', 'Elderly', 'Get Warm Zone priority')}
        {numberField('wheelchair', 'Wheelchair users', 'Step-free aisle only')}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={fieldId('apart')} className="text-sm font-medium">
          Keep apart from (rishtedar conflicts)
        </label>
        <select
          id={fieldId('apart')}
          value=""
          onChange={(e) => e.target.value && set('keepApartWith', [...values.keepApartWith, e.target.value])}
          className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
        >
          <option value="">Add a family to keep apart…</option>
          {others.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        {values.keepApartWith.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Families kept apart">
            {values.keepApartWith.map((id) => (
              <li key={id} className="flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
                {state.families.find((f) => f.id === id)?.name ?? 'Unknown'}
                <button
                  type="button"
                  onClick={() => set('keepApartWith', values.keepApartWith.filter((x) => x !== id))}
                  aria-label={`Remove keep-apart with ${state.families.find((f) => f.id === id)?.name}`}
                  className="rounded-full hover:text-primary"
                >
                  <X className="size-3" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        {fieldError('keepApartWith')}
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={values.vip} onChange={(e) => set('vip', e.target.checked)} className="size-4 accent-primary" />
          VIP (stage view)
        </label>
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor={fieldId('note')} className="text-sm font-medium">
            Note <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input
            id={fieldId('note')}
            value={values.note}
            maxLength={120}
            onChange={(e) => set('note', e.target.value)}
            placeholder="e.g. Flight lands at 7pm"
            className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </div>
      </div>

      {submitError && (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
          {submitError}
        </p>
      )}

      <div className="flex items-center gap-2">
        <Btn type="submit" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </Btn>
        {onCancel && (
          <Btn variant="ghost" onClick={onCancel}>
            Cancel
          </Btn>
        )}
      </div>
    </form>
  )
}
