import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useSubscription } from '@apollo/client';
import { WHODUNNIT_PRESENCE, WHODUNNIT_PRESENCE_UPDATED } from '../graphql/whodunnitOperations';

// Team presence for a Whodunnit case: who has the case open right now, and
// who is typing into which clue.
//
// The server keeps no presence state. Each client sends small pings
// (heartbeat every few seconds, plus typing start/stop), the server checks
// team membership and fans them out, and every client keeps its own
// short-lived view, expiring anyone it hasn't heard from recently.

const HEARTBEAT_MS = 5000; // how often we announce we're here
const PRESENT_TTL_MS = 14000; // drop a teammate after this long without a ping
const TYPING_THROTTLE_MS = 1500; // re-send "typing" at most this often
const TYPING_IDLE_MS = 2500; // stop "typing" after this long without a keystroke
const TYPING_TTL_MS = 4500; // hide a teammate's "typing" if pings stop arriving

export default function useWhodunnitPresence(campaignId, myUserId, enabled = true) {
  const me = myUserId != null ? String(myUserId) : null;
  const active = Boolean(enabled && campaignId && me);

  const [peers, setPeers] = useState({}); // userId -> { clueId, typing, seenAt, typingAt }
  const peersRef = useRef(peers);
  peersRef.current = peers;
  const [now, setNow] = useState(() => Date.now());

  const [ping] = useMutation(WHODUNNIT_PRESENCE);
  const send = useCallback(
    (vars) => {
      if (!active) return;
      ping({ variables: { campaignId, ...vars } }).catch(() => {});
    },
    [ping, campaignId, active],
  );

  // Our own typing state, included in heartbeats so a heartbeat never
  // clears a teammate's view of us mid-sentence.
  const typingRef = useRef({ clueId: null, typing: false, lastSent: 0, idleTimer: null });
  const beat = useCallback(() => {
    const t = typingRef.current;
    send({ clueId: t.clueId, typing: t.typing });
  }, [send]);

  useSubscription(WHODUNNIT_PRESENCE_UPDATED, {
    variables: { campaignId },
    skip: !active,
    onData: ({ data }) => {
      const p = data?.data?.whodunnitPresenceUpdated;
      if (!p || p.userId === me) return;
      const isNew = !peersRef.current[p.userId];
      const t = Date.now();
      setPeers((prev) => {
        const next = { ...prev };
        if (p.leaving) {
          delete next[p.userId];
          return next;
        }
        next[p.userId] = {
          clueId: p.clueId,
          typing: p.typing,
          seenAt: t,
          typingAt: p.typing ? t : 0,
        };
        return next;
      });
      // Someone just arrived: answer right away so they see us without
      // waiting for our next heartbeat.
      if (isNew && !p.leaving) setTimeout(beat, 150 + Math.random() * 400);
    },
  });

  // Heartbeat while the tab is visible; announce leaving when hidden/closed.
  useEffect(() => {
    if (!active) return undefined;
    const typingState = typingRef.current;
    const visible = () => document.visibilityState === 'visible';
    if (visible()) beat();
    const iv = setInterval(() => visible() && beat(), HEARTBEAT_MS);
    const onVis = () => (visible() ? beat() : send({ leaving: true }));
    const onHide = () => send({ leaving: true });
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onHide);
      clearTimeout(typingState.idleTimer);
      send({ leaving: true });
    };
  }, [active, beat, send]);

  // Re-render once a second so stale teammates / typing flags expire.
  useEffect(() => {
    if (!active) return undefined;
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, [active]);

  // Call on every keystroke in a clue input.
  const reportTyping = useCallback(
    (clueId) => {
      const t = typingRef.current;
      const nowMs = Date.now();
      const changedClue = t.clueId !== clueId;
      t.clueId = clueId;
      if (!t.typing || changedClue || nowMs - t.lastSent > TYPING_THROTTLE_MS) {
        t.typing = true;
        t.lastSent = nowMs;
        send({ clueId, typing: true });
      }
      clearTimeout(t.idleTimer);
      t.idleTimer = setTimeout(() => {
        t.typing = false;
        send({ clueId, typing: false });
      }, TYPING_IDLE_MS);
    },
    [send],
  );

  const { presentUserIds, typingByClue } = useMemo(() => {
    const present = new Set(me ? [me] : []);
    const typing = new Map();
    for (const [userId, p] of Object.entries(peers)) {
      if (now - p.seenAt > PRESENT_TTL_MS) continue;
      present.add(userId);
      if (p.typing && p.clueId && now - p.typingAt < TYPING_TTL_MS) {
        typing.set(p.clueId, [...(typing.get(p.clueId) || []), userId]);
      }
    }
    return { presentUserIds: present, typingByClue: typing };
  }, [peers, now, me]);

  return { presentUserIds, typingByClue, reportTyping };
}
