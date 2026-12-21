import type { Instrument } from './types';

/**
 * 銘柄ロゴの画像 URL（Financial Modeling Prep の公開画像。キー不要）。
 * ティッカーは Yahoo と同じ表記（7203 → 7203.T、BRK.B → BRK-B）。
 * 無い銘柄もあるので、読めなければ画面はコードの文字に戻す。
 */
export function logoUrl(instrument: Pick<Instrument, 'market' | 'symbol'>): string {
  const ticker = instrument.market === 'JP' ? `${instrument.symbol}.T` : instrument.symbol.replaceAll('.', '-');
  return `https://financialmodelingprep.com/image-stock/${encodeURIComponent(ticker)}.png`;
}
