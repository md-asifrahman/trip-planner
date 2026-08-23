import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as SecureStore from 'expo-secure-store';

import { api, configureApi } from '../api/client';
import type { UserResponse } from '../api/types';
import { wipeDatabase } from '../db/database';
import { countPendingChanges, getDataOwner, setDataOwner } from '../db/repository';

const TOKEN_KEY = 'wanderly_jwt';

type AuthState = {
  restoring: boolean;
  user: UserResponse | null;
  googleEnabled: boolean;
  submitting: boolean;
  error: string | null;
};

type AuthContextValue = AuthState & {
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, name: string, password: string) => Promise<boolean>;
  /**
   * Ends the session and clears local data. Resolves false without signing out when unsynced
   * changes would be lost, unless `force` is set.
   */
  signOut: (options?: { force?: boolean }) => Promise<boolean>;
  clearError: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    restoring: true,
    user: null,
    googleEnabled: false,
    submitting: false,
    error: null,
  });

  // The request interceptor reads the token synchronously, so it lives in a ref.
  const tokenRef = useRef<string | null>(null);

  /**
   * Explicit sign-out: ends the session and clears every local row.
   *
   * Wiping is not optional here — trips pulled from one account must not be visible to the next
   * person handed the device. Anything unsynced is genuinely lost, which is why callers must pass
   * `force` to get past the pending-changes check.
   */
  const endSession = useCallback(async () => {
    tokenRef.current = null;
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await wipeDatabase();
    setState((s) => ({ ...s, user: null, error: null }));
  }, []);

  /**
   * Session ended by the server rather than the user — an expired or revoked token.
   *
   * Deliberately does NOT wipe. Tokens expire on a timer, so wiping here would delete a traveller's
   * unsynced offline edits simply because eight hours passed. The data is kept and stays tied to
   * its owner in `meta`; signing back in as the same account resumes and pushes it, while signing
   * in as a different account discards it (see `adoptLocalData`).
   */
  const expireSession = useCallback(async () => {
    tokenRef.current = null;
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setState((s) => ({ ...s, user: null }));
  }, []);

  /**
   * Decides what happens to the local database when someone signs in.
   *
   * - No recorded owner → the rows are guest data. Keep them; sync will upload them to this account.
   * - Same owner → this user's own data, possibly with offline edits pending. Keep it.
   * - Different owner → belongs to someone else and is already on the server. Wipe it, so account B
   *   never sees account A's trips and A's edits are never uploaded into B's account.
   */
  const adoptLocalData = useCallback(async (userId: string) => {
    const owner = await getDataOwner();
    if (owner && owner !== userId) await wipeDatabase();
    await setDataOwner(userId);
  }, []);

  const signOut = useCallback(
    async ({ force = false }: { force?: boolean } = {}) => {
      if (!force && (await countPendingChanges()) > 0) return false;
      await endSession();
      return true;
    },
    [endSession],
  );

  // Declared before the restore effect below so the client is wired up before the first request.
  useEffect(() => {
    configureApi({
      getToken: () => tokenRef.current,
      // The backend can revoke a token server-side (password change, "sign out everywhere") and
      // tokens also expire on their own; both surface only as a 401.
      onUnauthorized: () => {
        void expireSession();
      },
    });
  }, [expireSession]);

  /**
   * Startup.
   *
   * Nothing on the network may gate the UI. The app's whole premise is that it works with no
   * account and no connection, so the splash must clear as soon as *local* state is known —
   * reading the token off disk. An unreachable server makes a fetch hang until it times out, and
   * awaiting one here would leave an offline user staring at a spinner for a minute before their
   * own trips appeared.
   *
   * The two network calls below are strictly best-effort and fold in later if they succeed.
   */
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const stored = await SecureStore.getItemAsync(TOKEN_KEY);
      tokenRef.current = stored;

      // Critical path ends here.
      if (!cancelled) setState((s) => ({ ...s, restoring: false }));

      if (stored) {
        try {
          const user = await api.me();
          if (!cancelled) setState((s) => ({ ...s, user }));
        } catch {
          // Offline, or the token is dead. The token is kept and retried rather than discarded —
          // dropping it here would sign the user out every time they opened the app on a plane.
        }
      }

      try {
        const config = await api.authConfig();
        if (!cancelled) setState((s) => ({ ...s, googleEnabled: config.googleEnabled }));
      } catch {
        // Leave the Google note hidden.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const submit = useCallback(
    async (run: () => Promise<{ token: string; user: UserResponse }>): Promise<boolean> => {
      setState((s) => ({ ...s, submitting: true, error: null }));
      try {
        const result = await run();
        tokenRef.current = result.token;
        await SecureStore.setItemAsync(TOKEN_KEY, result.token);
        // Resolve data ownership before the session goes live, so the sync triggered by `user`
        // changing can never upload the previous account's rows into this one.
        await adoptLocalData(result.user.id);
        setState((s) => ({ ...s, submitting: false, user: result.user }));
        return true;
      } catch (e) {
        setState((s) => ({
          ...s,
          submitting: false,
          error: e instanceof Error ? e.message : 'Sign-in failed.',
        }));
        return false;
      }
    },
    [adoptLocalData],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      login: (email, password) => submit(() => api.login(email, password)),
      register: (email, name, password) => submit(() => api.register(email, name, password)),
      signOut,
      clearError: () => setState((s) => ({ ...s, error: null })),
    }),
    [state, submit, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
