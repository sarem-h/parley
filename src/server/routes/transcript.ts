import { Hono } from 'hono';
import { z } from 'zod';
import type { TranscriptEvent } from '../../shared/types.js';
import { callStore } from '../services/call-store.js';
import { getCallHub } from '../ws/hub.js';

const transcriptSchema = z.object({
  callId: z.string().min(1).optional(),
  callSid: z.string().min(1).optional(),
  speaker: z.enum(['caller', 'assistant', 'system']),
  text: z.string().min(1),
  timestamp: z.string().datetime().optional(),
  isFinal: z.boolean().optional().default(true),
});

export const transcriptRoutes = new Hono();

transcriptRoutes.post('/', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = transcriptSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid transcript payload', details: parsed.error.flatten() }, 400);
  }

  const callId = parsed.data.callId ?? parsed.data.callSid;
  if (!callId) {
    return c.json({ error: 'callId is required' }, 400);
  }

  const call = callStore.getCall(callId);
  if (!call) {
    return c.json({ error: 'Unknown call' }, 404);
  }

  const event: TranscriptEvent = {
    callId,
    speaker: parsed.data.speaker,
    text: parsed.data.text,
    timestamp: parsed.data.timestamp ?? new Date().toISOString(),
    isFinal: parsed.data.isFinal,
  };

  const transcript = callStore.addTranscript(event);
  getCallHub().transcript(transcript);

  return c.json({ transcript }, 201);
});