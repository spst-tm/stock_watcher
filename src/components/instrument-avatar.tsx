import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { logoUrl } from '@/lib/logo';
import type { Instrument } from '@/lib/types';
import { Layout, useTheme } from '@/theme';

/**
 * 銘柄の丸いアイコン（SPICA .sp-avatar）。ロゴが読めたらロゴ（白地）、読めなければコードの頭 4 文字。
 * 押し目に到達 = primary、接近 = warning のリングで示す。
 */
export function InstrumentAvatar({ instrument, ringColor }: { instrument: Instrument; ringColor?: string | null }) {
  const { colors } = useTheme();
  const url = logoUrl(instrument);
  // 読めた / 読めなかった URL を覚える（銘柄が変わったら最初から）
  const [loaded, setLoaded] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const showLogo = loaded === url && failed !== url;

  return (
    <View
      style={[
        styles.avatar,
        { backgroundColor: showLogo ? colors.inverse : colors.fillStrong },
        ringColor ? { borderColor: ringColor, borderWidth: 2 } : null,
      ]}>
      {showLogo ? null : (
        <Text variant="caption" tabular style={styles.label} numberOfLines={1}>
          {instrument.symbol.slice(0, 4)}
        </Text>
      )}
      {failed === url ? null : (
        <Image
          source={{ uri: url }}
          style={[styles.logo, showLogo ? null : styles.hidden]}
          contentFit="contain"
          cachePolicy="disk"
          accessible={false}
          onLoad={() => setLoaded(url)}
          onError={() => setFailed(url)}
        />
      )}
    </View>
  );
}

const LogoInset = 6;

const styles = StyleSheet.create({
  avatar: {
    width: Layout.avatar,
    height: Layout.avatar,
    borderRadius: Layout.avatar / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  label: { fontWeight: '400', fontSize: 12, lineHeight: 16 },
  logo: {
    position: 'absolute',
    top: LogoInset,
    left: LogoInset,
    right: LogoInset,
    bottom: LogoInset,
  },
  hidden: { opacity: 0 },
});
