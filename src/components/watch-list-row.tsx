import { Pressable, StyleSheet, View } from 'react-native';

import { ChangeText } from '@/components/change-text';
import { InstrumentAvatar } from '@/components/instrument-avatar';
import { dipStatus } from '@/components/instrument-row';
import { Text } from '@/components/text';
import type { WatchSnapshot } from '@/hooks/use-market-data';
import { categoryMetrics, type Metric } from '@/lib/categories';
import { dipStepName, type ResolvedDip } from '@/lib/dips';
import { formatPrice } from '@/lib/format';
import type { ListCategory } from '@/lib/types';
import { dipStepColor, Layout, Space, useTheme } from '@/theme';

type WatchListRowProps = {
  snap: WatchSnapshot;
  /** この行で見る指標のカテゴリ（null はなし） */
  category: ListCategory | null;
  /** 入っているリストの目印の色（ティッカーの横に丸で出す） */
  listColor?: string | null;
  loading?: boolean;
  onPress?: () => void;
};

/**
 * ウォッチ一覧の行。
 *   [ロゴ] ティッカー           価格
 *          銘柄名               前日比
 *          ●●○ 押し目の段階
 *          カテゴリの指標（配当利回り・優待・売上成長など）
 */
export function WatchListRow({ snap, category, listColor, loading, onPress }: WatchListRowProps) {
  const { colors } = useTheme();
  const { instrument, quote, next, dips } = snap;
  const status = quote ? dipStatus(quote.price, next?.targetPrice ?? null) : 'unset';
  const ring = status === 'reached' ? colors.dipReached : status === 'near' ? colors.dipNear : null;
  const metrics = categoryMetrics(category, {
    instrument,
    price: quote?.price ?? null,
    fundamentals: snap.fundamentals,
    bars: snap.bars,
    high52: snap.high52,
  });

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.fillSubtle }]}>
      <View style={styles.top}>
        <InstrumentAvatar instrument={instrument} ringColor={ring} />
        <View style={styles.names}>
          <View style={styles.tickerRow}>
            <Text variant="label" tabular numberOfLines={1} style={styles.ticker}>
              {instrument.symbol}
            </Text>
            {listColor ? <View style={[styles.listDot, { backgroundColor: listColor }]} /> : null}
          </View>
          <Text variant="caption" color="fgMuted" numberOfLines={1}>
            {instrument.name}
          </Text>
        </View>
        <View style={styles.right}>
          {quote ? (
            <>
              <Text variant="priceRow" style={styles.price}>
                {formatPrice(quote.price, instrument.currency)}
              </Text>
              <ChangeText rate={quote.changeRate} />
            </>
          ) : (
            <Text variant="caption" color="fgMuted">
              {loading ? '読み込み中…' : '株価の取り込み待ち'}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.bottom}>
        <DipProgress dips={dips} price={quote?.price ?? null} next={next} currency={instrument.currency} />
        <Metrics metrics={metrics} />
      </View>
    </Pressable>
  );
}

/** 押し目の段を丸で並べる（購入済み・到達 = 塗り、未到達 = 薄い丸、スキップ = 線）と、次の段までの距離 */
function DipProgress({
  dips,
  price,
  next,
  currency,
}: {
  dips: ResolvedDip[];
  price: number | null;
  next: ResolvedDip | null;
  currency: 'JPY' | 'USD';
}) {
  const { colors } = useTheme();
  if (dips.length === 0) {
    return (
      <Text variant="caption" color="fgMuted" style={styles.dipText}>
        押し目 未設定
      </Text>
    );
  }
  const done = dips.filter((d) => d.displayStatus === 'bought').length;
  const status = price != null ? dipStatus(price, next?.targetPrice ?? null) : 'unset';
  let name: string | null = null;
  let rest = `${done}/${dips.length}段 購入済み`;
  let color = colors.fgMuted;
  if (next && next.targetPrice != null && price != null) {
    name = dipStepName(next.step);
    if (status === 'reached') {
      rest = '到達';
      color = colors.dipReached;
    } else {
      rest = `まで ${((price / next.targetPrice - 1) * 100).toFixed(1)}%`;
      if (status === 'near') color = colors.dipNear;
    }
  }
  const label = name ? `${name} ${rest}` : rest;
  const a11y = `押し目 ${dips.length}段のうち${done}段購入済み。${label}${next?.targetPrice != null ? `（${formatPrice(next.targetPrice, currency)}）` : ''}`;

  return (
    <View style={styles.dips} accessible accessibilityLabel={a11y}>
      <View style={styles.dots}>
        {dips.map((d) => {
          // 段ごとの色。購入済み・到達は塗り、未到達は輪、スキップは薄い輪
          const stepColor = dipStepColor(d.step);
          const filled = d.displayStatus === 'bought' || d.displayStatus === 'reached';
          const ringColor = d.displayStatus === 'skipped' ? colors.lineStrong : stepColor;
          return (
            <View
              key={d.id}
              style={[styles.dot, { borderWidth: 1.5, borderColor: ringColor, backgroundColor: filled ? stepColor : 'transparent' }]}
            />
          );
        })}
      </View>
      <Text variant="caption" tabular numberOfLines={1} style={[styles.dipText, { color }]}>
        {name ? <Text variant="caption" style={{ color: dipStepColor(next!.step), fontWeight: '700' }}>{name} </Text> : null}
        {rest}
      </Text>
    </View>
  );
}

/** カテゴリの指標（ラベルは薄く、値は fg） */
function Metrics({ metrics }: { metrics: Metric[] }) {
  const { colors } = useTheme();
  if (metrics.length === 0) return null;
  return (
    <View style={styles.metrics}>
      {metrics.map((m) => (
        <Text key={m.label} variant="caption" tabular numberOfLines={1} style={styles.metric}>
          <Text variant="caption" color="fgMuted">
            {m.label}{' '}
          </Text>
          <Text
            variant="caption"
            tabular
            style={{
              color: m.tone === 'gain' ? colors.gain : m.tone === 'loss' ? colors.loss : m.tone === 'muted' ? colors.fgMuted : colors.fg,
            }}>
            {m.value}
          </Text>
        </Text>
      ))}
    </View>
  );
}

const DotSize = 8;

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: Space.s4,
    paddingVertical: Space.s3,
    gap: Space.s1,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: Space.s3 },
  names: { flex: 1, minWidth: 0 },
  tickerRow: { flexDirection: 'row', alignItems: 'center', gap: Space.s2 },
  ticker: { fontWeight: '700', flexShrink: 1 },
  listDot: { width: 8, height: 8, borderRadius: 4 },
  right: { alignItems: 'flex-end' },
  price: { fontSize: 14, lineHeight: 20 },
  bottom: { marginLeft: Layout.avatar + Space.s3, gap: 2 },
  dips: { flexDirection: 'row', alignItems: 'center', gap: Space.s2, flexShrink: 1 },
  dots: { flexDirection: 'row', gap: 3 },
  dot: { width: DotSize, height: DotSize, borderRadius: DotSize / 2 },
  dipText: { flexShrink: 1 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Space.s3 },
  metric: { flexShrink: 1 },
});
