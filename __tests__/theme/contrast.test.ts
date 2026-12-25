import { createTheme, type Colors } from '../../src/theme/tokens';
import { contrastRatio } from '../../src/utils/contrast';

test('computes WCAG contrast', () => {
  expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
  expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5);
});

const PAIRS: Array<[keyof Colors, keyof Colors]> = [
  ...(['background', 'card', 'sourceCard'] as const).flatMap(surface =>
    (['text', 'textSecondary', 'enText', 'esText', 'danger'] as const).map(
      ink => [ink, surface] as [keyof Colors, keyof Colors],
    ),
  ),
  ['text', 'neutral'],
  ['onStrong', 'strong'],
  ['onFill', 'enFill'],
  ['onFill', 'esFill'],
  ['text', 'halfEn'],
  ['enText', 'halfEn'],
  ['text', 'halfEs'],
  ['esText', 'halfEs'],
  ['textSecondary', 'tabBar'],
  ['tabActive', 'tabBar'],
  ['tabActive', 'tabPill'],
];

describe.each([
  ['light', 'ios'],
  ['light', 'android'],
  ['dark', 'ios'],
  ['dark', 'android'],
] as const)('%s theme on %s', (scheme, os) => {
  const { colors } = createTheme(scheme === 'dark', os);
  test.each(PAIRS)('%s is readable on %s', (ink, surface) => {
    expect(contrastRatio(colors[ink], colors[surface])).toBeGreaterThanOrEqual(4.5);
  });
});
