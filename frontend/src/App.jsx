import { useEffect, useState } from 'react';
import TopBar from './components/TopBar';
import HallFloorPlan from './components/HallFloorPlan';
import InspectorSidebar from './components/InspectorSidebar';
import LateRsvpModal from './components/LateRsvpModal';
import WorkflowDrawer from './components/WorkflowDrawer';
import { repairLateRsvp, solveHall } from './services/api';

const EMPTY_METRICS = {
  total_seated: 0,
  total_guests: 0,
  hard_conflicts: 0,
  warmth_score_pct: 100,
  wheelchair_satisfied: '0/0',
  elderly_warm_satisfied: '0/0',
};

export default function App() {
  const [tables, setTables] = useState([]);
  const [metrics, setMetrics] = useState(EMPTY_METRICS);
  const [conflicts, setConflicts] = useState([]);
  const [trace, setTrace] = useState([]);
  const [selectedTableId, setSelectedTableId] = useState(1);
  const [loading, setLoading] = useState(false);
  const [rsvpOpen, setRsvpOpen] = useState(false);
  const [workflowOpen, setWorkflowOpen] = useState(false);
  const [lastDiff, setLastDiff] = useState(null);

  const handleAutoSeat = async () => {
    setLoading(true);
    try {
      const data = await solveHall();
      setTables(data.tables);
      setMetrics(data.metrics);
      setConflicts(data.conflicts);
      setTrace(data.workflow_trace);
      setLastDiff(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleAutoSeat();
  }, []);

  const handleLateRsvp = async (newGroup) => {
    setLoading(true);
    try {
      const data = await repairLateRsvp(tables, newGroup);
      setTables(data.tables);
      setMetrics(data.metrics);
      setTrace(data.workflow_trace);
      setLastDiff(data.diff);
    } finally {
      setLoading(false);
    }
  };

  const selectedTable = tables.find((t) => t.table_id === selectedTableId) || null;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917]">
      <TopBar
        metrics={metrics}
        loading={loading}
        onAutoSeat={handleAutoSeat}
        onOpenLateRsvp={() => setRsvpOpen(true)}
        onOpenWorkflow={() => setWorkflowOpen(true)}
      />

      <main className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-[1fr_360px]">
        <HallFloorPlan
          tables={tables}
          selectedTableId={selectedTableId}
          onSelectTable={setSelectedTableId}
        />
        <InspectorSidebar
          metrics={metrics}
          conflicts={conflicts}
          selectedTable={selectedTable}
        />
      </main>

      <LateRsvpModal
        open={rsvpOpen}
        onClose={() => setRsvpOpen(false)}
        onSubmit={handleLateRsvp}
        diff={lastDiff}
        loading={loading}
      />

      <WorkflowDrawer
        open={workflowOpen}
        onClose={() => setWorkflowOpen(false)}
        trace={trace}
      />
    </div>
  );
}
