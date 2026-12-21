import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';

export default function NewsScreen() {
  return (
    <Screen title="ニュース">
      <EmptyState
        symbol={{ ios: 'newspaper', android: 'newspaper', web: 'newspaper' }}
        title="ニュースはまだありません"
        message="ウォッチ中の銘柄に関するニュースと適時開示をここに集めます。"
      />
    </Screen>
  );
}
