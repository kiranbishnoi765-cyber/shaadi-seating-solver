import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Clock, Workflow, X } from 'lucide-react';

export default function WorkflowDrawer({ open, onClose, trace }) {
  if (!open) return null;

  const totalMs = trace.reduce((sum, s) => sum + (s.duration_ms || 0), 0);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-xs">
        <motion.div
          initial={{ x: 360 }}
          animate={{ x: 0 }}
          exit={{ x: 360 }}
          className="flex h-full w-full max-w-md flex-col border-l border-[#E7E0D6] bg-white p-6 shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-[#E7E0D6] pb-4">
            <div className="flex items-center gap-2">
              <Workflow className="h-5 w-5 text-emerald-600" />
              <div>
                <h2 className="font-display text-lg font-bold text-[#1C1917]">
                  Step Functions Express Trace
                </h2>
                <p className="text-[11px] text-[#78716C]">
                  StartSyncExecution · Total {totalMs} ms
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-[#78716C] hover:bg-[#F4EFE6]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-6 space-y-4">
            {trace.map((step, idx) => (
              <div
                key={step.step}
                className="relative rounded-xl border border-emerald-200 bg-emerald-50/50 p-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span className="text-xs font-bold text-[#1C1917]">
                      {idx + 1}. {step.step}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-medium tabular-nums text-emerald-800">
                    <Clock className="h-3 w-3" />
                    {step.duration_ms} ms
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#78716C]">{step.detail}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
