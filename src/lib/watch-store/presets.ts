/**
 * リストのテンプレート（リスト編集画面の「テンプレートから追加」）。
 * 銘柄は instruments テーブルの market + symbol で探す（米国株のシンボルは Finnhub の表記。例: BRK.B）。
 */
import type { Currency, Instrument, ListCategory, ListColor, Market } from '../types';
import { addWatch, createList, randomId, setListColor, sortedLists, type IdFactory, type WatchState } from './state';

export type PresetItem = { market: Market; symbol: string; name: string };
export type ListPreset = {
  id: string;
  name: string;
  description: string;
  category: ListCategory | null;
  color: ListColor;
  items: PresetItem[];
};

const us = (symbol: string, name: string): PresetItem => ({ market: 'US', symbol, name });
const jp = (symbol: string, name: string): PresetItem => ({ market: 'JP', symbol, name });

export const ListPresets: ListPreset[] = [
  {
    id: 'us-frontier-tech',
    name: '米国株 最先端テック',
    description: 'AI・宇宙・量子コンピューター・ハイボラ',
    category: 'growth',
    color: 'violet',
    items: [
      us('ANT', 'Anthropic'),
      us('SPCX', 'SpaceX'),
      us('NBIS', 'Nebius Group'),
      us('IREN', 'IREN'),
      us('IONQ', 'IonQ'),
      us('RGTI', 'Rigetti Computing'),
      us('QBTS', 'D-Wave Quantum'),
      us('INFQ', 'Infleqtion'),
      us('CRWV', 'CoreWeave'),
      us('CBRS', 'Cerebras Systems'),
      us('ALAB', 'Astera Labs'),
      us('TEM', 'Tempus AI'),
      us('APLD', 'Applied Digital'),
      us('CIFR', 'Cipher Digital'),
      us('OKLO', 'Oklo'),
      us('RKLB', 'Rocket Lab'),
      us('ASTS', 'AST SpaceMobile'),
      us('LUNR', 'Intuitive Machines'),
      us('PL', 'Planet Labs'),
      us('RDW', 'Redwire'),
    ],
  },
  {
    id: 'us-big-tech',
    name: '米国株 FANG系',
    description: '大型テック',
    category: 'growth',
    color: 'blue',
    items: [
      us('PLTR', 'Palantir'),
      us('GOOGL', 'Alphabet'),
      us('NVDA', 'NVIDIA'),
      us('META', 'Meta'),
      us('AMZN', 'Amazon'),
      us('AAPL', 'Apple'),
      us('MSFT', 'Microsoft'),
      us('NFLX', 'Netflix'),
      us('TSLA', 'Tesla'),
      us('AVGO', 'Broadcom'),
      us('AMD', 'AMD'),
      us('TSM', 'TSMC'),
      us('ORCL', 'Oracle'),
      us('MU', 'Micron'),
      us('ARM', 'Arm'),
      us('ANET', 'Arista Networks'),
      us('CRWD', 'CrowdStrike'),
      us('NOW', 'ServiceNow'),
      us('SHOP', 'Shopify'),
      us('UBER', 'Uber'),
    ],
  },
  {
    id: 'us-large-cap',
    name: '米国株 大手',
    description: '金融・ディフェンシブ・景気敏感の大型株',
    category: 'stable',
    color: 'cyan',
    items: [
      us('GS', 'Goldman Sachs'),
      us('JPM', 'JPMorgan Chase'),
      us('MS', 'Morgan Stanley'),
      us('BAC', 'Bank of America'),
      us('BLK', 'BlackRock'),
      us('BX', 'Blackstone'),
      us('BRK.B', 'Berkshire Hathaway'),
      us('V', 'Visa'),
      us('MA', 'Mastercard'),
      us('JNJ', 'Johnson & Johnson'),
      us('LLY', 'Eli Lilly'),
      us('UNH', 'UnitedHealth'),
      us('PG', 'Procter & Gamble'),
      us('KO', 'Coca-Cola'),
      us('WMT', 'Walmart'),
      us('COST', 'Costco'),
      us('HD', 'Home Depot'),
      us('XOM', 'ExxonMobil'),
      us('CAT', 'Caterpillar'),
      us('GE', 'GE Aerospace'),
    ],
  },
  {
    id: 'leveraged-etf',
    name: 'レバレッジETF',
    description: '指数・セクター・個別株のレバレッジETF',
    category: null,
    color: 'orange',
    items: [
      us('SNDG', 'SanDisk 2倍（Leverage Shares）'),
      us('SNDU', 'SanDisk 2倍（T-REX）'),
      us('SOXL', '半導体 3倍'),
      us('USD', '半導体 2倍'),
      us('TQQQ', 'NASDAQ100 3倍'),
      us('QLD', 'NASDAQ100 2倍'),
      us('TECL', 'テック 3倍'),
      us('SPXL', 'S&P500 3倍'),
      us('FNGU', 'FANG+ 3倍'),
      us('TNA', '米小型株 3倍'),
      us('NVDL', 'NVIDIA 2倍'),
      us('PLTU', 'Palantir 2倍'),
      us('GGLL', 'Alphabet 2倍'),
      us('METU', 'Meta 2倍'),
      us('AMZU', 'Amazon 2倍'),
      us('TSLL', 'Tesla 2倍'),
      us('MUU', 'Micron 2倍'),
      us('IONX', 'IonQ 2倍'),
      us('RGTX', 'Rigetti 2倍'),
      jp('1570', 'NEXT FUNDS 日経平均レバレッジ'),
    ],
  },
  {
    id: 'jp-shareholder-perks',
    name: '日本 優待株',
    description: '株主優待が人気の銘柄（内容は各社の最新IRで確認）',
    category: 'perks',
    color: 'pink',
    items: [
      jp('9616', '共立メンテナンス'),
      jp('9279', 'ギフトホールディングス'),
      jp('8267', 'イオン'),
      jp('3197', 'すかいらーくホールディングス'),
      jp('2702', '日本マクドナルドホールディングス'),
      jp('9861', '吉野家ホールディングス'),
      jp('7550', 'ゼンショーホールディングス'),
      jp('3543', 'コメダホールディングス'),
      jp('9831', 'ヤマダホールディングス'),
      jp('3048', 'ビックカメラ'),
      jp('9202', 'ANAホールディングス'),
      jp('9201', '日本航空'),
      jp('4661', 'オリエンタルランド'),
      jp('8136', 'サンリオ'),
      jp('2897', '日清食品ホールディングス'),
      jp('2593', '伊藤園'),
      jp('2809', 'キユーピー'),
      jp('3088', 'マツキヨココカラ＆カンパニー'),
      jp('2811', 'カゴメ'),
      jp('9602', '東宝'),
    ],
  },
  {
    id: 'jp-high-dividend',
    name: '日本 安定高配当株',
    description: 'リース・商社・住宅・金融・通信などの高配当株',
    category: 'dividend',
    color: 'yellow',
    items: [
      jp('8593', '三菱HCキャピタル'),
      jp('8058', '三菱商事'),
      jp('8031', '三井物産'),
      jp('8001', '伊藤忠商事'),
      jp('8053', '住友商事'),
      jp('8002', '丸紅'),
      jp('1928', '積水ハウス'),
      jp('1925', '大和ハウス工業'),
      jp('8306', '三菱UFJフィナンシャル・グループ'),
      jp('8316', '三井住友フィナンシャルグループ'),
      jp('8411', 'みずほフィナンシャルグループ'),
      jp('8591', 'オリックス'),
      jp('8766', '東京海上ホールディングス'),
      jp('8725', 'MS&ADインシュアランスグループ'),
      jp('9432', 'NTT'),
      jp('9433', 'KDDI'),
      jp('9434', 'ソフトバンク'),
      jp('2914', '日本たばこ産業'),
      jp('4502', '武田薬品工業'),
      jp('5108', 'ブリヂストン'),
    ],
  },
];

