import { useState } from 'react';
import { Accessibility, AlertTriangle, CheckCircle2, Flame, Users } from 'lucide-react';

export default function InspectorSidebar({ metrics, conflicts, selectedTable }) {
  const [tab, setTab] = useState('rules');

  const [wcOk, wcTotal] = parseRatio(metrics.wheelchair_satisfied);
  const [elOk, elTotal] = parseRatio(metrics.elderly_warm_satisfied);

  return (
    <aside className="flex flex-col rounded-2xl border border-[#E7E0D6] bg-white p-5 shadow-sm">
      <div className="mb-4 flex gap-1 rounded-xl bg-[#F4EFE6] p-1">
        <button
          type="button"
          onClick={() => setTab('rules')}
          className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
            tab === 'rules' ? 'bg-white text-[#1C1917] shadow-sm' : 'text-[#78716C]'
          }`}
        >
          Rules &amp; Conflicts
        </button>
        <button
          type="button"
          onClick={() => setTab('table')}
          className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
            tab === 'table' ? 'bg-white text-[#1C1917] shadow-sm' : 'text-[#78716C]'
          }`}
        >
          Table Details
        </button>
      </div>

      {tab === 'rules' ? (
        <div className="space-y-5">
          <ProgressBar
            icon={<Accessibility className="h-4 w-4 text-sky-700" />}
            label="Wheelchair Accessible Seats"
            valueText={metrics.wheelchair_satisfied}
            pct={wcTotal > 0 ? Math.round((wcOk / wcTotal) * 100) : 100}
            barColor="bg-sky-600"
          />
          <ProgressBar
            icon={<Flame className="h-4 w-4 text-orange-600" />}
            label="Elderly Seated in Warm Zone"
            valueText={metrics.elderly_warm_satisfied}
            pct={elTotal > 0 ? Math.round((elOk / elTotal) * 100) : 100}
            barColor="bg-orange-500"
          />

          <div>
            <h3 className="mb-2.5 text-xs font-semibold tracking-wide text-[#78716C] uppercase">
              Keep-Apart Conflict Pairs ({conflicts.length})
            </h3>
            <div className="space-y-2">
              {conflicts.map((c, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl border p-3 text-xs ${
                    c.resolved
                      ? 'border-emerald-200 bg-emerald-50/60'
                      : 'border-red-200 bg-red-50'
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold text-[#1C1917]">
                    <span>
                      {c.group_a} ↔ {c.group_b}
                    </span>
                    {c.resolved ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-red-600" />
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-[#78716C]">{c.reason}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : selectedTable ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[#E7E0D6] pb-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1C1917]">
                {selectedTable.name}
              </h3>
              <p className="text-xs text-[#78716C]">
                Zone: <span className="font-semibold text-[#1C1917]">{selectedTable.zone}</span> ·{' '}
                {selectedTable.wheelchair_accessible ? 'Wheelchair Accessible' : 'Standard Access'}
              </p>
            </div>
            <span className="rounded-full bg-[#F4EFE6] px-2.5 py-1 text-xs font-bold tabular-nums">
              {selectedTable.occupied_seats}/{selectedTable.capacity}
            </span>
          </div>

          <div className="space-y-2.5">
            {selectedTable.assigned_groups.length === 0 ? (
              <p className="text-xs text-[#78716C]">No family groups assigned yet.</p>
            ) : (
              selectedTable.assigned_groups.map((grp) => (
                <div
                  key={grp.group_id}
                  className="rounded-xl border border-[#E7E0D6] bg-[#FAF7F2] p-3 text-xs"
                >
                  <div className="flex items-center justify-between font-semibold text-[#1C1917]">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-amber-700" />
                      {grp.name}
                    </span>
                    <span className="tabular-nums text-[#78716C]">{grp.size} seats</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
                    {grp.elderly_count > 0 && (
                      <span className="rounded-full bg-orange-100 px-2 py-0.5 text-orange-800">
                        {grp.elderly_count} Elderly
                      </span>
                    )}
                    {grp.wheelchair_count > 0 && (
                      <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-800">
                        {grp.wheelchair_count} Wheelchair
                      </span>
                    )}
                    {grp.keep_apart_from?.length > 0 && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-700">
                        Keep-Apart Rule
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <p className="text-xs text-[#78716C]">Click any table on the floor plan to inspect details.</p>
      )}
    </aside>
  );
}

function ProgressBar({ icon, label, valueText, pct, barColor }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
        <span className="inline-flex items-center gap-1.5 text-[#1C1917]">
          {icon}
          {label}
        </span>
        <span className="font-semibold tabular-nums text-[#1C1917]">
          {valueText} ({pct}%)
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4EFE6]">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function parseRatio(str) {
  const parts = String(str || '0/0').split('/');
  return [Number(parts[0]) || 0, Number(parts[1]) || 0];
}
