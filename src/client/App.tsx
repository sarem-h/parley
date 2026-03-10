import { CallCard } from './components/CallCard';
import { History } from './components/History';
import { TranscriptPanel } from './components/TranscriptPanel';
import { useCalls } from './hooks/useCalls';

function statusLabel(state: ReturnType<typeof useCalls>['connectionState']): string {
  switch (state) {
    case 'connected':
      return 'socket online';
    case 'connecting':
      return 'syncing';
    default:
      return 'offline';
  }
}

export function App() {
  const {
    activeCalls,
    history,
    selectedCall,
    selectedCallId,
    selectedTranscript,
    connectionState,
    loading,
    error,
    busyCallId,
    setSelectedCallId,
    answerCall,
    hangupCall,
  } = useCalls();

  return (
    <main className="mx-auto min-h-screen max-w-[1500px] px-4 py-6 sm:px-6 lg:px-10">
      <div className="mb-6 grid gap-4 lg:grid-cols-[1.3fr_0.9fr_0.8fr]">
        <section className="panel rounded-3xl p-5">
          <div className="text-xs uppercase tracking-[0.26em] text-slate-400">Parley Console</div>
          <h1 className="mt-3 text-3xl font-semibold text-slate-50">Live voice orchestration</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
            Minimal operator surface for active call monitoring, transcript inspection, and post-call review.
          </p>
        </section>

        <section className="panel rounded-3xl p-5">
          <div className="text-xs uppercase tracking-[0.26em] text-slate-400">Socket State</div>
          <div className="mt-3 flex items-center gap-3 text-lg text-slate-100">
            <span
              className={`inline-flex h-3 w-3 rounded-full ${
                connectionState === 'connected'
                  ? 'bg-[var(--color-signal)]'
                  : connectionState === 'connecting'
                    ? 'bg-[var(--color-warning)]'
                    : 'bg-[var(--color-alert)]'
              } ${connectionState !== 'disconnected' ? 'animate-pulse' : ''}`}
            />
            {statusLabel(connectionState)}
          </div>
          <div className="mt-4 text-xs text-slate-500">api: localhost:7003 · web: localhost:7001</div>
        </section>

        <section className="panel rounded-3xl p-5">
          <div className="text-xs uppercase tracking-[0.26em] text-slate-400">Current Load</div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 p-3">
              <div className="text-xs text-slate-500">active</div>
              <div className="mt-2 text-2xl text-slate-50">{activeCalls.length}</div>
            </div>
            <div className="rounded-2xl border border-white/10 p-3">
              <div className="text-xs text-slate-500">history</div>
              <div className="mt-2 text-2xl text-slate-50">{history.length}</div>
            </div>
          </div>
        </section>
      </div>

      {error ? (
        <div className="mb-4 rounded-2xl border border-[rgba(255,123,114,0.4)] bg-[rgba(255,123,114,0.08)] px-4 py-3 text-sm text-[var(--color-alert)]">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[420px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <section className="panel rounded-3xl p-5">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Active Calls</div>
                <h2 className="mt-2 text-lg font-semibold text-slate-100">In progress</h2>
              </div>
              <div className="text-xs text-slate-500">{loading ? 'loading' : `${activeCalls.length} live`}</div>
            </div>

            <div className="mt-4 space-y-3">
              {activeCalls.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-sm text-slate-500">
                  No active calls. The dashboard will light up when LiveKit emits a new room.
                </div>
              ) : (
                activeCalls.map((call) => (
                  <CallCard
                    key={call.id}
                    call={call}
                    selected={selectedCallId === call.id}
                    busy={busyCallId === call.id}
                    onSelect={() => setSelectedCallId(call.id)}
                    onAnswer={() => answerCall(call.id)}
                    onHangup={() => hangupCall(call.id)}
                  />
                ))
              )}
            </div>
          </section>

          <History calls={history} selectedCallId={selectedCallId} onSelect={setSelectedCallId} />
        </aside>

        <TranscriptPanel call={selectedCall} transcript={selectedTranscript} />
      </div>
    </main>
  );
}