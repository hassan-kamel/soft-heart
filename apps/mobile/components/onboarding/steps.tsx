import { QADA_LIMITS, maxCommittedMonths, type Gender } from '@good-heart/core';
import { colors, elevation, radius, space } from '@good-heart/design-system';
import { StyleSheet, Text, View } from 'react-native';
import { appFonts } from '../../lib/fonts';
import { groupedNumber } from '../../lib/format';
import { haptic } from '../../lib/haptics';
import { useCopy } from '../../lib/i18n/locale-context';
import type { FlowState } from '../../lib/onboarding-flow';
import { textDirection, textStart } from '../../lib/rtl';
import type { QadaPlan } from '../../lib/types';
import { LeafGlyph } from '../brand';
import { Icon } from '../icons';
import { PressableScale } from '../motion';
import { NumberField } from '../number-field';
import { PlanCards, describePace } from '../qada/plan-cards';
import {
  ChoiceRow,
  Fact,
  Lead,
  Quote,
  StepTitle,
  finishGradient,
} from './parts';

export type StepProps = {
  state: FlowState;
  onAnswer: (patch: Partial<FlowState>) => void;
};

export function WelcomeStep() {
  const { onboarding: t } = useCopy();
  return (
    <View style={styles.wide}>
      <Quote
        text={t.heartHadith}
        meaning={t.heartMeaning}
        source={t.agreedUpon}
      />
      <View style={styles.group}>
        <StepTitle size={42}>{t.welcomeTitle}</StepTitle>
        <Lead strong>{t.welcomeBody}</Lead>
      </View>
    </View>
  );
}

function Stage({
  number,
  title,
  body,
  now,
}: {
  number: number;
  title: string;
  body: string;
  now?: boolean;
}) {
  return (
    <View style={[styles.stage, now && styles.stageNow]}>
      <View style={[styles.stageDot, now && styles.stageDotNow]}>
        <Text style={[styles.stageNumber, now && styles.stageNumberNow]}>
          {number}
        </Text>
      </View>
      <View style={styles.flex}>
        <Text style={[styles.stageTitle, textDirection()]}>{title}</Text>
        <Text style={[styles.stageBody, textDirection()]}>{body}</Text>
      </View>
    </View>
  );
}

export function IntroStep() {
  const { onboarding: t } = useCopy();
  return (
    <View style={styles.wide}>
      <Quote
        text={t.umarSaying}
        meaning={t.umarMeaning}
        source={t.umarSource}
        tone="deep"
      />
      <View>
        <StepTitle size={34}>{t.introTitle}</StepTitle>
        <Stage number={1} title={t.pastTitle} body={t.pastBody} now />
        <Stage number={2} title={t.dailyTitle} body={t.dailyBody} />
      </View>
    </View>
  );
}

/** Above the button that starts the questions. */
export function PrivacyNote({ recordKept }: { recordKept: boolean }) {
  const { onboarding: t } = useCopy();
  return (
    <View style={styles.note}>
      <Icon name="shield" size={20} color={colors.accent} />
      <Text style={[styles.noteText, textDirection()]}>
        {recordKept ? `${t.recordKept} ${t.onThisPhone}` : t.onThisPhone}
      </Text>
    </View>
  );
}

export function GenderStep({ state, onAnswer }: StepProps) {
  const { onboarding: t } = useCopy();
  const choices: ReadonlyArray<[Gender, string]> = [
    ['man', t.man],
    ['woman', t.woman],
  ];
  return (
    <View style={styles.wide}>
      <View>
        <StepTitle>{t.genderTitle}</StepTitle>
        <Lead>{t.genderHint}</Lead>
      </View>
      <View style={styles.list} accessibilityRole="radiogroup">
        {choices.map(([gender, label]) => (
          <ChoiceRow
            key={gender}
            label={label}
            checked={state.gender === gender}
            onPress={() => onAnswer({ gender })}
          />
        ))}
      </View>
    </View>
  );
}

export function AgeStep({ state, onAnswer }: StepProps) {
  const { onboarding: t } = useCopy();
  return (
    <View style={styles.wide}>
      <View>
        <StepTitle>{t.ageTitle(state.gender === 'woman')}</StepTitle>
        <Lead>{t.ageHint}</Lead>
      </View>
      <View style={styles.list}>
        <NumberField
          label={t.ageNow}
          hint={t.ageNowHint}
          lessLabel={t.less(t.ageNow)}
          moreLabel={t.more(t.ageNow)}
          value={state.age}
          min={QADA_LIMITS.age[0]}
          max={QADA_LIMITS.age[1]}
          onChange={(age) => onAnswer({ age })}
        />
        <NumberField
          label={t.puberty}
          hint={t.pubertyHint}
          lessLabel={t.less(t.puberty)}
          moreLabel={t.more(t.puberty)}
          value={state.pubertyAge}
          min={QADA_LIMITS.pubertyAge[0]}
          max={QADA_LIMITS.pubertyAge[1]}
          onChange={(pubertyAge) => onAnswer({ pubertyAge })}
        />
      </View>
    </View>
  );
}

