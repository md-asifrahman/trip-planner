import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../ui/components';
import { theme } from '../../ui/theme';

/**
 * The one sheet every add/edit form in the trip screens is built on.
 *
 * Each panel used to carry its own `Modal` + `ScrollView` + title + Cancel button; with six panels
 * that was the same twenty lines repeated. Keeping it here also keeps keyboard handling and the
 * disabled-while-invalid rule identical everywhere.
 *
 * The header and the action bar are pinned outside the scroll view so the primary action stays
 * reachable in a long form — the packing and expense sheets are tall enough to need it.
 */
export function FormSheet({
  visible,
  title,
  subtitle,
  submitLabel,
  onClose,
  onSubmit,
  canSubmit = true,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  submitLabel: string;
  onClose: () => void;
  onSubmit: () => void;
  canSubmit?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.sheet}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheetHeader}>
          <View style={styles.grabber} />
          <View style={styles.sheetHeaderRow}>
            <View style={styles.flex}>
              <Text style={styles.sheetTitle}>{title}</Text>
              {subtitle ? <Text style={styles.sheetSubtitle}>{subtitle}</Text> : null}
            </View>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close">
              <Text style={styles.close}>✕</Text>
            </Pressable>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>

        <View style={styles.sheetFooter}>
          <Button title={submitLabel} onPress={onSubmit} disabled={!canSubmit} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Small text button used for the inline Edit / Delete actions inside list rows. */
export function RowAction({
  label,
  onPress,
  tone = 'primary',
  disabled,
}: {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'danger';
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={10}
      accessibilityRole="button"
      style={({ pressed }) => [styles.rowActionBox, pressed && !disabled && styles.rowActionPressed]}
    >
      <Text
        style={[
          styles.rowAction,
          tone === 'danger' && { color: theme.colors.danger },
          disabled && styles.rowActionDisabled,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** A read-only trip shows the reason once at the top instead of hiding every control silently. */
export function ReadOnlyNotice({ message }: { message: string }) {
  return (
    <View style={styles.notice}>
      <Text style={styles.noticeGlyph}>🔒</Text>
      <Text style={styles.noticeText}>{message}</Text>
    </View>
  );
}

export const panelStyles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: theme.spacing(3) },
  meta: { ...theme.type.caption, color: theme.colors.muted, lineHeight: 18 },
  rowTitle: { ...theme.type.body, color: theme.colors.text },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing(2.5),
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: theme.spacing(3),
  },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing(1) },
  amount: { ...theme.type.bodyStrong, color: theme.colors.text },
  fieldLabel: { ...theme.type.label, color: theme.colors.textSoft },
  fieldGroup: { gap: theme.spacing(2) },
  cardTitle: { ...theme.type.heading, color: theme.colors.text },
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sheet: { flex: 1, backgroundColor: theme.colors.background },
  sheetHeader: {
    paddingHorizontal: theme.spacing(5),
    paddingTop: theme.spacing(2.5),
    paddingBottom: theme.spacing(3.5),
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.borderStrong,
    marginBottom: theme.spacing(3),
  },
  sheetHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing(3) },
  sheetTitle: { ...theme.type.title, color: theme.colors.text },
  sheetSubtitle: { ...theme.type.caption, color: theme.colors.muted, marginTop: 2 },
  close: { fontSize: 18, color: theme.colors.muted, fontWeight: '600' },
  sheetBody: { padding: theme.spacing(5), gap: theme.spacing(4.5), paddingBottom: theme.spacing(8) },
  sheetFooter: {
    padding: theme.spacing(4),
    paddingBottom: theme.spacing(6),
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },

  rowActionBox: {
    paddingHorizontal: theme.spacing(2),
    paddingVertical: theme.spacing(1.5),
    borderRadius: theme.radius.sm,
  },
  rowActionPressed: { backgroundColor: theme.colors.surfaceAlt },
  rowAction: { ...theme.type.label, color: theme.colors.primary },
  rowActionDisabled: { opacity: 0.25 },

  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing(2.5),
    backgroundColor: theme.colors.accentSoft,
    borderRadius: theme.radius.md,
    padding: theme.spacing(3.5),
  },
  noticeGlyph: { fontSize: 14 },
  noticeText: { ...theme.type.caption, color: '#92400E', flex: 1, lineHeight: 18 },
});
