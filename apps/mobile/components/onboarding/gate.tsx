import { space } from '@good-heart/design-system';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDay } from '../../lib/day-store';
import { useCopy } from '../../lib/i18n/locale-context';
import { checkEmptyInstall } from '../../lib/local';
import { gateFor, type FlowKind } from '../../lib/onboarding-flow';
import { AppScreen, Banner, LoadingBlock, SecondaryButton } from '../ui';
import { OnboardingFlow } from './flow';

/** The questions stand in for the app until they are answered once. */
export function OnboardingGate({ children }: { children: ReactNode }) {
  const copy = useCopy();
  const { loading, error, plan, refresh } = useDay();
  const gate = gateFor({ loading, error, plan });
  // Saving the plan opens the gate before the finish date has been seen, so
  // the questions leave only when their last button is pressed.
  const [asking, setAsking] = useState(false);
  const [kind, setKind] = useState<FlowKind | null>(null);
  if (gate === 'questions' && !asking) setAsking(true);

  useEffect(() => {
    if (!asking) return;
    let current = true;
    void checkEmptyInstall()
      .catch(() => false)
      .then((empty) => {
        if (current) setKind(empty ? 'new' : 'update');
      });
    return () => {
      current = false;
    };
  }, [asking]);

  if (asking)
    return kind ? (
      <OnboardingFlow
        key={kind}
        kind={kind}
        onDone={() => {
          setAsking(false);
          setKind(null);
        }}
        onRestoredWithoutPlan={() => setKind('update')}
      />
    ) : (
      <LoadingBlock label={copy.loading} />
    );

  if (gate === 'app') return children;
  if (gate === 'error')
    return (
      <AppScreen>
        <View style={styles.error}>
          <Banner tone="negative">{copy.loadFailed}</Banner>
          <SecondaryButton label={copy.retry} onPress={() => void refresh()} />
        </View>
      </AppScreen>
    );
  return <LoadingBlock label={copy.loading} />;
}

const styles = StyleSheet.create({
  error: {
    flex: 1,
    gap: space.md,
    justifyContent: 'center',
    padding: space.xl,
  },
});
