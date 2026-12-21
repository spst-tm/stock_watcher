import { ListSection } from '@/components/list';
import { InstrumentRow } from '@/components/instrument-row';
import { Screen } from '@/components/screen';
import { sampleWatchlists } from '@/data/sample';

/** ウォッチ: リストごとに銘柄と「次の押し目まで」を並べる */
export default function WatchScreen() {
  return (
    <Screen title="ウォッチ" subtitle="サンプルデータを表示しています">
      {sampleWatchlists.map((list) => (
        <ListSection key={list.id} header={list.name}>
          {list.items.map((item) => (
            <InstrumentRow key={item.instrument.id} {...item} />
          ))}
        </ListSection>
      ))}
    </Screen>
  );
}
