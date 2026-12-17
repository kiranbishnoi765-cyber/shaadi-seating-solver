import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Accessibility, ChevronLeft, ChevronRight, Flame, Sparkles, Snowflake } from 'lucide-react';

const PAGE_SIZE = 8;
const GROUP_COLORS = ['#D97706', '#047857', '#0284C7', '#7C3AED', '#DB2777', '#EA580C'];

const ZONE_TABS = [
  { id: 'ALL', label: 'All 50 Tables' },
  { id: 'WARM', label: 'Warm Zone (16)' },
  { id: 'STAGE', label: 'Stage Zone (18)' },
  { id: 'ENTRANCE', label: 'Entrance (16)' },
];

export default function HallFloorPlan({ tables, selectedTableId, onSelectTable }) {
  const [zoneFilter, setZoneFilter] = useState('ALL');
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    if (zoneFilter === 'ALL') return tables;
    return tables.filter((t) => t.zone === zoneFilter);
  }, [tables, zoneFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleTables = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  // Detect any keep-apart pairs where both groups are currently visible on this page
  const visibleConflictArcs = useMemo(() => {
    const posByGroup = new Map();
    visibleTables.forEach((t, idx) => {
      t.assigned_groups.forEach((g) => posByGroup.set(g.group_id, { idx, tableId: t.table_id }));
    });
    const arcs = [];
    const seen = new Set();
    visibleTables.forEach((t) => {
      t.assigned_groups.forEach((g) => {
        (g.keep_apart_from || []).forEach((otherId) => {
          const key = [g.group_id, otherId].sort().join(':');
          if (seen.has(key) || !posByGroup.has(otherId)) return;
          seen.add(key);
          const a = posByGroup.get(g.group_id);
          const b = posByGroup.get(otherId);
          arcs.push({ key, fromIdx: a.idx, toIdx: b.idx, label: `${g.name}` });
        });
      });
    });
    return arcs;
  }, [visibleTables]);

  const handleZoneChange = (z) => {
    setZoneFilter(z);
    setPage(0);
  };

  return (
    <section className="flex flex-col rounded-2xl border border-[#E7E0D6] bg-white p-5 shadow-sm">
      {/* Main Stage & Warm Zone Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-amber-900 uppercase">
          <Sparkles className="h-4 w-4 text-amber-600" />
          Main Stage &amp; Mandap
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-medium text-orange-800">
          <Flame className="h-3.5 w-3.5" />
          Warm Zone (Heaters · Elderly Priority)
        </div>
      </div>

      {/* Zone Tabs & Pagination */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-[#F4EFE6] p-1">
          {ZONE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleZoneChange(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                zoneFilter === tab.id
                  ? 'bg-white text-[#1C1917] shadow-sm'
                  : 'text-[#78716C] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs text-[#78716C]">
          <span>
            Page {safePage + 1} of {totalPages} ({filtered.length} tables)
          </span>
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="rounded-lg border border-[#E7E0D6] p-1.5 hover:bg-[#F4EFE6] disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="rounded-lg border border-[#E7E0D6] p-1.5 hover:bg-[#F4EFE6] disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Spatial Circular Table Grid + Dashed Red Conflict Arc Overlay */}
      <div className="relative">
        {visibleConflictArcs.length > 0 && (
          <svg
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
            viewBox="0 0 800 420"
            preserveAspectRatio="none"
          >
            {visibleConflictArcs.map((arc) => {
              const x1 = (arc.fromIdx % 4) * 200 + 100;
              const y1 = Math.floor(arc.fromIdx / 4) * 210 + 105;
              const x2 = (arc.toIdx % 4) * 200 + 100;
              const y2 = Math.floor(arc.toIdx / 4) * 210 + 105;
              const mx = (x1 + x2) / 2;
              const my = Math.min(y1, y2) - 45;
              return (
                <path
                  key={arc.key}
                  d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`}
                  fill="none"
                  stroke="#DC2626"
                  strokeWidth="2"
                  strokeDasharray="6 5"
                  opacity="0.7"
                />
              );
            })}
          </svg>
        )}

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {visibleTables.map((table) => (
            <CircularTableCard
              key={table.table_id}
              table={table}
              selected={table.table_id === selectedTableId}
              onClick={() => onSelectTable(table.table_id)}
            />
          ))}
        </div>
      </div>

      {/* Winter Draught Edge Footer */}
      <div className="mt-5 flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-xs font-medium text-sky-900">
        <span className="inline-flex items-center gap-1.5">
          <Snowflake className="h-3.5 w-3.5 text-sky-600" />
          Winter Draught Edge (Main Entrance Doors)
        </span>
        <span className="text-sky-700">Elderly guests kept away from Entrance Zone</span>
      </div>
    </section>
  );
}

function CircularTableCard({ table, selected, onClick }) {
  const seats = [];
  table.assigned_groups.forEach((grp, gIdx) => {
    const color = GROUP_COLORS[gIdx % GROUP_COLORS.length];
    for (let i = 0; i < grp.size; i++) {
      seats.push({
        color,
        elderly: i < grp.elderly_count,
      });
    }
  });
  while (seats.length < 8) {
    seats.push(null);
  }

  const zoneColors = {
    WARM: 'border-orange-200 bg-orange-50/50',
    STAGE: 'border-amber-200 bg-amber-50/40',
    ENTRANCE: 'border-sky-200 bg-sky-50/40',
  };

  return (
    <motion.button
      type="button"
      whileHover={{ y: -2 }}
      onClick={onClick}
      className={`group relative flex flex-col items-center rounded-2xl border p-3.5 text-center transition ${
        selected
          ? 'border-[#D97706] bg-amber-50/70 ring-2 ring-[#D97706]/30'
          : `${zoneColors[table.zone]} hover:border-amber-400`
      }`}
    >
      <div className="mb-1 flex w-full items-center justify-between text-[11px] font-semibold">
        <span className="rounded bg-white/90 px-1.5 py-0.5 text-[#78716C] shadow-xs">
          {table.zone}
        </span>
        {table.wheelchair_accessible && (
          <span className="rounded-full bg-sky-100 p-1 text-sky-700" title="Wheelchair Accessible">
            <Accessibility className="h-3 w-3" />
          </span>
        )}
      </div>

      {/* Circular Table with 8 radial seat dots */}
      <div className="relative my-1.5 flex h-24 w-24 items-center justify-center">
        <div className="flex h-14 w-14 flex-col items-center justify-center rounded-full border border-[#E7E0D6] bg-white shadow-xs">
          <span className="text-xs font-bold text-[#1C1917]">T{table.table_id}</span>
          <span className="text-[10px] tabular-nums text-[#78716C]">
            {table.occupied_seats}/8
          </span>
        </div>

        {seats.slice(0, 8).map((seat, idx) => {
          const angle = (idx / 8) * Math.PI * 2 - Math.PI / 2;
          const x = 48 + Math.cos(angle) * 38;
          const y = 48 + Math.sin(angle) * 38;
          return (
            <span
              key={idx}
              style={{
                left: `${x - 6}px`,
                top: `${y - 6}px`,
                backgroundColor: seat ? seat.color : '#E7E0D6',
              }}
              className={`absolute h-3 w-3 rounded-full transition ${
                seat?.elderly ? 'ring-2 ring-amber-400 ring-offset-1' : ''
              }`}
            />
          );
        })}
      </div>

      <p className="mt-1 line-clamp-1 text-[11px] text-[#78716C]">
        {table.assigned_groups.map((g) => g.name).join(' · ') || 'Empty Table'}
      </p>
    </motion.button>
  );
}
