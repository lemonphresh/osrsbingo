const dotenv = require('dotenv');
dotenv.config();

const express = require('express');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const path = require('path');
const { Pool } = require('pg');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { makeExecutableSchema } = require('@graphql-tools/schema');
const { typeDefs, resolvers } = require('./schema');
const sequelize = require('./db/db');
const models = require('./db/models');
const { ApolloServer } = require('apollo-server-express');
const bcrypt = require('bcryptjs');
const cookieParser = require('cookie-parser');
const calendarRoutes = require('./calendarRoutes');
const contentRegistryRoutes = require('./routes/contentRegistry');
const { createServer } = require('http');
const { WebSocketServer } = require('ws');
const { useServer } = require('graphql-ws/use/ws');
const { execute, subscribe } = require('graphql');
const helmet = require('helmet');
const { ApolloServerPluginDrainHttpServer } = require('apollo-server-core');
const { createLoaders } = require('./utils/dataLoaders');
const itemsService = require('./utils/itemsService');
const { startIconRepairSweep } = require('./utils/repairWikiIcon');
const monitoring = require('./utils/monitoring');
const discordRoutes = require('./routes/discord');
const kofiRoutes = require('./routes/kofi');
const { startWomSyncScheduler } = require('./utils/womSync');
const { startGroupGoalScheduler } = require('./utils/groupDashboard/groupGoalScheduler');
const { startTrackScapeScheduler } = require('./utils/trackScape/trackScapeScheduler');
const { startCFTurnTimer } = require('./utils/championForge/cfTurnTimer');
const { startBSScheduler } = require('./utils/battleship/bsScheduler');
const logger = require('./utils/logger');

if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'staging') {
  require('./scripts/check-wom-registry');
}

const userCache = new Map();
const CACHE_TTL = 5 * 60 * 1000;
const searchCache = new Map(); // { query -> { results, cachedAt } }
const SEARCH_CACHE_TTL = 5 * 60 * 1000; // 5 minutes
const DISCORD_LOOKUP_INTERVAL_MS = 175;
let discordLookupQueue = Promise.resolve();
let lastDiscordLookupAt = 0;

// Discord rate limits are shared across HTTP requests. A module-level queue
// prevents separate teams and roster chunks from creating independent bursts.
const enqueueDiscordLookup = (lookup) => {
  const queued = discordLookupQueue.then(async () => {
    const waitMs = Math.max(
      0,
      DISCORD_LOOKUP_INTERVAL_MS - (Date.now() - lastDiscordLookupAt)
    );
    if (waitMs) await new Promise((resolve) => setTimeout(resolve, waitMs));

    try {
      return await lookup();
    } finally {
      lastDiscordLookupAt = Date.now();
    }
  });
  discordLookupQueue = queued.catch(() => {});
  return queued;
};

// Evict stale entries from unbounded Maps — prevents memory leak on long-running dynos
setInterval(() => {
  const now = Date.now();
  for (const [key, val] of userCache) {
    if (now - val.timestamp >= CACHE_TTL) userCache.delete(key);
  }
  for (const [key, val] of searchCache) {
    if (now - val.cachedAt >= SEARCH_CACHE_TTL) searchCache.delete(key);
  }
}, CACHE_TTL).unref();

const SECRET = process.env.JWTSECRETKEY;
const app = express();
const httpServer = createServer(app);

app.set('trust proxy', 1);

// Keep one canonical production origin. This runs before static files, APIs,
// and GraphQL so every apex-domain request preserves its path and query string.
app.use((req, res, next) => {
  if (req.hostname.toLowerCase() === 'osrsbingohub.com') {
    return res.redirect(301, `https://www.osrsbingohub.com${req.originalUrl}`);
  }
  return next();
});

/*  START setup  */
const schema = makeExecutableSchema({ typeDefs, resolvers });

