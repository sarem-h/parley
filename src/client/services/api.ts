import type { CallInfo, CallWithTranscript } from '../../shared/types';

async function requestJson<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || `HTTP ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export const api = {
  async getActiveCalls(): Promise<CallInfo[]> {
    const response = await requestJson<{ calls: CallInfo[] }>('/api/calls/active');
    return response.calls;
  },

  async getHistory(limit = 50): Promise<CallInfo[]> {
    const response = await requestJson<{ calls: CallInfo[] }>(`/api/calls/history?limit=${limit}`);
    return response.calls;
  },

  async getCallTranscript(callId: string): Promise<CallWithTranscript> {
    return requestJson<CallWithTranscript>(`/api/calls/${callId}/transcript`);
  },

  async answerCall(callId: string): Promise<{
    call: CallInfo;
    roomName: string;
    livekitUrl: string;
    token: string;
  }> {
    return requestJson(`/api/calls/${callId}/answer`, { method: 'POST' });
  },

  async hangupCall(callId: string): Promise<{ call: CallInfo }> {
    return requestJson(`/api/calls/${callId}/hangup`, { method: 'POST' });
  },
};