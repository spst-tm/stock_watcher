import { SymbolView } from 'expo-symbols';
import {
  TabList,
  TabSlot,
  TabTrigger,
  Tabs as RouterTabs,
  type TabListProps,
  type TabTriggerSlotProps,
} from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Tabs } from '@/components/tabs-config';
import { Layout, Radius, Spacing, useTheme } from '@/theme';

/** Web: 画面下に浮いている丸いタブバー（Coinbase 風。iOS 26 の Liquid Glass タブバーとも形をそろえる） */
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
    <View {...props} style={styles.dock} pointerEvents="box-none">
      <View style={[styles.bar, { backgroundColor: colors.bgElevated2, borderColor: colors.line }]}>
        {children}
      </View>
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
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={[styles.button, isFocused && { backgroundColor: colors.bgElevated3 }]}>
      <SymbolView name={{ ios: 'circle', web: icon }} size={26} tintColor={isFocused ? colors.accent : colors.fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: Spacing.lg,
    alignItems: 'center',
  },
  bar: {
    height: Layout.tabBarHeight,
    padding: Spacing.xs + 2,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  button: {
    width: Layout.tabBarHeight + 4,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
