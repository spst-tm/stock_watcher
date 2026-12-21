import type { Currency } from './types';

const priceFormatters: Record<Currency, Intl.NumberFormat> = {
  JPY: new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY', maximumFractionDigits: 1 }),
  USD: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }),
};

/** 価格を通貨に合わせて整形する（¥2,845 / $189.42） */
export function formatPrice(value: number, currency: Currency): string {
  return priceFormatters[currency].format(value);
}

const percentFormatter = new Intl.NumberFormat('ja-JP', {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});

/** 変化率を符号付きで整形する（+1.23% / −0.48%） */
export function formatChangeRate(rate: number): string {
  // 数字の幅をそろえるため、ハイフンではなくマイナス記号を使う
  return percentFormatter.format(rate).replace('-', '−');
}
