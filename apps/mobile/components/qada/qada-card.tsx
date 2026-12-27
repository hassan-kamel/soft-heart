import {
  FARD_KEYS,
  standsOut,
  type DayItems,
  type QadaKey,
} from '@good-heart/core';
import { colors, radius, space, typeScale } from '@good-heart/design-system';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { copy, fardLabels } from '../../lib/copy';
import { appFonts } from '../../lib/fonts';
import { gregorian, groupedNumber } from '../../lib/format';
import { hijriLong } from '../../lib/hijri';
import { getLocale } from '../../lib/i18n/locale-store';
import {
  extrasTotal,
  leftByPrayer,
  qadaCardKind,
  qadaToday,
} from '../../lib/qada-view';
import { textDirection, textStart } from '../../lib/rtl';
import type { QadaPlan } from '../../lib/types';
import { LeafGlyph } from '../brand';
import { brandCardGradient } from '../gradient';
import { Icon } from '../icons';
import { PressableScale } from '../motion';
import { Card, ProgressBar } from '../ui';
import { ExtrasSheet } from './extras-sheet';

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
  qada,
  locked,
  onOpen,
  onSaveExtra,
}: {
  plan: QadaPlan | null | undefined;
  /** Today's make-ups. */
  qada: DayItems['qada'];
  locked: boolean;
  onOpen: () => void;
  onSaveExtra: (key: QadaKey, count: number) => Promise<unknown>;
}) {
  const [picking, setPicking] = useState(false);
  const kind = qadaCardKind(plan);
  if (!plan || kind === 'hidden') return null;
  const finished = kind === 'finished';
  const extras = extrasTotal(qada);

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
          {extras > 0 ? <Text style={styles.extraCount}>{extras}</Text> : null}
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`${copy.qada.addExtra}${copy.comma}${copy.qada.extra}`}
            onPress={() => setPicking(true)}
            style={styles.add}
          >
            <Text style={styles.addLabel}>{copy.qada.addExtra}</Text>
          </PressableScale>
        </View>
      )}
      {picking && !locked ? (
        <ExtrasSheet
          plan={plan}
          qada={qada}
          onSave={onSaveExtra}
          onClose={() => setPicking(false)}
        />
      ) : null}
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
      <Tiles plan={plan} />
    </>
  );
}

/** What is left of each prayer; the one well ahead of the others is tinted. */
function Tiles({ plan }: { plan: QadaPlan }) {
  const left = leftByPrayer(plan);
  const most = standsOut(left, plan.pace ?? 0);
  return (
    <View style={styles.tiles}>
      {FARD_KEYS.map((key) => {
        const shown = groupedNumber(left[key]);
        const said = [
          fardLabels[key],
          copy.qada.leftOf(shown),
          key === most ? copy.qada.mostLeft : null,
        ];
        return (
          <View
            key={key}
            accessible
            accessibilityLabel={said.filter(Boolean).join(copy.comma)}
            style={[styles.tile, key === most && styles.tileMost]}
          >
            <Text style={styles.tileName}>{fardLabels[key]}</Text>
            <Text style={styles.tileCount}>{shown}</Text>
          </View>
        );
      })}
    </View>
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
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tile: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderRadius: radius.control,
    borderWidth: 1,
    flexGrow: 1,
    minWidth: '17%',
    paddingVertical: 6,
  },
  tileMost: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.brandBorder,
  },
  tileName: {
    color: colors.muted,
    fontFamily: appFonts.ui,
    fontSize: 12,
    lineHeight: 18,
  },
  tileCount: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    lineHeight: 22,
  },
  extraCount: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 20,
    fontVariant: ['tabular-nums'],
    lineHeight: 28,
  },
  add: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.accent,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 18,
  },
  addLabel: {
    color: colors.accent,
    fontFamily: appFonts.uiBold,
    fontSize: 14,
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