const cors = require('cors');
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true, // allows cookies
  })
);
app.use(compression());
app.use(express.json());
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: [
          "'self'",
          'data:',
          'blob:',
          'https:',
        ],
        workerSrc: ["'self'", 'blob:'],
        connectSrc: ["'self'", 'wss:', 'ws:', 'https://oldschool.runescape.wiki', 'https://api.wiseoldman.net'],
        objectSrc: ["'none'"],
        frameSrc: ['https://www.youtube.com', 'https://www.youtube-nocookie.com'],
        frameAncestors: ["'self'", 'https://www.osrsbingohub.com', 'https://osrsbingohub.com'],
        upgradeInsecureRequests: [],
      },
    },
  })
);

// Serve static files from the React app (client build directory)
if (process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'staging') {
  app.use(
    express.static(path.join(__dirname, 'public'), {
      maxAge: '1y',
      etag: true,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.webp') || filePath.endsWith('.png') || filePath.endsWith('.jpg')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    })
  );
} else {
  app.use(express.static(path.join(__dirname, 'public')));
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    require: true,
    rejectUnauthorized: false,
  },
  max: 3,
  min: 0,
  idleTimeoutMillis: 10000,
});

// ── Rate limiters ─────────────────────────────────────────────────────────────
const graphqlLimiter = rateLimit({
  windowMs: 60 * 1000,       // 1 minute
  max: 120,                  // 120 requests/min per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please slow down.' },
});

const discordLimiter = rateLimit({
  windowMs: 60 * 1000,       // 1 minute
  max: 30,                   // 30 Discord lookups/min per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please slow down.' },
});

// Browser error reports. Generous enough for a crash loop on one page to get
// through once, tight enough that nobody can flood the issues table.
const clientErrorLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many reports' },
});

const itemsLimiter = rateLimit({
  windowMs: 60 * 1000,       // 1 minute
  max: 60,                   // 60 searches/min per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please slow down.' },
});

// Example root endpoint
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use(cookieParser());
app.use('/api/calendar', calendarRoutes);
app.use('/api/discord', discordRoutes);
app.use('/api/kofi', kofiRoutes);
app.use('/api/content-registry', contentRegistryRoutes);

app.get('/discuser/:userId', discordLimiter, async (req, res) => {
  const { userId } = req.params;

  // Validate Discord ID format (17-19 digits)
  if (!userId || !/^\d{17,19}$/.test(userId)) {
    return res.status(400).json({ error: 'Invalid Discord user ID format' });
  }

  // Check cache first
  const cached = userCache.get(userId);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return res.json(cached.data);
  }

  try {
    const response = await fetch(`https://discord.com/api/v10/users/${userId}`, {
      headers: {
        Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`,
      },
    });

    if (!response.ok) {
      if (response.status === 404) {
        return res.status(404).json({ error: 'User not found' });
      }
      throw new Error(`Discord API error: ${response.status}`);
    }

    const userData = await response.json();

    // Only return safe fields
    const safeData = {
      id: userData.id,
      username: userData.username,
      globalName: userData.global_name, // Display name
      avatar: userData.avatar,
      avatarUrl: userData.avatar
        ? `https://cdn.discordapp.com/avatars/${userData.id}/${userData.avatar}.png`
        : `https://cdn.discordapp.com/embed/avatars/${
            parseInt(userData.discriminator || '0') % 5
          }.png`,
    };

    // Cache the result
    userCache.set(userId, { data: safeData, timestamp: Date.now() });

    res.json(safeData);
  } catch (error) {
    logger.error({ err: error }, 'Discord API error');
    res.status(500).json({ error: 'Failed to fetch user info' });
  }
});

app.get('/discguild/:guildId', discordLimiter, async (req, res) => {
  const { guildId } = req.params;
  if (!guildId || !/^\d{17,19}$/.test(guildId)) {
    return res.status(400).json({ error: 'Invalid guild ID format' });
  }
  try {
    const response = await fetch(`https://discord.com/api/v10/guilds/${guildId}`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    });
    if (!response.ok) return res.status(response.status).json({ error: 'Guild not found' });
    const data = await response.json();
    res.json({ id: data.id, name: data.name });
  } catch (error) {
    logger.error({ err: error }, 'Discord guild lookup error');
    res.status(500).json({ error: 'Failed to fetch guild info' });
  }
});

