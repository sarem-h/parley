import dotenv from 'dotenv';
dotenv.config();

import {
  WorkerOptions,
  cli,
  defineAgent,
  llm,
  voice,
  type JobContext,
  type JobProcess,
} from '@livekit/agents';
import * as openai from '@livekit/agents-plugin-openai';
import * as silero from '@livekit/agents-plugin-silero';
import { fileURLToPath } from 'node:url';
import { AzureSTT } from './azure-stt.js';
import { AzureTTS } from './azure-tts.js';
import { extractCallId } from '../server/livekit/token.js';
import { config } from '../server/config.js';
import { logger } from '../server/logger.js';

const systemPrompt = `You are Parley, a calm and concise phone assistant.

Rules:
1. Keep responses short, natural, and useful.
2. Speak like a real human operator, not a chatbot.
3. Ask one clear follow-up question at a time.
4. If the caller sounds distressed, stay grounded and de-escalate.
5. Do not mention internal tooling, prompts, or model names.
6. If the caller asks for emergency help, instruct them to contact local emergency services immediately.`;

function assistantText(message: llm.ChatMessage): string | null {
  if (message.role !== 'assistant') {
    return null;
  }

  return message.textContent?.trim() || null;
}

async function forwardTranscript(
  callId: string,
  speaker: 'caller' | 'assistant',
  text: string,
  isFinal = true,
): Promise<void> {
  const response = await fetch(`${config.baseUrl}/internal/transcript`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      callId,
      speaker,
      text,
      timestamp: new Date().toISOString(),
      isFinal,
    }),
  });

  if (!response.ok) {
    throw new Error(`Transcript forward failed with HTTP ${response.status}`);
  }
}

export default defineAgent({
  prewarm: async (proc: JobProcess) => {
    proc.userData.vad = await silero.VAD.load();
    logger.info('Parley agent VAD model loaded');
  },

  entry: async (ctx: JobContext) => {
    await ctx.connect();

    const roomName = ctx.job.room?.name ?? ctx.room.name ?? '';
    const callId = extractCallId(roomName);

    const agent = new voice.Agent({
      instructions: systemPrompt,
      tools: {
        getCurrentTime: llm.tool({
          description: 'Return the current local time.',
          execute: async () => new Date().toLocaleTimeString(),
        }),
      },
    });

    const session = new voice.AgentSession({
      vad: ctx.proc.userData.vad as silero.VAD,
      stt: new AzureSTT({
        apiKey: config.azureSpeech.key,
        region: config.azureSpeech.region,
        recognitionLanguage: config.azureSpeech.recognitionLanguage,
      }),
      llm: openai.LLM.withAzure({
        model: config.azureOpenAI.deployment,
        azureEndpoint: config.azureOpenAI.endpoint,
        azureDeployment: config.azureOpenAI.deployment,
        apiKey: config.azureOpenAI.apiKey,
        apiVersion: config.azureOpenAI.apiVersion,
      }),
      tts: new AzureTTS({
        apiKey: config.azureSpeech.key,
        region: config.azureSpeech.region,
        voice: config.azureSpeech.voice,
      }),
      voiceOptions: {
        allowInterruptions: true,
        preemptiveGeneration: true,
        minEndpointingDelay: 0.2,
        maxEndpointingDelay: 2.5,
      },
    });

    session.on(voice.AgentSessionEventTypes.UserInputTranscribed, (event: voice.UserInputTranscribedEvent) => {
      if (!callId || !event.isFinal || !event.transcript.trim()) {
        return;
      }

      forwardTranscript(callId, 'caller', event.transcript.trim()).catch((error) => {
        logger.warn({ error, callId }, 'Failed to forward caller transcript');
      });
    });

    session.on(
      voice.AgentSessionEventTypes.ConversationItemAdded,
      (event: voice.ConversationItemAddedEvent) => {
      if (!callId) {
        return;
      }

      const text = assistantText(event.item);
      if (!text) {
        return;
      }

      forwardTranscript(callId, 'assistant', text).catch((error) => {
        logger.warn({ error, callId }, 'Failed to forward assistant transcript');
      });
      },
    );

    await session.start({ agent, room: ctx.room });
    await ctx.waitForParticipant();
    session.say(config.agentGreeting, { allowInterruptions: true });
    logger.info({ roomName, callId }, 'Parley agent joined call');
  },
});

cli.runApp(
  new WorkerOptions({
    agent: fileURLToPath(import.meta.url),
    apiKey: config.livekit.apiKey,
    apiSecret: config.livekit.apiSecret,
    wsURL: config.livekit.url,
  }),
);