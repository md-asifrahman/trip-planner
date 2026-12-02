import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../auth/AuthContext';
import { useSync } from '../sync/SyncContext';
import { theme } from './theme';

/**
 * The single place the app tells the user where their data lives.
 *
 * Guest data is never silently at risk of looking "saved to the cloud" when it isn't, so the
 * signed-out state always says so and offers the way out.
 */
export default function SyncBar({ onLogin }: { onLogin: () => void }) {
  const { user } = useAuth();
  const { online, syncing, pending, error, notice, dismissNotice } = useSync();

  if (!user) {
    return (
      <Pressable onPress={onLogin} style={[styles.bar, styles.guestBar]}>
        <View style={[styles.dot, { backgroundColor: theme.colors.primary }]} />
        <View style={styles.flex}>
          <Text style={styles.guestTitle}>Saved on this device only</Text>
          <Text style={styles.guestSubtitle}>Log in to sync and keep a backup</Text>
        </View>
        <Text style={styles.action}>Log in</Text>
      </Pressable>
    );
  }

  if (syncing) {
    return (
      <View style={[styles.bar, styles.neutralBar]}>
        <ActivityIndicator size="small" color={theme.colors.primary} />
        <Text style={styles.neutralText}>Syncing…</Text>
      </View>
    );
  }

  if (!online) {
    return (
      <View style={[styles.bar, styles.offlineBar]}>
        <View style={[styles.dot, { backgroundColor: theme.colors.accent }]} />
        <Text style={styles.offlineText}>
          Offline{pending > 0 ? ` — ${pending} change${pending === 1 ? '' : 's'} waiting` : ''}
        </Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.bar, styles.errorBar]}>
        <Text style={styles.errorText} numberOfLines={2}>
          {error}
        </Text>
      </View>
    );
  }

  if (notice) {
    return (
      <Pressable onPress={dismissNotice} style={[styles.bar, styles.errorBar]}>
        <Text style={[styles.errorText, styles.flex]} numberOfLines={3}>
          {notice}
        </Text>
        <Text style={styles.dismiss}>Dismiss</Text>
      </Pressable>
    );
  }

  if (pending > 0) {
    return (
      <View style={[styles.bar, styles.neutralBar]}>
        <View style={[styles.dot, { backgroundColor: theme.colors.accent }]} />
        <Text style={styles.neutralText}>
          {pending} change{pending === 1 ? '' : 's'} waiting to sync
        </Text>
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing(2),
    paddingHorizontal: theme.spacing(4),
    paddingVertical: theme.spacing(2.5),
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  dot: { width: 8, height: 8, borderRadius: theme.radius.pill },
  guestBar: { backgroundColor: theme.colors.primaryTint },
  guestTitle: { ...theme.type.label, color: theme.colors.primaryDark },
  guestSubtitle: { ...theme.type.caption, fontSize: 12, color: theme.colors.primary },
  action: { ...theme.type.label, color: theme.colors.primary },
  neutralBar: { backgroundColor: theme.colors.surface },
  neutralText: { ...theme.type.caption, color: theme.colors.muted },
  offlineBar: { backgroundColor: theme.colors.accentSoft },
  offlineText: { ...theme.type.caption, color: '#92400E', fontWeight: '600' },
  errorBar: { backgroundColor: theme.colors.dangerSoft },
  errorText: { ...theme.type.caption, color: theme.colors.dangerDark },
  dismiss: { ...theme.type.label, color: theme.colors.dangerDark },
});
