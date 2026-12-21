import { BellRing } from 'lucide-react-native';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';

export default function AlertsScreen() {
  return (
    <Screen title="アラート">
      <EmptyState
        icon={BellRing}
        title="アラートはまだありません"
        message="押し目に届いた銘柄や、急に下がった銘柄がここに並びます。"
      />
    </Screen>
  );
}
