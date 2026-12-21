/**
 * 株主優待のデータ（無料で取れる API が無いので手で持つ）。
 * テンプレート「日本 優待株」の20銘柄を、2026年12月に各社の優待案内（野村證券の優待情報など）で確かめた。
 * 優待は変わりやすいので、内容は「目安」として出し、詳しくは各社の IR で確かめてもらう。
 */
export type Perk = {
  /** 一覧に出す短い説明（最低株数のときの内容） */
  summary: string;
  /** 優待をもらえる最低の株数。null は優待なし（廃止） */
  minShares: number | null;
  /** 権利確定月 */
  months: number[];
};

/** 証券コード → 優待 */
export const Perks: Record<string, Perk> = {
  '9616': { summary: '宿泊割引チケット 年4,000円分', minShares: 100, months: [3, 9] },
  '9279': { summary: '直営店のポイント 1,000円分〜', minShares: 100, months: [4, 10] },
  '8267': { summary: 'オーナーズカードで買物の3%還元', minShares: 100, months: [2, 8] },
  '3197': { summary: '食事券 年4,000円分', minShares: 100, months: [6, 12] },
  '2702': { summary: '食事優待券 1冊（1年以上保有）', minShares: 100, months: [6, 12] },
  '9861': { summary: '食事券 年4,000円分', minShares: 100, months: [2, 8] },
  '7550': { summary: '食事券 年2,000円分', minShares: 100, months: [3, 9] },
  '3543': { summary: 'KOMECA 年2,000円分', minShares: 100, months: [2, 8] },
  '9831': { summary: '買物優待券', minShares: 100, months: [3, 9] },
  '3048': { summary: '買物優待券', minShares: 100, months: [2, 8] },
  '9202': { summary: '国内線 片道50%割引', minShares: 100, months: [3, 9] },
  '9201': { summary: '国内線 片道50%割引券', minShares: 100, months: [3, 9] },
  '4661': { summary: '1デーパスポート 1枚', minShares: 500, months: [3, 9] },
  '8136': { summary: 'ピューロランド優待券など', minShares: 100, months: [3, 9] },
  '2897': { summary: '自社製品 1,000円相当', minShares: 100, months: [3] },
  '2593': { summary: '優待は廃止（2026年4月分まで）', minShares: null, months: [] },
  '2809': { summary: '自社製品 1,000円相当（半年以上保有）', minShares: 100, months: [11] },
  '3088': { summary: 'ポイント 年4,000円分', minShares: 100, months: [3, 9] },
  '2811': { summary: '自社製品 2,000円相当', minShares: 100, months: [6] },
  '9602': { summary: '映画招待券', minShares: 100, months: [8] },
};

export function perkOf(market: 'JP' | 'US', symbol: string): Perk | null {
  return market === 'JP' ? (Perks[symbol] ?? null) : null;
}
