import { TurboModuleRegistry, type TurboModule } from 'react-native';

export interface Spec extends TurboModule {
  installedLocales(): Promise<Array<string>>;
  speak(text: string, locale: string, rate: number): Promise<string>;
  stop(): Promise<void>;
  openVoiceInstaller(): Promise<boolean>;
}

export default TurboModuleRegistry.get<Spec>('VozPlayback');
