import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from '../components/Icon';
import { useT } from '../localization';
import { FaceToFaceScreen } from '../screens/FaceToFaceScreen';
import { PhrasesScreen } from '../screens/PhrasesScreen';
import { SpeakScreen } from '../screens/SpeakScreen';
import { TypeScreen } from '../screens/TypeScreen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import type { TabParams } from './types';

const Tab = createBottomTabNavigator<TabParams>();

const TABS = [
  { name: 'Speak', title: 'speak', icon: 'speak', component: SpeakScreen },
  { name: 'Type', title: 'type', icon: 'type', component: TypeScreen },
  { name: 'FaceToFace', title: 'faceToFace', icon: 'faceToFace', component: FaceToFaceScreen },
  { name: 'Saved', title: 'saved', icon: 'saved', component: PhrasesScreen },
] as const;

/** Android marks the active tab with a pill, iOS with color. */
function TabIcon({ icon, focused, color }: { icon: IconName; focused: boolean; color: string }) {
  const { android, colors } = useTheme();
  return (
    <View style={android && [styles.pill, focused && { backgroundColor: colors.tabPill }]}>
      <Icon name={icon} color={color} />
    </View>
  );
}

/** Labels stay on one line when Android text is large. iOS shows its own enlarged label instead. */
function AndroidLabel({ children, color }: { children: string; color: string }) {
  return (
    <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} style={[styles.label, { color }]}>
      {children}
    </Text>
  );
}

export function Tabs() {
  const t = useT();
  const { colors, android } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: android,
        tabBarLabelPosition: 'below-icon',
        tabBarActiveTintColor: colors.tabActive,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          // The default height cuts the labels off on phones without a home indicator.
          height: (android ? 68 : 56) + insets.bottom,
          backgroundColor: colors.tabBar,
          borderTopWidth: android ? 0 : StyleSheet.hairlineWidth,
          borderTopColor: colors.border,
          elevation: 0,
        },
        tabBarIconStyle: styles.icon,
        tabBarLabelStyle: styles.label,
        tabBarLabel: android ? AndroidLabel : undefined,
      }}
    >
      {TABS.map(({ name, title, icon, component }) => (
        <Tab.Screen
          key={name}
          name={name}
          component={component}
          options={{
            title: t(`tabs.${title}`),
            // eslint-disable-next-line react/no-unstable-nested-components
            tabBarIcon: props => <TabIcon icon={icon} {...props} />,
          }}
        />
      ))}
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  pill: { width: 60, alignItems: 'center', paddingVertical: 4, borderRadius: 16 },
  icon: { width: 60, height: 30 },
  label: { fontSize: 12, fontWeight: '600' },
});
