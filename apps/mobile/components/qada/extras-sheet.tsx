import { QADA_COUNT_MAX, type DayItems, type QadaKey } from '@good-heart/core';
import { colors } from '@good-heart/design-system';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { copy, fardLabels } from '../../lib/copy';
import { appFonts } from '../../lib/fonts';
import { extraRows, leftText, type ExtraRow } from '../../lib/qada-view';
import { textDirection, textStart } from '../../lib/rtl';
import type { QadaPlan } from '../../lib/types';
import { CountStepper } from '../number-field';
import { PrimaryButton } from '../ui';
import { Sheet } from './sheet';
import { useSavedValue } from './use-saved-value';

type SaveExtra = (key: QadaKey, count: number) => Promise<unknown>;

/** Which prayer an extra make-up was for. Every tap is saved at once. */
export function ExtrasSheet({
  plan,
  qada,
  onSave,
  onClose,
}: {
  plan: QadaPlan;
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
          <Row
            key={row.key}
            row={row}
            left={row.prayer ? plan.byPrayer[row.prayer].left : null}
            onSave={onSave}
          />
        ))}
      </View>
    </Sheet>
  );
}

function Row({
  row,
  left,
  onSave,
}: {
  row: ExtraRow;
  left: number | null;
  onSave: SaveExtra;
}) {
  const [count, setCount] = useSavedValue(row.count, (next: number) =>
    onSave(row.key, next),
  );
  const name = row.prayer ? fardLabels[row.prayer] : copy.qada.unassigned;
  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <Text style={[styles.name, textDirection()]}>{name}</Text>
        {left === null ? null : (
          <Text style={[styles.left, textDirection()]}>{leftText(left)}</Text>
        )}
      </View>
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
  flex: { flex: 1 },
  row: {
    alignItems: 'center',
    borderBottomColor: colors.borderSoft,
    borderBottomWidth: 1,
    flexDirection: 'row',
    minHeight: 64,
    paddingVertical: 6,
  },
  name: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 16,
    lineHeight: 24,
    ...textStart,
  },
  left: {
    color: colors.muted,
    fontFamily: appFonts.ui,
    fontSize: 13,
    lineHeight: 20,
    ...textStart,
  },
});
