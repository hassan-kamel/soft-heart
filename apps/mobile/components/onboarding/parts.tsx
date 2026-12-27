import { colors, radius, space } from '@good-heart/design-system';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useCopy } from '../../lib/i18n/locale-context';
import { appFonts } from '../../lib/fonts';
import { haptic } from '../../lib/haptics';
import { arabicText, textDirection, textStart } from '../../lib/rtl';
import { gradient } from '../gradient';
import { Icon } from '../icons';
import { PressableScale } from '../motion';

/**
 * A verse, hadith or saying with its source. The text is Arabic in both
 * languages; its meaning follows where the reader needs a translation.
 */
export function Quote({
  text,
  meaning,
  source,
  tone = 'pale',
}: {
  text: string;
  meaning: string;
  source: string;
  tone?: 'pale' | 'deep';
}) {
  const deep = tone === 'deep';
  return (
    <View style={[styles.quote, deep && styles.quoteDeep]}>
      <Text
        style={[styles.quoteText, arabicText(), deep && styles.quoteTextDeep]}
        accessibilityLanguage="ar"
      >
        {text}
      </Text>
      {meaning ? (
        <Text
          style={[
            styles.quoteMeaning,
            textDirection(),
            deep && styles.quoteMeaningDeep,
          ]}
        >
          {meaning}
        </Text>
      ) : null}
      <Text
        style={[
          styles.quoteSource,
          textDirection(),
          deep && styles.quoteSourceDeep,
        ]}
      >
        {source}
      </Text>
    </View>
  );
}

export function StepTitle({
  children,
  size = 32,
}: {
  children: ReactNode;
  size?: number;
}) {
  return (
    <Text
      role="heading"
      aria-level={1}
      style={[
        styles.title,
        textDirection(),
        { fontSize: size, lineHeight: Math.round(size * 1.3) },
      ]}
    >
      {children}
    </Text>
  );
}

export function Lead({
  children,
  strong,
}: {
  children: ReactNode;
  strong?: boolean;
}) {
  return (
    <Text style={[styles.lead, textDirection(), strong && styles.leadStrong]}>
      {children}
    </Text>
  );
}

/** One of a few answers, as a full-width row. */
export function ChoiceRow({
  label,
  checked,
  onPress,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ checked }}
      onPress={() => {
        haptic.select();
        onPress();
      }}
      to={0.98}
      style={[styles.choice, checked && styles.chosen]}
    >
      <Text style={[styles.choiceLabel, textDirection()]}>{label}</Text>
      <View style={[styles.dot, checked && styles.dotOn]}>
        {checked ? (
          <Icon
            name="check"
            size={14}
            color={colors.onAccent}
            strokeWidth={3.2}
          />
        ) : null}
      </View>
    </PressableScale>
  );
}

/** Lets a small card hold two facts of the finish date. */
export function Fact({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.fact}>
      <Text style={[styles.factValue, textDirection()]}>{value}</Text>
      <Text style={[styles.factLabel, textDirection()]}>{label}</Text>
    </View>
  );
}

/** Switches to the other language, named in that language. */
export function LanguageButton({
  onSwitch,
  english,
}: {
  onSwitch: () => void;
  english: boolean;
}) {
  const copy = useCopy();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLanguage={english ? 'ar' : 'en'}
      onPress={onSwitch}
      style={styles.language}
    >
      <Text style={styles.languageLabel}>
        {english ? copy.languageAr : copy.languageEn}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  quote: {
    backgroundColor: colors.brandTint,
    borderColor: colors.brandBorder,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: space.md,
  },
  quoteDeep: {
    backgroundColor: colors.goldInk,
    borderColor: colors.goldInk,
    borderRadius: 24,
    paddingHorizontal: space.xl,
    paddingVertical: 20,
  },
  quoteText: {
    color: colors.goldInk,
    fontFamily: appFonts.quote,
    fontSize: 21,
    lineHeight: 41,
  },
  quoteTextDeep: { color: colors.onAccent, fontSize: 25, lineHeight: 48 },
  quoteMeaning: {
    color: colors.textSecondary,
    fontFamily: appFonts.ui,
    fontSize: 15,
    lineHeight: 23,
    marginBottom: space.xs,
    marginTop: space.sm,
    ...textStart,
  },
  quoteMeaningDeep: { color: colors.onAccent },
  quoteSource: {
    color: colors.muted,
    fontFamily: appFonts.ui,
    fontSize: 13,
    lineHeight: 21,
    ...textStart,
  },
  quoteSourceDeep: { color: colors.brandBorder },
  title: { color: colors.text, fontFamily: appFonts.display, ...textStart },
  lead: {
    color: colors.muted,
    fontFamily: appFonts.ui,
    fontSize: 16,
    lineHeight: 26,
    ...textStart,
  },
  leadStrong: { color: colors.textSecondary, fontSize: 17, lineHeight: 29 },
  choice: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.card,
    borderWidth: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 84,
    paddingHorizontal: 20,
    paddingVertical: space.md,
  },
  chosen: { backgroundColor: colors.brandTint, borderColor: colors.accent },
  choiceLabel: {
    color: colors.text,
    flex: 1,
    fontFamily: appFonts.uiBold,
    fontSize: 20,
    ...textStart,
  },
  dot: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 2,
    height: 26,
    justifyContent: 'center',
    width: 26,
  },
  dotOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  fact: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.card,
    borderWidth: 1,
    flexGrow: 1,
    paddingHorizontal: space.lg,
    paddingVertical: 14,
  },
  factValue: {
    color: colors.text,
    fontFamily: appFonts.uiBold,
    fontSize: 22,
    lineHeight: 32,
    ...textStart,
  },
  factLabel: {
    color: colors.muted,
    fontFamily: appFonts.ui,
    fontSize: 14,
    lineHeight: 22,
    ...textStart,
  },
  language: {
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: space.sm,
  },
  languageLabel: {
    color: colors.accent,
    fontFamily: appFonts.uiBold,
    fontSize: 14,
  },
});

/** The pale green card behind the finish date. */
export const finishGradient = gradient(
  `linear-gradient(135deg, ${colors.brandTint}, ${colors.surface} 70%)`,
);
