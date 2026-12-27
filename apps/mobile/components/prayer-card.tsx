import { colors, space, typeScale } from '@good-heart/design-system';
import { QADA_COUNT_MAX, type FardStatus } from '@good-heart/core';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { copy, fardStatusLabels } from '../lib/copy';
import { fardOptions, type PrayerView } from '../lib/day-model';
import { appFonts } from '../lib/fonts';
import { formatPoints } from '../lib/format';
import { qadaButton, type MadeUp } from '../lib/qada-view';
import type { QadaPlan } from '../lib/types';
import { Icon } from './icons';
import { FloatUp, PressableScale, enter, exit, popIn } from './motion';
import { QadaButton, QadaEditor } from './qada/qada-button';
import { useSavedValue } from './qada/use-saved-value';
import { Card, Chip, GhostButton, Meta, Segmented } from './ui';
import { textStart } from '../lib/rtl';

/** Today's prayer card: single-open accordion (handoff board 4). */
export function PrayerCard({
  prayer,
  open,
  onToggle,
  onQuickSet,
  onEdit,
  busy,
  locked,
  plan,
  madeUp,
  onSaveMadeUp,
}: {
  prayer: PrayerView;
  open: boolean;
  onToggle: () => void;
  onQuickSet: (status: FardStatus | null) => void;
  onEdit: () => void;
  busy: boolean;
  locked: boolean;
  plan: QadaPlan | null | undefined;
  /** Make-ups logged with this prayer. */
  madeUp: MadeUp;
  onSaveMadeUp: (made: MadeUp) => Promise<unknown>;
}) {
  const [made, setMade] = useSavedValue(madeUp, onSaveMadeUp);
  const [editing, setEditing] = useState(false);
  const makeUps = qadaButton({
    plan,
    slot: prayer.key,
    status: prayer.status,
    made,
    locked,
  });
  const { status } = prayer;
  const missed = status === 'missed' || status === 'qada';
  const extrasDone = prayer.extras.filter((e) => e.done).length;
  // A count, not names: names truncated mid-word on small phones.
  const line = status ? fardStatusLabels[status] : copy.notLoggedYet;
  const extrasLine = extrasDone > 0 ? copy.extrasDone(extrasDone) : null;
  const points = status ? formatPoints(prayer.totalPoints) : null;
  const gained = status && prayer.totalPoints > 0 ? prayer.totalPoints : null;

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={[prayer.name, line, points, extrasLine]
            .filter(Boolean)
            .join(copy.comma)}
          accessibilityState={{ expanded: open }}
          aria-expanded={open}
          onPress={onToggle}
          to={0.985}
          style={styles.main}
        >
          <View
            style={[
              styles.dot,
              !status && styles.dotPending,
              missed && styles.dotNeg,
            ]}
          >
            <Animated.View
              key={status ?? 'none'}
              {...(status ? enter(popIn) : {})}
            >
              <Icon
                name={!status ? 'clock' : missed ? 'x' : 'check'}
                size={18}
                color={
                  !status
                    ? colors.muted
                    : missed
                      ? colors.negative
                      : colors.accent
                }
                strokeWidth={2.2}
              />
            </Animated.View>
          </View>
          <View style={styles.text}>
            <Text style={styles.name}>{prayer.name}</Text>
            <Text style={styles.time} numberOfLines={1}>
              {line}
              {points ? (
                <>
                  {' · '}
                  <Text
                    style={[
                      styles.points,
                      prayer.totalPoints < 0 && styles.pointsNeg,
                    ]}
                  >
                    {points}
                  </Text>
                </>
              ) : null}
              {extrasLine ? ` · ${extrasLine}` : null}
            </Text>
            <FloatUp
              text={formatPoints(gained ?? 0)}
              trigger={gained}
              style={styles.float}
            />
          </View>
        </PressableScale>
        {busy ? (
          <ActivityIndicator color={colors.accent} size="small" />
        ) : makeUps.kind !== 'hidden' ? (
          <QadaButton
            state={makeUps}
            slot={prayer.key}
            open={editing}
            onLog={setMade}
            onToggle={() => setEditing(!editing)}
          />
        ) : null}
        <Pressable
          onPress={onToggle}
          style={styles.chevron}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Animated.View
            style={{
              transform: [{ rotate: open ? '180deg' : '0deg' }],
              transitionDuration: 180,
              transitionProperty: 'transform',
              transitionTimingFunction: 'ease-out',
            }}
          >
            <Icon
              name="chevronDown"
              size={18}
              color={colors.muted}
              strokeWidth={2}
            />
          </Animated.View>
        </Pressable>
      </View>

      {editing && makeUps.kind === 'logged' ? (
        <QadaEditor
          slot={prayer.key}
          made={made}
          max={QADA_COUNT_MAX}
          onChange={(next) => {
            if (next.count === 0) setEditing(false);
            setMade(next);
          }}
        />
      ) : null}

      {open ? (
        <Animated.View
          {...enter(FadeIn.duration(180))}
          {...exit(FadeOut.duration(110))}
          style={styles.body}
        >
          {status ? (
            <>
              <View style={styles.chips}>
                <Chip tone={prayer.fardPoints < 0 ? 'negative' : 'positive'}>
                  {status === 'missed'
                    ? copy.prayerResults.missed
                    : fardStatusLabels[status]}{' '}
                  {formatPoints(prayer.fardPoints)}
                </Chip>
                {prayer.extras
                  .filter((e) => e.done)
                  .map(({ extra }) => (
                    <Chip key={extra.id}>
                      {extra.label} {formatPoints(extra.points)}
                    </Chip>
                  ))}
              </View>
              {!locked ? (
                <Pressable
                  accessibilityRole="link"
                  onPress={onEdit}
                  style={styles.edit}
                >
                  <Text style={styles.editText}>{copy.editEntry}</Text>
                </Pressable>
              ) : null}
            </>
          ) : locked ? (
            <Meta>{copy.dayLocked}</Meta>
          ) : (
            <>
              <Segmented
                label={copy.prayerStatusLabel(prayer.name)}
                options={fardOptions()}
                value={status}
                onChange={onQuickSet}
                disabled={busy}
              />
              <Meta>{copy.quickSetHint}</Meta>
              <View style={styles.actions}>
                <GhostButton
                  icon="hand"
                  label={copy.logManually}
                  onPress={onEdit}
                />
              </View>
            </>
          )}
        </Animated.View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', padding: 0 },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.xs,
    paddingEnd: space.xs,
  },
  main: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: space.md,
    minHeight: 44,
    paddingStart: space.lg,
    paddingVertical: 14,
  },
  chevron: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    width: 40,
  },
  points: { color: colors.accent, fontFamily: appFonts.uiBold },
  pointsNeg: { color: colors.negative },
  dot: {
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    borderRadius: 12,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  dotNeg: { backgroundColor: colors.negativeSoft },
  dotPending: { backgroundColor: colors.borderSoft },
  text: { flex: 1, minWidth: 0 },
  name: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: typeScale.section,
    lineHeight: typeScale.section * 1.3,
    ...textStart,
  },
  time: {
    color: colors.muted,
    fontFamily: appFonts.ui,
    fontSize: typeScale.caption,
    lineHeight: typeScale.caption * 1.5,
    ...textStart,
  },
  float: { top: -18 },
  body: {
    borderColor: colors.borderSoft,
    borderTopWidth: 1,
    gap: space.sm,
    paddingBottom: 14,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  edit: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  editText: {
    color: colors.accent,
    fontFamily: appFonts.uiBold,
    fontSize: typeScale.caption,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
