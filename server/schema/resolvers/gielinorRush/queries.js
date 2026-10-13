const { Op, Sequelize } = require('sequelize');
const { GREvent, GRTeam, GRNode, GRSubmission, GRActivity, User } = require('../../../db/models');
const { verifyGuild, checkEventChannels } = require('../../../../bot/utils/verify');
const logger = require('../../../utils/logger');

module.exports = {
  getGREvent: async (_, { eventId }) => {
    logger.info(`[getGREvent] eventId=${eventId}`);
    return GREvent.findByPk(eventId);
  },

  getGRTeam: async (_, { eventId, teamId }) => {
    logger.info(`[getGRTeam] eventId=${eventId} teamId=${teamId}`);
    return GRTeam.findOne({ where: { teamId, eventId } });
  },

  getAllGREvents: async (_, { userId }) => {
    logger.info(`[getAllGREvents] userId=${userId || 'all'}`);
    const where = userId ? { creatorId: userId } : {};
    return GREvent.findAll({ where, order: [['createdAt', 'DESC']] });
  },

  getMyGREvents: async (_, __, context) => {
    if (!context.user) throw new Error('Not authenticated');
    logger.info(`[getMyGREvents] userId=${context.user.id}`);
    return GREvent.findAll({
      where: { creatorId: context.user.id },
      order: [['createdAt', 'DESC']],
    });
  },

  getAssociatedGREvents: async (_, __, context) => {
    if (!context.user) throw new Error('Not authenticated');
    const userId = context.user.id;
    // JWT only carries id+admin — look up discordUserId from DB
    const dbUser = await User.findByPk(userId, { attributes: ['discordUserId'] });
    const discordUserId = dbUser?.discordUserId ?? null;
    logger.info(`[getAssociatedGREvents] userId=${userId} discordUserId=${discordUserId}`);

    // Events where user is creator, admin, or ref (any status — caller filters)
    const staffEvents = await GREvent.findAll({
      where: {
        status: { [Op.in]: ['PUBLIC', 'COMPLETED'] },
        [Op.or]: [
          { creatorId: userId },
          { adminIds: { [Op.contains]: [userId] } },
          { refIds: { [Op.contains]: [userId] } },
        ],
      },
      order: [['createdAt', 'DESC']],
    });

    // Events where user is a team member by discordUserId
    let memberEvents = [];
    if (discordUserId) {
      const staffEventIds = new Set(staffEvents.map((e) => e.eventId));
      const teams = await GRTeam.findAll({
        where: { members: { [Op.contains]: [discordUserId] } },
        attributes: ['eventId'],
      });
      const memberEventIds = [...new Set(teams.map((t) => t.eventId))].filter(
        (id) => !staffEventIds.has(id)
      );
      if (memberEventIds.length > 0) {
        memberEvents = await GREvent.findAll({
          where: {
            eventId: { [Op.in]: memberEventIds },
            status: { [Op.in]: ['PUBLIC', 'COMPLETED'] },
          },
          order: [['createdAt', 'DESC']],
        });
      }
    }

    return [...staffEvents, ...memberEvents];
  },

  getPendingSubmissions: async (_, { eventId }) => {
    logger.info(`[getPendingSubmissions] eventId=${eventId}`);
    return GRSubmission.findAll({
      where: { status: 'PENDING_REVIEW' },
      include: [{ model: GRTeam, as: 'team', where: { eventId } }],
      order: [['submittedAt', 'ASC']],
    });
  },

  getGREventLeaderboard: async (_, { eventId }) => {
    logger.info(`[getGREventLeaderboard] eventId=${eventId}`);
    return GRTeam.findAll({ where: { eventId }, order: [['currentPot', 'DESC']] });
  },

  getAllSubmissions: async (_, { eventId }) => {
    const [submissions, nodes] = await Promise.all([
      GRSubmission.findAll({
        where: {
          [Op.or]: [
            { status: 'PENDING_REVIEW' },
            {
              status: 'APPROVED',
              [Op.and]: Sequelize.literal(
                `"GRSubmission"."nodeId" != ALL("team"."completedNodes")`
              ),
            },
          ],
        },
        include: [{ model: GRTeam, as: 'team', where: { eventId } }],
        order: [
          ['status', 'ASC'],
          ['submittedAt', 'DESC'],
        ],
      }),
      GRNode.findAll({
        where: { eventId },
        attributes: ['nodeId', 'locationGroupId'],
        raw: true,
      }),
    ]);

    // nodeId -> locationGroupId for sibling-node filtering
    const nodeToGroup = new Map(
      nodes.filter((n) => n.locationGroupId).map((n) => [n.nodeId, n.locationGroupId])
    );

    return submissions.filter((sub) => {
      const team = sub.team;
      if (!team) return false;
      // Completed nodes are lazy-loaded per accordion item — exclude them here
      if (team.completedNodes?.includes(sub.nodeId)) return false;
      // If a sibling at the same location is already completed, drop this sub too
      const groupId = nodeToGroup.get(sub.nodeId);
      if (groupId) {
        const siblingCompleted = team.completedNodes?.some(
          (nId) => nId !== sub.nodeId && nodeToGroup.get(nId) === groupId
        );
        if (siblingCompleted) return false;
      }
      return true;
    });
  },

  // Lightweight summary (counts only) for completed nodes — used to populate
  // the completed-node accordion headers without fetching full submission rows
  getNodeSubmissionSummaries: async (_, { eventId }) => {
    const teams = await GRTeam.findAll({
      where: { eventId },
      attributes: ['teamId', 'teamName', 'completedNodes'],
      raw: true,
    });

    if (!teams.length) return [];

    const teamIds = teams.map((t) => t.teamId);
    const teamMap = new Map(teams.map((t) => [t.teamId, t]));

    // Fetch just the 3 columns needed for counting — no full hydration
    const subs = await GRSubmission.findAll({
      where: { teamId: { [Op.in]: teamIds } },
      attributes: ['nodeId', 'teamId', 'status'],
      raw: true,
    });

    const summaryMap = new Map();
    subs.forEach((s) => {
      const key = `${s.nodeId}:${s.teamId}`;
      if (!summaryMap.has(key)) {
        summaryMap.set(key, {
          nodeId: s.nodeId,
          teamId: s.teamId,
          pendingCount: 0,
          approvedCount: 0,
        });
      }
      const e = summaryMap.get(key);
      if (s.status === 'PENDING_REVIEW') e.pendingCount++;
      if (s.status === 'APPROVED') e.approvedCount++;
    });

    // Only return summaries for completed nodes that actually have submissions
    const result = [];
    teams.forEach((team) => {
      (team.completedNodes || []).forEach((nodeId) => {
        const entry = summaryMap.get(`${nodeId}:${team.teamId}`);
        if (entry) {
          result.push({
            nodeId,
            teamId: team.teamId,
            teamName: teamMap.get(team.teamId)?.teamName || 'Unknown',
            pendingCount: entry.pendingCount,
            approvedCount: entry.approvedCount,
          });
        }
      });
    });

    return result;
  },

  // Full submissions for a specific node+team — called lazily when accordion is opened
  getNodeSubmissions: async (_, { nodeId, teamId }) => {
    return GRSubmission.findAll({
      where: { nodeId, teamId },
      order: [['submittedAt', 'DESC']],
    });
  },

  getGRActivities: async (_, { eventId, limit = 50, offset = 0 }) => {
    logger.info(`[getGRActivities] eventId=${eventId} limit=${limit} offset=${offset}`);
    const rows = await GRActivity.findAll({
      where: { eventId },
      order: [['timestamp', 'DESC']],
      limit,
      offset,
    });
    return rows.map((r) => ({
      ...r.dataValues,
      timestamp: r.timestamp instanceof Date ? r.timestamp.toISOString() : String(r.timestamp),
    }));
  },

  verifyDiscordGuild: async (_, { guildId }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    return await verifyGuild(guildId);
  },

  checkDiscordChannels: async (_, { guildId, eventId }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    return await checkEventChannels(guildId, eventId);
  },
};
