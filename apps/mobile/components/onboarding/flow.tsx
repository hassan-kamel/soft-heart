import type { QadaAnswers } from '@good-heart/core';
import { colors, radius, space } from '@good-heart/design-system';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDay } from '../../lib/day-store';
import { appFonts } from '../../lib/fonts';
import { useLocale } from '../../lib/i18n/locale-context';
import {
  answer,
  back,
  canContinue,
  next,
  owedAfter,
  progress,
  savesOnNext,
  startFlow,
  toAnswers,
  type FlowKind,
  type FlowState,
} from '../../lib/onboarding-flow';
import { textDirection, textStart } from '../../lib/rtl';
import type { QadaPlan } from '../../lib/types';
import { Brand } from '../brand';
import {
  AppScreen,
  Banner,
  GhostButton,
  IconButton,
  Meta,
  PrimaryButton,
  SecondaryButton,
} from '../ui';
import { Sheet } from '../qada/sheet';
import { LanguageButton } from './parts';
import { RestoreStep } from './restore';
import {
  AgeStep,
  BeforeStep,
  FinishStep,
  GenderStep,
  IntroStep,
  NoneStep,
  PlanStep,
  PrivacyNote,
  SinceStep,
  WelcomeStep,
} from './steps';

/**
 * The questions, one to a screen, ending on the finish date. Nothing is
 * stored until a plan is confirmed or the answers leave nothing to make up.
 */
