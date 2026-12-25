import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Outline icons from the prototype, on a 24 x 24 grid. */
const PATHS = {
  speak: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  type: 'M4 6h16M4 12h16M4 18h10',
  faceToFace: 'M4 5h11v8H9l-5 4zM15 9h5v10l-4-3h-5v-3',
  saved: 'M6 4h12v16l-6-4-6 4z',
  swap: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  back: 'M15 5l-7 7 7 7',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10',
  mail: 'M3.5 6h17v12h-17zM4 6.5l8 6.5 8-6.5',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  show: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z',
  hide: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7zM4 20L20 4',
  stop: '',
};
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color: string }) {
  if (name === 'stop') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
        <Rect x={5} y={5} width={14} height={14} rx={3} />
      </Svg>
    );
  }
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d={PATHS[name]} />
      {(name === 'show' || name === 'hide') && <Circle cx={12} cy={12} r={3} />}
      {name === 'settings' && <Circle cx={16} cy={7} r={2.4} />}
      {name === 'settings' && <Circle cx={8} cy={17} r={2.4} />}
    </Svg>
  );
}
