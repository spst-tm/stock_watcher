import { Pressable, StyleSheet, View } from 'react-native';

import { ChangeText } from '@/components/change-text';
import { InstrumentAvatar } from '@/components/instrument-avatar';
import { dipStatus } from '@/components/instrument-row';
import { Text } from '@/components/text';
import type { WatchSnapshot } from '@/hooks/use-market-data';
import { categoryMetrics, type Metric } from '@/lib/categories';
import { BaseRefLabel, currentDepth, dipStepName } from '@/lib/dips';
import { formatPrice } from '@/lib/format';
import type { ListCategory } from '@/lib/types';
import { dipStepColor, dipStepWash, Layout, Radius, Space, useTheme } from '@/theme';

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
 *          [Lv.2] Lv.3 まで 8.0%      1年高値 ¥2,043  −4.8%
 *          カテゴリの指標（配当利回り・優待・売上成長など）
 */
export function WatchListRow({ snap, category, listColor, loading, onPress }: WatchListRowProps) {
  const { colors } = useTheme();
  const { instrument, quote, next } = snap;
  const status = quote ? dipStatus(quote.price, next?.targetPrice ?? null) : 'unset';
  // アイコンの輪: いまの Depth Level の色。どの段にも届いていなければ、近いときだけ「接近」の色
  const depth = currentDepth(snap.dips, quote?.price ?? null).current;
  const ring = depth ? dipStepColor(depth.step) : status === 'near' ? colors.dipNear : null;
  // カテゴリなしの「高値から」は基準価格の行と重なるので出さない
  const metrics = category == null ? [] : categoryMetrics(category, {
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
        <DipLine snap={snap} />
        <Metrics metrics={metrics} />
      </View>
    </Pressable>
  );
}

/**
 * 押し目の1行: [いまの Depth のバッジ] 次の段まで x%　　　　基準比 −x%
 * バッジは届いている段がなければ出さない。基準価格そのものは小さく右に添える。
 */
function DipLine({ snap }: { snap: WatchSnapshot }) {
  const { colors } = useTheme();
  const { dips, instrument, basePrice } = snap;
  const price = snap.quote?.price ?? null;
  const { current, upcoming } = currentDepth(dips, price);
  const toNext =
    upcoming?.targetPrice != null && price != null ? ((price / upcoming.targetPrice - 1) * 100).toFixed(1) : null;
  const near = price != null && upcoming?.targetPrice != null && dipStatus(price, upcoming.targetPrice) === 'near';
  const fromBase = price != null && basePrice != null && basePrice > 0 ? price / basePrice - 1 : null;
  const baseLabel = snap.watch.basePrice != null ? '自分で決めた価格' : BaseRefLabel[snap.watch.baseRef ?? 'high_1y'];

  let rest: string;
  if (dips.length === 0) rest = '押し目 未設定';
  else if (upcoming && toNext) rest = `Lv.${upcoming.step} まで ${toNext}%`;
  else if (current) rest = '最後の段';
  else rest = '—';

  const a11y = [
    current ? `いま ${dipStepName(current.step)}。` : '',
    upcoming && toNext ? `${dipStepName(upcoming.step)}（${formatPrice(upcoming.targetPrice!, instrument.currency)}）まで ${toNext}%。` : '',
    basePrice != null ? `基準 ${baseLabel} ${formatPrice(basePrice, instrument.currency)}` : '',
    fromBase != null ? `から ${(fromBase * 100).toFixed(1)}%` : '',
  ].join('');

  return (
    <View style={styles.dipLine} accessible accessibilityLabel={a11y}>
      <View style={styles.dipLeft}>
        {current ? (
          <View style={[styles.badge, { backgroundColor: dipStepWash(current.step) }]}>
            <Text variant="caption" tabular style={{ color: dipStepColor(current.step), fontWeight: '700' }}>
              Lv.{current.step}
            </Text>
          </View>
        ) : null}
        <Text
          variant="caption"
          tabular
          numberOfLines={1}
          style={[styles.dipText, { color: near ? colors.dipNear : colors.fgMuted }]}>
          {rest}
        </Text>
      </View>
      {fromBase != null && basePrice != null ? (
        <Text variant="caption" tabular numberOfLines={1} style={styles.base}>
          <Text variant="caption" color="fgMuted">
            {baseLabel} {formatPrice(basePrice, instrument.currency)}{'  '}
          </Text>
          <Text variant="caption" tabular style={{ color: fromBase < 0 ? colors.loss : colors.fgMuted }}>
            {fromBase < 0 ? '−' : fromBase > 0 ? '+' : ''}
            {Math.abs(fromBase * 100).toFixed(1)}%
          </Text>
        </Text>
      ) : null}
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
  dipLine: { flexDirection: 'row', alignItems: 'center', gap: Space.s2 },
  dipLeft: { flexDirection: 'row', alignItems: 'center', gap: Space.s2, flexShrink: 1, minWidth: 0 },
  badge: { paddingHorizontal: Space.s2, borderRadius: Radius.full },
  dipText: { flexShrink: 1 },
  base: { marginLeft: 'auto', flexShrink: 0 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Space.s3 },
  metric: { flexShrink: 1 },
});