export function SinceStep({ state, onAnswer }: StepProps) {
  const copy = useCopy();
  const t = copy.onboarding;
  const woman = state.gender === 'woman';
  const maxYears = maxCommittedMonths(state.age, state.pubertyAge) / 12;
  const quick: ReadonlyArray<{ label: string; years: number; months: number }> =
    [
      { label: t.justStarted, years: 0, months: 0 },
      { label: copy.planLengthText(0, 6), years: 0, months: 6 },
      { label: copy.planLengthText(1, 0), years: 1, months: 0 },
      { label: copy.planLengthText(3, 0), years: 3, months: 0 },
    ];
  // A pick longer than the years since puberty would be cut to fit.
  const possible = quick.filter(
    (q) => q.years + q.months / 12 <= maxYears || q.years + q.months === 0,
  );
  return (
    <View style={styles.wide}>
      <View>
        <StepTitle>{t.sinceTitle(woman)}</StepTitle>
        <Lead>{t.sinceHint(woman)}</Lead>
      </View>
      <View style={styles.picks}>
        {possible.map(({ label, years, months }) => {
          const on = state.years === years && state.months === months;
          return (
            <PressableScale
              key={label}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => {
                haptic.select();
                onAnswer({ years, months });
              }}
              style={[styles.pick, on && styles.pickOn]}
            >
              <Text style={[styles.pickLabel, on && styles.accent]}>
                {label}
              </Text>
            </PressableScale>
          );
        })}
      </View>
      <View style={styles.list}>
        <NumberField
          label={t.years}
          hint={t.yearsHint}
          lessLabel={t.less(t.years)}
          moreLabel={t.more(t.years)}
          value={state.years}
          min={0}
          max={maxYears}
          onChange={(years) => onAnswer({ years })}
        />
        <NumberField
          label={t.months}
          hint={t.monthsHint}
          lessLabel={t.less(t.months)}
          moreLabel={t.more(t.months)}
          value={state.months}
          min={0}
          max={state.years >= maxYears ? 0 : 11}
          onChange={(months) => onAnswer({ months })}
        />
      </View>
    </View>
  );
}

export function BeforeStep({ state, onAnswer }: StepProps) {
  const copy = useCopy();
  const t = copy.onboarding;
  const { prayersBefore: before } = state;
  const pick = (prayersBefore: number) => {
    haptic.select();
    onAnswer({ prayersBefore });
  };
  return (
    <View style={styles.wide}>
      <View>
        <StepTitle>{t.beforeTitle(state.gender === 'woman')}</StepTitle>
        <Lead>{t.beforeHint}</Lead>
      </View>
      <View style={styles.rates} accessibilityRole="radiogroup">
        <View style={styles.rateRow}>
          {[1, 2, 3, 4, 5].map((n) => (
            <PressableScale
              key={n}
              accessibilityRole="radio"
              accessibilityState={{ checked: before === n }}
              accessibilityLabel={t.perDay(n)}
              onPress={() => pick(n)}
              style={[styles.rate, before === n && styles.rateOn]}
            >
              <Text
                style={[styles.rateNumber, before === n && styles.accent]}
                maxFontSizeMultiplier={1.4}
              >
                {n}
              </Text>
            </PressableScale>
          ))}
        </View>
        <PressableScale
          accessibilityRole="radio"
          accessibilityState={{ checked: before === 0 }}
          onPress={() => pick(0)}
          to={0.98}
          style={[styles.zero, before === 0 && styles.rateOn]}
        >
          <Text style={[styles.zeroLabel, before === 0 && styles.accent]}>
            {t.beforeNone}
          </Text>
        </PressableScale>
      </View>
      {before === null ? null : (
        <View style={styles.meaning} accessibilityLiveRegion="polite">
          <Text style={[styles.meaningText, textDirection()]}>
            {before === 5
              ? t.beforeAll
              : t.beforeMeans(copy.qadaCount(5 - before))}
          </Text>
        </View>
      )}
    </View>
  );
}

export function PlanStep({
  state,
  onAnswer,
  remaining,
  madeUpToday,
  today,
}: StepProps & { remaining: number; madeUpToday: number; today: string }) {
  const { onboarding: t, qada } = useCopy();
  const gender = state.gender ?? 'man';
  return (
    <View style={styles.planStep}>
      <View style={styles.planHead}>
        <StepTitle>{t.planTitle(gender === 'woman')}</StepTitle>
        <View>
          <Text style={[styles.owedLabel, textDirection()]}>
            {qada.owedEstimate}
          </Text>
          <Text style={styles.owed}>{groupedNumber(remaining)}</Text>
        </View>
      </View>
      <PlanCards
        remaining={remaining}
        madeUpToday={madeUpToday}
        gender={gender}
        today={today}
        value={state.pace}
        onChange={(pace) => onAnswer({ pace })}
      />
    </View>
  );
}

