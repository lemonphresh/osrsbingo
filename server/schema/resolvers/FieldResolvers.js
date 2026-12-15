const { User } = require('../../db/models');
const axios = require('axios');

const discordUserCache = new Map();
const DISCORD_CACHE_TTL = 30 * 60 * 1000;

const fetchDiscordUser = async (discordId) => {
  const cached = discordUserCache.get(discordId);
  if (cached && Date.now() - cached.fetchedAt < DISCORD_CACHE_TTL) {
    return cached.data;
  }

  try {
    const res = await axios.get(`https://discord.com/api/v10/users/${discordId}`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    });
    discordUserCache.set(discordId, { data: res.data, fetchedAt: Date.now() });
    return res.data;
  } catch {
    return null;
  }
};

const DEFAULT_BONUS_SETTINGS = {
  allowDiagonals: false,
  horizontalBonus: 0,
  verticalBonus: 0,
  diagonalBonus: 0,
  blackoutBonus: 0,
};

const fieldResolvers = {
  // ============================================================
  // USER FIELD RESOLVERS
  // ============================================================
  User: {
    editorBoards: async (user, _, { loaders }) => {
      return loaders.boardsByUserId.load(user.id.toString());
    },
    // Activity timestamps are admin-only: any logged-in user can look up
    // other users, and when someone was last online isn't theirs to see.
    lastLoginAt: (user, _, context) => (context?.user?.admin ? user.lastLoginAt ?? null : null),
    lastSeenAt: (user, _, context) => (context?.user?.admin ? user.lastSeenAt ?? null : null),
  },

  // ============================================================
  // BINGO BOARD FIELD RESOLVERS
  // ============================================================
  BingoBoard: {
    tiles: async (board, _, { loaders }) => {
      return loaders.tilesByBoardId.load(board.id.toString());
    },

    editors: async (board, _, { loaders }) => {
      return loaders.editorsByBoardId.load(board.id.toString());
    },

    bonusSettings: (board) => {
      return board.bonusSettings ?? DEFAULT_BONUS_SETTINGS;
    },
  },

  // ============================================================
  // GIELINOR RUSH EVENT FIELD RESOLVERS
  // ============================================================
  GREvent: {
    teams: async (event, _, { loaders }) => {
      return loaders.teamsByEventId.load(event.eventId);
    },

    nodes: async (event, _, { loaders }) => {
      return loaders.nodesByEventId.load(event.eventId);
    },

    admins: async (event, _, { loaders }) => {
      if (!event.adminIds?.length) return [];

      // Load all admin users in parallel, batched into single query
      const admins = await Promise.all(
        event.adminIds.map((id) => loaders.userById.load(id.toString()))
      );

      // Filter out any null values (users that don't exist)
      return admins.filter(Boolean);
    },

    refs: async (event, _, { loaders }) => {
      if (!event.refIds?.length) return [];
      const refs = await Promise.all(
        event.refIds.map((id) => loaders.userById.load(id.toString()))
      );
      return refs.filter(Boolean);
    },

    creator: async (event, _, { loaders }) => {
      if (!event.creatorId) return null;
      return loaders.userById.load(event.creatorId.toString());
    },
  },

  // ============================================================
  // GIELINOR RUSH TEAM FIELD RESOLVERS
  // ============================================================
  GRTeam: {
    submissions: async (team, _, { loaders }) => {
      return loaders.submissionsByTeamId.load(team.teamId);
    },

    event: async (team, _, { loaders }) => {
      return loaders.grEventById.load(team.eventId);
    },

    members: async (team) => {
      if (!team.members?.length) return [];

      const users = await User.findAll({
        where: { discordUserId: team.members },
        attributes: ['discordUserId', 'discordUsername', 'discordAvatar', 'username', 'rsn'],
      });

      const userMap = new Map(users.map((u) => [u.discordUserId, u]));

      return Promise.all(
        team.members.map(async (id) => {
          const user = userMap.get(id);
          if (user) {
            return {
              discordUserId: id,
              discordUsername: user.discordUsername,
              discordAvatar: user.discordAvatar,
              username: user.username,
              rsn: user.rsn ?? null,
            };
          }

          // not registered — hit Discord API
          const discordUser = await fetchDiscordUser(id);
          return {
            discordUserId: id,
            discordUsername: discordUser?.username ?? null,
            discordAvatar: discordUser?.avatar ?? null,
            username: null,
          };
        })
      );
    },
  },

  // ============================================================
  // CHAMPION FORGE EVENT FIELD RESOLVERS
  // ============================================================
  CFEvent: {
    admins: async (event, _, { loaders }) => {
      if (!event.adminIds?.length) return [];
      const admins = await Promise.all(
        event.adminIds.map((id) => loaders.userById.load(id.toString()))
      );
      return admins.filter(Boolean);
    },

    refs: async (event, _, { loaders }) => {
      if (!event.refIds?.length) return [];
      const refs = await Promise.all(
        event.refIds.map((id) => loaders.userById.load(id.toString()))
      );
      return refs.filter(Boolean);
    },
  },

  // ============================================================
  // CHAMPION FORGE TEAM FIELD RESOLVERS
  // ============================================================
  CFTeam: {
    members: async (team) => {
      if (!team.members?.length) return [];

      // Normalise member entries — stored as objects { discordId, ... } or legacy plain strings
      const normalised = team.members.map((m) =>
        typeof m === 'string' ? { discordId: m, username: null, avatar: null, role: null } : m
      );

      // Enrich with site data for registered users
      const discordIds = normalised.map((m) => m.discordId).filter(Boolean);
      const siteUsers = await User.findAll({
        where: { discordUserId: discordIds },
        attributes: ['discordUserId', 'discordUsername', 'discordAvatar', 'username', 'rsn'],
      });
      const siteMap = new Map(siteUsers.map((u) => [u.discordUserId, u]));

      return Promise.all(
        normalised.map(async (m) => {
          const siteUser = siteMap.get(m.discordId);
          if (siteUser) {
            return {
              discordId: m.discordId,
              username: siteUser.discordUsername ?? siteUser.username ?? m.username ?? null,
              rsn: siteUser.rsn ?? null,
              avatar: siteUser.discordAvatar ?? m.avatar ?? null,
              role: m.role ?? null,
            };
          }

          // Fall back to what was stored (from event creation form input)
          if (m.username) {
            return { discordId: m.discordId, username: m.username, rsn: null, avatar: m.avatar ?? null, role: m.role ?? null };
          }

          // Last resort — Discord API
          const discordUser = await fetchDiscordUser(m.discordId);
          return {
            discordId: m.discordId,
            username: discordUser?.global_name ?? discordUser?.username ?? null,
            rsn: null,
            avatar: discordUser?.avatar ?? null,
            role: m.role ?? null,
          };
        })
      );
    },
  },

  // ============================================================
  // GIELINOR RUSH SUBMISSION FIELD RESOLVERS
  // ============================================================
  GRSubmission: {
    team: async (submission, _, { loaders }) => {
      return loaders.teamForSubmission.load(submission.teamId);
    },
  },
};

module.exports = fieldResolvers;
