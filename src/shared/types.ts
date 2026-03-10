export const callStatuses = ['ringing', 'answered', 'ended'] as const;

export type CallStatus = (typeof callStatuses)[number];

export type Speaker = 'caller' | 'assistant' | 'system';

export interface CallInfo {
  id: string;
  roomName: string;
  caller: string;
  status: CallStatus;
  startedAt: string;
  answeredAt?: string | null;
  endedAt?: string | null;
  livekitToken?: string | null;
  livekitUrl?: string | null;
}

export interface TranscriptEntry {
  id: number;
  callId: string;
  speaker: Speaker;
  text: string;
  timestamp: string;
  isFinal: boolean;
}

export interface TranscriptEvent {
  callId: string;
  speaker: Speaker;
  text: string;
  timestamp: string;
  isFinal: boolean;
}

export interface CallWithTranscript extends CallInfo {
  transcript: TranscriptEntry[];
}