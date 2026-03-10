import type { CallInfo } from '../../shared/types';

interface HistoryProps {
  calls: CallInfo[];
  selectedCallId: string | null;
  onSelect: (callId: string) => void;
}

export function History({ calls, selectedCallId, onSelect }: HistoryProps) {
  return (
    <section className="panel rounded-3xl p-5">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="text-xs uppercase tracking-[0.24em] text-slate-400">History</div>
          <h2 className="mt-2 text-lg font-semibold text-slate-100">Past Calls</h2>
        </div>
        <div className="text-xs text-slate-500">{calls.length} archived</div>
      </div>

      <div className="mt-4 space-y-2">
        {calls.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 p-4 text-sm text-slate-500">
            Ended calls will appear here.
          </div>
        ) : (
          calls.map((call) => (
            <button
              key={call.id}
              type="button"
              onClick={() => onSelect(call.id)}
              className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${
                selectedCallId === call.id
                  ? 'border-[var(--color-signal)] bg-[rgba(89,255,184,0.05)]'
                  : 'border-white/10 hover:border-white/20'
              }`}
            >
              <div>
                <div className="text-sm font-medium text-slate-100">{call.caller}</div>
                <div className="mt-1 text-xs text-slate-500">{new Date(call.endedAt ?? call.startedAt).toLocaleString()}</div>
              </div>
              <div className="text-xs uppercase tracking-[0.2em] text-slate-400">inspect</div>
            </button>
          ))
        )}
      </div>
    </section>
  );
}