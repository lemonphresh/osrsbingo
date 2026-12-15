'use strict';

// Re-resolves a dead OSRS wiki icon URL to its current location.
//
// Tile icons are hotlinked wiki images (e.g. /images/Dragon_scimitar.png?3b0e3).
// When the wiki renames or replaces a file, the old URL 404s and the tile
// shows a broken image. This tries, in order:
//   1. The wiki API for the same File: page, following redirects (a renamed
//      file leaves a redirect behind, so this catches most breakages).
//   2. Re-scraping the item page derived from the file name.
//   3. Re-scraping the item page named after the tile itself.
//
// Only wiki URLs are handled; anything else (custom URLs, data URIs) is left
// alone since there is nowhere to re-fetch it from. Results are cached per old
// URL so a board full of the same broken icon hits the wiki once.

const axios = require('axios');
const logger = require('./logger');
const { fetchInventoryIcon } = require('./itemsService');

const WIKI_HOST = 'oldschool.runescape.wiki';
const WIKI_API = `https://${WIKI_HOST}/api.php`;
const HEADERS = { 'User-Agent': 'OSRSBingoHub/1.0 (https://osrsbingohub.com)' };
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE = 2000;

// oldUrl -> { newUrl: string|null, at: number }
const repairCache = new Map();

function isWikiImageUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname === WIKI_HOST && u.pathname.startsWith('/images/');
  } catch {
    return false;
  }
}

// "/images/Dragon_scimitar.png" -> "Dragon_scimitar.png"
// "/images/thumb/Foo.png/120px-Foo.png" -> "Foo.png"
function fileNameFromUrl(url) {
  const parts = new URL(url).pathname.split('/').filter(Boolean); // ['images', ...]
  const thumbIdx = parts.indexOf('thumb');
  const raw = thumbIdx !== -1 ? parts[thumbIdx + 1] : parts[parts.length - 1];
  return raw ? decodeURIComponent(raw) : null;
}

// "Dragon_scimitar_detail.png" -> "Dragon scimitar"
function pageNameFromFile(fileName) {
  return fileName
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/_detail$/i, '')
    .replace(/_/g, ' ')
    .trim();
}

async function isDead(url) {
  try {
    const res = await axios.head(url, { timeout: 8000, headers: HEADERS, validateStatus: () => true });
    return res.status === 404 || res.status === 410;
  } catch {
    // Network trouble on our end is not proof the image is gone.
    return false;
  }
}

async function lookupFileRedirect(fileName) {
  try {
    const res = await axios.get(WIKI_API, {
      params: {
        action: 'query',
        titles: `File:${fileName}`,
        prop: 'imageinfo',
        iiprop: 'url',
        redirects: 1,
        format: 'json',
      },
      timeout: 8000,
      headers: HEADERS,
    });
    const pages = Object.values(res.data?.query?.pages || {});
    return pages[0]?.imageinfo?.[0]?.url || null;
  } catch (err) {
    logger.warn({ err: err.message, fileName }, '[repairWikiIcon] file lookup failed');
    return null;
  }
}

function remember(oldUrl, newUrl) {
  if (repairCache.size >= MAX_CACHE) {
    repairCache.delete(repairCache.keys().next().value);
  }
  repairCache.set(oldUrl, { newUrl, at: Date.now() });
  return newUrl;
}

/**
 * Returns a working replacement URL for a dead wiki icon, or null when the
 * icon isn't a wiki URL, isn't actually dead, or no replacement was found.
 *
 * `knownMissing`: the caller already confirmed via the wiki API that the file
 * is gone with no redirect (the sweep does this in bulk), so skip the HEAD
 * check and the redirect lookup and go straight to page scraping.
 */
async function findReplacementIcon(oldUrl, tileName, { knownMissing = false } = {}) {
  if (!oldUrl || !isWikiImageUrl(oldUrl)) return null;

  const cached = repairCache.get(oldUrl);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.newUrl;

  if (!knownMissing && !(await isDead(oldUrl))) return remember(oldUrl, null);

  const fileName = fileNameFromUrl(oldUrl);
  const candidates = [];
  if (fileName) {
    if (!knownMissing) candidates.push(() => lookupFileRedirect(fileName));
    candidates.push(() => fetchInventoryIcon(pageNameFromFile(fileName)));
  }
  // Default names ("Tile 7") aren't items, skip them.
  if (tileName && !/^Tile \d+$/.test(tileName)) {
    candidates.push(() => fetchInventoryIcon(tileName));
  }

  for (const attempt of candidates) {
    const url = await attempt();
    if (url && url !== oldUrl) {
      logger.info({ oldUrl, newUrl: url }, '[repairWikiIcon] repaired');
      return remember(oldUrl, url);
    }
  }

  logger.info({ oldUrl, tileName }, '[repairWikiIcon] no replacement found');
  return remember(oldUrl, null);
}

