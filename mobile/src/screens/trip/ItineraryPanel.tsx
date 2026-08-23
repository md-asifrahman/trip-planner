import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import type { LocalActivity, LocalDay, LocalTripDetail } from '../../db/models';
import * as repo from '../../db/repository';
import { Button, Card, DateField, EmptyState, Field, Segmented, TimeField } from '../../ui/components';
import { theme } from '../../ui/theme';
import { formatDate, formatMoney } from '../../util/format';

import { FormSheet, RowAction, panelStyles } from './shared';

/** Matches the categories the web app offers, so a synced activity keeps its label. */
const ACTIVITY_CATEGORIES = [
  { value: 'sightseeing', label: 'Sightseeing' },
  { value: 'food', label: 'Food' },
  { value: 'transport', label: 'Transport' },
  { value: 'stay', label: 'Stay' },
  { value: 'other', label: 'Other' },
];

type ActivityDraft = {
  title: string;
  category: string;
  time: string;
  cost: string;
  address: string;
  notes: string;
};

const emptyDraft: ActivityDraft = { title: '', category: 'sightseeing', time: '', cost: '', address: '', notes: '' };

export default function ItineraryPanel({
  trip,
  canEdit,
  mutate,
}: {
  trip: LocalTripDetail;
  canEdit: boolean;
  mutate: (run: () => Promise<unknown>) => Promise<void>;
}) {
  const [dayForm, setDayForm] = useState<{ mode: 'add' } | { mode: 'edit'; day: LocalDay } | null>(null);
  const [activityForm, setActivityForm] = useState<
    { mode: 'add'; day: LocalDay } | { mode: 'edit'; activity: LocalActivity } | null
  >(null);

  const currency = trip.baseCurrency;

  const confirmDeleteDay = (day: LocalDay) =>
    Alert.alert('Delete day?', `${dayLabel(day)} and everything planned in it will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void mutate(() => repo.deleteDay(day.id)) },
    ]);

  const fillDays = () =>
    void mutate(async () => {
      const added = await repo.generateDays(trip.id);
      if (added === 0) {
        Alert.alert(
          'Nothing to add',
          trip.startDate && trip.endDate
            ? 'Every date in this trip already has a day.'
            : 'Set a start and end date on the trip first.',
        );
      }
    });

  return (
    <>
      {trip.days.length === 0 ? (
        <EmptyState
          title="No days yet"
          glyph="🗓"
          subtitle={canEdit ? 'Add the first day below, or fill the whole date range at once.' : "The owner hasn't added any days."}
        />
      ) : (
        trip.days.map((day, dayIndex) => (
          <Card key={day.id} style={panelStyles.card}>
            <View style={styles.dayHeader}>
              <View style={panelStyles.flex}>
                <Text style={styles.dayTitle}>{dayLabel(day)}</Text>
                <Text style={panelStyles.meta}>
                  {day.activities.length} {day.activities.length === 1 ? 'activity' : 'activities'}
                  {dayCost(day) > 0 ? ` · ${formatMoney(dayCost(day), currency)}` : ''}
                </Text>
              </View>
              {canEdit ? (
                <View style={panelStyles.rowActions}>
                  <RowAction
                    label="↑"
                    disabled={dayIndex === 0}
                    onPress={() => void mutate(() => repo.moveDay(day.id, -1))}
                  />
                  <RowAction
                    label="↓"
                    disabled={dayIndex === trip.days.length - 1}
                    onPress={() => void mutate(() => repo.moveDay(day.id, 1))}
                  />
                  <RowAction label="Edit" onPress={() => setDayForm({ mode: 'edit', day })} />
                  <RowAction label="Delete" tone="danger" onPress={() => confirmDeleteDay(day)} />
                </View>
              ) : null}
            </View>

            {day.activities.length === 0 ? (
              <Text style={panelStyles.meta}>Nothing planned yet.</Text>
            ) : (
              day.activities.map((activity, index) => (
                <Pressable
                  key={activity.id}
                  onPress={() => canEdit && setActivityForm({ mode: 'edit', activity })}
                  style={panelStyles.row}
                >
                  <View style={panelStyles.flex}>
                    <Text style={panelStyles.rowTitle}>{activity.title || 'Untitled'}</Text>
                    {activityMeta(activity, currency) ? (
                      <Text style={panelStyles.meta}>{activityMeta(activity, currency)}</Text>
                    ) : null}
                    {activity.address ? <Text style={panelStyles.meta}>{activity.address}</Text> : null}
                    {activity.notes ? <Text style={styles.notes}>{activity.notes}</Text> : null}
                  </View>

                  {canEdit ? (
                    <View style={panelStyles.rowActions}>
                      <RowAction
                        label="↑"
                        disabled={index === 0}
                        onPress={() => void mutate(() => repo.moveActivity(activity.id, -1))}
                      />
                      <RowAction
                        label="↓"
                        disabled={index === day.activities.length - 1}
                        onPress={() => void mutate(() => repo.moveActivity(activity.id, 1))}
                      />
                      <RowAction
                        label="✕"
                        tone="danger"
                        onPress={() => void mutate(() => repo.deleteActivity(activity.id))}
                      />
                    </View>
                  ) : null}
                </Pressable>
              ))
            )}

            {canEdit ? (
              <Button title="Add activity" variant="outline" onPress={() => setActivityForm({ mode: 'add', day })} />
            ) : null}
          </Card>
        ))
      )}

      {canEdit ? (
        <>
          <Button title="Add day" onPress={() => setDayForm({ mode: 'add' })} />
          <Button title="Fill from trip dates" variant="outline" onPress={fillDays} />
        </>
      ) : null}

      <DayForm
        form={dayForm}
        defaultDate={trip.startDate}
        onClose={() => setDayForm(null)}
        onSubmit={async (date, title) => {
          const current = dayForm;
          setDayForm(null);
          if (!current) return;
          await mutate(() =>
            current.mode === 'add'
              ? repo.addDay(trip.id, date, title)
              : repo.updateDay(current.day.id, { date, title }),
          );
        }}
      />

      <ActivityForm
        form={activityForm}
        days={trip.days}
        onClose={() => setActivityForm(null)}
        onSubmit={async (draft, targetDayId) => {
          const current = activityForm;
          setActivityForm(null);
          if (!current) return;

          const parsedCost = Number.parseFloat(draft.cost);
          const body = {
            title: draft.title.trim(),
            category: draft.category || null,
            time: draft.time.trim() || null,
            address: draft.address.trim() || null,
            notes: draft.notes.trim() || null,
            cost: Number.isFinite(parsedCost) ? parsedCost : null,
          };

          await mutate(async () => {
            if (current.mode === 'add') {
              await repo.addActivity(current.day.id, body);
              return;
            }
            await repo.updateActivity(current.activity.id, body);
            if (targetDayId && targetDayId !== current.activity.dayId) {
              await repo.moveActivityToDay(current.activity.id, targetDayId);
            }
          });
        }}
      />
    </>
  );
}

export function dayLabel(day: LocalDay): string {
  const parts = [day.title, day.date ? formatDate(day.date) : null].filter(
    (part): part is string => !!part && part !== '—',
  );
  return parts.length > 0 ? parts.join(' · ') : `Day ${day.position + 1}`;
}

function dayCost(day: LocalDay): number {
  return day.activities.reduce((sum, activity) => sum + (activity.cost ?? 0), 0);
}

function activityMeta(
  activity: { time: string | null; category: string | null; cost: number | null },
  currency: string | null,
): string {
  return [activity.time, activity.category, activity.cost ? formatMoney(activity.cost, currency) : null]
    .filter(Boolean)
    .join(' · ');
}

function DayForm({
  form,
  defaultDate,
  onClose,
  onSubmit,
}: {
  form: { mode: 'add' } | { mode: 'edit'; day: LocalDay } | null;
  defaultDate: string | null;
  onClose: () => void;
  onSubmit: (date: string | null, title: string | null) => Promise<void>;
}) {
  const [date, setDate] = useState('');
  const [title, setTitle] = useState('');

  useEffect(() => {
    if (!form) return;
    if (form.mode === 'edit') {
      setDate(form.day.date ?? '');
      setTitle(form.day.title ?? '');
    } else {
      setDate(defaultDate ?? new Date().toISOString().slice(0, 10));
      setTitle('');
    }
  }, [form, defaultDate]);

  return (
    <FormSheet
      visible={!!form}
      title={form?.mode === 'edit' ? 'Edit day' : 'Add day'}
      submitLabel={form?.mode === 'edit' ? 'Save day' : 'Add day'}
      onClose={onClose}
      onSubmit={() => void onSubmit(date.trim() || null, title.trim() || null)}
    >
      <DateField label="Date" value={date || null} onChange={(value) => setDate(value ?? '')} />
      <Field label="Title (optional)" value={title} onChangeText={setTitle} placeholder="Arrival day" />
    </FormSheet>
  );
}

function ActivityForm({
  form,
  days,
  onClose,
  onSubmit,
}: {
  form: { mode: 'add'; day: LocalDay } | { mode: 'edit'; activity: LocalActivity } | null;
  days: LocalDay[];
  onClose: () => void;
  onSubmit: (draft: ActivityDraft, targetDayId: string | null) => Promise<void>;
}) {
  const [draft, setDraft] = useState<ActivityDraft>(emptyDraft);
  const [dayId, setDayId] = useState<string | null>(null);

  useEffect(() => {
    if (!form) return;
    if (form.mode === 'edit') {
      const { activity } = form;
      setDraft({
        title: activity.title ?? '',
        category: activity.category ?? 'sightseeing',
        time: activity.time ?? '',
        cost: activity.cost != null ? String(activity.cost) : '',
        address: activity.address ?? '',
        notes: activity.notes ?? '',
      });
      setDayId(activity.dayId);
    } else {
      setDraft(emptyDraft);
      setDayId(form.day.id);
    }
  }, [form]);

  const set = (key: keyof ActivityDraft) => (value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));

  return (
    <FormSheet
      visible={!!form}
      title={form?.mode === 'edit' ? 'Edit activity' : 'Add activity'}
      submitLabel={form?.mode === 'edit' ? 'Save activity' : 'Add activity'}
      canSubmit={draft.title.trim().length > 0}
      onClose={onClose}
      onSubmit={() => void onSubmit(draft, dayId)}
    >
      <Field label="What" value={draft.title} onChangeText={set('title')} placeholder="Louvre Museum" />

      <View style={panelStyles.fieldGroup}>
        <Text style={panelStyles.fieldLabel}>Category</Text>
        <Segmented
          options={ACTIVITY_CATEGORIES}
          value={draft.category}
          onChange={(value) => setDraft((current) => ({ ...current, category: value }))}
        />
      </View>

      <TimeField
        label="Time (optional)"
        value={draft.time || null}
        onChange={(value) => setDraft((current) => ({ ...current, time: value ?? '' }))}
      />
      <Field label="Cost (optional)" value={draft.cost} onChangeText={set('cost')} keyboardType="decimal-pad" />
      <Field label="Address (optional)" value={draft.address} onChangeText={set('address')} />
      <Field label="Notes (optional)" value={draft.notes} onChangeText={set('notes')} multiline />

      {form?.mode === 'edit' && days.length > 1 ? (
        <View style={panelStyles.fieldGroup}>
          <Text style={panelStyles.fieldLabel}>Day</Text>
          <Segmented
            scrollable
            options={days.map((day) => ({ value: day.id, label: dayLabel(day) }))}
            value={dayId ?? ''}
            onChange={setDayId}
          />
        </View>
      ) : null}
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  dayHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing(2) },
  dayTitle: { ...theme.type.heading, color: theme.colors.text },
  notes: { ...theme.type.caption, color: theme.colors.textSoft, marginTop: 2, lineHeight: 18 },
});
