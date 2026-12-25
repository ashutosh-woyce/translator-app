import React from 'react';
import { EmptyState } from '../components/EmptyState';
import { MainHeader } from '../components/MainHeader';
import { Screen } from '../components/Screen';

/** Temporary: Task 10 builds this screen. */
export function FaceToFaceScreen() {
  return (
    <Screen header={<MainHeader />}>
      <EmptyState icon="faceToFace" message="Not built yet (task 10)" />
    </Screen>
  );
}
