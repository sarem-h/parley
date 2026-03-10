import type { CallInfo } from '../../shared/types';

function durationLabel(call: CallInfo): string {
  const start = new Date(call.answeredAt ?? call.startedAt).getTime();
  const end = new Date(call.endedAt ?? new Date().toISOString()).getTime();
  const totalSeconds = Math.max(0, Math.floor((end - start) / 1000));
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

interface CallCardProps {
  call: CallInfo;
  selected: boolean;
  busy: boolean;
  onSelect: () => void;
  onAnswer: () => void;
  onHangup: () => void;
}

export function CallCard({ call, selected, busy, onSelect, onAnswer, onHangup }: CallCardProps) {
  const statusTone = call.status === 'ringing' ? 'text-[var(--color-warning)]' : 'text-[var(--color-signal)]';

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`panel relative w-full rounded-2xl p-4 text-left transition hover:-translate-y-0.5 ${
        selected ? 'border-[var(--color-signal)] shadow-[0_0_0_1px_rgba(89,255,184,0.3)]' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-slate-400">
            <span className={`inline-flex h-2.5 w-2.5 rounded-full ${statusTone} bg-current ${call.status !== 'ended' ? 'animate-pulse' : ''}`} />
            {call.status}
          </div>
          <div className="mt-2 text-lg font-semibold text-slate-100">{call.caller}</div>
          <div className="mt-1 text-xs text-slate-400">room {call.roomName}</div>
        </div>

        <div className="text-right text-xs text-slate-400">
          <div>{new Date(call.startedAt).toLocaleDateString()}</div>
          <div className="mt-1 text-sm text-slate-200">{durationLabel(call)}</div>
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        {call.status === 'ringing' ? (
          <button
            type="button"
            disabled={busy}
            onClick={(event) => {
              event.stopPropagation();
              onAnswer();
            }}
            className="rounded-full border border-[var(--color-signal)] px-3 py-1 text-xs uppercase tracking-[0.2em] text-[var(--color-signal)] transition hover:bg-[rgba(89,255,184,0.08)] disabled:opacity-50"
          >
            {busy ? '...' : 'Answer'}
          </button>
        ) : null}

        {call.status !== 'ended' ? (
          <button
            type="button"
            disabled={busy}
            onClick={(event) => {
              event.stopPropagation();
              onHangup();
            }}
            className="rounded-full border border-[rgba(255,123,114,0.5)] px-3 py-1 text-xs uppercase tracking-[0.2em] text-[var(--color-alert)] transition hover:bg-[rgba(255,123,114,0.08)] disabled:opacity-50"
          >
            Hangup
          </button>
        ) : null}
      </div>
    </button>
  );
}