app.get('/discchannel/:channelId', discordLimiter, async (req, res) => {
  const { channelId } = req.params;
  if (!channelId || !/^\d{17,19}$/.test(channelId)) {
    return res.status(400).json({ error: 'Invalid channel ID format' });
  }
  try {
    const response = await fetch(`https://discord.com/api/v10/channels/${channelId}`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    });
    if (!response.ok) return res.status(response.status).json({ error: 'Channel not found' });
    const data = await response.json();
    res.json({ id: data.id, name: data.name });
  } catch (error) {
    logger.error({ err: error }, 'Discord channel lookup error');
    res.status(500).json({ error: 'Failed to fetch channel info' });
  }
});

/**
 * POST /users/batch
 * Resolves multiple Discord users from the local database first, then the
 * event guild, and finally Discord's global user endpoint.
 */
app.post('/users/batch', discordLimiter, async (req, res) => {
  const { userIds, guildId } = req.body;

  if (!Array.isArray(userIds) || userIds.length === 0) {
    return res.status(400).json({ error: 'userIds must be a non-empty array' });
  }

  if (userIds.length > 20) {
    return res.status(400).json({ error: 'Maximum 20 users per request' });
  }

  if (guildId && !/^\d{17,19}$/.test(String(guildId))) {
    return res.status(400).json({ error: 'Invalid Discord guild ID format' });
  }

  const results = {};
  const uniqueUserIds = [...new Set(userIds.map(String))];
  const batchSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // Most event members already have a linked site account. Resolve all of
  // those with one database query so they consume no Discord API requests.
  try {
    const linkedUsers = await models.User.findAll({
      where: { discordUserId: uniqueUserIds },
      attributes: ['discordUserId', 'discordUsername', 'discordAvatar', 'username'],
    });
    linkedUsers.forEach((user) => {
      const userId = String(user.discordUserId);
      const safeData = {
        id: userId,
        username: user.discordUsername || user.username || 'Discord user',
        globalName: user.discordUsername || user.username || null,
        avatar: user.discordAvatar || null,
        avatarUrl: user.discordAvatar
          ? `https://cdn.discordapp.com/avatars/${userId}/${user.discordAvatar}.png`
          : null,
        linkedAccount: true,
      };
      results[userId] = safeData;
      userCache.set(userId, { data: safeData, timestamp: Date.now() });
    });
  } catch (error) {
    // Discord remains a best-effort fallback if the local lookup fails.
    logger.warn({ err: error }, 'Local Discord user batch lookup failed');
  }

  const requestDiscord = async (url, retries = 2) => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(8000),
          headers: {
            Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`,
          },
        });

        if (response.status === 429 && attempt < retries) {
          const body = await response.json().catch(() => ({}));
          const retryMs = Math.min(10000, Math.max(250, Number(body.retry_after ?? 1) * 1000));
          await batchSleep(retryMs);
          continue;
        }
        if (response.status === 429) return { error: 'Discord rate limited', status: 429 };

        if (response.status >= 500 && attempt < retries) {
          await batchSleep(500 * 2 ** attempt);
          continue;
        }
        if (response.status >= 500) {
          return { error: 'Discord temporarily unavailable', status: response.status };
        }

        if (!response.ok) return { error: 'User not found', status: response.status };

        return { data: await response.json(), status: response.status };
      } catch (error) {
        if (attempt < retries) {
          await batchSleep(500 * 2 ** attempt);
          continue;
        }
        return { error: 'Failed to fetch' };
      }
    }

    return { error: 'Failed to fetch' };
  };

  const toSafeUser = (userData, displayName = null) => ({
    id: userData.id,
    username: userData.username,
    globalName: displayName || userData.global_name,
    avatar: userData.avatar,
    avatarUrl: userData.avatar
      ? `https://cdn.discordapp.com/avatars/${userData.id}/${userData.avatar}.png`
      : null,
  });

  const fetchBatchUser = async (userId) => {
    if (!/^\d{17,19}$/.test(userId)) return { error: 'Invalid ID format' };

    const cached = userCache.get(userId);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) return cached.data;

    if (guildId) {
      const guildResult = await enqueueDiscordLookup(() =>
        requestDiscord(`https://discord.com/api/v10/guilds/${guildId}/members/${userId}`)
      );
      if (guildResult.data?.user) {
        const safeData = toSafeUser(guildResult.data.user, guildResult.data.nick);
        userCache.set(userId, { data: safeData, timestamp: Date.now() });
        return safeData;
      }
    }

    const globalResult = await enqueueDiscordLookup(() =>
      requestDiscord(`https://discord.com/api/v10/users/${userId}`)
    );
    if (!globalResult.data) return { error: globalResult.error || 'User not found' };

    const safeData = toSafeUser(globalResult.data);
    userCache.set(userId, { data: safeData, timestamp: Date.now() });
    return safeData;
  };

  // Workers can prepare lookups concurrently, but the shared queue above is
  // the single authority for actual Discord request pacing across all teams.
  const unresolvedUserIds = uniqueUserIds.filter((userId) => !results[userId]);
  let cursor = 0;
  const worker = async () => {
    while (cursor < unresolvedUserIds.length) {
      const userId = unresolvedUserIds[cursor++];
      results[userId] = await fetchBatchUser(userId);
    }
  };
  const workerCount = Math.min(4, unresolvedUserIds.length);
  await Promise.all(Array.from({ length: workerCount }, worker));

  res.json(results);
});

