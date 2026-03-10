import { AudioFrame } from '@livekit/rtc-node';
import * as sdk from 'microsoft-cognitiveservices-speech-sdk';
import { AudioByteStream, shortuuid, tts } from '@livekit/agents';

const SAMPLE_RATE = 24000;
const CHANNELS = 1;

export interface AzureTTSOptions {
  apiKey: string;
  region: string;
  voice: string;
}

export class AzureTTS extends tts.TTS {
  label = 'azure.TTS';

  constructor(private readonly options: AzureTTSOptions) {
    super(SAMPLE_RATE, CHANNELS, { streaming: false, alignedTranscript: false });
  }

  synthesize(text: string, connOptions?: never, abortSignal?: AbortSignal): tts.ChunkedStream {
    return new AzureChunkedStream(this, text, this.synthesizeBuffer(text, abortSignal), connOptions, abortSignal);
  }

  stream(): tts.SynthesizeStream {
    throw new Error('Azure TTS is used through the built-in LiveKit stream adapter');
  }

  async close(): Promise<void> {
    return;
  }

  private async synthesizeBuffer(text: string, abortSignal?: AbortSignal): Promise<ArrayBuffer> {
    const speechConfig = sdk.SpeechConfig.fromSubscription(this.options.apiKey, this.options.region);
    speechConfig.speechSynthesisVoiceName = this.options.voice;
    speechConfig.speechSynthesisOutputFormat = sdk.SpeechSynthesisOutputFormat.Raw24Khz16BitMonoPcm;

    const synthesizer = new sdk.SpeechSynthesizer(speechConfig);

    const stopSynthesis = () => {
      synthesizer.close();
    };

    abortSignal?.addEventListener('abort', stopSynthesis, { once: true });

    try {
      return await new Promise<ArrayBuffer>((resolve, reject) => {
        synthesizer.speakTextAsync(
          text,
          (result) => {
            if (result.reason === sdk.ResultReason.SynthesizingAudioCompleted) {
              resolve(result.audioData);
              return;
            }

            reject(new Error(result.errorDetails || 'Azure TTS synthesis failed'));
          },
          (error: string) => {
            reject(new Error(error));
          },
        );
      });
    } finally {
      abortSignal?.removeEventListener('abort', stopSynthesis);
      synthesizer.close();
    }
  }
}

class AzureChunkedStream extends tts.ChunkedStream {
  label = 'azure.ChunkedStream';

  constructor(
    ttsProvider: AzureTTS,
    text: string,
    private readonly request: Promise<ArrayBuffer>,
    connOptions?: never,
    abortSignal?: AbortSignal,
  ) {
    super(text, ttsProvider, connOptions, abortSignal);
  }

  protected async run(): Promise<void> {
    try {
      const requestId = shortuuid('azure_tts_');
      const stream = new AudioByteStream(SAMPLE_RATE, CHANNELS);
      const pcm = Buffer.from(await this.request);
      const frames = [...stream.write(Uint8Array.from(pcm).buffer), ...stream.flush()];

      let lastFrame: AudioFrame | null = null;
      const flushLastFrame = (final: boolean) => {
        if (!lastFrame) {
          return;
        }

        this.queue.put({
          requestId,
          segmentId: requestId,
          frame: lastFrame,
          final,
        });
        lastFrame = null;
      };

      for (const frame of frames) {
        flushLastFrame(false);
        lastFrame = frame;
      }

      flushLastFrame(true);
    } finally {
      this.queue.close();
    }
  }
}