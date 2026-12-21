/** 日付ユーティリティ。日付は 'YYYY-MM-DD' の文字列で扱う */

export const TOKYO = 'Asia/Tokyo';
export const NEW_YORK = 'America/New_York';

/** あるタイムゾーンでの日付（YYYY-MM-DD） */
export function dateIn(timeZone: string, at: Date = new Date()): string {
  // en-CA は YYYY-MM-DD 形式で出る
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
}

/** UNIX 秒 → そのタイムゾーンでの日付 */
export function unixToDateIn(timeZone: string, unixSeconds: number): string {
  return dateIn(timeZone, new Date(unixSeconds * 1000));
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 'YYYY-MM-DD' → 'YYYYMMDD' */
export function toCompact(date: string): string {
  return date.replaceAll('-', '');
}

/** 'YYYYMMDD' / 'YYYY-MM-DD' / ISO 日時 → 'YYYY-MM-DD' */
export function normalizeDate(value: string): string {
  if (/^\d{8}$/.test(value)) return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
  return value.slice(0, 10);
}

/** 土日を除いた from..to の日付（両端を含む、昇順） */
export function weekdaysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
    if (dow !== 0 && dow !== 6) out.push(d);
  }
  return out;
}
