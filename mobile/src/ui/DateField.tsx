import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';

import { theme } from './theme';

/**
 * Date and time inputs backed by the platform's own picker.
 *
 * Both fields store the plain strings the backend speaks — `YYYY-MM-DD` for dates, `HH:mm` for
 * times — and never a `Date`. Parsing is done against the local calendar rather than through
 * `new Date('2026-08-17')`, which JavaScript reads as UTC midnight and would shift the day
 * backwards for anyone west of Greenwich.
 *
 * Android's picker is a modal dialog that dismisses itself, iOS's is inline; rendering the
 * component only while `open` is true is the one pattern that behaves correctly on both.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateString(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDateString(value?: string | null): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseTimeString(value?: string | null): Date | null {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!match) return null;
  const date = new Date();
  date.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return date;
}

function displayDate(value?: string | null): string | null {
  const date = parseDateString(value);
  if (!date) return null;
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function DateField({
  label,
  value,
  onChange,
  hint,
  minimumDate,
  maximumDate,
  placeholder = 'Select a date',
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  hint?: string;
  minimumDate?: string | null;
  maximumDate?: string | null;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseDateString(value) ?? new Date();

  const handle = (event: DateTimePickerEvent, date?: Date) => {
    // Android fires once and closes itself; iOS keeps the inline picker mounted until dismissed.
    if (Platform.OS === 'android') setOpen(false);
    if (event.type === 'dismissed') return;
    if (date) onChange(toDateString(date));
  };

  return (
    <PickerField
      label={label}
      hint={hint}
      text={displayDate(value)}
      placeholder={placeholder}
      onPress={() => setOpen(true)}
      onClear={value ? () => onChange(null) : undefined}
    >
      {open ? (
        <DateTimePicker
          value={selected}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={handle}
          minimumDate={parseDateString(minimumDate) ?? undefined}
          maximumDate={parseDateString(maximumDate) ?? undefined}
        />
      ) : null}
      {open && Platform.OS === 'ios' ? (
        <Pressable onPress={() => setOpen(false)} style={styles.done}>
          <Text style={styles.doneText}>Done</Text>
        </Pressable>
      ) : null}
    </PickerField>
  );
}

export function TimeField({
  label,
  value,
  onChange,
  hint,
  placeholder = 'Select a time',
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  hint?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseTimeString(value) ?? new Date();

  const handle = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') setOpen(false);
    if (event.type === 'dismissed') return;
    if (date) onChange(`${pad(date.getHours())}:${pad(date.getMinutes())}`);
  };

  return (
    <PickerField
      label={label}
      hint={hint}
      text={value ?? null}
      placeholder={placeholder}
      onPress={() => setOpen(true)}
      onClear={value ? () => onChange(null) : undefined}
    >
      {open ? (
        <DateTimePicker
          value={selected}
          mode="time"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handle}
        />
      ) : null}
      {open && Platform.OS === 'ios' ? (
        <Pressable onPress={() => setOpen(false)} style={styles.done}>
          <Text style={styles.doneText}>Done</Text>
        </Pressable>
      ) : null}
    </PickerField>
  );
}

/** The tappable box both fields share: label, current value or placeholder, and a clear affordance. */
function PickerField({
  label,
  hint,
  text,
  placeholder,
  onPress,
  onClear,
  children,
}: {
  label: string;
  hint?: string;
  text: string | null;
  placeholder: string;
  onPress: () => void;
  onClear?: () => void;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable onPress={onPress} style={({ pressed }) => [styles.box, pressed && styles.boxPressed]}>
        <Text style={[styles.value, !text && styles.placeholder]}>{text ?? placeholder}</Text>
        {onClear ? (
          <Pressable onPress={onClear} hitSlop={12}>
            <Text style={styles.clear}>Clear</Text>
          </Pressable>
        ) : (
          <Text style={styles.chevron}>▾</Text>
        )}
      </Pressable>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: theme.spacing(1.5) },
  label: { ...theme.type.label, color: theme.colors.textSoft },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(2),
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing(3.5),
    paddingVertical: theme.spacing(3.5),
    minHeight: 50,
  },
  boxPressed: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primaryTint },
  value: { ...theme.type.body, color: theme.colors.text, flex: 1 },
  placeholder: { color: theme.colors.muted },
  clear: { ...theme.type.label, color: theme.colors.primary },
  chevron: { fontSize: 14, color: theme.colors.muted },
  hint: { ...theme.type.caption, color: theme.colors.muted },
  done: { alignSelf: 'flex-end', paddingVertical: theme.spacing(2), paddingHorizontal: theme.spacing(3) },
  doneText: { ...theme.type.bodyStrong, color: theme.colors.primary },
});
