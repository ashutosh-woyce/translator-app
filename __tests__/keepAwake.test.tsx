import React from 'react';
import { useKeepAwake } from '../src/hooks/useKeepAwake';
import { renderApp } from '../testing/render';

function Holder({ on }: { on: boolean }) {
  useKeepAwake(on);
  return null;
}
const pair = (first: boolean, second: boolean) => (
  <>
    <Holder on={first} />
    <Holder on={second} />
  </>
);

test('one screen letting go does not undo another that still needs it', async () => {
  const { services, update } = await renderApp(pair(true, false));
  await update(pair(true, true));
  await update(pair(false, true));
  expect(services.speech.calls).toEqual(['keepAwake:true']);
  await update(pair(false, false));
  expect(services.speech.calls).toEqual(['keepAwake:true', 'keepAwake:false']);
});

test('handing over in one step ends with the screen awake', async () => {
  const { services, update } = await renderApp(pair(true, false));
  await update(pair(false, true));
  expect(services.speech.calls.at(-1)).toBe('keepAwake:true');
});
