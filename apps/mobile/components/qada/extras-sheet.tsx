import { QADA_COUNT_MAX, type DayItems, type QadaKey } from '@good-heart/core';
import { colors } from '@good-heart/design-system';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { copy, fardLabels } from '../../lib/copy';
import { appFonts } from '../../lib/fonts';
import { extraRows, type ExtraRow } from '../../lib/qada-view';
import { textDirection, textStart } from '../../lib/rtl';
import { CountStepper } from '../number-field';
import { PrimaryButton } from '../ui';
import { Sheet } from './sheet';
import { useSavedValue } from './use-saved-value';

type SaveExtra = (key: QadaKey, count: number) => Promise<unknown>;

/** Which prayer an extra make-up was for. Every tap is saved at once. */
export function ExtrasSheet({
  qada,
  onSave,
  onClose,
}: {
  qada: DayItems['qada'];
  onSave: SaveExtra;
  onClose: () => void;
}) {
  const [opened] = useState(qada);
  return (
    <Sheet
      title={copy.qada.whichPrayer}
      hint={copy.qada.extraHint}
      onClose={onClose}
      footer={<PrimaryButton label={copy.done} onPress={onClose} />}
    >
      <View>
        {extraRows(qada, opened).map((row) => (
          <Row key={row.key} row={row} onSave={onSave} />
        ))}
      </View>
    </Sheet>
  );
}

function Row({ row, onSave }: { row: ExtraRow; onSave: SaveExtra }) {
  const [count, setCount] = useSavedValue(row.count, (next: number) =>
    onSave(row.key, next),
  );
  const name = row.prayer ? fardLabels[row.prayer] : copy.qada.unassigned;
  return (
    <View style={styles.row}>
      <Text style={[styles.name, textDirection()]}>{name}</Text>
      <CountStepper
        value={count}
        min={0}
        max={QADA_COUNT_MAX}
        onChange={setCount}
        lessLabel={copy.onboarding.less(name)}
        moreLabel={copy.onboarding.more(name)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    borderBottomColor: colors.borderSoft,
    borderBottomWidth: 1,
    flexDirection: 'row',
    minHeight: 60,
  },
  name: {
    color: colors.text,
    flex: 1,
    fontFamily: appFonts.uiBold,
    fontSize: 16,
    lineHeight: 24,
    ...textStart,
  },
});
