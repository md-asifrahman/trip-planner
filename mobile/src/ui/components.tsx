import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { theme } from './theme';

export { DateField, TimeField } from './DateField';

export function Loading({ label }: { label?: string }) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
      {label ? <Text style={styles.loadingLabel}>{label}</Text> : null}
    </View>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <View style={styles.errorBanner}>
      <View style={styles.errorStripe} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

/**
 * Empty states carry a large muted glyph rather than an icon font: it gives the block enough
 * visual weight to read as intentional instead of as a screen that failed to load, without
 * pulling in an icon dependency for six illustrations.
 */
export function EmptyState({
  title,
  subtitle,
  glyph = '✦',
}: {
  title: string;
  subtitle: string;
  glyph?: string;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyGlyphRing}>
        <Text style={styles.emptyGlyph}>{glyph}</Text>
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySubtitle}>{subtitle}</Text>
    </View>
  );
}

export function Button({
  title,
  onPress,
  disabled,
  loading,
  variant = 'primary',
  size = 'md',
  style,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'outline' | 'ghost' | 'danger';
  size?: 'md' | 'sm';
  style?: ViewStyle;
}) {
  const isDisabled = disabled || loading;
  const light = variant === 'primary' || variant === 'danger';

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled }}
      style={({ pressed }) => [
        styles.button,
        size === 'sm' && styles.buttonSm,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'outline' && styles.buttonOutline,
        variant === 'ghost' && styles.buttonGhost,
        variant === 'danger' && styles.buttonDanger,
        isDisabled && styles.buttonDisabled,
        pressed && !isDisabled && styles.buttonPressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={light ? theme.colors.onPrimary : theme.colors.primary} />
      ) : (
        <Text
          style={[
            styles.buttonText,
            size === 'sm' && styles.buttonTextSm,
            !light && { color: theme.colors.primary },
          ]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  ...props
}: TextInputProps & { label: string; hint?: string }) {
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={theme.colors.muted}
        {...props}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={[styles.input, focused && styles.inputFocused, props.multiline && styles.inputMultiline, props.style]}
      />
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

export function Card({
  children,
  style,
  tone = 'plain',
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  tone?: 'plain' | 'raised' | 'accent';
}) {
  return (
    <View
      style={[
        styles.card,
        tone === 'raised' && [styles.cardRaised, theme.elevation.md],
        tone === 'accent' && styles.cardAccent,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Chip({
  label,
  tone = 'accent',
}: {
  label: string;
  tone?: 'accent' | 'muted' | 'success' | 'warning' | 'danger';
}) {
  return (
    <View style={[styles.chip, chipTones[tone].box]}>
      <Text style={[styles.chipText, chipTones[tone].text]}>{label}</Text>
    </View>
  );
}

/** Paired box/text colours per chip tone. A plain map: StyleSheet.create cannot express pairs. */
const chipTones: Record<string, { box: ViewStyle; text: { color: string } }> = {
  accent: { box: { backgroundColor: theme.colors.primarySoft }, text: { color: theme.colors.primaryDark } },
  muted: { box: { backgroundColor: theme.colors.surfaceAlt }, text: { color: theme.colors.muted } },
  success: { box: { backgroundColor: theme.colors.successSoft }, text: { color: theme.colors.success } },
  warning: { box: { backgroundColor: theme.colors.accentSoft }, text: { color: theme.colors.accent } },
  danger: { box: { backgroundColor: theme.colors.dangerSoft }, text: { color: theme.colors.dangerDark } },
};

/**
 * A row of mutually exclusive options.
 *
 * Used for the trip tabs and for every short single-choice field (packing category, member role,
 * expense category). React Native has no `<select>`, and a picker modal is heavy for four options.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  scrollable = false,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  scrollable?: boolean;
}) {
  const chips = options.map((option) => {
    const active = value === option.value;
    return (
      <Pressable
        key={option.value}
        onPress={() => onChange(option.value)}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        style={({ pressed }) => [
          styles.segment,
          active && styles.segmentActive,
          pressed && !active && styles.segmentPressed,
        ]}
      >
        <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{option.label}</Text>
      </Pressable>
    );
  });

  if (!scrollable) return <View style={styles.segmentRow}>{chips}</View>;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segmentRow}>
      {chips}
    </ScrollView>
  );
}

/** Tick box for the packing list. Drawn rather than imported so no icon dependency is needed. */
export function Checkbox({
  checked,
  onPress,
  disabled,
}: {
  checked: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={12}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      style={[styles.checkbox, checked && styles.checkboxChecked, disabled && styles.checkboxDisabled]}
    >
      {checked ? <Text style={styles.checkboxMark}>✓</Text> : null}
    </Pressable>
  );
}

/** Horizontal progress bar. `tone` turns red once a budget is overspent. */
export function ProgressBar({
  ratio,
  tone = 'primary',
}: {
  ratio: number;
  tone?: 'primary' | 'danger' | 'success';
}) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  const fill =
    tone === 'danger'
      ? theme.colors.danger
      : tone === 'success'
        ? theme.colors.success
        : theme.colors.primary;

  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${clamped * 100}%`, backgroundColor: fill }]} />
    </View>
  );
}

/** Small uppercase heading used above grouped lists. */
export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.sectionLabel}>{children}</Text>;
}

/** A thin rule with centred text, used to break long forms into parts. */
export function Divider({ label }: { label?: string }) {
  if (!label) return <View style={styles.rule} />;
  return (
    <View style={styles.dividerRow}>
      <View style={styles.ruleFlex} />
      <Text style={styles.dividerLabel}>{label}</Text>
      <View style={styles.ruleFlex} />
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.spacing(3) },
  loadingLabel: { ...theme.type.caption, color: theme.colors.muted },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: theme.colors.dangerSoft,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing(2),
    overflow: 'hidden',
  },
  errorStripe: { width: 4, backgroundColor: theme.colors.danger },
  errorText: {
    ...theme.type.body,
    color: theme.colors.dangerDark,
    flex: 1,
    padding: theme.spacing(3),
    lineHeight: 20,
  },

  empty: { paddingVertical: theme.spacing(12), paddingHorizontal: theme.spacing(6), alignItems: 'center', gap: theme.spacing(2) },
  emptyGlyphRing: {
    width: 64,
    height: 64,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing(2),
  },
  emptyGlyph: { fontSize: 26, color: theme.colors.primary },
  emptyTitle: { ...theme.type.heading, color: theme.colors.text, textAlign: 'center' },
  emptySubtitle: { ...theme.type.body, color: theme.colors.muted, textAlign: 'center', lineHeight: 21 },

  button: {
    borderRadius: theme.radius.md,
    paddingVertical: theme.spacing(3.5),
    paddingHorizontal: theme.spacing(5),
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  buttonSm: { paddingVertical: theme.spacing(2.5), paddingHorizontal: theme.spacing(3.5), minHeight: 38 },
  buttonPrimary: { backgroundColor: theme.colors.primary },
  buttonOutline: { backgroundColor: theme.colors.surface, borderWidth: 1.5, borderColor: theme.colors.primary },
  buttonGhost: { backgroundColor: 'transparent' },
  buttonDanger: { backgroundColor: theme.colors.danger },
  buttonDisabled: { opacity: 0.45 },
  buttonPressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  buttonText: { ...theme.type.bodyStrong, fontSize: 16, color: theme.colors.onPrimary },
  buttonTextSm: { fontSize: 14 },

  field: { gap: theme.spacing(1.5) },
  fieldLabel: { ...theme.type.label, color: theme.colors.textSoft },
  fieldHint: { ...theme.type.caption, color: theme.colors.muted, lineHeight: 17 },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing(3.5),
    paddingVertical: theme.spacing(3.5),
    fontSize: 16,
    color: theme.colors.text,
    minHeight: 50,
  },
  inputFocused: { borderColor: theme.colors.primary, borderWidth: 1.5 },
  inputMultiline: { minHeight: 96, textAlignVertical: 'top', paddingTop: theme.spacing(3) },

  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing(4),
  },
  cardRaised: { borderColor: 'transparent' },
  cardAccent: { backgroundColor: theme.colors.primaryTint, borderColor: theme.colors.primarySoft },

  chip: {
    borderRadius: theme.radius.pill,
    paddingHorizontal: theme.spacing(2.5),
    paddingVertical: theme.spacing(1.25),
  },
  chipText: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.2 },

  segmentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing(2) },
  segment: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.pill,
    paddingHorizontal: theme.spacing(3.5),
    paddingVertical: theme.spacing(2.25),
  },
  segmentActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  segmentPressed: { backgroundColor: theme.colors.primaryTint },
  segmentText: { ...theme.type.label, color: theme.colors.textSoft },
  segmentTextActive: { color: theme.colors.onPrimary },

  checkbox: {
    width: 24,
    height: 24,
    borderRadius: theme.radius.sm,
    borderWidth: 2,
    borderColor: theme.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  checkboxDisabled: { opacity: 0.4 },
  checkboxMark: { color: theme.colors.onPrimary, fontSize: 15, fontWeight: '800', lineHeight: 18 },

  progressTrack: { height: 8, borderRadius: theme.radius.pill, backgroundColor: theme.colors.surfaceAlt, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: theme.radius.pill },

  sectionLabel: { ...theme.type.section, color: theme.colors.muted, textTransform: 'uppercase' },

  rule: { height: 1, backgroundColor: theme.colors.border },
  ruleFlex: { flex: 1, height: 1, backgroundColor: theme.colors.border },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing(3) },
  dividerLabel: { ...theme.type.section, color: theme.colors.muted, textTransform: 'uppercase' },
});
