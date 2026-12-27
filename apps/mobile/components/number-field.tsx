import { colors, elevation, radius, space } from '@good-heart/design-system';
import { useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { appFonts } from '../lib/fonts';
import { haptic } from '../lib/haptics';
import { isRtl, textStart } from '../lib/rtl';
import { sliderPercent, sliderValue, touchMove } from '../lib/slider';
import { PressableScale } from './motion';

type CountProps = {
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
};

function CountButton({
  sign,
  label,
  disabled,
  onPress,
}: {
  sign: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      to={0.92}
      style={[styles.button, disabled && styles.disabled]}
    >
      <Text style={styles.sign} maxFontSizeMultiplier={1.3}>
        {sign}
      </Text>
    </PressableScale>
  );
}

/** A number between two large buttons. */
export function CountStepper({
  value,
  min,
  max,
  onChange,
  lessLabel,
  moreLabel,
  large,
}: CountProps & { lessLabel: string; moreLabel: string; large?: boolean }) {
  return (
    <View style={styles.stepper}>
      <CountButton
        sign="−"
        label={lessLabel}
        disabled={value <= min}
        onPress={() => onChange(value - 1)}
      />
      <Text
        style={[styles.value, large && styles.valueLarge]}
        maxFontSizeMultiplier={1.3}
        accessibilityLiveRegion="polite"
      >
        {value}
      </Text>
      <CountButton
        sign="+"
        label={moreLabel}
        disabled={value >= max}
        onPress={() => onChange(value + 1)}
      />
    </View>
  );
}

/**
 * Slide or tap anywhere on the track. It fills from the reading side. A
 * finger that starts here to scroll the page leaves the number as it was.
 */
function Slider({
  value,
  min,
  max,
  onChange,
  label,
}: CountProps & { label: string }) {
  const [width, setWidth] = useState(0);
  const from = useRef({ x: 0, y: 0 });
  const percent = sliderPercent(value, min, max);

  function moved({ nativeEvent }: GestureResponderEvent) {
    return touchMove(
      nativeEvent.pageX - from.current.x,
      nativeEvent.pageY - from.current.y,
    );
  }

  function follow(event: GestureResponderEvent) {
    const next = sliderValue({
      x: event.nativeEvent.locationX,
      width,
      min,
      max,
      rtl: isRtl(),
    });
    if (next === value) return;
    haptic.select();
    onChange(next);
  }

  function step(by: number) {
    onChange(Math.min(max, Math.max(min, value + by)));
  }

  return (
    <View
      style={styles.slider}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onTouchStart={({ nativeEvent }) => {
        from.current = { x: nativeEvent.pageX, y: nativeEvent.pageY };
      }}
      onTouchEnd={(e) => {
        if (max > min && moved(e) === 'still') follow(e);
      }}
      onMoveShouldSetResponder={(e) => max > min && moved(e) === 'slide'}
      onResponderTerminationRequest={() => false}
      onResponderGrant={follow}
      onResponderMove={follow}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        step(e.nativeEvent.actionName === 'increment' ? 1 : -1)
      }
    >
      <View style={styles.track} pointerEvents="none">
        <View style={[styles.fill, { width: `${percent}%` }]} />
        <View style={styles.thumb} />
        <View style={{ width: `${100 - percent}%` }} />
      </View>
    </View>
  );
}

/** A labelled number on a card: buttons for one step, a slider for many. */
export function NumberField({
  label,
  hint,
  lessLabel,
  moreLabel,
  ...count
}: CountProps & {
  label: string;
  hint: string;
  lessLabel: string;
  moreLabel: string;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.labels}>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.hint}>{hint}</Text>
        </View>
        <CountStepper
          {...count}
          large
          lessLabel={lessLabel}
          moreLabel={moreLabel}
        />
      </View>
      <Slider {...count} label={label} />
    </View>
  );
}

const THUMB = 22;

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.card,
    borderWidth: 1,
    boxShadow: elevation.card,
    paddingBottom: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.lg - 2,
  },
  row: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  labels: { flex: 1 },
  label: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 16,
    lineHeight: 24,
    ...textStart,
  },
  hint: {
    color: colors.muted,
    fontFamily: appFonts.ui,
    fontSize: 14,
    lineHeight: 21,
    ...textStart,
  },
  stepper: { alignItems: 'center', flexDirection: 'row', gap: space.sm },
  button: {
    alignItems: 'center',
    backgroundColor: colors.borderSoft,
    borderRadius: 12,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  disabled: { opacity: 0.4 },
  sign: {
    color: colors.accent,
    fontFamily: appFonts.uiBold,
    fontSize: 22,
    lineHeight: 28,
  },
  value: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 24,
    fontVariant: ['tabular-nums'],
    minWidth: 40,
    textAlign: 'center',
  },
  valueLarge: { fontSize: 32, lineHeight: 42, minWidth: 48 },
  slider: { height: 44, justifyContent: 'center' },
  track: {
    alignItems: 'center',
    backgroundColor: colors.border,
    borderRadius: radius.pill,
    flexDirection: 'row',
    height: 6,
  },
  fill: {
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    height: 6,
  },
  thumb: {
    backgroundColor: colors.accent,
    borderColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 3,
    boxShadow: elevation.card,
    height: THUMB,
    marginHorizontal: -THUMB / 2,
    width: THUMB,
  },
});
