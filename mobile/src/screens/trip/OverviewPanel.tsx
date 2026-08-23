import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { LocalTripDetail, TripStatus } from '../../db/models';
import { Card, Chip, ProgressBar, Segmented } from '../../ui/components';
import { theme } from '../../ui/theme';
import { countdownLabel, formatDateRange, formatMoney } from '../../util/format';
import { computeSettlement } from '../../util/settlement';

import { panelStyles } from './shared';

const STATUS_OPTIONS: { value: TripStatus; label: string }[] = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'POSTPONED', label: 'Postponed' },
  { value: 'FINISHED', label: 'Finished' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

/**
 * The at-a-glance tab: where the trip stands, what it has cost so far, and how much of it is
 * actually planned. Everything shown is derived from rows already on the device.
 */
export default function OverviewPanel({
  trip,
  canEditStatus,
  onChangeStatus,
}: {
  trip: LocalTripDetail;
  canEditStatus: boolean;
  onChangeStatus: (status: TripStatus) => void;
}) {
  const currency = trip.baseCurrency;
  const settlement = useMemo(
    () => computeSettlement(trip.expenses, trip.members),
    [trip.expenses, trip.members],
  );

  const activityCount = trip.days.reduce((sum, day) => sum + day.activities.length, 0);
  const packedCount = trip.packingItems.filter((item) => item.packed).length;
  const countdown = countdownLabel(trip.startDate, trip.endDate);

  const budgetRatio = trip.budgetLimit ? settlement.total / trip.budgetLimit : 0;
  const overBudget = !!trip.budgetLimit && settlement.total > trip.budgetLimit;

  return (
    <>
      <View style={styles.hero}>
        <Text style={styles.heroEyebrow}>
          {trip.destination ? trip.destination.toUpperCase() : 'TRIP'}
        </Text>
        <Text style={styles.heroTitle}>{trip.title || 'Untitled trip'}</Text>
        <Text style={styles.heroDates}>{formatDateRange(trip.startDate, trip.endDate)}</Text>

        <View style={styles.heroChips}>
          {countdown ? (
            <View style={styles.heroChip}>
              <Text style={styles.heroChipText}>{countdown}</Text>
            </View>
          ) : null}
          {trip.status && trip.status !== 'ACTIVE' ? (
            <View style={styles.heroChip}>
              <Text style={styles.heroChipText}>{trip.status.toLowerCase()}</Text>
            </View>
          ) : null}
          {trip.role && trip.role !== 'OWNER' ? (
            <View style={styles.heroChip}>
              <Text style={styles.heroChipText}>{trip.role.toLowerCase()}</Text>
            </View>
          ) : null}
          {trip.dirty ? (
            <View style={[styles.heroChip, styles.heroChipWarn]}>
              <Text style={[styles.heroChipText, styles.heroChipWarnText]}>offline</Text>
            </View>
          ) : null}
        </View>
      </View>

      {trip.description ? (
        <Card style={panelStyles.card}>
          <Text style={styles.description}>{trip.description}</Text>
        </Card>
      ) : null}

      <Card tone="raised" style={panelStyles.card}>
        <Text style={styles.sectionTitle}>Spending</Text>
        <Text style={styles.total}>{formatMoney(settlement.total, currency)}</Text>
        {trip.budgetLimit ? (
          <>
            <ProgressBar ratio={budgetRatio} tone={overBudget ? 'danger' : 'primary'} />
            <Text style={[panelStyles.meta, overBudget && { color: theme.colors.danger }]}>
              {overBudget
                ? `${formatMoney(settlement.total - trip.budgetLimit, currency)} over the ${formatMoney(
                    trip.budgetLimit,
                    currency,
                  )} budget`
                : `${formatMoney(trip.budgetLimit - settlement.total, currency)} left of ${formatMoney(
                    trip.budgetLimit,
                    currency,
                  )}`}
            </Text>
          </>
        ) : (
          <Text style={panelStyles.meta}>No budget set for this trip.</Text>
        )}
      </Card>

      <View style={styles.statGrid}>
        <Stat label="Days" value={String(trip.days.length)} />
        <Stat label="Activities" value={String(activityCount)} />
        <Stat label="Travellers" value={String(trip.members.length)} />
        <Stat label="Expenses" value={String(trip.expenses.length)} />
        <Stat
          label="Packed"
          value={trip.packingItems.length > 0 ? `${packedCount}/${trip.packingItems.length}` : '—'}
        />
        <Stat label="Notes" value={String(trip.notes.length)} />
      </View>

      <Card style={panelStyles.card}>
        <Text style={styles.sectionTitle}>Status</Text>
        <Text style={panelStyles.meta}>
          Finishing or cancelling a trip locks it: the itinerary and budget stay readable but stop
          accepting changes.
        </Text>
        {canEditStatus ? (
          <Segmented
            options={STATUS_OPTIONS}
            value={(trip.status as TripStatus) ?? 'ACTIVE'}
            onChange={onChangeStatus}
          />
        ) : (
          <Text style={panelStyles.meta}>
            Only the trip owner can change this.
          </Text>
        )}
      </Card>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: theme.colors.primaryDeep,
    borderRadius: theme.radius.xl,
    padding: theme.spacing(5),
    gap: theme.spacing(1.5),
    ...theme.elevation.md,
  },
  heroEyebrow: { ...theme.type.section, color: theme.colors.primarySoft, opacity: 0.9 },
  heroTitle: { ...theme.type.display, color: theme.colors.onPrimary },
  heroDates: { ...theme.type.body, color: theme.colors.primarySoft },
  heroChips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing(2), marginTop: theme.spacing(2) },
  heroChip: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: theme.radius.pill,
    paddingHorizontal: theme.spacing(3),
    paddingVertical: theme.spacing(1.5),
  },
  heroChipWarn: { backgroundColor: theme.colors.accent },
  heroChipText: { fontSize: 12, fontWeight: '700', color: theme.colors.onPrimary },
  heroChipWarnText: { color: theme.colors.onPrimary },

  description: { ...theme.type.body, color: theme.colors.textSoft, lineHeight: 22 },
  sectionTitle: { ...theme.type.heading, color: theme.colors.text },
  total: { ...theme.type.numeric, color: theme.colors.text },

  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing(2.5) },
  stat: {
    flexGrow: 1,
    flexBasis: '29%',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    paddingVertical: theme.spacing(3.5),
    paddingHorizontal: theme.spacing(3),
    alignItems: 'center',
    gap: theme.spacing(0.5),
  },
  statValue: { fontSize: 21, fontWeight: '800', color: theme.colors.primaryDark },
  statLabel: { ...theme.type.caption, fontSize: 11.5, color: theme.colors.muted, fontWeight: '600' },
});
