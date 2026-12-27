import { colors, radius } from '@good-heart/design-system';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { copy } from '../../lib/copy';
import { appFonts } from '../../lib/fonts';
import type { QadaButtonState } from '../../lib/qada-view';
import { textDirection, textStart } from '../../lib/rtl';
import { Icon } from '../icons';
import { PressableScale, enter, popIn } from '../motion';
import { CountStepper } from '../number-field';

/** One tap logs the plan's make-ups with a prayer; a second tap edits them. */
export function QadaButton({
  state,
  prayer,
  open,
  onLog,
  onToggle,
}: {
  state: Exclude<QadaButtonState, { kind: 'hidden' }>;
  prayer: string;
  open: boolean;
  onLog: (count: number) => void;
  onToggle: () => void;
}) {
  if (state.kind === 'offer')
    return (
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={copy.qada.logWith(state.add, prayer)}
        onPress={() => onLog(state.add)}
        haptics
        style={styles.button}
      >
        <Text style={styles.label}>{copy.qada.add(state.add)}</Text>
      </PressableScale>
    );
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${copy.qada.logWith(state.count, prayer)}${copy.comma}${copy.qada.edit}`}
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
        {copy.qadaCount(state.count)}
      </Text>
    </PressableScale>
  );
}

/** Opens under the prayer to change how many were made up with it. */
export function QadaEditor({
  prayer,
  value,
  max,
  onChange,
}: {
  prayer: string;
  value: number;
  max: number;
  onChange: (count: number) => void;
}) {
  return (
    <View style={styles.editor}>
      <Text style={[styles.question, textDirection()]}>
        {copy.qada.howManyWith(prayer)}
      </Text>
      <CountStepper
        value={value}
        min={0}
        max={max}
        onChange={onChange}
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
