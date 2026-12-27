import { FARD_KEYS } from '@good-heart/core';
import { colors, elevation, space, typeScale } from '@good-heart/design-system';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brandCardGradient } from '../../components/gradient';
import { PressableScale } from '../../components/motion';
import { PlanCards } from '../../components/qada/plan-cards';
import { bothDates } from '../../components/qada/qada-card';
import { PrayerLines } from '../../components/qada/prayer-lines';
import { Sheet } from '../../components/qada/sheet';
import {
  AppScreen,
  Banner,
  Card,
  Field,
  LoadingBlock,
  Meta,
  PrimaryButton,
  ProgressBar,
  ScreenHeader,
} from '../../components/ui';
import { copy, fardLabels } from '../../lib/copy';
import { useDay } from '../../lib/day-store';
import { appFonts } from '../../lib/fonts';
import { groupedNumber } from '../../lib/format';
import {
  REMAINING_MAX,
  latinDigits,
  leftByPrayer,
  lengthText,
  openCorrection,
  readCorrection,
  typePrayer,
  typeTotal,
} from '../../lib/qada-view';
import { textDirection, textStart } from '../../lib/rtl';
import type { QadaPlan } from '../../lib/types';

/** «خطة القضاء»: what was made up, what is left, and ways to change it. */
export default function QadaPlanScreen() {
  const { plan } = useDay();
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<'pace' | 'correct' | null>(null);

  if (!plan) return <LoadingBlock label={copy.loading} />;

  const { madeUp, remaining, pace } = plan;
  const percent = Math.floor((madeUp / Math.max(1, madeUp + remaining)) * 100);
  const answerAgain = () => router.push('/(app)/qada-setup');

  return (
    <AppScreen>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + space.xxl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title={copy.qada.title}
          onBack={() => router.back()}
          backLabel={copy.back}
        />
        <View style={styles.pad}>
          <Card style={[styles.hero, brandCardGradient]}>
            <Text style={[styles.label, textDirection()]}>
              {copy.qada.madeUpSoFar}
            </Text>
            <Text style={styles.big} adjustsFontSizeToFit numberOfLines={1}>
              {groupedNumber(madeUp)}
            </Text>
            <ProgressBar
              percent={percent}
              tone="gradient"
              label={copy.qada.madeUpSoFar}
            />
            <View style={styles.between}>
              <Text style={styles.label}>{percent}%</Text>
              <Text style={[styles.label, textDirection()]}>
                {copy.qada.leftCount(groupedNumber(remaining), remaining)}
              </Text>
            </View>
          </Card>

          {pace === null ? null : <PrayerLines plan={plan} />}

          <EndCard plan={plan} />

          <Card style={styles.rows}>
            {pace === null ? null : (
              <Row
                title={`${pace} ${copy.qada.withEach}`}
                hint={copy.qada.perDay(copy.qadaCount(pace * 5))}
                action={copy.qada.change}
                onPress={() => setSheet('pace')}
              />
            )}
            {pace === null ? null : (
              <Row
                title={copy.qada.owed(groupedNumber(madeUp + remaining))}
                hint={copy.qada.owedHint}
                action={copy.qada.correct}
                onPress={() => setSheet('correct')}
                divided
              />
            )}
            <Row
              title={copy.qada.questions}
              hint={copy.qada.questionsHint}
              action={copy.qada.answerAgain}
              onPress={answerAgain}
              divided={pace !== null}
            />
          </Card>
          <Meta>{copy.qada.rule}</Meta>
        </View>
      </ScrollView>
      {sheet === 'pace' && pace !== null ? (
        <PaceSheet plan={plan} pace={pace} onClose={() => setSheet(null)} />
      ) : null}
      {sheet === 'correct' ? (
        <CorrectSheet plan={plan} onClose={() => setSheet(null)} />
      ) : null}
    </AppScreen>
  );
}

function EndCard({ plan }: { plan: QadaPlan }) {
  const { finish, finishedDate, gender } = plan;
  const date = finish?.date ?? finishedDate;
  if (!date) return null;
  const { hijri, gregorian } = bothDates(date);
  return (
    <Card style={styles.end}>
      <Text style={[styles.label, textDirection()]}>
        {finish
          ? copy.qada.finishesOn(gender === 'woman')
          : copy.qada.finishedTitle}
      </Text>
      <Text style={[styles.date, textDirection()]}>{hijri}</Text>
      <Text style={[styles.gregorian, textDirection()]}>{gregorian}</Text>
      {finish ? (
        <Text style={[styles.length, textDirection()]}>
          {copy.qada.lengthLeft(lengthText(finish.days))}
        </Text>
      ) : null}
    </Card>
  );
}