// Receives browser errors from client/src/utils/errorReporter.js. Always
// answers 204 so a failing report never causes another client error.
app.post('/api/monitor/client-error', clientErrorLimiter, (req, res) => {
  try {
    const b = req.body || {};
    let userId = null;
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (token) {
      try {
        userId = jwt.verify(token, SECRET).userId ?? null;
      } catch {
        // expired/invalid token: report anonymously
      }
    }
    if (typeof b.message === 'string' && b.message) {
      monitoring.record({
        source: 'client',
        name: typeof b.name === 'string' ? b.name : 'Error',
        message: b.message,
        stack: typeof b.stack === 'string' ? b.stack : null,
        operation: typeof b.kind === 'string' ? b.kind : null,
        url: typeof b.url === 'string' ? b.url : null,
        userAgent: req.headers['user-agent'],
        userId,
      });
    }
  } catch (err) {
    logger.warn({ err: err.message }, 'client error report failed');
  }
  res.status(204).end();
});

// Anonymous product events (support funnel). Admin clicks are ignored so
// testing doesn't skew the numbers. Always 204.
const eventLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many events' },
});

app.post('/api/monitor/event', eventLimiter, (req, res) => {
  try {
    const { event, source, via } = req.body || {};
    let isAdmin = false;
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (token) {
      try {
        isAdmin = jwt.verify(token, SECRET).admin === true;
      } catch {
        // invalid/expired token: count it as anonymous
      }
    }
    if (!isAdmin) monitoring.recordEvent(event, source, via);
  } catch (err) {
    logger.warn({ err: err.message }, 'event report failed');
  }
  res.status(204).end();
});

app.get('/api/items', itemsLimiter, async (req, res) => {
  const query = req.query.alpha?.trim();

  if (!query || query.length < 3) {
    return res.json([]);
  }

  const { alpha } = req.query;
  if (!alpha || alpha.trim().length < 2) return res.json([]);

  const key = alpha.trim().toLowerCase();
  const cached = searchCache.get(key);
  if (cached && Date.now() - cached.cachedAt < SEARCH_CACHE_TTL) {
    logger.info({ query: key }, 'items cache hit');
    return res.json(cached.results);
  }

  logger.info({ query: key }, 'items cache miss');
  const start = Date.now();
  const results = await itemsService.searchItems(alpha);
  const duration = Date.now() - start;

  if (duration > 500) {
    logger.warn({ query: key, duration, results: results.length }, 'items slow search');
  } else {
    logger.info({ query: key, duration, results: results.length }, 'items search completed');
  }

  if (results.length > 0) {
    searchCache.set(key, { results, cachedAt: Date.now() });
  }
  res.json(results);
});

