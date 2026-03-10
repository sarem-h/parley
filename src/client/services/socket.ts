import { io, type Socket } from 'socket.io-client';
import type { CallInfo, TranscriptEntry } from '../../shared/types';

export type ConnectionState = 'connecting' | 'connected' | 'disconnected';

type ServerEvents = {
  CallsSnapshot: (calls: CallInfo[]) => void;
  IncomingCall: (call: CallInfo) => void;
  CallAnswered: (call: CallInfo) => void;
  CallEnded: (call: CallInfo) => void;
  Transcript: (entry: TranscriptEntry) => void;
};

class SocketService {
  private socket: Socket<ServerEvents> | null = null;

  connect(): Socket<ServerEvents> {
    if (this.socket) {
      return this.socket;
    }

    this.socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    return this.socket;
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
  }
}

export const socketService = new SocketService();