import React from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

/** The app icon, from docs/design/app-icon.svg. Decorative, so screen readers skip it. */
export function Logo({ size = 76 }: { size?: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 1024 1024" fill="none" strokeWidth={80} strokeLinecap="round">
        <Rect width={1024} height={1024} rx={230} fill="#14202B" />
        <Path d="M512 272A340 340 0 0 1 852 612" stroke="#F2A477" />
        <Path d="M172 612A340 340 0 0 1 512 272" stroke="#8FB0FF" />
        <Path d="M372 540V612" stroke="#8FB0FF" />
        <Path d="M512 440V612" stroke="#FFFFFF" />
        <Path d="M652 540V612" stroke="#F2A477" />
        <Path d="M172 752H852" stroke="#FFFFFF" />
      </Svg>
    </View>
  );
}