export function OnboardingFlow({
  kind,
  from,
  onDone,
  onLeave,
  onRestoredWithoutPlan,
}: {
  kind: FlowKind;
  /** The answers to start from, when answering again. */
  from?: QadaAnswers;
  onDone: () => void;
  /** Back on the first question. Without it Android leaves the app. */
  onLeave?: () => void;
  onRestoredWithoutPlan?: () => void;
}) {
  const { copy, locale, setLocale } = useLocale();
  const t = copy.onboarding;
  const insets = useSafeAreaInsets();
  const { plan, day, savePlan } = useDay();
  const [state, setState] = useState(() => startFlow(kind, from));
  const [saved, setSaved] = useState<QadaPlan | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [restartNote, setRestartNote] = useState(false);
  const scroll = useRef<ScrollView>(null);

  const { step } = state;
  const woman = state.gender === 'woman';
  // What was already made up counts when the questions are answered again.
  const made = plan ? plan.madeUp - plan.missed : 0;
  const at = progress(state);

  function go(to: FlowState) {
    setFailed(false);
    setState(to);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function onNext() {
    if (!canContinue(state) || busy) return;
    if (!savesOnNext(state, made)) go(next(state, made));
    // Asked once: after the first save the plan is already the new one.
    else if (kind === 'again' && !saved) setConfirming(true);
    else void store();
  }

  async function store() {
    const to = next(state, made);
    setConfirming(false);
    setBusy(true);
    setFailed(false);
    try {
      const pace = to.step === 'none' ? null : state.pace;
      setSaved(await savePlan(toAnswers(state), pace));
      go(to);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  function onBack(): boolean {
    if (busy) return true;
    if (restoring) {
      setRestoring(false);
      return true;
    }
    const to = back(state);
    if (to) {
      go(to);
      return true;
    }
    onLeave?.();
    return onLeave !== undefined;
  }

  const latestBack = useRef(onBack);
  latestBack.current = onBack;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () =>
      latestBack.current(),
    );
    return () => sub.remove();
  }, []);

  const language = (
    <LanguageButton
      english={locale === 'en'}
      onSwitch={() =>
        setRestartNote(setLocale(locale === 'en' ? 'ar' : 'en').needsRestart)
      }
    />
  );

  function header() {
    if (restoring) return <BackButton onPress={onBack} />;
    if (step === 'welcome')
      return (
        <View style={styles.spread}>
          <Brand size={48} />
          {language}
        </View>
      );
    if (step === 'intro')
      return kind === 'update' ? (
        <View style={styles.spread}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{t.newInApp}</Text>
          </View>
          {language}
        </View>
      ) : (
        <BackButton onPress={onBack} />
      );
    if (!at) return null;
    return (
      <View style={styles.progressRow}>
        <BackButton onPress={onBack} />
        <View
          style={styles.progress}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={t.progress(at.step, at.of)}
        >
          {Array.from({ length: at.of }, (_, i) => (
            <View
              key={i}
              style={[styles.segment, i < at.step && styles.segmentOn]}
            />
          ))}
        </View>
      </View>
    );
  }

  function body() {
    const props = {
      state,
      onAnswer: (patch: Partial<FlowState>) =>
        setState((s) => answer(s, patch)),
    };
    if (restoring)
      return (
        <RestoreStep
          onRestored={(hasPlan) =>
            hasPlan ? onDone() : onRestoredWithoutPlan?.()
          }
        />
      );
    switch (step) {
      case 'welcome':
        return <WelcomeStep />;
      case 'intro':
        return <IntroStep />;
      case 'gender':
        return <GenderStep {...props} />;
      case 'age':
        return <AgeStep {...props} />;
      case 'since':
        return <SinceStep {...props} />;
      case 'before':
        return <BeforeStep {...props} />;
      case 'plan':
        return day ? (
          <PlanStep
            {...props}
            remaining={owedAfter(state, made)}
            madeUpToday={plan?.madeUpToday ?? 0}
            today={day.date}
          />
        ) : null;
      case 'finish':
        return saved ? <FinishStep plan={saved} pace={state.pace} /> : null;
      case 'none':
        return <NoneStep />;
    }
  }

  function buttons() {
    if (restoring) return null;
    switch (step) {
      case 'welcome':
        return (
          <>
            <PrimaryButton label={t.start} onPress={onNext} />
            <GhostButton
              block
              label={t.haveBackup}
              onPress={() => setRestoring(true)}
            />
          </>
        );
      case 'intro':
        return (
          <>
            <PrivacyNote recordKept={kind === 'update'} />
            <PrimaryButton label={t.begin} onPress={onNext} />
          </>
        );
      case 'finish':
        return (
          <>
            <PrimaryButton label={t.toToday} onPress={onDone} />
            <GhostButton block label={t.changePlan} onPress={onBack} />
          </>
        );
      case 'none':
        return <PrimaryButton label={t.toToday} onPress={onDone} />;
      default:
        return (
          <PrimaryButton
            label={step === 'plan' ? t.planStart(woman) : t.next}
            disabled={!canContinue(state)}
            busy={busy}
            onPress={onNext}
          />
        );
    }
  }

  return (
    <AppScreen
      footer={
        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, space.lg) },
          ]}
        >
          {failed ? <Banner tone="negative">{copy.saveFailed}</Banner> : null}
          {restartNote ? (
            <Meta tone="accent">{copy.languageRestart}</Meta>
          ) : null}
          {buttons()}
        </View>
      }
    >
      {confirming ? (
        <Sheet
          title={copy.qada.answerAgain}
          hint={t.againConfirm}
          onClose={() => setConfirming(false)}
          footer={
            <>
              <PrimaryButton label={t.againGo} onPress={() => void store()} />
              <SecondaryButton
                label={t.againCancel}
                onPress={() => setConfirming(false)}
              />
            </>
          }
        >
          {null}
        </Sheet>
      ) : null}
      <View style={styles.header}>{header()}</View>
      <ScrollView
        ref={scroll}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {at && step !== 'plan' ? (
          <Text style={[styles.eyebrow, textDirection()]}>{t.eyebrow}</Text>
        ) : null}
        {body()}
      </ScrollView>
    </AppScreen>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  const { copy } = useLocale();
  return <IconButton icon="back" label={copy.back} onPress={onPress} />;
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: space.sm },
  spread: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  badge: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: space.xs,
  },
  badgeText: {
    color: colors.goldInk,
    fontFamily: appFonts.uiBold,
    fontSize: 14,
  },
  progressRow: { alignItems: 'center', flexDirection: 'row', gap: 14 },
  progress: { flex: 1, flexDirection: 'row', gap: 6 },
  segment: {
    backgroundColor: colors.border,
    borderRadius: radius.pill,
    flex: 1,
    height: 6,
  },
  segmentOn: { backgroundColor: colors.accent },
  scroll: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingBottom: space.xl,
    paddingHorizontal: 20,
    paddingTop: space.lg,
  },
  eyebrow: {
    color: colors.accent,
    fontFamily: appFonts.uiBold,
    fontSize: 14,
    lineHeight: 22,
    ...textStart,
  },
  footer: { gap: space.sm, paddingHorizontal: 20, paddingTop: space.sm },
});
