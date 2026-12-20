import { useState } from 'react'
import { ArrowRight, Flame, ShieldCheck, Users } from 'lucide-react'
import { Btn, cx } from '../components/ui'
import { PRESETS } from '../data/presets'
import { useShaadi } from '../state/ShaadiContext'

export function EntryScreen() {
  const { state, liveEvents, openPreset, openLiveEvent } = useShaadi()
  const [plannerName, setPlannerName] = useState('')
  const [selectedId, setSelectedId] = useState(PRESETS[0].id)
  const [opening, setOpening] = useState(false)

  const choices =
    liveEvents.length > 0
      ? liveEvents.map((ev) => ({
          id: ev.id,
          title: ev.event.coupleNames || 'Wedding Event',
          subtitle:
            [ev.event.functionName, ev.event.venue, ev.event.date].filter(Boolean).join(' · ') ||
            'Live Supabase event',
          badge: 'Live DB',
          live: ev,
        }))
      : PRESETS.map((p) => ({
          id: p.id,
          title: p.title,
          subtitle: p.subtitle,
          badge: 'Preset',
          live: null,
        }))

  const activeId = choices.some((c) => c.id === selectedId) ? selectedId : choices[0].id

  const open = async () => {
    const choice = choices.find((c) => c.id === activeId)
    setOpening(true)
    try {
      if (choice?.live) {
        await openLiveEvent(choice.live, plannerName.trim())
        return
      }
      const preset = PRESETS.find((p) => p.id === activeId)
      if (preset) await openPreset(preset, plannerName.trim())
    } finally {
      setOpening(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-10 lg:flex-row lg:items-stretch">
      <section className="flex flex-1 flex-col justify-between gap-8">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-accent">
              Winter wedding planner
            </span>
            <span className="rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground tabular-nums">
              50 tables · 400 seats
            </span>
          </div>

          <h1 className="text-balance font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-foreground sm:text-5xl">
            Seat 400 guests. Keep Nani warm. Keep Chacha and Bhatija apart.
          </h1>

          <p className="max-w-xl text-pretty text-base leading-relaxed text-muted-foreground">
            Solved around draughty doors, wheelchair aisles, and family feuds. When a late family turns up, we reseat
            the fewest people possible and show you the exact diff.
          </p>

          <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-3">
            <div className="flex items-center gap-2 rounded-lg border border-border bg-card/70 px-3 py-2 text-xs text-foreground">
              <Flame className="size-4 shrink-0 text-accent" aria-hidden />
              <span>Angithi warmth priority</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-border bg-card/70 px-3 py-2 text-xs text-foreground">
              <ShieldCheck className="size-4 shrink-0 text-accent" aria-hidden />
              <span>Hard feud separation</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-border bg-card/70 px-3 py-2 text-xs text-foreground">
              <Users className="size-4 shrink-0 text-accent" aria-hidden />
              <span>Minimal-move RSVP repair</span>
            </div>
          </div>
        </div>

        <form
          className="flex flex-col gap-5 rounded-2xl border border-border bg-card/60 p-5 sm:p-6"
          onSubmit={(e) => {
            e.preventDefault()
            void open()
          }}
        >
          <label className="flex max-w-sm flex-col gap-1.5">
            <span className="text-sm font-medium text-foreground">Your name (planner)</span>
            <input
              value={plannerName}
              onChange={(e) => setPlannerName(e.target.value)}
              placeholder="e.g. Simran"
              autoComplete="name"
              className="rounded-lg border border-border bg-background px-3.5 py-2 text-sm outline-none transition-colors focus:border-primary"
            />
          </label>

          <fieldset className="flex flex-col gap-2.5">
            <legend className="mb-1 text-sm font-medium text-foreground">Pick a shaadi to open</legend>
            {choices.map((choice) => {
              const selected = activeId === choice.id
              return (
                <label
                  key={choice.id}
                  className={cx(
                    'flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-4 transition-all',
                    selected
                      ? 'border-primary bg-background ring-1 ring-primary/30'
                      : 'border-border bg-background/50 hover:bg-background',
                  )}
                >
                  <span className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="preset"
                      value={choice.id}
                      checked={selected}
                      onChange={() => setSelectedId(choice.id)}
                      className="mt-1 accent-primary"
                    />
                    <span className="flex flex-col gap-0.5">
                      <span className="font-serif text-lg font-semibold leading-snug">{choice.title}</span>
                      <span className="text-sm text-muted-foreground">{choice.subtitle}</span>
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {choice.badge}
                  </span>
                </label>
              )
            })}
          </fieldset>

          {state.error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/50 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
            >
              {state.error}
            </p>
          )}

          <Btn type="submit" disabled={opening} className="self-start px-6 py-3 text-base">
            {opening ? 'Opening planner…' : 'Open planner'}
            <ArrowRight className="size-4" aria-hidden />
          </Btn>
        </form>
      </section>

      <figure className="relative hidden flex-1 overflow-hidden rounded-2xl border border-border lg:block">
        <img
          src="/images/winter-shaadi-hall.png"
          alt="Banquet hall with ivory tables, wine velvet chairs and glowing brass angithi heaters"
          className="h-full w-full object-cover"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent"
          aria-hidden
        />
        <figcaption className="absolute inset-x-4 bottom-4 rounded-xl border border-white/15 bg-card/95 p-4 text-sm leading-relaxed text-foreground shadow-lg backdrop-blur">
          Angithis sit at four points in the hall. The solver gives those warm tables to elders first and keeps them
          away from the courtyard doors.
        </figcaption>
      </figure>
    </div>
  )
}
