import { Newspaper } from 'lucide-react-native';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';

export default function NewsScreen() {
  return (
    <Screen title="ニュース">
      <EmptyState
        icon={Newspaper}
        title="ニュースはまだありません"
        message="ウォッチ中の銘柄のニュースと適時開示をここに集めます。"
      />
    </Screen>
  );
}
