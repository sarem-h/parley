import { useEffect, useMemo, useState } from 'react';
import type { CallInfo, TranscriptEntry } from '../../shared/types';
import { api } from '../services/api';
import { socketService, type ConnectionState } from '../services/socket';

function mergeCall(list: CallInfo[], nextCall: CallInfo): CallInfo[] {
  const filtered = list.filter((call) => call.id !== nextCall.id);
  return [nextCall, ...filtered].sort((left, right) => right.startedAt.localeCompare(left.startedAt));
}

function removeCall(list: CallInfo[], callId: string): CallInfo[] {
  return list.filter((call) => call.id !== callId);
}

export function useCalls() {
  const [activeCalls, setActiveCalls] = useState<CallInfo[]>([]);
  const [history, setHistory] = useState<CallInfo[]>([]);
  const [transcripts, setTranscripts] = useState<Record<string, TranscriptEntry[]>>({});
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyCallId, setBusyCallId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const socket = socketService.connect();

    const load = async () => {
      try {
        const [active, past] = await Promise.all([api.getActiveCalls(), api.getHistory()]);
        if (!mounted) {
          return;
        }

        setActiveCalls(active);
        setHistory(past);
        setSelectedCallId((current) => current ?? active[0]?.id ?? past[0]?.id ?? null);
        setError(null);
      } catch (loadError) {
        if (!mounted) {
          return;
        }

        setError(loadError instanceof Error ? loadError.message : 'Failed to load calls');
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    load().catch(() => undefined);

    socket.on('connect', () => setConnectionState('connected'));
    socket.on('disconnect', () => setConnectionState('disconnected'));
    socket.on('connect_error', () => setConnectionState('disconnected'));

    socket.on('CallsSnapshot', (calls) => {
      setActiveCalls(calls);
      setSelectedCallId((current) => current ?? calls[0]?.id ?? null);
    });

    socket.on('IncomingCall', (call) => {
      setActiveCalls((current) => mergeCall(current, call));
      setHistory((current) => removeCall(current, call.id));
      setSelectedCallId((current) => current ?? call.id);
    });

    socket.on('CallAnswered', (call) => {
      setActiveCalls((current) => mergeCall(current, call));
    });

    socket.on('CallEnded', (call) => {
      setActiveCalls((current) => removeCall(current, call.id));
      setHistory((current) => mergeCall(current, call));
      setSelectedCallId((current) => current ?? call.id);
    });

    socket.on('Transcript', (entry) => {
      setTranscripts((current) => ({
        ...current,
        [entry.callId]: [...(current[entry.callId] ?? []), entry],
      }));
    });

    return () => {
      mounted = false;
      socket.removeAllListeners();
      socketService.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!selectedCallId || transcripts[selectedCallId]) {
      return;
    }

    let cancelled = false;
    api.getCallTranscript(selectedCallId)
      .then((call) => {
        if (cancelled) {
          return;
        }

        setTranscripts((current) => ({
          ...current,
          [selectedCallId]: call.transcript,
        }));
      })
      .catch((transcriptError) => {
        if (!cancelled) {
          setError(transcriptError instanceof Error ? transcriptError.message : 'Failed to load transcript');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCallId, transcripts]);

  const selectedCall = useMemo(() => {
    return [...activeCalls, ...history].find((call) => call.id === selectedCallId) ?? null;
  }, [activeCalls, history, selectedCallId]);

  const selectedTranscript = selectedCallId ? transcripts[selectedCallId] ?? [] : [];

  const answerCall = async (callId: string) => {
    setBusyCallId(callId);
    try {
      const response = await api.answerCall(callId);
      setActiveCalls((current) => mergeCall(current, response.call));
    } finally {
      setBusyCallId(null);
    }
  };

  const hangupCall = async (callId: string) => {
    setBusyCallId(callId);
    try {
      const response = await api.hangupCall(callId);
      setActiveCalls((current) => removeCall(current, callId));
      setHistory((current) => mergeCall(current, response.call));
    } finally {
      setBusyCallId(null);
    }
  };

  return {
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
  };
}