app.get('/api/cache-stats', (req, res) => {
  const stats = itemsService.getCacheStats();
  res.json({
    ...stats,
    memoryUsage: {
      discordUserCacheSize: userCache.size,
      heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + ' MB',
      heapTotal: Math.round(process.memoryUsage().heapTotal / 1024 / 1024) + ' MB',
      rss: Math.round(process.memoryUsage().rss / 1024 / 1024) + ' MB',
    },
  });
});

const wsServer = new WebSocketServer({
  server: httpServer,
  path: '/graphql',
});

const serverCleanup = useServer(
  {
    schema,
    execute,
    subscribe,
    keepAlive: 10_000,
    context: async (ctx, msg, args) => {
      // Get auth from connection params
      const token = ctx.connectionParams?.authorization?.replace('Bearer ', '');
      let user = null;

      if (token) {
        try {
          const decoded = jwt.verify(token, SECRET);
          let freshDiscordUserId = decoded.discordUserId ?? null;
          let freshAdmin = decoded.admin === true;
          try {
            const dbUser = await models.User.findByPk(decoded.userId, {
              attributes: ['discordUserId', 'admin'],
            });
            if (dbUser) {
              freshDiscordUserId = dbUser.discordUserId ?? null;
              freshAdmin = dbUser.admin === true;
            }
          } catch (err) {
            logger.warn({ err: err.message }, 'failed to refresh user fields from DB (ws)');
          }
          user = { id: decoded.userId, admin: freshAdmin, discordUserId: freshDiscordUserId };
          logger.info(
            { userId: user.id, operation: msg.payload?.operationName ?? null },
            'WebSocket operation authenticated'
          );
        } catch (err) {
          logger.warn('Invalid WebSocket token');
        }
      }

      return { user, jwtSecret: SECRET };
    },
    onError: (ctx, msg, errors) => {
      console.error('[ws] subscription execution error:', JSON.stringify(errors));
    },
  },
  wsServer
);

// GraphQL Server setup
const server = new ApolloServer({
  typeDefs,
  resolvers,
  context: async ({ req, res }) => {
    const token = req.headers.authorization?.replace('Bearer ', '') || '';
    let user = null;
    const discordUserId = req.headers['x-discord-user-id'];

    if (!SECRET) {
      throw new Error('❌ JWT secret key is missing!');
    }
    if (token) {
      try {
        const decoded = jwt.verify(token, SECRET);
        // JWT holds a snapshot of user fields at login. Refresh from DB so
        // discordUserId (updated by OAuth link) and admin (revoked by settings)
        // are always current — otherwise privilege changes don't take effect
        // until a new token is issued.
        let freshDiscordUserId = decoded.discordUserId ?? null;
        let freshAdmin = decoded.admin === true;
        try {
          const dbUser = await models.User.findByPk(decoded.userId, {
            attributes: ['discordUserId', 'admin'],
          });
          if (dbUser) {
            freshDiscordUserId = dbUser.discordUserId ?? null;
            freshAdmin = dbUser.admin === true;
          }
        } catch (err) {
          logger.warn({ err: err.message }, 'failed to refresh user fields from DB');
        }
        user = { id: decoded.userId, admin: freshAdmin, discordUserId: freshDiscordUserId };
        monitoring.recordActivity(user.id);
      } catch (err) {
        logger.warn('Invalid or expired token');
      }
    }
    return { req, res, user, jwtSecret: SECRET, discordUserId, loaders: createLoaders(models) };
  },
  formatError: (err) => {
    logger.error({ message: err.message, path: err.path, code: err.extensions?.code }, 'GraphQL error');
    return err;
  },
  plugins: [
    ApolloServerPluginDrainHttpServer({ httpServer }),
    {
      async serverWillStart() {
        return {
          async drainServer() {
            await serverCleanup.dispose();
          },
        };
      },
    },
    require('apollo-server-core').ApolloServerPluginLandingPageLocalDefault(),
    monitoring.monitoringPlugin,
    {
      requestDidStart() {
        const start = Date.now();
        return {
          willSendResponse({ operationName }) {
            const duration = Date.now() - start;
            if (duration > 500) {
              logger.warn({ operation: operationName || 'anonymous', duration }, 'slow GraphQL query');
            }
          },
          didEncounterErrors({ errors }) {
            errors.forEach((err) => {
              logger.error({ err }, 'GraphQL error');
            });
          },
        };
      },
    },
  ],
});

