import { AccessToken } from 'livekit-server-sdk';
import { config } from '../config.js';

export function buildRoomName(callId: string): string {
  return `${config.livekit.roomPrefix}${callId}`;
}

export function extractCallId(roomName: string): string {
  return roomName.startsWith(config.livekit.roomPrefix)
    ? roomName.slice(config.livekit.roomPrefix.length)
    : roomName;
}

export async function generateLiveKitToken(
  roomName: string,
  identity: string,
  options?: {
    canPublish?: boolean;
    canSubscribe?: boolean;
    ttlSeconds?: number;
  },
): Promise<string> {
  const token = new AccessToken(config.livekit.apiKey, config.livekit.apiSecret, {
    identity,
    ttl: `${options?.ttlSeconds ?? 60 * 60 * 2}s`,
  });

  token.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish: options?.canPublish ?? false,
    canSubscribe: options?.canSubscribe ?? true,
  });

  return token.toJwt();
}