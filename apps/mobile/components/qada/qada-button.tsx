import type { FardKey } from '@good-heart/core';
import { colors, radius } from '@good-heart/design-system';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { copy, fardLabels } from '../../lib/copy';
import { appFonts } from '../../lib/fonts';
import type { MadeUp, QadaButtonState } from '../../lib/qada-view';
import { textDirection, textStart } from '../../lib/rtl';
import { Icon } from '../icons';
import { PressableScale, enter, popIn } from '../motion';
import { CountStepper } from '../number-field';

/** One tap logs the plan's make-ups with a prayer; a second tap edits them. */
export function QadaButton({
  state,
  slot,
  open,
  onLog,
  onToggle,
}: {
  state: Exclude<QadaButtonState, { kind: 'hidden' }>;
  /** The prayer whose card this is. */
  slot: FardKey;
  open: boolean;
  onLog: (made: MadeUp) => void;
  onToggle: () => void;
}) {
  const { prayer, count } = state;
  // Named only when it is not the card's own prayer.
  const other = prayer === slot ? null : fardLabels[prayer];
  const said = other
    ? copy.qada.logOtherWith(count, other, fardLabels[slot])
    : copy.qada.logWith(count, fardLabels[slot]);
  if (state.kind === 'offer')
    return (
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={said}
        onPress={() => onLog({ prayer, count })}
        haptics
        style={styles.button}
      >
        <Text style={styles.label}>
          {other ? copy.qada.addOther(count, other) : copy.qada.add(count)}
        </Text>
      </PressableScale>
    );
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${said}${copy.comma}${copy.qada.edit}`}
      accessibilityState={{ expanded: open }}
      onPress={onToggle}
      style={[styles.button, styles.logged]}
    >
      <Animated.View {...enter(popIn)}>
        <Icon
          name="check"
          size={16}
          color={colors.onAccent}
          strokeWidth={2.6}
        />
      </Animated.View>
      <Text style={[styles.label, styles.loggedLabel]}>
        {other ? copy.qada.loggedOther(count, other) : copy.qadaCount(count)}
      </Text>
    </PressableScale>
  );
}

/** Opens under the prayer to change how many were made up with it. */
export function QadaEditor({
  slot,
  made,
  max,
  onChange,
}: {
  slot: FardKey;
  made: MadeUp;
  max: number;
  onChange: (made: MadeUp) => void;
}) {
  const { prayer, count } = made;
  return (
    <View style={styles.editor}>
      <Text style={[styles.question, textDirection()]}>
        {prayer === slot
          ? copy.qada.howManyWith(fardLabels[slot])
          : copy.qada.howManyOther(fardLabels[prayer], fardLabels[slot])}
      </Text>
      <CountStepper
        value={count}
        min={0}
        max={max}
        onChange={(next) => onChange({ prayer, count: next })}
        lessLabel={copy.qada.less}
        moreLabel={copy.qada.more}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.accent,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 14,
  },
  logged: { backgroundColor: colors.accent },
  label: {
    color: colors.accent,
    fontFamily: appFonts.uiBold,
    fontSize: 14,
    ...textStart,
  },
  loggedLabel: { color: colors.onAccent },
  editor: {
    alignItems: 'center',
    backgroundColor: colors.brandTint,
    borderColor: colors.borderSoft,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  question: {
    color: colors.goldInk,
    flex: 1,
    fontFamily: appFonts.uiBold,
    fontSize: 14,
    lineHeight: 21,
    ...textStart,
  },
});
