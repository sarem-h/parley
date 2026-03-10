import * as sdk from 'microsoft-cognitiveservices-speech-sdk';
import { mergeFrames, stt } from '@livekit/agents';

export interface AzureSTTOptions {
  apiKey: string;
  region: string;
  recognitionLanguage: string;
}

export class AzureSTT extends stt.STT {
  label = 'azure.STT';

  constructor(private readonly options: AzureSTTOptions) {
    super({ streaming: false, interimResults: false, alignedTranscript: false });
  }

  async _recognize(buffer: Parameters<stt.STT['_recognize']>[0]): Promise<stt.SpeechEvent> {
    const mergedFrame = mergeFrames(buffer);
    const audioData = Buffer.from(
      mergedFrame.data.buffer,
      mergedFrame.data.byteOffset,
      mergedFrame.data.byteLength,
    );

    const format = sdk.AudioStreamFormat.getWaveFormatPCM(
      mergedFrame.sampleRate,
      16,
      mergedFrame.channels,
    );
    const pushStream = sdk.AudioInputStream.createPushStream(format);
    pushStream.write(Uint8Array.from(audioData).buffer);
    pushStream.close();

    const speechConfig = sdk.SpeechConfig.fromSubscription(this.options.apiKey, this.options.region);
    speechConfig.speechRecognitionLanguage = this.options.recognitionLanguage;
    speechConfig.setProperty(sdk.PropertyId.SpeechServiceConnection_EndSilenceTimeoutMs, '300');
    speechConfig.setProperty(sdk.PropertyId.SpeechServiceConnection_InitialSilenceTimeoutMs, '5000');

    const audioConfig = sdk.AudioConfig.fromStreamInput(pushStream);
    const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);

    const result = await new Promise<sdk.SpeechRecognitionResult>((resolve, reject) => {
      recognizer.recognizeOnceAsync(resolve, reject);
    }).finally(() => {
      recognizer.close();
    });

    const text = result.reason === sdk.ResultReason.RecognizedSpeech ? result.text.trim() : '';
    const durationSeconds = mergedFrame.samplesPerChannel / mergedFrame.sampleRate;

    return {
      type: stt.SpeechEventType.FINAL_TRANSCRIPT,
      alternatives: [
        {
          text,
          language: this.options.recognitionLanguage,
          startTime: 0,
          endTime: durationSeconds,
          confidence: 1,
        },
      ],
    };
  }

  stream(): stt.SpeechStream {
    throw new Error('Azure STT streaming is delegated to LiveKit VAD wrapping over recognizeOnce');
  }
}