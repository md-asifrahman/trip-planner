import React, { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';

import { useAuth } from '../auth/AuthContext';
import type { LocalTrip } from '../db/models';
import * as repo from '../db/repository';
import { useSync } from '../sync/SyncContext';
import { Button, Card, Chip, DateField, EmptyState, ErrorBanner, Field, Segmented } from '../ui/components';
import SyncBar from '../ui/SyncBar';
import { CURRENCY_PRESETS, DEFAULT_CURRENCY, theme } from '../ui/theme';
import { countdownLabel, formatDateRange } from '../util/format';
import type { RootStackParamList } from '../navigation';

import { FormSheet, panelStyles } from './trip/shared';

type Props = NativeStackScreenProps<RootStackParamList, 'Trips'>;

type Filter = 'all' | 'upcoming' | 'past';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
];

export default function TripListScreen({ navigation }: Props) {
  const { user, signOut } = useAuth();
  const { sync, notifyLocalChange, revision, syncing } = useSync();

  const [trips, setTrips] = useState<LocalTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  // Reads always come from the local database, so this is instant and works offline.
  const load = useCallback(async () => {
    try {
      setTrips(await repo.listTrips());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read your trips.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // A completed sync may have brought in trips from the account.
  useLayoutEffect(() => {
    void load();
  }, [revision, load]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () =>
        user ? (
          <Pressable onPress={handleSignOut} hitSlop={12}>
            <Text style={styles.headerAction}>Sign out</Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => navigation.navigate('Auth')} hitSlop={12}>
            <Text style={styles.headerAction}>Log in</Text>
          </Pressable>
        ),
    });
    // handleSignOut is stable enough for this: it only closes over navigation and signOut.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation, user, signOut]);

  /** Searching and filtering happen in memory: the whole list is already loaded and small. */
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return trips.filter((trip) => {
      if (needle) {
        const haystack = `${trip.title} ${trip.destination ?? ''}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      if (filter === 'all') return true;
      const label = countdownLabel(trip.startDate, trip.endDate);
      const isPast = label === 'Completed' || trip.status === 'FINISHED' || trip.status === 'CANCELLED';
      return filter === 'past' ? isPast : !isPast;
    });
  }, [trips, query, filter]);

  const handleSignOut = async () => {
    const done = await signOut();
    if (done) return;

    // signOut refused because unsynced changes would be lost.
    Alert.alert(
      'Unsynced changes',
      'Some changes on this device haven’t reached the server yet. Signing out erases local data, so they would be lost.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sync now', onPress: () => void sync() },
        {
          text: 'Sign out anyway',
          style: 'destructive',
          onPress: () => void signOut({ force: true }),
        },
      ],
    );
  };

  const openTrip = (trip: LocalTrip) =>
    navigation.navigate('TripDetail', { tripId: trip.id, title: trip.title });

  const tripActions = (trip: LocalTrip) =>
    Alert.alert(trip.title || 'Trip', undefined, [
      {
        text: 'Duplicate',
        onPress: async () => {
          await repo.duplicateTrip(trip.id, `${trip.title} (copy)`);
          await load();
          notifyLocalChange();
        },
      },
      { text: 'Delete', style: 'destructive', onPress: () => confirmDelete(trip) },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const confirmDelete = (trip: LocalTrip) => {
    Alert.alert(
      'Delete trip?',
      `"${trip.title}" and everything in it will be removed. This can't be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await repo.deleteTrip(trip.id);
            await load();
            notifyLocalChange();
          },
        },
      ],
    );
  };

  return (
    <View style={styles.screen}>
      <SyncBar onLogin={() => navigation.navigate('Auth')} />

      {trips.length > 0 ? (
        <View style={styles.filterBar}>
          <TextInput
            style={styles.search}
            value={query}
            onChangeText={setQuery}
            placeholder="Search trips"
            placeholderTextColor={theme.colors.muted}
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
          <Segmented options={FILTERS} value={filter} onChange={setFilter} />
        </View>
      ) : null}

      <FlatList
        data={visible}
        keyExtractor={(t) => t.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={syncing}
            onRefresh={() => {
              void load();
              void sync();
            }}
          />
        }
        ListHeaderComponent={error ? <ErrorBanner message={error} /> : null}
        ListEmptyComponent={
          loading ? null : trips.length === 0 ? (
            <EmptyState
              title="No trips yet"
              subtitle={'Tap “New trip” to plan your first one. No account needed.'}
            />
          ) : (
            <EmptyState title="Nothing matches" subtitle="Try a different search or filter." />
          )
        }
        renderItem={({ item }) => <TripCard trip={item} onOpen={openTrip} onActions={tripActions} />}
      />

      <View style={styles.footer}>
        <Button title="New trip" onPress={() => setShowCreate(true)} />
      </View>

      <CreateTripSheet
        visible={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={async (tripId, title) => {
          setShowCreate(false);
          await load();
          notifyLocalChange();
          navigation.navigate('TripDetail', { tripId, title });
        }}
      />
    </View>
  );
}

/**
 * One trip in the list.
 *
 * The coloured spine down the left encodes state at a glance — amber while a trip is running, teal
 * ahead of it, grey once it is done — so the list is scannable without reading any of the chips.
 */
