import type { Currency } from './types';

const priceFormatters: Record<Currency, Intl.NumberFormat> = {
  JPY: new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY', maximumFractionDigits: 1 }),
  USD: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }),
};

/** 価格を通貨に合わせて整形する（¥2,845 / $189.42） */
export function formatPrice(value: number, currency: Currency): string {
  // ja-JP は全角の「￥」を返すので、数字と幅のそろう半角の「¥」にする
  return priceFormatters[currency].format(value).replace('￥', '¥');
}

const percentFormatter = new Intl.NumberFormat('ja-JP', {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});

/**
 * 変化率を整形する。
 * signed=true（既定）: +1.23% / −0.48%　　signed=false: 1.23% / 0.48%（▲▼ と並べるとき）
 */
export function formatChangeRate(rate: number, { signed = true }: { signed?: boolean } = {}): string {
  if (!signed) return percentFormatter.format(Math.abs(rate)).replace('+', '');
  // 数字の幅をそろえるため、ハイフンではなくマイナス記号を使う
  return percentFormatter.format(rate).replace('-', '−');
}