// ── Background sweep ─────────────────────────────────────────────────────
//
// Proactively repairs dead wiki icons across every board instead of waiting
// for a viewer's browser to hit one. Checks distinct icon URLs against the
// wiki API in batches of 50 File: titles (one request per batch). The API
// reports missing files and follows redirects for renamed ones, so most
// repairs come straight out of the batch. Only truly missing files fall back
// to page scraping, capped per run to stay polite.

const BATCH_SIZE = 50; // wiki API max titles per query
const BATCH_DELAY_MS = 1000;
// Page scrapes download full HTML, so keep these few and spaced out.
const MAX_SCRAPE_FALLBACKS = 25;
const SCRAPE_DELAY_MS = 3000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Resolves each requested "File:X" title to { url } (exists, possibly via a
// redirect) or { missing: true }. Returns a Map keyed by requested title.
async function checkFileBatch(titles) {
  const res = await axios.get(WIKI_API, {
    params: {
      action: 'query',
      titles: titles.join('|'),
      prop: 'imageinfo',
      iiprop: 'url',
      redirects: 1,
      format: 'json',
      formatversion: 2,
      // MediaWiki etiquette for background jobs: refuse to run when the
      // wiki's database replicas are lagging more than 5s.
      maxlag: 5,
    },
    timeout: 15000,
    headers: HEADERS,
  });
  if (res.data?.error) {
    throw new Error(`wiki API error: ${res.data.error.code}`);
  }
  const q = res.data?.query || {};
  const follow = (map, t) => (map.get(t) ?? t);
  const normalized = new Map((q.normalized || []).map((n) => [n.from, n.to]));
  const redirects = new Map((q.redirects || []).map((r) => [r.from, r.to]));
  const pages = new Map((q.pages || []).map((p) => [p.title, p]));

  const out = new Map();
  for (const title of titles) {
    const finalTitle = follow(redirects, follow(normalized, title));
    const page = pages.get(finalTitle);
    if (!page) continue; // unknown shape, leave it alone
    const url = page.imageinfo?.[0]?.url;
    if (url) out.set(title, { url });
    else if (page.missing) out.set(title, { missing: true });
  }
  return out;
}

async function sweepBrokenWikiIcons() {
  // Lazy require so this module stays loadable without a DB (tests, scripts).
  const { Op } = require('sequelize');
  const { BingoTile } = require('../db/models');

  const started = Date.now();
  const rows = await BingoTile.findAll({
    attributes: ['icon', 'name'],
    where: { icon: { [Op.like]: `https://${WIKI_HOST}/images/%` } },
    raw: true,
  });

  // One entry per distinct URL, keeping a non-default tile name for fallback.
  const byUrl = new Map();
  for (const { icon, name } of rows) {
    const prev = byUrl.get(icon);
    if (!prev || /^Tile \d+$/.test(prev)) byUrl.set(icon, name);
  }

  // Group URLs by file (several ?hash variants can share one file).
  const urlsByTitle = new Map();
  for (const url of byUrl.keys()) {
    const file = fileNameFromUrl(url);
    if (!file) continue;
    const title = `File:${file}`;
    if (!urlsByTitle.has(title)) urlsByTitle.set(title, []);
    urlsByTitle.get(title).push(url);
  }

  const titles = [...urlsByTitle.keys()];
  let repaired = 0;
  const missing = [];

  for (let i = 0; i < titles.length; i += BATCH_SIZE) {
    const batch = titles.slice(i, i + BATCH_SIZE);
    let results;
    try {
      results = await checkFileBatch(batch);
    } catch (err) {
      // Lagged, rate limited, or down: back off entirely and try next run.
      logger.warn({ err: err.message }, '[iconSweep] wiki unavailable, stopping this run');
      return { aborted: true };
    }

    for (const title of batch) {
      const r = results.get(title);
      if (!r) continue;
      for (const oldUrl of urlsByTitle.get(title)) {
        if (r.missing) {
          missing.push(oldUrl);
          continue;
        }
        // Same file name means the URL still works (only the ?hash differs,
        // or it's a thumb of the same file). A different name means the file
        // was renamed and the old URL is dead: swap it.
        if (fileNameFromUrl(r.url) === fileNameFromUrl(oldUrl)) continue;
        const [count] = await BingoTile.update({ icon: r.url }, { where: { icon: oldUrl } });
        remember(oldUrl, r.url);
        repaired += count;
      }
    }
    await sleep(BATCH_DELAY_MS);
  }

  let scraped = 0;
  for (const oldUrl of missing.slice(0, MAX_SCRAPE_FALLBACKS)) {
    const newUrl = await findReplacementIcon(oldUrl, byUrl.get(oldUrl), { knownMissing: true });
    if (newUrl) {
      const [count] = await BingoTile.update({ icon: newUrl }, { where: { icon: oldUrl } });
      repaired += count;
      scraped++;
    }
    await sleep(SCRAPE_DELAY_MS);
  }

  logger.info(
    {
      distinctUrls: byUrl.size,
      files: titles.length,
      missingFiles: missing.length,
      scrapeRepairs: scraped,
      tilesRepaired: repaired,
      durationMs: Date.now() - started,
    },
    '[iconSweep] done'
  );
  return { aborted: false };
}

// ── Weekly scheduling ────────────────────────────────────────────────────
//
// The last run time lives in SiteStats (row 1) so restarts and deploys don't
// re-trigger a sweep. Each check atomically "claims" the week by setting
// lastIconSweepAt only if it's null or older than 7 days; whoever wins the
// update runs the sweep, so multiple dynos can't double up.

const SWEEP_EVERY_MS = 7 * 24 * 60 * 60 * 1000;
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
const STARTUP_DELAY_MS = 2 * 60 * 1000;
// If the wiki was unavailable, retry at the next check instead of next week.
const RETRY_AFTER_ABORT_MS = CHECK_EVERY_MS;

async function claimWeeklySweep() {
  const { Op } = require('sequelize');
  const { SiteStats } = require('../db/models');
  const now = Date.now();
  const [count] = await SiteStats.update(
    { lastIconSweepAt: new Date(now) },
    {
      where: {
        id: 1,
        [Op.or]: [
          { lastIconSweepAt: null },
          { lastIconSweepAt: { [Op.lt]: new Date(now - SWEEP_EVERY_MS) } },
        ],
      },
    }
  );
  return count === 1;
}

async function releaseClaimForRetry() {
  const { SiteStats } = require('../db/models');
  // Backdate so the next check (in ~6h) sees it as due again.
  const backdated = new Date(Date.now() - SWEEP_EVERY_MS + RETRY_AFTER_ABORT_MS);
  await SiteStats.update({ lastIconSweepAt: backdated }, { where: { id: 1 } });
}

async function runWeeklySweepIfDue() {
  try {
    if (!(await claimWeeklySweep())) return;
    logger.info('[iconSweep] weekly sweep starting');
    const result = await sweepBrokenWikiIcons();
    if (result?.aborted) await releaseClaimForRetry();
  } catch (err) {
    logger.error({ err: err.message }, '[iconSweep] failed');
  }
}

// Fire-and-forget: never blocks boot. Checks a couple minutes after start and
// every 6 hours after; only actually sweeps when a week has passed.
// Set ICON_SWEEP_DISABLED=true to turn it off.
function startIconRepairSweep() {
  if (process.env.ICON_SWEEP_DISABLED === 'true') {
    logger.info('[iconSweep] disabled via ICON_SWEEP_DISABLED');
    return;
  }
  setTimeout(runWeeklySweepIfDue, STARTUP_DELAY_MS).unref();
  setInterval(runWeeklySweepIfDue, CHECK_EVERY_MS).unref();
}

module.exports = {
  findReplacementIcon,
  isWikiImageUrl,
  fileNameFromUrl,
  pageNameFromFile,
  checkFileBatch,
  sweepBrokenWikiIcons,
  startIconRepairSweep,
};
