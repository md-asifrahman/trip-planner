import NetInfo from '@react-native-community/netinfo';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useAuth } from '../auth/AuthContext';
import { countPendingChanges } from '../db/repository';
import { runSync } from './syncEngine';

type SyncState = {
  online: boolean;
  syncing: boolean;
  pending: number;
  lastSyncedAt: string | null;
  error: string | null;
  /**
   * Changes the server refused and the sync discarded (or a trip it could not upload). Unlike
   * `error`, it is shown after background syncs too — the edit is gone, not merely waiting — and
   * stays until the user dismisses it.
   */
  notice: string | null;
  /** Bumped after every successful sync so screens can reload from the local database. */
  revision: number;
};

type SyncContextValue = SyncState & {
  sync: (options?: { silent?: boolean }) => Promise<void>;
  refreshPending: () => Promise<void>;
  dismissNotice: () => void;
  /** Call after any local write so the pending badge stays accurate. */
  notifyLocalChange: () => void;
};

const SyncContext = createContext<SyncContextValue | null>(null);

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  const [state, setState] = useState<SyncState>({
    online: true,
    syncing: false,
    pending: 0,
    lastSyncedAt: null,
    error: null,
    notice: null,
    revision: 0,
  });

  // Guards against two syncs overlapping — the engine is not re-entrant, and a double run would
  // try to import the same guest trip twice.
  const running = useRef(false);
  // Set when a sync is requested while one is already running. Without this, an edit made during
  // an in-flight sync would stay dirty until some unrelated trigger (reconnect, sign-in, pull to
  // refresh) happened to fire.
  const rerun = useRef(false);
  const online = useRef(true);
  const signedIn = useRef(false);
  signedIn.current = !!user;

  const refreshPending = useCallback(async () => {
    const pending = await countPendingChanges();
    setState((s) => (s.pending === pending ? s : { ...s, pending }));
  }, []);

  const sync = useCallback(
    async ({ silent = false }: { silent?: boolean } = {}) => {
      // Nothing to sync without an account: guest data lives on the device by design.
      if (!signedIn.current || !online.current) return;
      if (running.current) {
        rerun.current = true;
        return;
      }

      running.current = true;
      try {
        // Loops rather than returning after one pass, so an edit made while a sync was in flight
        // is picked up immediately instead of waiting for an unrelated trigger.
        do {
          rerun.current = false;
          setState((s) => ({ ...s, syncing: true, ...(silent ? {} : { error: null }) }));

          try {
            const result = await runSync();
            setState((s) => ({
              ...s,
              syncing: false,
              // A failed sync keeps its changes pending. A silent background attempt should not push
              // an error banner in front of the user; the pending count already signals that.
              error: result.error ? (silent ? s.error : result.error) : null,
              notice: result.notice ?? s.notice,
              lastSyncedAt: result.error ? s.lastSyncedAt : new Date().toISOString(),
              // Bumped even after a failure: refused changes may have been discarded locally.
              revision: s.revision + 1,
            }));
            // Stop looping on failure; retrying immediately would spin against a dead connection.
            if (result.error) break;
          } catch (e) {
            setState((s) => ({
              ...s,
              syncing: false,
              // A silent background attempt should not push an error banner in front of the user;
              // the pending count already signals that changes are waiting.
              error: silent ? s.error : e instanceof Error ? e.message : 'Sync failed.',
            }));
            // Stop looping on failure; retrying immediately would spin against a dead connection.
            break;
          }

          await refreshPending();
        } while (rerun.current && online.current && signedIn.current);
      } finally {
        running.current = false;
        rerun.current = false;
        await refreshPending();
      }
    },
    [refreshPending],
  );

  // Track connectivity, and sync as soon as it comes back.
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((netState) => {
      const next = netState.isConnected !== false;
      const wasOffline = !online.current;
      online.current = next;
      setState((s) => (s.online === next ? s : { ...s, online: next }));
      if (next && wasOffline) void sync({ silent: true });
    });
    return () => unsubscribe();
  }, [sync]);

  // Sync on sign-in (this is what uploads guest data and pulls the account's existing trips) and
  // refresh the pending count whenever the session changes.
  useEffect(() => {
    void refreshPending();
    if (user) void sync();
  }, [user, sync, refreshPending]);

  const value = useMemo<SyncContextValue>(
    () => ({
      ...state,
      sync,
      refreshPending,
      dismissNotice: () => setState((s) => ({ ...s, notice: null })),
      notifyLocalChange: () => {
        void refreshPending();
        void sync({ silent: true });
      },
    }),
    [state, sync, refreshPending],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncContextValue {
  const context = useContext(SyncContext);
  if (!context) throw new Error('useSync must be used inside SyncProvider');
  return context;
}
