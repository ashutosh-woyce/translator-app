import { TurboModuleRegistry, type TurboModule } from 'react-native';

export interface Spec extends TurboModule {
  status(): Promise<string>;
  download(allowCellular: boolean): Promise<void>;
  translate(text: string, from: string, to: string): Promise<string>;
}

export default TurboModuleRegistry.get<Spec>('VozTranslator');
