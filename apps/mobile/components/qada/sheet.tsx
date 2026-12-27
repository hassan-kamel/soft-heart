import { colors, radius, space, typeScale } from '@good-heart/design-system';
import { useEffect, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { holdCelebrations } from '../../lib/celebration-hold';
import { copy } from '../../lib/copy';
import { appFonts } from '../../lib/fonts';
import { directionStyle, textDirection, textStart } from '../../lib/rtl';
import { Icon } from '../icons';

/** A panel from the bottom for one change, with its button always in view. */
export function Sheet({
  title,
  hint,
  onClose,
  footer,
  children,
}: {
  title: string;
  hint?: string;
  onClose: () => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  useEffect(() => holdCelebrations(), []);
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.root, directionStyle()]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable
          style={styles.overlay}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={copy.close}
        />
        <View
          role="dialog"
          aria-label={title}
          style={[
            styles.sheet,
            {
              marginTop: insets.top + space.xl,
              paddingBottom: Math.max(insets.bottom, space.xl),
            },
          ]}
        >
          <View style={styles.head}>
            <Text style={[styles.title, textDirection()]}>{title}</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={copy.close}
              style={styles.close}
            >
              <Icon name="x" size={20} color={colors.muted} />
            </Pressable>
          </View>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {hint ? (
              <Text style={[styles.hint, textDirection()]}>{hint}</Text>
            ) : null}
            {children}
          </ScrollView>
          <View style={styles.footer}>{footer}</View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  sheet: {
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    flexShrink: 1,
    maxWidth: 560,
    paddingHorizontal: 20,
    paddingTop: space.lg,
    width: '100%',
  },
  head: { alignItems: 'center', flexDirection: 'row' },
  title: {
    color: colors.text,
    flex: 1,
    fontFamily: appFonts.display,
    fontSize: typeScale.title,
    lineHeight: 34,
    ...textStart,
  },
  close: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  scroll: { flexGrow: 0 },
  content: { gap: space.md, paddingBottom: space.md },
  hint: {
    color: colors.muted,
    fontFamily: appFonts.ui,
    fontSize: 16,
    lineHeight: 26,
    ...textStart,
  },
  footer: { gap: space.sm, paddingTop: space.sm },
});
