import { Tabs } from 'expo-router';
import { OnboardingGate } from '../../components/onboarding/gate';
import { RewardHost } from '../../components/reward-host';
import { SidqTabBar, type TabItem } from '../../components/tab-bar';
import { withBackHistory } from '../../lib/back-history';
import { useCopy } from '../../lib/i18n/locale-context';
import { DayProvider, useDay } from '../../lib/day-store';
import { missedPrayers } from '../../lib/day-model';

/**
 * Two labelled tabs: اليوم · السجل. Profile opens from the header avatar and
 * keeps the menu with no tab selected. Everything else is a pushed screen
 * without the menu.
 */
function tabItems(copy: ReturnType<typeof useCopy>): readonly TabItem[] {
  return [
    { name: 'today', label: copy.today, icon: 'home' },
    { name: 'history', label: copy.history, icon: 'bars' },
  ];
}

const HIDDEN = [
  'manual-check',
  'scorecard',
  'journey',
  'badges',
  'credits',
  'about',
  'quests',
  'garden',
  'profile',
  'qada-plan',
  'qada-setup',
] as const;

export default function AppLayout() {
  return (
    <DayProvider>
      <OnboardingGate>
        <AppTabs />
      </OnboardingGate>
    </DayProvider>
  );
}

function AppTabs() {
  const copy = useCopy();
  const { day } = useDay();
  const missed = day ? missedPrayers(day.items).length : 0;
  const items = tabItems(copy);

  return (
    <>
      <Tabs
        initialRouteName="today"
        backBehavior="history"
        UNSTABLE_router={withBackHistory}
        screenOptions={{ headerShown: false }}
        tabBar={(props) => (
          <SidqTabBar
            {...props}
            items={items}
            menuRoutes={['profile']}
            badges={{
              today: {
                count: missed,
                label: copy.missedBadge(missed),
              },
            }}
          />
        )}
      >
        {items.map((item) => (
          <Tabs.Screen key={item.name} name={item.name} />
        ))}
        {HIDDEN.map((name) => (
          <Tabs.Screen key={name} name={name} options={{ href: null }} />
        ))}
      </Tabs>
      <RewardHost />
    </>
  );
}
