import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import type { CallInfo, TranscriptEntry } from '../../shared/types.js';
import { config } from '../config.js';
import { callStore } from '../services/call-store.js';

class CallHub {
  constructor(private readonly io: SocketIOServer) {}

  snapshot(socketId?: string): void {
    const calls = callStore.getActiveCalls();
    if (socketId) {
      this.io.to(socketId).emit('CallsSnapshot', calls);
      return;
    }
    this.io.emit('CallsSnapshot', calls);
  }

  incomingCall(call: CallInfo): void {
    this.io.emit('IncomingCall', call);
  }

  callAnswered(call: CallInfo): void {
    this.io.emit('CallAnswered', call);
  }

  callEnded(call: CallInfo): void {
    this.io.emit('CallEnded', call);
  }

  transcript(entry: TranscriptEntry): void {
    this.io.emit('Transcript', entry);
  }
}

let ioInstance: SocketIOServer | null = null;
let hubInstance: CallHub | null = null;

export function createSocketServer(server: HttpServer): SocketIOServer {
  if (ioInstance) {
    return ioInstance;
  }

  ioInstance = new SocketIOServer(server, {
    cors: {
      origin: [`http://localhost:${config.webPort}`],
      credentials: true,
    },
  });

  ioInstance.on('connection', (socket) => {
    getCallHub().snapshot(socket.id);
  });

  hubInstance = new CallHub(ioInstance);
  return ioInstance;
}

export function getCallHub(): CallHub {
  if (!hubInstance) {
    throw new Error('Call hub has not been initialized');
  }

  return hubInstance;
}