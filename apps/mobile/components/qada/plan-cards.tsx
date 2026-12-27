import {
  QADA_LIMITS,
  QADA_PACES,
  planFinish,
  planLength,
  type Gender,
} from '@good-heart/core';
import { colors, radius, space } from '@good-heart/design-system';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { copy } from '../../lib/copy';
import { appFonts } from '../../lib/fonts';
import { gregorian } from '../../lib/format';
import { haptic } from '../../lib/haptics';
import { hijriLong } from '../../lib/hijri';
import { getLocale } from '../../lib/i18n/locale-store';
import { textDirection, textStart } from '../../lib/rtl';
import { PressableScale } from '../motion';
import { CountStepper } from '../number-field';

/** Where "another number" starts: between the last two cards. */
const OTHER_PACE = 7;
const PRAYERS = 5;

type PlanFacts = {
  remaining: number;
  madeUpToday: number;
  gender: Gender;
  today: string;
};

/** What a pace leads to, ready to show. */
export function describePace(facts: PlanFacts, pace: number) {
  const { days, date } = planFinish({ ...facts, pace });
  const { years, months } = planLength(days);
  return {
    length: copy.planLengthText(years, months),
    perDay: copy.qada.perDay(copy.qadaCount(pace * PRAYERS)),
    hijri: hijriLong(date, getLocale()),
    gregorian: copy.gregorianEra(gregorian(date)),
  };
}

/** One card per pace, each with its finish date, then any other number. */
export function PlanCards({
  value,
  onChange,
  ...facts
}: PlanFacts & { value: number; onChange: (pace: number) => void }) {
  const known = (QADA_PACES as readonly number[]).includes(value);
  const [custom, setCustom] = useState(!known);
  const [other, setOther] = useState(known ? OTHER_PACE : value);
  const otherPlan = describePace(facts, other);

  function pickOther(pace: number) {
    haptic.select();
    setCustom(true);
    setOther(pace);
    onChange(pace);
  }

  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      {QADA_PACES.map((pace) => {
        const on = !custom && value === pace;
        const plan = describePace(facts, pace);
        return (
          <PressableScale
            key={pace}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={[
              `${pace} ${copy.qada.withEach}`,
              plan.length,
              plan.perDay,
              plan.hijri,
              plan.gregorian,
            ].join(copy.comma)}
            onPress={() => {
              haptic.select();
              setCustom(false);
              onChange(pace);
            }}
            to={0.98}
            style={[styles.card, styles.row, on && styles.cardOn]}
          >
            <View style={[styles.tile, on && styles.tileOn]}>
              <Text
                style={[styles.pace, on && styles.onTile]}
                maxFontSizeMultiplier={1.2}
              >
                {pace}
              </Text>
              <Text
                style={[styles.paceUnit, on && styles.onTile]}
                maxFontSizeMultiplier={1.2}
              >
                {copy.qada.withEach}
              </Text>
            </View>
            <View style={styles.facts}>
              <View style={styles.top}>
                <Text style={[styles.length, textDirection()]}>
                  {plan.length}
                </Text>
                <Text style={[styles.perDay, textDirection()]}>
                  {plan.perDay}
                </Text>
              </View>
              <Text style={[styles.hijri, textDirection()]}>{plan.hijri}</Text>
              <Text style={[styles.gregorian, textDirection()]}>
                {plan.gregorian}
              </Text>
            </View>
          </PressableScale>
        );
      })}
      <View style={[styles.card, custom && styles.cardOn]}>
        <View style={styles.otherRow}>
          <PressableScale
            accessibilityRole="radio"
            accessibilityState={{ checked: custom }}
            accessibilityLabel={`${copy.qada.otherPace}${copy.comma}${other}`}
            onPress={() => pickOther(other)}
            style={styles.otherLabel}
          >
            <Text style={[styles.other, textDirection()]}>
              {copy.qada.otherPace}
            </Text>
          </PressableScale>
          <CountStepper
            value={other}
            min={QADA_LIMITS.pace[0]}
            max={QADA_LIMITS.pace[1]}
            onChange={pickOther}
            lessLabel={copy.qada.less}
            moreLabel={copy.qada.more}
          />
        </View>
        <Text style={[styles.hijri, textDirection()]}>
          <Text style={styles.accent}>{otherPlan.length}</Text>
          {' · '}
          {otherPlan.hijri}
        </Text>
        <Text style={[styles.gregorian, textDirection()]}>
          {otherPlan.gregorian}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.card,
    borderWidth: 2,
    paddingHorizontal: 14,
    paddingVertical: space.md,
  },
  cardOn: { backgroundColor: colors.brandTint, borderColor: colors.accent },
  row: { alignItems: 'center', flexDirection: 'row', gap: 14 },
  tile: {
    alignItems: 'center',
    backgroundColor: colors.borderSoft,
    borderRadius: 13,
    justifyContent: 'center',
    minHeight: 72,
    paddingHorizontal: space.xs,
    paddingVertical: space.xs,
    width: 60,
  },
  tileOn: { backgroundColor: colors.accent },
  onTile: { color: colors.onAccent },
  pace: {
    color: colors.textSecondary,
    fontFamily: appFonts.uiBold,
    fontSize: 26,
    lineHeight: 32,
    textAlign: 'center',
  },
  paceUnit: {
    color: colors.textSecondary,
    fontFamily: appFonts.ui,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  facts: { flex: 1 },
  top: {
    alignItems: 'baseline',
    columnGap: space.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  length: {
    color: colors.accent,
    fontFamily: appFonts.uiBold,
    fontSize: 18,
    lineHeight: 27,
    ...textStart,
  },
  perDay: {
    color: colors.muted,
    fontFamily: appFonts.ui,
    fontSize: 14,
    lineHeight: 21,
    ...textStart,
  },
  hijri: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 14,
    lineHeight: 21,
    ...textStart,
  },
  gregorian: {
    color: colors.textSecondary,
    fontFamily: appFonts.ui,
    fontSize: 14,
    lineHeight: 21,
    ...textStart,
  },
  accent: { color: colors.accent },
  otherRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
    marginBottom: 6,
  },
  otherLabel: { flex: 1, justifyContent: 'center', minHeight: 44 },
  other: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 16,
    lineHeight: 24,
    ...textStart,
  },
});
