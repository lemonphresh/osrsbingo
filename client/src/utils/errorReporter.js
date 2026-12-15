// Sends browser errors to the server's admin Monitoring page
// (POST /api/monitor/client-error, see server/utils/monitoring.js).
//
// Captures uncaught errors and unhandled promise rejections globally, plus
// anything passed to reportError() (React error boundaries, route errors).
// Reporting must never cause more errors, so everything here is wrapped and
// fire-and-forget. Capped per page load so a crash loop sends a handful of
// reports, not thousands. Disabled in local development.

import { isChunkError } from './chunkErrors';

const MAX_REPORTS_PER_PAGE = 20;
const MAX_SAME_MESSAGE = 3;

let sent = 0;
const perMessage = new Map();
let installed = false;

const enabled = () => process.env.NODE_ENV === 'production' && !!process.env.REACT_APP_SERVER_URL;

export function reportError(error, kind = 'manual', extraStack = null) {
  try {
    if (!enabled() || !error) return;
    // Deploy-related chunk load failures are expected; ChunkErrorBoundary
    // already handles them by reloading.
    if (isChunkError(error)) return;
    if (sent >= MAX_REPORTS_PER_PAGE) return;

    const message = String(error.message || error.reason || error || '').slice(0, 2000);
    if (!message) return;
    const seen = perMessage.get(message) || 0;
    if (seen >= MAX_SAME_MESSAGE) return;
    perMessage.set(message, seen + 1);
    sent += 1;

    const stack = [error.stack, extraStack].filter(Boolean).join('\n\nComponent stack:') || null;
    let token = null;
    try {
      token = localStorage.getItem('authToken');
    } catch {
      // storage blocked: report anonymously
    }

    fetch(`${process.env.REACT_APP_SERVER_URL}/api/monitor/client-error`, {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        name: error.name || 'Error',
        message,
        stack: stack ? stack.slice(0, 8000) : null,
        kind,
        url: window.location.pathname + window.location.search,
      }),
    }).catch(() => {});
  } catch {
    // never throw from the reporter
  }
}

export function installErrorReporter() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (event) => {
    // Resource load errors (broken <img> etc.) have no error object; skip.
    if (!event.error) return;
    reportError(event.error, 'uncaught');
  });
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    if (reason instanceof Error) reportError(reason, 'unhandledrejection');
    else if (reason) reportError({ name: 'UnhandledRejection', message: String(reason) }, 'unhandledrejection');
  });
}
