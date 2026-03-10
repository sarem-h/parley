import type { CallInfo, TranscriptEntry } from '../../shared/types';

interface TranscriptPanelProps {
  call: CallInfo | null;
  transcript: TranscriptEntry[];
}

export function TranscriptPanel({ call, transcript }: TranscriptPanelProps) {
  if (!call) {
    return (
      <div className="panel flex min-h-[26rem] items-center justify-center rounded-3xl p-8 text-center text-sm text-slate-400">
        Select a live call or a history entry to inspect the transcript stream.
      </div>
    );
  }

  return (
    <section className="panel scanlines relative min-h-[26rem] overflow-hidden rounded-3xl p-6">
      <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <div className="text-xs uppercase tracking-[0.28em] text-slate-400">Transcript Feed</div>
          <h2 className="mt-2 text-2xl font-semibold text-slate-100">{call.caller}</h2>
          <div className="mt-1 text-xs text-slate-400">{call.roomName}</div>
        </div>
        <div className="rounded-full border border-white/10 px-3 py-1 text-xs uppercase tracking-[0.22em] text-slate-300">
          {call.status}
        </div>
      </div>

      <div className="mt-6 space-y-3 overflow-y-auto pr-2">
        {transcript.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 p-5 text-sm text-slate-500">
            No transcript captured yet.
          </div>
        ) : (
          transcript.map((entry) => (
            <article
              key={entry.id}
              className={`rounded-2xl border px-4 py-3 ${
                entry.speaker === 'assistant'
                  ? 'border-[rgba(89,255,184,0.22)] bg-[rgba(89,255,184,0.05)]'
                  : 'border-white/10 bg-black/10'
              }`}
            >
              <div className="flex items-center justify-between gap-3 text-xs uppercase tracking-[0.18em] text-slate-400">
                <span>{entry.speaker}</span>
                <span>{new Date(entry.timestamp).toLocaleTimeString()}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-100">{entry.text}</p>
            </article>
          ))
        )}
      </div>
    </section>
  );
}