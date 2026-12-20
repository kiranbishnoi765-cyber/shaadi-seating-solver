import { useRef, useState, type ChangeEvent } from 'react'
import { FileUp, Upload } from 'lucide-react'
import { Btn, Panel } from '../../components/ui'
import { CSV_HEADER, SAMPLE_CSV, parseCsv } from '../../lib/parsers'
import { useShaadi } from '../../state/ShaadiContext'

export function CsvImport() {
  const { state, dispatch } = useShaadi()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [text, setText] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [imported, setImported] = useState<number | null>(null)

  const runImport = (rawText: string) => {
    const normalized = rawText.replace(/\r\n/g, '\n').trim()
    if (!normalized) return

    const result = parseCsv(normalized, state.families)
    setErrors(result.errors)
    setImported(result.families.length)
    if (result.families.length) {
      dispatch({ type: 'IMPORT_FAMILIES', families: result.families })
      setText('')
    }
  }

  const handleFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    try {
      const content = (await file.text()).replace(/\r\n/g, '\n')
      setText(content)
      setErrors([])
      setImported(null)
    } catch {
      setErrors(['Could not read the selected CSV file. Paste its contents directly below.'])
    }
  }

  return (
    <Panel title="Paste a guest CSV">
      <p className="text-sm leading-relaxed text-muted-foreground">
        Columns:{' '}
        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
          {CSV_HEADER}
        </code>
        . Separate multiple keep-apart names with{' '}
        <code className="rounded bg-muted px-1 font-mono text-xs">|</code>. Each row is validated against the same rules as the form.
      </p>

      <input
        ref={fileInputRef}
        id="csv-file-input"
        type="file"
        accept=".csv,.txt,text/csv,text/plain"
        multiple={false}
        onChange={handleFilePick}
        className="sr-only"
      />

      <label htmlFor="csv-input" className="sr-only">
        CSV rows
      </label>
      <textarea
        id="csv-input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={8}
        spellCheck={false}
        placeholder={SAMPLE_CSV}
        className="rounded-md border border-border bg-card p-3 font-mono text-xs leading-relaxed outline-none focus:border-primary"
      />

      <div className="flex flex-wrap gap-2">
        <Btn onClick={() => runImport(text)} disabled={!text.trim()}>
          <Upload className="size-4" aria-hidden />
          Import rows
        </Btn>
        <label
          htmlFor="csv-file-input"
          className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground hover:bg-muted"
        >
          <FileUp className="size-4" aria-hidden />
          Choose CSV file
        </label>
        <Btn
          type="button"
          variant="secondary"
          onClick={() => setText(SAMPLE_CSV)}
        >
          Load sample
        </Btn>
      </div>

      {imported !== null && (
        <p role="status" className="text-sm font-medium">
          Imported {imported} {imported === 1 ? 'family' : 'families'}.
        </p>
      )}
      {errors.length > 0 && (
        <ul
          className="flex flex-col gap-1 rounded-md bg-muted p-3 text-xs text-destructive"
          role="alert"
        >
          {errors.map((err, idx) => (
            <li key={`${idx}-${err}`}>{err}</li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
