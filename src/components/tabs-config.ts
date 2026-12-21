import type { AndroidSymbol, SymbolViewProps } from 'expo-symbols';

type SFSymbol = Extract<SymbolViewProps['name'], string>;

type Tab = {
  /** src/app 内のルート名 */
  name: 'index' | 'alerts' | 'news' | 'settings';
  href: '/' | '/alerts' | '/news' | '/settings';
  label: string;
  /** iOS: SF Symbols（通常 / 選択中） */
  sf: { default: SFSymbol; selected: SFSymbol };
  /** Web / Android: Material Symbols */
  material: AndroidSymbol;
};

export const Tabs: Tab[] = [
  { name: 'index', href: '/', label: 'ウォッチ', sf: { default: 'list.bullet', selected: 'list.bullet' }, material: 'list' },
  { name: 'alerts', href: '/alerts', label: 'アラート', sf: { default: 'bell', selected: 'bell.fill' }, material: 'notifications' },
  { name: 'news', href: '/news', label: 'ニュース', sf: { default: 'newspaper', selected: 'newspaper.fill' }, material: 'newspaper' },
  { name: 'settings', href: '/settings', label: '設定', sf: { default: 'gearshape', selected: 'gearshape.fill' }, material: 'settings' },
];
