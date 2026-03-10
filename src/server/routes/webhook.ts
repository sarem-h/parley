import { Hono } from 'hono';
import { RoomServiceClient, WebhookReceiver } from 'livekit-server-sdk';
import type { CallInfo } from '../../shared/types.js';
import { config } from '../config.js';
import { buildRoomName, extractCallId, generateLiveKitToken } from '../livekit/token.js';
import { logger } from '../logger.js';
import { callStore } from '../services/call-store.js';
import { getCallHub } from '../ws/hub.js';

const webhookReceiver = new WebhookReceiver(config.livekit.apiKey, config.livekit.apiSecret);
const roomService = new RoomServiceClient(
  config.livekit.url,
  config.livekit.apiKey,
  config.livekit.apiSecret,
);

function extractCallerFromIdentity(identity: string | undefined): string {
  if (!identity) {
    return 'Unknown Caller';
  }

  return identity.startsWith('sip_') ? identity.slice(4) : identity;
}

async function createCallIfNeeded(callId: string, roomName: string, caller: string): Promise<CallInfo> {
  const existing = callStore.getCall(callId);
  if (existing) {
    return existing;
  }

  const token = await generateLiveKitToken(roomName, `operator-${callId}`, {
    canPublish: false,
    canSubscribe: true,
  }).catch((error) => {
    logger.warn({ error, callId }, 'Failed to pre-generate monitor token');
    return null;
  });

  return callStore.createCall({
    id: callId,
    roomName,
    caller,
    status: 'ringing',
    startedAt: new Date().toISOString(),
    answeredAt: null,
    endedAt: null,
    livekitToken: token,
    livekitUrl: token ? config.livekit.url : null,
  });
}

async function shouldEndCall(callId: string): Promise<boolean> {
  const roomName = buildRoomName(callId);

  try {
    const participants = await roomService.listParticipants(roomName);
    const realParticipants = participants.filter((participant) => {
      const identity = participant.identity ?? '';
      return !identity.startsWith('parley-agent') && !identity.startsWith('operator-');
    });

    return realParticipants.length === 0;
  } catch {
    return true;
  }
}

export const webhookRoutes = new Hono();

webhookRoutes.post('/', async (c) => {
  const authHeader = c.req.header('authorization');
  const rawBody = await c.req.text();

  if (!rawBody) {
    return c.body(null, 200);
  }

  let event: any;
  try {
    event = await webhookReceiver.receive(rawBody, authHeader);
  } catch {
    try {
      event = JSON.parse(rawBody);
    } catch {
      logger.warn('Ignoring invalid LiveKit webhook payload');
      return c.body(null, 200);
    }
  }

  const roomName = event.room?.name ?? event.participant?.room ?? event.ingressInfo?.roomName ?? '';
  const callId = extractCallId(roomName);
  if (!callId) {
    return c.body(null, 200);
  }

  const eventType = event.event ?? 'unknown';
  logger.info({ eventType, callId }, 'Processed LiveKit webhook event');

  switch (eventType) {
    case 'room_started':
    case 'room_created':
    case 'ingress_started':
    case 'ingress_created': {
      const call = await createCallIfNeeded(
        callId,
        roomName || buildRoomName(callId),
        extractCallerFromIdentity(event.participant?.identity ?? event.ingressInfo?.participantIdentity),
      );
      getCallHub().incomingCall(call);
      break;
    }

    case 'participant_joined': {
      const existing = await createCallIfNeeded(
        callId,
        roomName || buildRoomName(callId),
        extractCallerFromIdentity(event.participant?.identity),
      );
      const updated = callStore.updateCaller(callId, extractCallerFromIdentity(event.participant?.identity));
      getCallHub().incomingCall(updated ?? existing);
      break;
    }

    case 'participant_left': {
      if (await shouldEndCall(callId)) {
        const ended = callStore.markEnded(callId);
        if (ended) {
          getCallHub().callEnded(ended);
        }
      }
      break;
    }

    case 'room_finished':
    case 'room_ended':
    case 'ingress_ended':
    case 'ingress_deleted': {
      const ended = callStore.markEnded(callId);
      if (ended) {
        getCallHub().callEnded(ended);
      }
      break;
    }
  }

  return c.body(null, 200);
});