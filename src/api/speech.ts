import { guard, toErrorCode } from './errors';
import type { NativeSpeechEvent, Spec } from './specs/NativeSpeech';
import {
  PERMISSIONS,
  RESOURCE_STATUSES,
  type Permission,
  type ResourceStatus,
  type SpeechApi,
  type SpeechEvent,
} from './types';

export function toStatus(value: string): ResourceStatus {
  return RESOURCE_STATUSES.find(known => known === value) ?? 'unsupported';
}

function toPermission(value: string): Permission {
  return PERMISSIONS.find(known => known === value) ?? 'denied';
}

function toEvent(raw: NativeSpeechEvent): SpeechEvent {
  const { sessionId } = raw;
  switch (raw.type) {
    case 'partial':
    case 'final':
      return { type: raw.type, sessionId, text: raw.text };
    case 'level':
      return { type: 'level', sessionId, level: raw.level };
    default:
      return { type: 'error', sessionId, code: toErrorCode(raw.code) };
  }
}

export function createSpeechApi(native: Spec): SpeechApi {
  return {
    permission: () => guard(async () => toPermission(await native.permission())),
    requestPermission: () => guard(async () => toPermission(await native.requestPermission())),
    status: locale => guard(async () => toStatus(await native.status(locale))),
    download: locale => guard(() => native.download(locale)),
    start: (sessionId, locale) => guard(() => native.start(sessionId, locale)),
    stop: () => guard(() => native.stop()),
    cancel: () => guard(() => native.cancel()),
    setKeepAwake: on => guard(() => native.setKeepAwake(on)),
    subscribe: fn => {
      const subscription = native.onSpeechEvent(raw => fn(toEvent(raw)));
      return () => subscription.remove();
    },
  };
}
