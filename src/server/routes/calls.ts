import { Hono } from 'hono';
import { RoomServiceClient } from 'livekit-server-sdk';
import { z } from 'zod';
import { config } from '../config.js';
import { generateLiveKitToken } from '../livekit/token.js';
import { logger } from '../logger.js';
import { callStore } from '../services/call-store.js';
import { getCallHub } from '../ws/hub.js';

const historyQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
});

const roomService = new RoomServiceClient(
  config.livekit.url,
  config.livekit.apiKey,
  config.livekit.apiSecret,
);

export const callsRoutes = new Hono();

callsRoutes.get('/active', (c) => {
  return c.json({ calls: callStore.getActiveCalls() });
});

callsRoutes.get('/history', (c) => {
  const parsed = historyQuerySchema.safeParse({ limit: c.req.query('limit') });
  if (!parsed.success) {
    return c.json({ error: 'Invalid history query' }, 400);
  }

  return c.json({ calls: callStore.getHistory(parsed.data.limit) });
});

callsRoutes.get('/:id/transcript', (c) => {
  const call = callStore.getCallWithTranscript(c.req.param('id'));
  if (!call) {
    return c.json({ error: 'Call not found' }, 404);
  }

  return c.json(call);
});

callsRoutes.post('/:id/answer', async (c) => {
  const callId = c.req.param('id');
  const call = callStore.getCall(callId);
  if (!call) {
    return c.json({ error: 'Call not found' }, 404);
  }

  if (call.status !== 'ringing' && call.status !== 'answered') {
    return c.json({ error: `Call ${callId} is not answerable` }, 409);
  }

  let token = call.livekitToken;
  if (!token) {
    token = await generateLiveKitToken(call.roomName, `operator-${callId}`, {
      canPublish: false,
      canSubscribe: true,
    });
    callStore.setLiveKitAccess(callId, token, config.livekit.url);
  }

  const updated = call.status === 'answered' ? callStore.getCall(callId) : callStore.markAnswered(callId);
  if (!updated) {
    return c.json({ error: 'Call disappeared during answer' }, 500);
  }

  getCallHub().callAnswered(updated);
  return c.json({
    call: updated,
    roomName: updated.roomName,
    livekitUrl: updated.livekitUrl ?? config.livekit.url,
    token,
  });
});

callsRoutes.post('/:id/hangup', async (c) => {
  const callId = c.req.param('id');
  const call = callStore.getCall(callId);
  if (!call) {
    return c.json({ error: 'Call not found' }, 404);
  }

  try {
    const participants = await roomService.listParticipants(call.roomName);
    await Promise.all(
      participants.map((participant) => roomService.removeParticipant(call.roomName, participant.identity)),
    );
  } catch (error) {
    logger.warn({ error, callId }, 'Failed to remove one or more room participants during hangup');
  }

  const ended = callStore.markEnded(callId);
  if (ended) {
    getCallHub().callEnded(ended);
  }

  return c.json({ call: ended ?? call });
});