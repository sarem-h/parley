import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).optional().default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(7003),
  WEB_PORT: z.coerce.number().int().min(1).max(65535).default(7001),
  BASE_URL: z.string().url().optional(),
  LIVEKIT_URL: z.string().min(1),
  LIVEKIT_API_KEY: z.string().min(1),
  LIVEKIT_API_SECRET: z.string().min(1),
  LIVEKIT_ROOM_PREFIX: z.string().min(1).default('parley-'),
  AZURE_OPENAI_ENDPOINT: z.string().url(),
  AZURE_OPENAI_KEY: z.string().min(1),
  AZURE_OPENAI_DEPLOYMENT: z.string().min(1).default('gpt-4o-mini'),
  AZURE_OPENAI_API_VERSION: z.string().min(1).default('2025-01-01-preview'),
  AZURE_SPEECH_KEY: z.string().min(1),
  AZURE_SPEECH_REGION: z.string().min(1),
  AZURE_SPEECH_RECOGNITION_LANGUAGE: z.string().min(1).default('en-US'),
  AZURE_SPEECH_VOICE: z.string().min(1).default('en-US-AvaMultilingualNeural'),
  AGENT_GREETING: z.string().min(1).default('Hello. You have reached Parley. How can I help you today?'),
  LOG_LEVEL: z.string().optional(),
});

const env = envSchema.parse(process.env);

export const config = {
  env: env.NODE_ENV,
  port: env.PORT,
  webPort: env.WEB_PORT,
  baseUrl: env.BASE_URL ?? `http://localhost:${env.PORT}/api`,
  dbPath: path.resolve(process.cwd(), 'db', 'parley.db'),
  livekit: {
    url: env.LIVEKIT_URL,
    apiKey: env.LIVEKIT_API_KEY,
    apiSecret: env.LIVEKIT_API_SECRET,
    roomPrefix: env.LIVEKIT_ROOM_PREFIX,
  },
  azureOpenAI: {
    endpoint: env.AZURE_OPENAI_ENDPOINT,
    apiKey: env.AZURE_OPENAI_KEY,
    deployment: env.AZURE_OPENAI_DEPLOYMENT,
    apiVersion: env.AZURE_OPENAI_API_VERSION,
  },
  azureSpeech: {
    key: env.AZURE_SPEECH_KEY,
    region: env.AZURE_SPEECH_REGION,
    recognitionLanguage: env.AZURE_SPEECH_RECOGNITION_LANGUAGE,
    voice: env.AZURE_SPEECH_VOICE,
  },
  agentGreeting: env.AGENT_GREETING,
} as const;