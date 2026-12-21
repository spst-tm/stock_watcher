import { NativeTabs } from 'expo-router/native-tabs';

import { Tabs } from '@/components/tabs-config';
import { useTheme } from '@/theme';

/** iOS / Android: OS 標準のタブバー（iOS 26 では Liquid Glass になる） */
export default function AppTabs() {
  const { colors } = useTheme();
  return (
    <NativeTabs tintColor={colors.primary} minimizeBehavior="onScrollDown">
      {Tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.material} />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
