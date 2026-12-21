import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';

export default function AlertsScreen() {
  return (
    <Screen title="アラート">
      <EmptyState
        symbol={{ ios: 'bell.badge', android: 'notifications', web: 'notifications' }}
        title="アラートはまだありません"
        message="押し目に到達・接近した銘柄や、急落した銘柄がここに並びます。"
      />
    </Screen>
  );
}
