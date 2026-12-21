import { SymbolView } from 'expo-symbols';
import { TabList, TabSlot, TabTrigger, Tabs as RouterTabs, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { Tabs } from '@/components/tabs-config';
import { Layout, Spacing, useTheme } from '@/theme';

/** Web: iOS のタブバーに見た目を合わせた下部タブ */
export default function AppTabs() {
  return (
    <RouterTabs style={{ flex: 1 }}>
      <TabSlot style={{ flex: 1 }} />
      <TabList asChild>
        <TabBar>
          {Tabs.map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
              <TabButton label={tab.label} icon={tab.material} />
            </TabTrigger>
          ))}
        </TabBar>
      </TabList>
    </RouterTabs>
  );
}

/** タブバーの外枠。TabTrigger はこのコンポーネントの直下に置く（expo-router/ui がそこから画面を見つける） */
function TabBar({ children, ...props }: TabListProps) {
  const { colors } = useTheme();
  return (
    <View
      {...props}
      // TabList の asChild には配列スタイルを渡せないので平坦化する
      style={StyleSheet.flatten([
        styles.bar,
        { backgroundColor: colors.backgroundSecondary, borderTopColor: colors.separator },
      ])}>
      <View style={styles.inner}>{children}</View>
    </View>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref' | 'children'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & {
    label: string;
    icon: (typeof Tabs)[number]['material'];
  };

function TabButton({ label, icon, isFocused, ...props }: TabButtonProps) {
  const { colors } = useTheme();
  const color = isFocused ? colors.tint : colors.neutral;
  return (
    <Pressable {...props} accessibilityRole="tab" accessibilityLabel={label} style={styles.button}>
      <SymbolView name={{ ios: 'circle', web: icon }} size={24} tintColor={color} />
      <Text variant="caption2" style={{ color, fontWeight: '500' }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingBottom: Spacing.xs,
  },
  inner: {
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
  },
  button: {
    flex: 1,
    minHeight: 49,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xxs,
    paddingTop: Spacing.xs,
  },
});