if (process.env.NODE_ENV !== 'production') {
  sequelize.sync({ alter: true });
} else {
  sequelize.authenticate(); // just verify connection
}

app.get('/api', (req, res) => {
  res.json({ message: 'Welcome to the app!' });
});

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});
/*  END setup  */

/*  START auth  */
router.post('/auth/signup', async (req, res) => {
  const { username, password, rsn } = req.body;
  try {
    const user = await pool.query('SELECT * FROM users WHERE username = $1', [username]);

    if (user.rows.length) {
      return res.status(400).json({ msg: 'Username already taken' });
    }

    const isMatch = await bcrypt.compare(password, user.rows[0].password);
    if (!isMatch) {
      logger.warn({ username }, 'Failed signup attempt - wrong password');
      return res.status(400).json({ msg: 'Invalid credentials' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const result = await pool.query(
      'INSERT INTO users (username, password, rsn) VALUES ($1, $2, $3) RETURNING id, username, rsn',
      [username, hashedPassword, rsn]
    );

    logger.info({ username }, 'signup success');

    res.status(201).json(result.rows[0]);
  } catch (err) {
    logger.error({ err }, 'signup error');
    res.status(500).send('Server error');
  }
});

router.post('/auth/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await pool.query('SELECT * FROM users WHERE username = $1', [username]);

    if (!user.rows.length) {
      return res.status(400).json({ msg: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.rows[0].password);
    if (!isMatch) {
      logger.warn({ username }, 'login failed - wrong password');
      return res.status(400).json({ msg: 'Invalid credentials' });
    }

    const payload = {
      userId: user.rows[0].id,
      admin: user.rows[0].admin ?? false,
      username: user.rows[0].username,
      discordUserId: user.rows[0].discordUserId ?? null,
    };
    const token = jwt.sign(payload, SECRET, { expiresIn: '14d' });

    res.cookie('token', token, {
      httpOnly: true,
      maxAge: 14 * 24 * 60 * 60 * 1000,
    });
    logger.info({ username }, 'login success');

    res.json({ msg: 'Login successful', token });
  } catch (err) {
    logger.error({ err }, 'login error');
    res.status(500).send('Server error');
  }
});

if (process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'staging') {
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });
}
app.use((err, req, res, next) => {
  logger.error({ err }, 'Unhandled error');
  monitoring.record({
    source: 'server',
    name: err?.name || 'Error',
    message: err?.message || String(err),
    stack: err?.stack,
    operation: `${req.method} ${req.path}`,
    userAgent: req.headers['user-agent'],
  });
  res.status(500).json({ error: 'Internal server error' });
});

/*  END auth  */
const PORT = process.env.PORT || 5000;
// Starting the Apollo server and Express server
server.start().then(async () => {
  app.use('/graphql', graphqlLimiter);
  server.applyMiddleware({ app, path: '/graphql', cors: false });

  await itemsService.warmCache();
  // Background: repairs dead wiki tile icons site-wide. Not awaited.
  startIconRepairSweep();
  monitoring.startMonitoring();
  startWomSyncScheduler();
  startGroupGoalScheduler();
  startTrackScapeScheduler();
  // Rainbow Bingo is retired: its per-minute event scheduler is no longer started.
  // Spoopy is retired: its per-minute event scheduler is no longer started.
  startCFTurnTimer();
  startBSScheduler();

  httpServer.listen(PORT, () => {
    logger.info({ port: PORT }, 'Server running');
    logger.info({ url: `http://localhost:${PORT}/graphql` }, 'GraphQL UI');
    logger.info({ url: `ws://localhost:${PORT}/graphql` }, 'WebSocket subscriptions');
  });
});
