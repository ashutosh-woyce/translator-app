import { TurboModuleRegistry, type CodegenTypes, type TurboModule } from 'react-native';

export type NativeSpeechEvent = {
  type: string;
  sessionId: string;
  text: string;
  level: number;
  code: string;
};

export interface Spec extends TurboModule {
  permission(): Promise<string>;
  requestPermission(): Promise<string>;
  status(locale: string): Promise<string>;
  download(locale: string): Promise<void>;
  start(sessionId: string, locale: string): Promise<void>;
  stop(): Promise<void>;
  cancel(): Promise<void>;
  setKeepAwake(on: boolean): Promise<void>;
  readonly onSpeechEvent: CodegenTypes.EventEmitter<NativeSpeechEvent>;
}

export default TurboModuleRegistry.get<Spec>('VozSpeech');
