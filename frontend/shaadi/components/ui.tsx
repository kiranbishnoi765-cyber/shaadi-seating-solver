import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Accessibility, Clock, Crown, Flame, Swords } from 'lucide-react'
import type { Family } from '../types'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

type Variant = 'primary' | 'secondary' | 'ghost' | 'gold'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-primary-foreground hover:bg-foreground',
  secondary: 'border border-border bg-card text-foreground hover:bg-muted',
  ghost: 'text-foreground hover:bg-muted',
  gold: 'bg-accent text-accent-foreground hover:brightness-95',
}

export function Btn({
  variant = 'primary',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50',
        VARIANTS[variant],
        className,
      )}
    />
  )
}

export function Chip({ children, tone = 'muted', className }: { children: ReactNode; tone?: 'muted' | 'wine' | 'gold' | 'outline'; className?: string }) {
  const tones = {
    muted: 'bg-muted text-foreground',
    wine: 'bg-primary text-primary-foreground',
    gold: 'bg-accent text-accent-foreground',
    outline: 'border border-border text-muted-foreground',
  }
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium', tones[tone], className)}>
      {children}
    </span>
  )
}

export function FamilyBadges({ family, conflictNames = [] }: { family: Family; conflictNames?: string[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      <Chip tone="outline">{family.side === 'bride' ? 'Bride side' : 'Groom side'}</Chip>
      {family.elderly > 0 && (
        <Chip tone="gold">
          <Flame className="size-3" aria-hidden />
          {family.elderly} elderly
        </Chip>
      )}
      {family.wheelchair > 0 && (
        <Chip tone="wine">
          <Accessibility className="size-3" aria-hidden />
          {family.wheelchair} wheelchair
        </Chip>
      )}
      {family.vip && (
        <Chip tone="wine">
          <Crown className="size-3" aria-hidden />
          VIP
        </Chip>
      )}
      {family.isLate && (
        <Chip>
          <Clock className="size-3" aria-hidden />
          Late RSVP
        </Chip>
      )}
      {conflictNames.length > 0 && (
        <Chip tone="outline">
          <Swords className="size-3" aria-hidden />
          Apart from {conflictNames.join(', ')}
        </Chip>
      )}
    </div>
  )
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="font-serif text-2xl font-semibold leading-tight text-foreground">{value}</span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  )
}

export function Panel({ title, children, className, action }: { title?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={cx('flex flex-col gap-4 rounded-xl border border-border bg-card p-5', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3">
          {title && <h2 className="font-serif text-xl font-semibold text-foreground">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-4 accent-primary"
      />
      <span className="flex flex-col">
        <span className="text-sm font-medium text-foreground">{label}</span>
        {description && <span className="text-xs leading-relaxed text-muted-foreground">{description}</span>}
      </span>
    </label>
  )
}

export { cx }
