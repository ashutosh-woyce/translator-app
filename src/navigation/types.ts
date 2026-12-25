import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabParams = {
  Speak: undefined;
  /** With a phrase, opens it in the current direction. */
  Type: { phrase?: { en: string; es: string } } | undefined;
  FaceToFace: undefined;
  Saved: undefined;
};

export type RootParams = {
  Tabs: NavigatorScreenParams<TabParams> | undefined;
  /** Shown alone, until someone has logged in. */
  Login: undefined;
  Settings: undefined;
  Licenses: undefined;
  /** Shown alone, until it has been completed once. */
  Setup: undefined;
};

declare global {
  // Types useNavigation() everywhere, as React Navigation documents.
  namespace ReactNavigation {
    interface RootParamList extends RootParams {}
  }
}
