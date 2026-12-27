import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { OnboardingFlow } from '../../components/onboarding/flow';
import { useDay } from '../../lib/day-store';

/** The first questions again, starting from the stored answers. */
export default function QadaSetupScreen() {
  const { plan } = useDay();
  // Tab screens stay mounted. Dropping the flow on the way out makes the next
  // visit start over, and frees Android's back button for other screens.
  const [visible, setVisible] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setVisible(true);
      return () => setVisible(false);
    }, []),
  );
  if (!plan || !visible) return null;
  return (
    <OnboardingFlow
      kind="again"
      from={plan}
      onDone={() => router.navigate('/(app)/today')}
      onLeave={() => router.back()}
    />
  );
}
