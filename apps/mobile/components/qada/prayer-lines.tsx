import { FARD_KEYS, standsOut, type FardKey } from '@good-heart/core';
import { colors, space } from '@good-heart/design-system';
import { StyleSheet, Text, View } from 'react-native';
import { copy, fardLabels } from '../../lib/copy';
import { appFonts } from '../../lib/fonts';
import { groupedNumber } from '../../lib/format';
import { leftByPrayer, leftText } from '../../lib/qada-view';
import { textDirection, textStart } from '../../lib/rtl';
import type { QadaPlan } from '../../lib/types';
import { Card, Chip, ProgressBar } from '../ui';

/** The plan prayer by prayer: what was made up of each, and what is left. */
export function PrayerLines({ plan }: { plan: QadaPlan }) {
  const most = standsOut(leftByPrayer(plan), plan.pace ?? 0);
  return (
    <Card style={styles.card}>
      {FARD_KEYS.map((key) => (
        <Line key={key} plan={plan} prayer={key} most={key === most} />
      ))}
    </Card>
  );
}

function Line({
  plan,
  prayer,
  most,
}: {
  plan: QadaPlan;
  prayer: FardKey;
  most: boolean;
}) {
  const { owed, madeUp, left } = plan.byPrayer[prayer];
  const finished = left === 0;
  const name = fardLabels[prayer];
  const said = leftText(left);
  const made =
    owed > 0
      ? copy.qada.madeOf(groupedNumber(madeUp), groupedNumber(owed))
      : null;
  return (
    <View
      accessible
      accessibilityLabel={[name, most ? copy.qada.mostLeft : null, said, made]
        .filter(Boolean)
        .join(copy.comma)}
      style={styles.line}
    >
      <View style={styles.head}>
        <View style={styles.who}>
          <Text style={[styles.name, textDirection()]}>{name}</Text>
          {most ? <Chip>{copy.qada.mostLeft}</Chip> : null}
        </View>
        <Text
          style={[styles.left, finished && styles.finished, textDirection()]}
        >
          {said}
        </Text>
      </View>
      <ProgressBar
        percent={finished ? 100 : (madeUp / Math.max(1, owed)) * 100}
        height={8}
        label={name}
      />
      {made ? <Text style={[styles.made, textDirection()]}>{made}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.lg },
  line: { gap: 6 },
  head: {
    alignItems: 'center',
    columnGap: space.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  who: {
    alignItems: 'center',
    flexDirection: 'row',
    flexGrow: 1,
    gap: space.sm,
  },
  name: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 16,
    lineHeight: 24,
    ...textStart,
  },
  left: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    lineHeight: 21,
  },
  finished: { color: colors.accent },
  made: {
    color: colors.muted,
    fontFamily: appFonts.ui,
    fontSize: 13,
    lineHeight: 20,
    ...textStart,
  },
});
