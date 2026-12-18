/**
 * The app's single React Query client.
 *
 * Extracted from App.tsx so that non-React code — specifically the auth
 * store — can clear the cache when the signed-in identity changes.
 *
 * Why that matters (F-05):
 *
 * No query key in this app is scoped by user: the profile lives at
 * `['profile']`, today's state at `['intelligence','today']`, and so on.
 * That is fine while one account is signed in, but `logout()` used to clear
 * only the tokens and the Zustand state, leaving every cached entry in
 * place. With `staleTime` at five minutes, the next account to sign in on
 * the same app session read the previous account's data straight out of the
 * cache and never issued a request at all.
 *
 * Observed on device before the fix: a partner signed in immediately after
 * the cycle owner and was shown the owner's name, the owner's cycle day and
 * predicted next period, the owner's accrual counts, and the full owner tab
 * bar — because `useProfile()` returned the owner's cached profile, so
 * `useRole()` resolved 'owner'. The server was never asked; no
 * `/api/user/profile/` request appears in the access log for that session.
 *
 * Clearing the cache at the identity boundary is the root fix. Scoping every
 * key by user id would also work but would touch every hook in the app and
 * still leave the previous user's data resident in memory.
 */
import { QueryClient, type QueryKey } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { QUERY_STALE_TIME_MS, QUERY_CACHE_TIME_MS } from '@constants/config';

const OFFLINE_CACHE_KEY = 'rithmo_offline_query_snapshot_v1';

/**
 * Only non-sensitive core cycle/profile queries are snapshotted for offline
 * viewing. Private contraception, sexual-health checks, reproductive goal,
 * messages, and partner data are deliberately excluded.
 */
const PERSISTABLE_KEYS: ReadonlyArray<string> = [
  JSON.stringify(['profile']),
  JSON.stringify(['periods', 'list', 'self']),
  JSON.stringify(['periods', 'cycleAnalysis', 'self']),
  JSON.stringify(['intelligence', 'today']),
  JSON.stringify(['intelligence', 'insights', 'supported']),
  JSON.stringify(['intelligence', 'progress']),
  JSON.stringify(['pregnancy', 'status']),
  JSON.stringify(['subscription', 'status']),
];

interface OfflineSnapshot {
  userId: string;
  savedAt: number;
  entries: Array<{ queryKey: QueryKey; data: unknown }>;
}

let activeUserId: string | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: QUERY_STALE_TIME_MS,
      gcTime:    QUERY_CACHE_TIME_MS,
      retry: (failureCount, error: unknown) => {
        // Don't retry on 401/403/404
        const status = (error as { response?: { status: number } })?.response?.status;
        if (status === 401 || status === 403 || status === 404) { return false; }
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
});

function schedulePersist(): void {
  if (!activeUserId) { return; }
  if (persistTimer) { clearTimeout(persistTimer); }
  persistTimer = setTimeout(() => {
    persistTimer = null;
    const uid = activeUserId;
    if (!uid) { return; }
    try {
      const entries: Array<{ queryKey: QueryKey; data: unknown }> = [];
      for (const q of queryClient.getQueryCache().getAll()) {
        if (q.state.status !== 'success' || q.state.data === undefined) { continue; }
        if (PERSISTABLE_KEYS.includes(JSON.stringify(q.queryKey))) {
          entries.push({ queryKey: q.queryKey, data: q.state.data });
        }
      }
      const snapshot: OfflineSnapshot = { userId: uid, savedAt: Date.now(), entries };
      AsyncStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(snapshot)).catch(() => { /* best effort */ });
    } catch {
      /* offline persistence must never throw */
    }
  }, 600);
}

queryClient.getQueryCache().subscribe((event) => {
  if (event?.type === 'updated' && event.action?.type === 'success') {
    schedulePersist();
  }
});

/**
 * Restore the last offline snapshot ONLY when it belongs to `userId`.
 * Seeded as stale so online sessions still refresh immediately while offline
 * launches show the user's real calendar and cycle day instead of an error.
 */
export async function hydrateOfflineCache(userId: string): Promise<void> {
  activeUserId = userId;
  try {
    const raw = await AsyncStorage.getItem(OFFLINE_CACHE_KEY);
    if (!raw) { return; }
    const snapshot = JSON.parse(raw) as OfflineSnapshot;
    if (!snapshot || snapshot.userId !== userId || !Array.isArray(snapshot.entries)) {
      return;
    }
    const staleTimestamp = Date.now() - QUERY_STALE_TIME_MS - 1000;
    for (const entry of snapshot.entries) {
      if (!PERSISTABLE_KEYS.includes(JSON.stringify(entry.queryKey))) { continue; }
      if (queryClient.getQueryData(entry.queryKey) === undefined) {
        queryClient.setQueryData(entry.queryKey, entry.data, { updatedAt: staleTimestamp });
      }
    }
  } catch {
    /* ignore corrupt or unavailable storage */
  }
}

/**
 * Drop every cached response and every in-flight observer's data, plus any
 * persisted offline snapshot on disk.
 *
 * Called whenever the signed-in identity changes — on sign-out and again on
 * sign-in, because a session can also be replaced without an explicit
 * sign-out (an expired refresh followed by a new login).
 *
 * `clear()` rather than `invalidateQueries()`: invalidation marks entries
 * stale but keeps serving them while refetching, which is exactly the
 * behaviour that showed one user another user's data.
 */
export function resetIdentityScopedCache(): void {
  activeUserId = null;
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  queryClient.clear();
  AsyncStorage.removeItem(OFFLINE_CACHE_KEY).catch(() => { /* best effort */ });
}