function TripCard({
  trip,
  onOpen,
  onActions,
}: {
  trip: LocalTrip;
  onOpen: (trip: LocalTrip) => void;
  onActions: (trip: LocalTrip) => void;
}) {
  const countdown = countdownLabel(trip.startDate, trip.endDate);
  const done = countdown === 'Completed' || trip.status === 'FINISHED' || trip.status === 'CANCELLED';
  const running = countdown === 'In progress';

  const spine = done
    ? theme.colors.borderStrong
    : running
      ? theme.colors.accent
      : theme.colors.primary;

  const initials = (trip.title || 'Trip').trim().slice(0, 2).toUpperCase();

  return (
    <Pressable
      onPress={() => onOpen(trip)}
      onLongPress={() => onActions(trip)}
      style={({ pressed }) => [pressed && styles.cardPressed]}
    >
      <Card tone="raised" style={styles.tripCard}>
        <View style={[styles.spine, { backgroundColor: spine }]} />

        <View style={styles.tripBody}>
          <View style={styles.tripHeader}>
            <View style={[styles.avatar, done && styles.avatarMuted]}>
              <Text style={[styles.avatarText, done && styles.avatarTextMuted]}>{initials}</Text>
            </View>
            <View style={styles.flex}>
              <Text style={styles.tripTitle} numberOfLines={1}>
                {trip.title || 'Untitled trip'}
              </Text>
              {trip.destination ? (
                <Text style={styles.tripDestination} numberOfLines={1}>
                  {trip.destination}
                </Text>
              ) : null}
            </View>
            {trip.dirty ? <Chip label="offline" tone="warning" /> : null}
          </View>

          <Text style={styles.tripDates}>{formatDateRange(trip.startDate, trip.endDate)}</Text>

          <View style={styles.chipRow}>
            {countdown ? (
              <Chip label={countdown} tone={running ? 'warning' : done ? 'muted' : 'accent'} />
            ) : null}
            {trip.status && trip.status !== 'ACTIVE' ? (
              <Chip label={trip.status.toLowerCase()} tone="muted" />
            ) : null}
            {trip.role && trip.role !== 'OWNER' ? (
              <Chip label={trip.role.toLowerCase()} tone="muted" />
            ) : null}
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

function CreateTripSheet({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: (tripId: string, title: string) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [budget, setBudget] = useState('');

  const submit = async () => {
    if (!title.trim()) return;
    const parsedBudget = Number.parseFloat(budget);
    const created = title.trim();

    const tripId = await repo.createTrip({
      title: created,
      destination: destination.trim() || null,
      startDate: startDate.trim() || null,
      endDate: endDate.trim() || null,
      baseCurrency: currency.trim().toUpperCase() || null,
      budgetLimit: Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : null,
    });

    // createTrip predates the description field; setting it as a follow-up edit keeps the insert
    // signature shared with the guest-import path rather than forking it.
    if (description.trim()) {
      await repo.updateTrip(tripId, { description: description.trim() });
    }

    setTitle('');
    setDestination('');
    setDescription('');
    setStartDate('');
    setEndDate('');
    setBudget('');
    setCurrency(DEFAULT_CURRENCY);
    await onCreated(tripId, created);
  };

  return (
    <FormSheet
      visible={visible}
      title="New trip"
      submitLabel="Create trip"
      canSubmit={title.trim().length > 0}
      onClose={onClose}
      onSubmit={() => void submit()}
    >
      <Field label="Title" value={title} onChangeText={setTitle} placeholder="Tokyo in spring" />
      <Field label="Destination" value={destination} onChangeText={setDestination} />
      <Field label="Description (optional)" value={description} onChangeText={setDescription} multiline />
      <DateField
        label="Start date"
        value={startDate || null}
        onChange={(value) => setStartDate(value ?? '')}
        maximumDate={endDate || null}
      />
      <DateField
        label="End date"
        value={endDate || null}
        onChange={(value) => setEndDate(value ?? '')}
        minimumDate={startDate || null}
      />

      <View style={panelStyles.fieldGroup}>
        <Text style={panelStyles.fieldLabel}>Currency</Text>
        <Segmented
          scrollable
          options={CURRENCY_PRESETS.map((code) => ({ value: code as string, label: code }))}
          value={currency.toUpperCase()}
          onChange={setCurrency}
        />
      </View>
      <Field
        label="Or another code"
        value={currency}
        onChangeText={setCurrency}
        autoCapitalize="characters"
        maxLength={6}
      />
      <Field
        label="Budget limit (optional)"
        value={budget}
        onChangeText={setBudget}
        keyboardType="decimal-pad"
      />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  headerAction: { ...theme.type.bodyStrong, color: theme.colors.primary },
  filterBar: {
    paddingHorizontal: theme.spacing(4),
    paddingTop: theme.spacing(3),
    gap: theme.spacing(2.5),
  },
  search: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.pill,
    paddingHorizontal: theme.spacing(4.5),
    paddingVertical: theme.spacing(3),
    fontSize: 15,
    color: theme.colors.text,
  },
  list: { padding: theme.spacing(4), gap: theme.spacing(3), paddingBottom: theme.spacing(6) },
  flex: { flex: 1 },
  cardPressed: { opacity: 0.9, transform: [{ scale: 0.995 }] },
  tripCard: { flexDirection: 'row', padding: 0, overflow: 'hidden', gap: 0 },
  spine: { width: 5 },
  tripBody: { flex: 1, padding: theme.spacing(4), gap: theme.spacing(2) },
  tripHeader: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing(3) },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarMuted: { backgroundColor: theme.colors.surfaceAlt },
  avatarText: { ...theme.type.bodyStrong, fontWeight: '800', color: theme.colors.primaryDark },
  avatarTextMuted: { color: theme.colors.muted },
  tripTitle: { ...theme.type.heading, fontSize: 17, color: theme.colors.text },
  tripDestination: { ...theme.type.caption, color: theme.colors.muted, marginTop: 1 },
  tripDates: { ...theme.type.caption, color: theme.colors.textSoft },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing(2) },
  footer: {
    padding: theme.spacing(4),
    paddingBottom: theme.spacing(5),
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
});
