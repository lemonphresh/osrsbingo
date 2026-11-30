'use strict';

// Is a Discord user a member of a given guild? Uses the bot token
// (GET /guilds/{guildId}/members/{userId}), so the bot must be in that guild.
//
// Returns:
//   true   member of the guild
//   false  not a member (Discord says "Unknown Member")
//   null   unknown: bot isn't in the guild, no token, rate limited, network
//          error, etc. Callers should treat null as "can't tell", never as
//          "not a member".
//
// Results are cached (members/non-members for a few hours, unknowns briefly)
// and requests are run through a small concurrency-limited queue with
// in-flight de-duplication, so a page listing many players doesn't hammer
// Discord.

const logger = require('./logger');

const DISCORD_API = 'https://discord.com/api/v10';
const KNOWN_TTL_MS = 6 * 60 * 60 * 1000; // true/false answers
const UNKNOWN_TTL_MS = 5 * 60 * 1000; // null answers (retry sooner)
const MAX_CONCURRENT = 3;
const SNOWFLAKE = /^\d{17,20}$/;

// Discord JSON error codes
const UNKNOWN_MEMBER = 10007;
const UNKNOWN_USER = 10013;

const cache = new Map(); // `${guildId}:${userId}` -> { value, expiresAt }
const inFlight = new Map(); // same key -> Promise<boolean|null>

let active = 0;
const waiting = [];
function runLimited(task) {
  return new Promise((resolve, reject) => {
    const start = () => {
      active += 1;
      task()
        .then(resolve, reject)
        .finally(() => {
          active -= 1;
          const next = waiting.shift();
          if (next) next();
        });
    };
    if (active < MAX_CONCURRENT) start();
    else waiting.push(start);
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function lookup(guildId, userId) {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;

  for (let attempt = 0; attempt < 2; attempt++) {
    let res;
    try {
      res = await fetch(`${DISCORD_API}/guilds/${guildId}/members/${userId}`, {
        headers: { Authorization: `Bot ${token}` },
        signal: AbortSignal.timeout(8000),
      });
    } catch (err) {
      logger.warn({ err: err.message, guildId }, '[guildMembership] request failed');
      return null;
    }

    if (res.ok) return true;

    if (res.status === 429 && attempt === 0) {
      const body = await res.json().catch(() => ({}));
      await sleep(Math.min(10000, Math.max(250, Number(body.retry_after ?? 1) * 1000)));
      continue;
    }

    if (res.status === 404) {
      const body = await res.json().catch(() => ({}));
      if (body.code === UNKNOWN_MEMBER || body.code === UNKNOWN_USER) return false;
      // Unknown Guild (bot not in it) or anything else: can't tell.
      return null;
    }

    // 401/403 (bad token / bot lacks access) and 5xx: can't tell.
    return null;
  }
  return null;
}

async function isGuildMember(guildId, discordUserId) {
  const g = String(guildId || '');
  const u = String(discordUserId || '');
  if (!SNOWFLAKE.test(g) || !SNOWFLAKE.test(u)) return null;

  const key = `${g}:${u}`;
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value;
  if (inFlight.has(key)) return inFlight.get(key);

  const p = runLimited(() => lookup(g, u))
    .then((value) => {
      cache.set(key, {
        value,
        expiresAt: Date.now() + (value === null ? UNKNOWN_TTL_MS : KNOWN_TTL_MS),
      });
      if (cache.size > 20000) {
        const now = Date.now();
        for (const [k, v] of cache) if (v.expiresAt <= now) cache.delete(k);
      }
      return value;
    })
    .finally(() => inFlight.delete(key));

  inFlight.set(key, p);
  return p;
}

// For tests.
function _resetGuildMembershipCache() {
  cache.clear();
  inFlight.clear();
}

module.exports = { isGuildMember, _resetGuildMembershipCache };
