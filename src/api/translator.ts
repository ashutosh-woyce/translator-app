import { guard } from './errors';
import type { Spec } from './specs/NativeTranslator';
import { toStatus } from './speech';
import type { TranslatorApi } from './types';

export function createTranslatorApi(native: Spec): TranslatorApi {
  return {
    status: () => guard(async () => toStatus(await native.status())),
    download: allowCellular => guard(() => native.download(allowCellular)),
    translate: (text, from, to) => guard(() => native.translate(text, from, to)),
  };
}
