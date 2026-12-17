import { Sparkles, UserPlus, Activity, Accessibility, Flame, ShieldCheck, Users } from 'lucide-react';

export default function TopBar({
  metrics,
  loading,
  onAutoSeat,
  onOpenLateRsvp,
  onOpenWorkflow,
}) {
  const conflictOk = metrics.hard_conflicts === 0;

  return (
    <header className="sticky top-0 z-30 border-b border-[#E7E0D6] bg-white/95 backdrop-blur px-6 py-3">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-[#1C1917]">
              Shaadi Seating Solver
            </h1>
            <p className="text-xs text-[#78716C]">
              50-Table Winter Reception Hall · 400-Seat Capacity
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          <KpiPill
            icon={<Users className="h-3.5 w-3.5 text-amber-700" />}
            label="Seated"
            value={`${metrics.total_seated}/400`}
            tone="bg-[#F4EFE6] text-[#1C1917]"
          />
          <KpiPill
            icon={<ShieldCheck className={`h-3.5 w-3.5 ${conflictOk ? 'text-emerald-700' : 'text-red-600'}`} />}
            label="Conflicts"
            value={String(metrics.hard_conflicts)}
            tone={conflictOk ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}
          />
          <KpiPill
            icon={<Flame className="h-3.5 w-3.5 text-orange-600" />}
            label="Warmth"
            value={`${metrics.warmth_score_pct}%`}
            tone="bg-orange-50 text-orange-800 border-orange-200"
          />
          <KpiPill
            icon={<Accessibility className="h-3.5 w-3.5 text-sky-700" />}
            label="Wheelchair"
            value={metrics.wheelchair_satisfied}
            tone="bg-sky-50 text-sky-800 border-sky-200"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenWorkflow}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E0D6] bg-white px-3 py-2 text-xs font-medium text-[#1C1917] transition hover:bg-[#F4EFE6]"
          >
            <Activity className="h-3.5 w-3.5 text-emerald-600" />
            Step Functions
          </button>
          <button
            type="button"
            onClick={onOpenLateRsvp}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
          >
            <UserPlus className="h-3.5 w-3.5" />
            + Late RSVP
          </button>
          <button
            type="button"
            onClick={onAutoSeat}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D97706] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#B45309] disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {loading ? 'Solving...' : 'Auto-Seat Hall'}
          </button>
        </div>
      </div>
    </header>
  );
}

function KpiPill({ icon, label, value, tone }) {
  return (
    <div className={`inline-flex items-center gap-1.5 rounded-full border border-[#E7E0D6] px-3 py-1 text-xs font-medium ${tone}`}>
      {icon}
      <span className="text-[#78716C]">{label}:</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}
