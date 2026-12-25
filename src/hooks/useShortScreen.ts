import { useWindowDimensions } from 'react-native';

/** Small phones, split screen, and phones turned sideways: controls shrink so that the words get the room. */
export function useShortScreen() {
  return useWindowDimensions().height < 640;
}
