import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { LocalTripDetail, TripStatus } from '../db/models';
import * as repo from '../db/repository';
import { useSync } from '../sync/SyncContext';
import { EmptyState, ErrorBanner, Loading } from '../ui/components';
import { theme } from '../ui/theme';
import { tripToText } from '../util/export';
import type { RootStackParamList } from '../navigation';

import BudgetPanel from './trip/BudgetPanel';
import EditTripSheet, { type TripEdits } from './trip/EditTripSheet';
import ItineraryPanel from './trip/ItineraryPanel';
import NotesPanel from './trip/NotesPanel';
import OverviewPanel from './trip/OverviewPanel';
import PackingPanel from './trip/PackingPanel';
import PeoplePanel from './trip/PeoplePanel';
import { ReadOnlyNotice } from './trip/shared';

type Props = NativeStackScreenProps<RootStackParamList, 'TripDetail'>;

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'itinerary', label: 'Itinerary' },
  { key: 'budget', label: 'Budget' },
  { key: 'packing', label: 'Packing' },
  { key: 'notes', label: 'Notes' },
  { key: 'people', label: 'People' },
] as const;

type Tab = (typeof TABS)[number]['key'];

export default function TripDetailScreen({ route, navigation }: Props) {
  const { tripId } = route.params;
  const { notifyLocalChange, revision } = useSync();

  const [trip, setTrip] = useState<LocalTripDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    try {
      setTrip(await repo.getTripDetail(tripId));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read this trip.");
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    void load();
  }, [load, revision]);

  /** Applies a local write, re-reads, and lets the sync engine pick the change up in the background. */
  const mutate = useCallback(
    async (run: () => Promise<unknown>) => {
      try {
        await run();
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : "That change didn't save.");
      }
      await load();
      notifyLocalChange();
    },
    [load, notifyLocalChange],
  );

  // VIEWER members may read but not change anything, and a locked trip is frozen for everyone.
  const canEdit = useMemo(() => !!trip && !trip.locked && trip.role !== 'VIEWER', [trip]);

  /**
   * Hands the whole trip to the share sheet as text. Built from local rows, so it works with no
   * connection — which is exactly when someone asks you to forward the itinerary.
   */
  const shareTrip = useCallback(async () => {
    if (!trip) return;
    try {
      await Share.share({ title: trip.title || 'Trip', message: tripToText(trip) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open the share sheet.");
    }
  }, [trip]);

  const duplicate = useCallback(() => {
    if (!trip) return;
    Alert.alert(
      'Duplicate trip?',
      'Copies the days, activities, and packing list into a new trip. Expenses are not copied.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Duplicate',
          onPress: async () => {
            const title = `${trip.title} (copy)`;
            const newId = await repo.duplicateTrip(trip.id, title);
            notifyLocalChange();
            if (newId) navigation.replace('TripDetail', { tripId: newId, title });
          },
        },
      ],
    );
  }, [trip, navigation, notifyLocalChange]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: trip?.title || route.params.title,
      headerRight: () => (
        <View style={styles.headerActions}>
          <Pressable onPress={() => void shareTrip()} hitSlop={10}>
            <Text style={styles.headerAction}>Share</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              Alert.alert('Trip', undefined, [
                ...(canEdit ? [{ text: 'Edit details', onPress: () => setEditing(true) }] : []),
                { text: 'Duplicate', onPress: duplicate },
                { text: 'Close', style: 'cancel' as const },
              ])
            }
            hitSlop={10}
          >
            <Text style={styles.headerAction}>•••</Text>
          </Pressable>
        </View>
      ),
    });
  }, [navigation, trip?.title, route.params.title, canEdit, shareTrip, duplicate]);

  const changeStatus = (status: TripStatus) => {
    const locking = status === 'FINISHED' || status === 'CANCELLED';
    if (!locking) {
      void mutate(() => repo.setTripStatus(tripId, status));
      return;
    }
    Alert.alert(
      `Mark as ${status.toLowerCase()}?`,
      'The trip stays readable but stops accepting changes. You can set it back to active later.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Confirm', onPress: () => void mutate(() => repo.setTripStatus(tripId, status)) },
      ],
    );
  };

  const saveEdits = (edits: TripEdits) => {
    setEditing(false);
    void mutate(() => repo.updateTrip(tripId, edits));
  };

  const badges: Partial<Record<Tab, number>> = trip
    ? {
        itinerary: trip.days.length,
        budget: trip.expenses.length,
        packing: trip.packingItems.length,
        notes: trip.notes.length,
        people: trip.members.length,
      }
    : {};

  if (loading) return <Loading />;

  if (!trip) {
    return <EmptyState title="Couldn't open this trip" subtitle={error ?? 'It may have been deleted.'} />;
  }

  return (
    <View style={styles.screen}>
      <View style={styles.tabBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBarContent}
        >
          {TABS.map((entry) => {
            const active = tab === entry.key;
            const count = badges[entry.key];
            return (
              <Pressable
                key={entry.key}
                onPress={() => setTab(entry.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[styles.tab, active && styles.tabActive]}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{entry.label}</Text>
                {count ? (
                  <View style={[styles.tabBadge, active && styles.tabBadgeActive]}>
                    <Text style={[styles.tabBadgeText, active && styles.tabBadgeTextActive]}>{count}</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {error ? <ErrorBanner message={error} /> : null}

        {!canEdit ? (
          <ReadOnlyNotice
            message={
              trip.locked
                ? `This trip is ${(trip.status ?? 'locked').toLowerCase()} — editing is disabled. Set it back to active on the Overview tab.`
                : 'You have view-only access to this trip.'
            }
          />
        ) : null}

        {tab === 'overview' ? (
          <OverviewPanel trip={trip} canEditStatus={trip.role === 'OWNER'} onChangeStatus={changeStatus} />
        ) : null}
        {tab === 'itinerary' ? <ItineraryPanel trip={trip} canEdit={canEdit} mutate={mutate} /> : null}
        {tab === 'budget' ? <BudgetPanel trip={trip} canEdit={canEdit} mutate={mutate} /> : null}
        {tab === 'packing' ? <PackingPanel trip={trip} canEdit={canEdit} mutate={mutate} /> : null}
        {tab === 'notes' ? <NotesPanel trip={trip} canEdit={canEdit} mutate={mutate} /> : null}
        {tab === 'people' ? <PeoplePanel trip={trip} canEdit={canEdit} mutate={mutate} /> : null}
      </ScrollView>

      <EditTripSheet
        trip={trip}
        visible={editing}
        onClose={() => setEditing(false)}
        onSubmit={saveEdits}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing(4) },
  headerAction: { ...theme.type.bodyStrong, color: theme.colors.primary },
  tabBar: {
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    paddingVertical: theme.spacing(2.5),
  },
  tabBarContent: { paddingHorizontal: theme.spacing(3), gap: theme.spacing(2), alignItems: 'center' },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing(1.5),
    paddingVertical: theme.spacing(2.25),
    paddingHorizontal: theme.spacing(3.5),
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceAlt,
  },
  tabActive: { backgroundColor: theme.colors.primary },
  tabText: { ...theme.type.label, color: theme.colors.textSoft },
  tabTextActive: { color: theme.colors.onPrimary },
  tabBadge: {
    minWidth: 20,
    paddingHorizontal: theme.spacing(1.5),
    paddingVertical: 1,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
  },
  tabBadgeActive: { backgroundColor: theme.colors.primaryDeep },
  tabBadgeText: { fontSize: 11, fontWeight: '700', color: theme.colors.muted },
  tabBadgeTextActive: { color: theme.colors.onPrimary },
  content: { padding: theme.spacing(4), gap: theme.spacing(3.5), paddingBottom: theme.spacing(12) },
});
