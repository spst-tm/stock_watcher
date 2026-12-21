import type { AndroidSymbol, SymbolViewProps } from 'expo-symbols';
import { Bell, ChartLine, Newspaper, Settings, type LucideIcon } from 'lucide-react-native';

type SFSymbol = Extract<SymbolViewProps['name'], string>;

type Tab = {
  /** src/app 内のルート名 */
  name: 'index' | 'alerts' | 'news' | 'settings';
  href: '/' | '/alerts' | '/news' | '/settings';
  label: string;
  /** Web のタブバー: Lucide（SPICA のアイコン） */
  icon: LucideIcon;
  /** iOS: OS 標準のタブバーは SF Symbols しか使えないので、Lucide に形の近いものを選ぶ */
  sf: { default: SFSymbol; selected: SFSymbol };
  /** Android: Material Symbols */
  material: AndroidSymbol;
};

export const Tabs: Tab[] = [
  { name: 'index', href: '/', label: 'ウォッチ', icon: ChartLine, sf: { default: 'chart.xyaxis.line', selected: 'chart.xyaxis.line' }, material: 'show_chart' },
  { name: 'alerts', href: '/alerts', label: 'アラート', icon: Bell, sf: { default: 'bell', selected: 'bell.fill' }, material: 'notifications' },
  { name: 'news', href: '/news', label: 'ニュース', icon: Newspaper, sf: { default: 'newspaper', selected: 'newspaper.fill' }, material: 'newspaper' },
  { name: 'settings', href: '/settings', label: '設定', icon: Settings, sf: { default: 'gearshape', selected: 'gearshape.fill' }, material: 'settings' },
];
