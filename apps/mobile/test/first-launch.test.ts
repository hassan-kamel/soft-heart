import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { catalogAr } from '../lib/i18n/catalog-ar';
import { catalogEn } from '../lib/i18n/catalog-en';

const root = fileURLToPath(new URL('../', import.meta.url));

test('the questions come before the tabs', () => {
  const layout = readFileSync(join(root, 'app/(app)/_layout.tsx'), 'utf8');
  assert.match(layout, /<OnboardingGate>\s*<AppTabs \/>/);
  const gate = readFileSync(
    join(root, 'components/onboarding/gate.tsx'),
    'utf8',
  );
  assert.match(gate, /gateFor\(/);
  assert.match(gate, /<OnboardingFlow/);
});

test('the quotes match the GitHub page word for word', () => {
  const page = readFileSync(join(root, '../site/index.html'), 'utf8').replace(
    /\s+/g,
    ' ',
  );
  for (const catalog of [catalogAr, catalogEn]) {
    const { heartHadith, umarSaying, deedsHadith } = catalog.onboarding;
    for (const quote of [heartHadith, umarSaying, deedsHadith])
      assert.ok(page.includes(quote), quote);
  }
  const { agreedUpon, umarSource } = catalogAr.onboarding;
  assert.ok(page.includes(agreedUpon));
  assert.ok(page.includes(umarSource));
});

test('the first-day hint reads the same in both languages', () => {
  assert.equal(catalogAr.firstDayHint, 'اضغط على كل صلاة بعد أن تصليها.');
  assert.equal(
    catalogEn.firstDayHint,
    "Tap each prayer once you've prayed it.",
  );
});
