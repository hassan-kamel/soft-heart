import { QADA_COUNT_MAX } from '@good-heart/core';
import { colors, space, typeScale } from '@good-heart/design-system';
import { StyleSheet, Text, View } from 'react-native';
import { copy } from '../../lib/copy';
import { appFonts } from '../../lib/fonts';
import { gregorian, groupedNumber } from '../../lib/format';
import { hijriLong } from '../../lib/hijri';
import { getLocale } from '../../lib/i18n/locale-store';
import { qadaCardKind, qadaToday } from '../../lib/qada-view';
import { textDirection, textStart } from '../../lib/rtl';
import type { QadaPlan } from '../../lib/types';
import { LeafGlyph } from '../brand';
import { brandCardGradient } from '../gradient';
import { Icon } from '../icons';
import { PressableScale } from '../motion';
import { CountStepper } from '../number-field';
import { Card, ProgressBar } from '../ui';
import { useSavedCount } from './use-saved-count';

/** Both calendars for a stored date. */
export function bothDates(date: string): { hijri: string; gregorian: string } {
  return {
    hijri: hijriLong(date, getLocale()),
    gregorian: copy.gregorianEra(gregorian(date)),
  };
}

/** The make-up plan on Today: today's share, what is left, and extras. */
export function QadaCard({
  plan,
  extra,
  locked,
  onOpen,
  onSaveExtra,
}: {
  plan: QadaPlan | null | undefined;
  /** Make-ups logged today outside the prayers. */
  extra: number;
  locked: boolean;
  onOpen: () => void;
  onSaveExtra: (count: number) => Promise<unknown>;
}) {
  const [shownExtra, setExtra] = useSavedCount(extra, onSaveExtra);
  const kind = qadaCardKind(plan);
  if (!plan || kind === 'hidden') return null;
  const finished = kind === 'finished';

  return (
    <Card style={[styles.card, brandCardGradient]}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={copy.qada.title}
        onPress={onOpen}
        to={0.985}
        style={styles.head}
      >
        <View style={styles.leaf}>
          <LeafGlyph size={26} />
        </View>
        <Text style={[styles.title, textDirection()]}>
          {finished ? copy.qada.finishedTitle : copy.qada.title}
        </Text>
        <Icon
          name="chevronStart"
          size={18}
          color={colors.muted}
          strokeWidth={2}
        />
      </PressableScale>
      {finished && plan.finishedDate ? (
        <Text style={[styles.meta, textDirection()]}>
          {Object.values(bothDates(plan.finishedDate)).join(' · ')}
        </Text>
      ) : (
        <Progress plan={plan} />
      )}
      {locked ? null : (
        <View style={styles.extra}>
          <View style={styles.flex}>
            <Text style={[styles.strong, textDirection()]}>
              {copy.qada.extra}
            </Text>
            <Text style={[styles.meta, textDirection()]}>
              {copy.qada.extraHint}
            </Text>
          </View>
          <CountStepper
            value={shownExtra}
            min={0}
            max={QADA_COUNT_MAX}
            onChange={setExtra}
            lessLabel={copy.onboarding.less(copy.qada.extra)}
            moreLabel={copy.onboarding.more(copy.qada.extra)}
          />
        </View>
      )}
    </Card>
  );
}

function Progress({ plan }: { plan: QadaPlan }) {
  const { done, target, left, beyond, percent } = qadaToday(plan);
  const note =
    beyond > 0
      ? copy.qada.beyondToday(beyond)
      : left > 0
        ? copy.qada.leftToday(left)
        : copy.qada.doneToday;
  const end = plan.finish ? bothDates(plan.finish.date) : null;
  return (
    <>
      <View style={styles.today}>
        <Text style={[styles.todayCount, textDirection()]}>
          {copy.qada.today(done, target)}
        </Text>
        <Text style={[styles.meta, textDirection()]}>{note}</Text>
      </View>
      <ProgressBar percent={percent} label={copy.qada.today(done, target)} />
      <View style={styles.facts}>
        <View style={styles.left}>
          <Text style={[styles.meta, textDirection()]}>
            {copy.qada.remaining}
          </Text>
          <Text style={styles.number}>{groupedNumber(plan.remaining)}</Text>
          <Text style={[styles.meta, textDirection()]}>
            {copy.qada.prayersUnit(plan.remaining)}
          </Text>
        </View>
        {end ? (
          <View style={styles.end}>
            <Text style={[styles.meta, textDirection()]}>
              {copy.qada.finishes(plan.gender === 'woman')}
            </Text>
            <Text style={[styles.hijri, textDirection()]}>{end.hijri}</Text>
            <Text style={[styles.meta, textDirection()]}>{end.gregorian}</Text>
          </View>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { borderColor: colors.brandBorder, gap: 10 },
  head: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.md,
    minHeight: 44,
  },
  leaf: {
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    borderRadius: 12,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  title: {
    color: colors.text,
    flex: 1,
    fontFamily: appFonts.uiBold,
    fontSize: typeScale.section,
    ...textStart,
  },
  meta: {
    color: colors.muted,
    fontFamily: appFonts.ui,
    fontSize: 14,
    lineHeight: 21,
    ...textStart,
  },
  today: {
    alignItems: 'baseline',
    columnGap: space.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  todayCount: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 14,
    lineHeight: 21,
    ...textStart,
  },
  facts: {
    columnGap: space.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 6,
    rowGap: space.sm,
  },
  left: { flexGrow: 2 },
  end: { flexGrow: 3 },
  number: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 22,
    fontVariant: ['tabular-nums'],
    lineHeight: 30,
    ...textStart,
  },
  hijri: {
    color: colors.accent,
    fontFamily: appFonts.uiBold,
    fontSize: 16,
    lineHeight: 30,
    ...textStart,
  },
  extra: {
    alignItems: 'center',
    borderTopColor: colors.brandBorder,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: space.sm,
    marginTop: space.xs,
    paddingTop: space.md,
  },
  strong: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 16,
    lineHeight: 23,
    ...textStart,
  },
});
