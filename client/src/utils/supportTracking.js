// Anonymous support-funnel tracking for the admin Monitoring page.
// Sends daily-counter events to POST /api/monitor/event (no user ids stored;
// the server ignores admins so testing doesn't skew numbers).
//
//   trackSupportLink('footer')     a link to /support was clicked
//   trackSupportView()             /support was opened
//   trackSupportPay('kofi')        a pay link was clicked
//
// The placement of the last support link clicked is remembered for 30 min so
// views and pay clicks on /support can be credited to it ("via"). Inline pay
// links elsewhere pass their own placement instead.
//
// Placements and methods must be lowercase slugs (a-z, 0-9, -).

const VIA_KEY = 'supportVia';
const VIA_TTL_MS = 30 * 60 * 1000;

function send(event, source, via) {
  try {
    if (!process.env.REACT_APP_SERVER_URL) return;
    let token = null;
    try {
      token = localStorage.getItem('authToken');
    } catch {
      // storage blocked
    }
    fetch(`${process.env.REACT_APP_SERVER_URL}/api/monitor/event`, {
      method: 'POST',
      // keepalive lets the request finish even when the click navigates away
      // (pay links open Ko-fi / Cash App).
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ event, source, via: via || '' }),
    }).catch(() => {});
  } catch {
    // tracking must never break a click
  }
}

function rememberVia(placement) {
  try {
    sessionStorage.setItem(VIA_KEY, JSON.stringify({ placement, at: Date.now() }));
  } catch {
    // storage blocked: views will count as direct
  }
}

function currentVia() {
  try {
    const raw = sessionStorage.getItem(VIA_KEY);
    if (!raw) return 'direct';
    const { placement, at } = JSON.parse(raw);
    return placement && Date.now() - at < VIA_TTL_MS ? placement : 'direct';
  } catch {
    return 'direct';
  }
}

export function trackSupportLink(placement) {
  rememberVia(placement);
  send('support_link', placement);
}

export function trackSupportView() {
  send('support_view', 'page', currentVia());
}

// `placement` is for inline pay links outside /support; on the support page
// itself, leave it out and the remembered placement is used.
export function trackSupportPay(method, placement) {
  stamp(PAID_KEY);
  send('support_pay', method, placement || currentVia());
}

// ── Nudge frequency rules ────────────────────────────────────────────────
//
// In-context support callouts (SupportNudge) only show when:
//   - this isn't the visitor's first session (nobody gets asked before
//     they've gotten value from the site),
//   - they haven't dismissed a callout in the last 30 days (dismissing one
//     quiets all of them), and
//   - they haven't clicked a pay link in the last 30 days.
// All per-browser, in localStorage. If storage is blocked, callouts stay
// hidden (fail quiet, not naggy).

const SESSIONS_KEY = 'supportSessions';
const SESSION_FLAG = 'supportSessionCounted';
const DISMISSED_KEY = 'supportNudgeDismissedAt';
const PAID_KEY = 'supportPaidAt';
const QUIET_MS = 30 * 24 * 60 * 60 * 1000;

function stamp(key) {
  try {
    localStorage.setItem(key, String(Date.now()));
  } catch {
    // storage blocked
  }
}

function recent(key) {
  const at = Number(localStorage.getItem(key));
  return at > 0 && Date.now() - at < QUIET_MS;
}

// Call once at app start: counts browser sessions (tab-session scoped).
export function noteSession() {
  try {
    if (sessionStorage.getItem(SESSION_FLAG)) return;
    sessionStorage.setItem(SESSION_FLAG, '1');
    const n = Number(localStorage.getItem(SESSIONS_KEY)) || 0;
    localStorage.setItem(SESSIONS_KEY, String(n + 1));
  } catch {
    // storage blocked
  }
}

export function shouldShowSupportNudge() {
  try {
    const sessions = Number(localStorage.getItem(SESSIONS_KEY)) || 0;
    return sessions >= 2 && !recent(DISMISSED_KEY) && !recent(PAID_KEY);
  } catch {
    return false;
  }
}

export function dismissSupportNudges() {
  stamp(DISMISSED_KEY);
}