function Row({
  title,
  hint,
  action,
  onPress,
  divided,
}: {
  title: string;
  hint: string;
  action: string;
  onPress: () => void;
  divided?: boolean;
}) {
  return (
    <View style={[styles.row, divided && styles.divided]}>
      <View style={styles.flex}>
        <Text style={[styles.strong, textDirection()]}>{title}</Text>
        <Text style={[styles.hint, textDirection()]}>{hint}</Text>
      </View>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${action}${copy.comma}${title}`}
        onPress={onPress}
        style={styles.action}
      >
        <Text style={styles.actionText}>{action}</Text>
      </PressableScale>
    </View>
  );
}

/** Runs one change; the sheet closes when it is stored. */
function useSheetSave(onClose: () => void) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function run(change: () => Promise<unknown>) {
    setBusy(true);
    setFailed(false);
    try {
      await change();
      onClose();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  const error: ReactNode = failed ? (
    <Banner tone="negative">{copy.saveFailed}</Banner>
  ) : null;
  return { busy, run, error };
}

function PaceSheet({
  plan,
  pace,
  onClose,
}: {
  plan: QadaPlan;
  pace: number;
  onClose: () => void;
}) {
  const { setPace } = useDay();
  const [value, setValue] = useState(pace);
  const { busy, run, error } = useSheetSave(onClose);
  return (
    <Sheet
      title={copy.qada.paceTitle}
      hint={copy.qada.paceHint(groupedNumber(plan.remaining), plan.remaining)}
      onClose={onClose}
      footer={
        <>
          {error}
          <PrimaryButton
            label={copy.qada.savePlan}
            busy={busy}
            onPress={() => void run(() => setPace(value))}
          />
        </>
      }
    >
      <PlanCards
        remaining={plan.remaining}
        madeUpToday={plan.madeUpToday}
        gender={plan.gender}
        today={plan.today}
        value={value}
        onChange={setValue}
      />
    </Sheet>
  );
}

function CorrectSheet({
  plan,
  onClose,
}: {
  plan: QadaPlan;
  onClose: () => void;
}) {
  const { correctPlan } = useDay();
  const [typed, setTyped] = useState(() => openCorrection(leftByPrayer(plan)));
  const { busy, run, error } = useSheetSave(onClose);
  const left = readCorrection(typed);
  return (
    <Sheet
      title={copy.qada.correctTitle}
      hint={copy.qada.correctHint(groupedNumber(REMAINING_MAX))}
      onClose={onClose}
      footer={
        <>
          {error}
          <PrimaryButton
            label={copy.qada.save}
            busy={busy}
            disabled={left === null}
            onPress={() => {
              if (left) void run(() => correctPlan(left));
            }}
          />
        </>
      }
    >
      <Field
        label={copy.qada.totalLeft}
        value={typed.total}
        onChangeText={(text) => setTyped(typeTotal(typed, latinDigits(text)))}
        keyboardType="number-pad"
        maxLength={7}
        selectTextOnFocus
      />
      {FARD_KEYS.map((key) => (
        <Field
          key={key}
          label={fardLabels[key]}
          value={typed.each[key]}
          onChangeText={(text) =>
            setTyped(typePrayer(typed, key, latinDigits(text)))
          }
          keyboardType="number-pad"
          maxLength={7}
          selectTextOnFocus
        />
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flex: 1 },
  content: { paddingTop: space.xs },
  pad: { gap: space.md, paddingHorizontal: 20 },
  hero: {
    borderColor: colors.brandBorder,
    boxShadow: elevation.brand,
    gap: space.sm,
    padding: 20,
  },
  label: {
    color: colors.textSecondary,
    fontFamily: appFonts.ui,
    fontSize: 14,
    lineHeight: 21,
    ...textStart,
  },
  big: {
    color: colors.accent,
    fontFamily: appFonts.uiBold,
    fontSize: typeScale.hero,
    fontVariant: ['tabular-nums'],
    lineHeight: 66,
    ...textStart,
  },
  between: {
    columnGap: space.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  end: { gap: 2, paddingHorizontal: 20 },
  date: {
    color: colors.text,
    fontFamily: appFonts.display,
    fontSize: 28,
    lineHeight: 40,
    ...textStart,
  },
  gregorian: {
    color: colors.textSecondary,
    fontFamily: appFonts.uiBold,
    fontSize: 16,
    lineHeight: 24,
    ...textStart,
  },
  length: {
    color: colors.accent,
    fontFamily: appFonts.uiBold,
    fontSize: 14,
    lineHeight: 22,
    ...textStart,
  },
  rows: { padding: 0 },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: 14,
  },
  divided: { borderTopColor: colors.borderSoft, borderTopWidth: 1 },
  strong: {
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
  action: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.accentBorder,
    borderRadius: 11,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 14,
  },
  actionText: {
    color: colors.accent,
    fontFamily: appFonts.uiBold,
    fontSize: 14,
  },
});
