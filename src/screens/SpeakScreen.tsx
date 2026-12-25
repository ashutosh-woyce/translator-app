import React from 'react';
import { MainHeader } from '../components/MainHeader';
import { Screen } from '../components/Screen';
import { ProofScreen } from './ProofScreen';

/** Temporary: shows the speech test tools until Task 9 builds this screen. */
export function SpeakScreen() {
  return (
    <Screen header={<MainHeader />}>
      <ProofScreen />
    </Screen>
  );
}
