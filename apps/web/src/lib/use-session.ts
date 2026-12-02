'use client';

import { useEffect, useState } from 'react';
import { api, ApiError, setAccessToken, setSessionExpiredHandler } from './api';
import type { PublicUser } from './types';

export type SessionState =
  | { status: 'loading' }
  | { status: 'ready'; user: PublicUser }
  | { status: 'error'; message: string };

let currentState: SessionState | null = null;
let refreshPromise: Promise<void> | null = null;
const listeners = new Set<(state: SessionState) => void>();

function emit(state: SessionState): void {
  currentState = state;
  for (const listener of listeners) listener(state);
}

export function setSessionUser(user: PublicUser): void {
  emit({ status: 'ready', user });
}

export function clearSession(): void {
  emit({ status: 'error', message: 'برای مشاهده این صفحه باید وارد شوید.' });
}

setSessionExpiredHandler(clearSession);

function refreshSession(): Promise<void> {
  refreshPromise ??= api
    .refresh()
    .then((result) => {
      setAccessToken(result.accessToken);
      emit({ status: 'ready', user: result.user });
    })
    .catch((error: unknown) => {
      emit({
        status: 'error',
        message:
          error instanceof ApiError
            ? 'برای مشاهده این صفحه باید وارد شوید.'
            : 'ارتباط با سرور برقرار نشد.',
      });
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>(() => currentState ?? { status: 'loading' });

  useEffect(() => {
    listeners.add(setState);
    if (currentState === null) {
      void refreshSession();
    } else {
      setState(currentState);
    }

    return () => {
      listeners.delete(setState);
    };
  }, []);

  return state;
}