export const presetKey = (item: { market: Market; symbol: string }) => `${item.market}:${item.symbol}`;

const currencyOf = (market: Market): Currency => (market === 'JP' ? 'JPY' : 'USD');

/** ログインしていないとき用の銘柄（ID はモックと同じ「市場:コード」。ログイン時に銘柄マスタの ID に付け替える） */
export function localPresetInstrument(item: PresetItem): Instrument {
  return { id: presetKey(item), market: item.market, symbol: item.symbol, name: item.name, currency: currencyOf(item.market) };
}

/**
 * テンプレートをリストとして入れる。同じ名前のリストがあればそこに足す（何度入れても重複しない）。
 * resolved: presetKey → 銘柄。見つからなかった銘柄は飛ばして missing に返す。
 */
export function applyPreset(
  state: WatchState,
  preset: ListPreset,
  resolved: Map<string, Instrument>,
  opts: { newId?: IdFactory; now?: Date } = {},
): { state: WatchState; listId: string; added: number; missing: PresetItem[] } {
  const newId = opts.newId ?? randomId;
  let s = state;
  let listId = sortedLists(s).find((l) => l.name === preset.name)?.id;
  if (!listId) {
    [s, listId] = createList(s, preset.name, newId, preset.category);
    s = setListColor(s, listId, preset.color);
  }
  const missing: PresetItem[] = [];
  let added = 0;
  for (const item of preset.items) {
    const inst = resolved.get(presetKey(item));
    if (!inst) {
      missing.push(item);
      continue;
    }
    const before = s.entries.length;
    [s] = addWatch(s, inst, [listId], { newId, now: opts.now, defaultDips: true });
    if (s.entries.length > before) added++;
  }
  return { state: s, listId, added, missing };
}
