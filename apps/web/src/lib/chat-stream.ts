import { API_BASE, getAccessToken } from './api';
import type { ChatStreamEvent } from './types';

export type ChatStreamState = 'connecting' | 'open' | 'closed';

export interface ChatStreamHandle {
  close(): void;
}

export function openChatStream(
  path: string,
  onEvent: (event: ChatStreamEvent) => void,
  onState?: (state: ChatStreamState) => void,
): ChatStreamHandle {
  let closed = false;
  let controller: AbortController | null = null;
  let retryTimer: number | null = null;

  const connect = async () => {
    if (closed) return;
    const token = getAccessToken();
    if (!token) {
      onState?.('closed');
      return;
    }

    controller = new AbortController();
    onState?.('connecting');
    try {
      const response = await fetch(`${API_BASE}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok || !response.body) throw new Error(`stream failed: ${response.status}`);
      onState?.('open');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (!closed) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

        let boundary = buffer.indexOf('\n\n');
        while (boundary !== -1) {
          const chunk = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          for (const line of chunk.split('\n')) {
            if (!line.startsWith('data:')) continue;
            const raw = line.slice(5).trim();
            if (!raw) continue;
            try {
              onEvent(JSON.parse(raw) as ChatStreamEvent);
            } catch {
              // Ignore malformed frames.
            }
          }
          boundary = buffer.indexOf('\n\n');
        }
      }
    } catch {
      // Aborted or network error; retried below unless closed.
    } finally {
      onState?.('closed');
      if (!closed) retryTimer = window.setTimeout(() => void connect(), 3000);
    }
  };

  void connect();

  return {
    close() {
      closed = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      controller?.abort();
    },
  };
}