export function FinishStep({ plan, pace }: { plan: QadaPlan; pace: number }) {
  const { onboarding: t, qada } = useCopy();
  const { hijri, gregorian, length } = describePace(plan, pace);
  return (
    <View style={styles.finish}>
      <View style={[styles.finishCard, finishGradient]}>
        <View style={styles.leaf}>
          <LeafGlyph size={56} />
        </View>
        <Lead strong>{t.finishLead(plan.gender === 'woman')}</Lead>
        <Text style={[styles.finishDate, textDirection()]}>{hijri}</Text>
        <Text style={[styles.finishGregorian, textDirection()]}>
          {gregorian}
        </Text>
      </View>
      <View style={styles.facts}>
        <Fact value={String(pace)} label={qada.withEach} />
        <Fact value={length} label={qada.about} />
      </View>
      <Lead strong>{t.finishBody}</Lead>
      <Quote
        text={t.deedsHadith}
        meaning={t.deedsMeaning}
        source={t.agreedUpon}
      />
    </View>
  );
}

export function NoneStep() {
  const { onboarding: t } = useCopy();
  return (
    <View style={styles.none}>
      <View style={styles.leaf}>
        <LeafGlyph size={96} />
      </View>
      <StepTitle size={40}>{t.noneTitle}</StepTitle>
      <Lead strong>{t.noneBody}</Lead>
      <Quote
        text={t.deedsHadith}
        meaning={t.deedsMeaning}
        source={t.agreedUpon}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wide: { gap: space.xl },
  group: { gap: space.sm },
  list: { gap: space.md },
  accent: { color: colors.accent },
  stage: { flexDirection: 'row', gap: 14, paddingVertical: 14 },
  stageNow: { borderBottomColor: colors.border, borderBottomWidth: 1 },
  stageDot: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.accent,
    borderRadius: radius.pill,
    borderWidth: 2,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  stageDotNow: { backgroundColor: colors.accent },
  stageNumber: {
    color: colors.accent,
    fontFamily: appFonts.uiBold,
    fontSize: 16,
  },
  stageNumberNow: { color: colors.onAccent },
  stageTitle: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 18,
    lineHeight: 27,
    ...textStart,
  },
  stageBody: {
    color: colors.textSecondary,
    fontFamily: appFonts.ui,
    fontSize: 16,
    lineHeight: 26,
    ...textStart,
  },
  note: { flexDirection: 'row', gap: 10 },
  noteText: {
    color: colors.textSecondary,
    flex: 1,
    fontFamily: appFonts.ui,
    fontSize: 14,
    lineHeight: 22,
    ...textStart,
  },
  picks: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pick: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: space.lg,
  },
  pickOn: { backgroundColor: colors.brandTint, borderColor: colors.accent },
  pickLabel: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 14,
  },
  rates: { gap: 10 },
  rateRow: { flexDirection: 'row', gap: space.sm },
  rate: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.card,
    borderWidth: 2,
    flex: 1,
    justifyContent: 'center',
    minHeight: 92,
  },
  rateOn: { backgroundColor: colors.brandTint, borderColor: colors.accent },
  rateNumber: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 32,
    lineHeight: 44,
  },
  zero: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.card,
    borderWidth: 2,
    justifyContent: 'center',
    minHeight: 60,
    paddingHorizontal: space.lg,
  },
  zeroLabel: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 16,
  },
  meaning: {
    backgroundColor: colors.brandTint,
    borderColor: colors.brandBorder,
    borderRadius: radius.card,
    borderWidth: 1,
    padding: space.lg,
  },
  meaningText: {
    color: colors.goldInk,
    fontFamily: appFonts.ui,
    fontSize: 16,
    lineHeight: 26,
    ...textStart,
  },
  planStep: { gap: space.lg },
  planHead: {
    alignItems: 'flex-end',
    columnGap: space.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  owedLabel: {
    color: colors.muted,
    fontFamily: appFonts.ui,
    fontSize: 14,
    lineHeight: 20,
    ...textStart,
  },
  owed: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 22,
    fontVariant: ['tabular-nums'],
    lineHeight: 30,
    ...textStart,
  },
  finish: { gap: space.lg },
  finishCard: {
    borderColor: colors.brandBorder,
    borderRadius: 24,
    borderWidth: 1,
    boxShadow: elevation.brand,
    paddingHorizontal: 22,
    paddingVertical: space.xl,
  },
  leaf: {
    alignSelf: 'flex-start',
    marginBottom: space.md,
    transform: [{ rotate: '-8deg' }],
  },
  finishDate: {
    color: colors.accent,
    fontFamily: appFonts.display,
    fontSize: 32,
    lineHeight: 44,
    ...textStart,
  },
  finishGregorian: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 18,
    lineHeight: 28,
    ...textStart,
  },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  none: { gap: space.md, paddingTop: space.xxl },
});
