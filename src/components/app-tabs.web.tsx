import {
  TabList,
  TabSlot,
  TabTrigger,
  Tabs as RouterTabs,
  type TabListProps,
  type TabTriggerSlotProps,
} from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { tokens } from '@spst-tm/spica';

import { Text } from '@/components/text';
import { Tabs } from '@/components/tabs-config';
import { Layout, Space, useTheme } from '@/theme';

// SPICA の tokens.d.ts に effect（ガラスのぼかし）の型がまだないので、ここで補う
const effect = (tokens as unknown as { effect: Record<'glass-blur' | 'glass-blur-strong', string> }).effect;

/** Web: SPICA の .sp-tabbar（画面下のガラスのタブバー。アイコン＋ラベル、選択中は primary） */
export default function AppTabs() {
  return (
    <RouterTabs style={{ flex: 1 }}>
      <TabSlot style={{ flex: 1 }} />
      <TabList asChild>
        <TabBar>
          {Tabs.map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
              <TabButton tab={tab} />
            </TabTrigger>
          ))}
        </TabBar>
      </TabList>
    </RouterTabs>
  );
}

/** タブバーの外枠。TabTrigger はこのコンポーネントの直下に置く（expo-router/ui がそこから画面を見つける） */
function TabBar({ children, ...props }: TabListProps) {
  const { colors, scheme } = useTheme();
  // ガラス: 半透明の面＋背景のぼかし＋上辺の光（RN Web は CSS の backdrop-filter をそのまま渡せる）
  const glass = {
    backgroundColor: colors.glass,
    backdropFilter: effect['glass-blur'],
    WebkitBackdropFilter: effect['glass-blur'],
    boxShadow: `inset 0 1px 0 ${tokens.color[scheme]['glass-edge']}, 0 -1px 0 ${tokens.color[scheme]['glass-line']}`,
  } as unknown as ViewStyle;
  return (
    <View {...props} style={StyleSheet.flatten([styles.bar, glass])}>
      <View style={styles.inner}>{children}</View>
    </View>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref' | 'children'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & { tab: (typeof Tabs)[number] };

function TabButton({ tab, isFocused, ...props }: TabButtonProps) {
  const { colors } = useTheme();
  const color = isFocused ? colors.primary : colors.fgMuted;
  const TabIcon = tab.icon;
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected: isFocused }}
      style={styles.button}>
      <TabIcon size={26} color={color} strokeWidth={1.5} />
      <Text variant="caption" style={[styles.label, { color }]}>
        {tab.label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: Space.s2,
    paddingBottom: Space.s3,
  },
  inner: {
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
  },
  button: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: Space.s1, minHeight: Layout.minTouchTarget },
  label: { fontSize: 10, lineHeight: 12, fontWeight: '400' },
});
