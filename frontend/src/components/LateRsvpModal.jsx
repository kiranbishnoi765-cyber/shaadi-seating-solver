import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, UserPlus, X } from 'lucide-react';

export default function LateRsvpModal({ open, onClose, onSubmit, diff, loading }) {
  const [name, setName] = useState('Gupta Family (Late RSVP)');
  const [size, setSize] = useState(4);
  const [elderlyCount, setElderlyCount] = useState(1);
  const [wheelchairCount, setWheelchairCount] = useState(0);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await onSubmit({
        group_id: `G${Date.now().toString().slice(-4)}`,
        name: name.trim() || 'Late RSVP Family',
        size: Number(size),
        elderly_count: Number(elderlyCount),
        wheelchair_count: Number(wheelchairCount),
        keep_apart_from: [],
      });
    } catch (err) {
      setError(err.message || 'Repair failed');
    }
  };

  const changedIds = new Set();
  if (diff) {
    diff.moved_groups.forEach((m) => {
      changedIds.add(m.from_table);
      changedIds.add(m.to_table);
    });
    diff.after_tables.forEach((t) => {
      if (t.assigned_groups.some((g) => g.group_id === diff.new_family.group_id)) {
        changedIds.add(t.table_id);
      }
    });
  }

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          className="w-full max-w-2xl rounded-2xl border border-[#E7E0D6] bg-white p-6 shadow-xl"
        >
          <div className="mb-4 flex items-center justify-between border-b border-[#E7E0D6] pb-3">
            <div className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-[#D97706]" />
              <h2 className="font-display text-lg font-bold text-[#1C1917]">
                Minimal-Disruption Late RSVP Repair
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-[#78716C] hover:bg-[#F4EFE6]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <label className="sm:col-span-2 text-xs font-medium text-[#78716C]">
              Family / Group Name
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-[#E7E0D6] px-3 py-2 text-xs text-[#1C1917]"
              />
            </label>
            <label className="text-xs font-medium text-[#78716C]">
              Guests (1–8)
              <input
                type="number"
                min={1}
                max={8}
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E7E0D6] px-3 py-2 text-xs text-[#1C1917]"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-medium text-[#78716C]">
                Elderly
                <input
                  type="number"
                  min={0}
                  max={size}
                  value={elderlyCount}
                  onChange={(e) => setElderlyCount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E7E0D6] px-2 py-2 text-xs text-[#1C1917]"
                />
              </label>
              <label className="text-xs font-medium text-[#78716C]">
                Wheelchair
                <input
                  type="number"
                  min={0}
                  max={size}
                  value={wheelchairCount}
                  onChange={(e) => setWheelchairCount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E7E0D6] px-2 py-2 text-xs text-[#1C1917]"
                />
              </label>
            </div>
            <div className="sm:col-span-4 flex items-center justify-between pt-1">
              <p className="text-[11px] text-[#78716C]">
                Preserves ≥ 48 of 50 tables untouched while prioritizing Warm Zone for elderly.
              </p>
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309] disabled:opacity-50"
              >
                {loading ? 'Repairing...' : 'Run Minimal Repair'}
              </button>
            </div>
          </form>

          {error && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
          )}

          {diff && (
            <div className="mt-5 space-y-4 border-t border-[#E7E0D6] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  {diff.tables_changed} table(s) changed · {diff.tables_untouched} tables untouched
                </span>
                {diff.moved_groups.map((m, i) => (
                  <span key={i} className="text-[11px]">
                    Moved <strong>{m.group_name}</strong>: T{m.from_table} → T{m.to_table}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {Array.from(changedIds).map((tid) => {
                  const before = diff.before_tables.find((t) => t.table_id === tid);
                  const after = diff.after_tables.find((t) => t.table_id === tid);
                  return (
                    <div
                      key={tid}
                      className="rounded-xl border border-[#E7E0D6] bg-[#FAF7F2] p-3 text-xs"
                    >
                      <div className="mb-2 flex items-center justify-between font-semibold">
                        <span>
                          Table {tid} ({after?.zone})
                        </span>
                        <span className="text-[#78716C]">Before vs. After</span>
                      </div>
                      <div className="flex items-center justify-around gap-2">
                        <MiniTable label="Before" table={before} />
                        <ArrowRight className="h-4 w-4 text-amber-600" />
                        <MiniTable label="After" table={after} highlight />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

function MiniTable({ label, table, highlight = false }) {
  if (!table) return null;
  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative flex h-16 w-16 items-center justify-center rounded-full border ${
          highlight ? 'border-emerald-400 bg-emerald-50' : 'border-[#E7E0D6] bg-white'
        }`}
      >
        <span className="text-[10px] font-bold tabular-nums">
          {table.occupied_seats}/8
        </span>
      </div>
      <span className="mt-1 text-[10px] text-[#78716C]">{label}</span>
    </div>
  );
}
