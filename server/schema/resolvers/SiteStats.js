const {
  SiteStats,
  BingoBoard,
  BingoTile,
  User,
  GREvent,
  GRTeam,
  DraftRoom,
  GroupDashboard,
  CFEvent,
  BSEvent,
} = require('../../db/models');
const { Op } = require('sequelize');
const logger = require('../../utils/logger');
const { recordVisit } = require('../../utils/monitoring');

// Simple in-memory cache
let statsCache = null;
let statsCacheTime = null;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

const resolvers = {
  Query: {
    getVisitCount: async () => {
      try {
        const stats = await SiteStats.findByPk(1);
        const count = parseInt(stats?.visitCount) || 0;
        return count;
      } catch (error) {
        logger.error('[getVisitCount] Error:', error);
        return 0;
      }
    },

    getSiteStats: async () => {
      try {
        // Return cached if fresh
        if (statsCache && statsCacheTime && Date.now() - statsCacheTime < CACHE_TTL) {
          return statsCache;
        }

        const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

        const [
          totalBoards,
          totalUsers,
          totalTiles,
          completedTiles,
          boardsThisWeek,
          usersThisWeek,
          publicBoards,
          visitStats,
          totalBlindDrafts,
          gpResult,
          groupsTracked,
          championsForged,
          navalBattlesWaged,
        ] = await Promise.all([
          BingoBoard.count(),
          User.count(),
          BingoTile.count(),
          BingoTile.count({ where: { isComplete: true } }),
          BingoBoard.count({ where: { createdAt: { [Op.gte]: oneWeekAgo } } }),
          User.count({ where: { createdAt: { [Op.gte]: oneWeekAgo } } }),
          BingoBoard.count({ where: { isPublic: true } }),
          SiteStats.findByPk(1),
          DraftRoom.count(),
          GREvent.findOne({
            attributes: [
              [
                GREvent.sequelize.fn(
                  'SUM',
                  GREvent.sequelize.cast(
                    GREvent.sequelize.literal(`"eventConfig"->>'prize_pool_total'`),
                    'bigint'
                  )
                ),
                'total',
              ],
            ],
            where: { status: 'COMPLETED' },
            raw: true,
          }),
          GroupDashboard.count(),
          CFEvent.count({ where: { status: 'COMPLETED' } }),
          BSEvent.count({ where: { status: 'COMPLETED' } }),
        ]);

        const stats = {
          totalBoards,
          totalUsers,
          totalTiles,
          completedTiles,
          boardsThisWeek,
          usersThisWeek,
          publicBoards,
          totalVisits: parseInt(visitStats?.visitCount) || 0,
          completionRate: totalTiles > 0 ? Math.round((completedTiles / totalTiles) * 100) : 0,
          totalBlindDrafts,
          totalGpWon: parseInt(gpResult?.total) || 0,
          teamsBalanced: parseInt(visitStats?.teamsBalanced) || 0,
          groupsTracked,
          championsForged,
          navalBattlesWaged,
        };

        // Cache it
        statsCache = stats;
        statsCacheTime = Date.now();

        return stats;
      } catch (error) {
        logger.error('[getSiteStats] Error:', error);
        throw error;
      }
    },
  },

  Mutation: {
    incrementVisit: async () => {
      try {
        const [stats, created] = await SiteStats.findOrCreate({
          where: { id: 1 },
          defaults: {
            id: 1,
            visitCount: 0,
            teamsBalanced: 0,
          },
        });

        const currentCount = parseInt(stats.visitCount) || 0;
        const newCount = currentCount + 1;
        stats.visitCount = newCount;

        await stats.save();
        recordVisit();

        return parseInt(stats.visitCount);
      } catch (error) {
        logger.error('[incrementVisit] Error:', error);
        logger.error('[incrementVisit] Stack:', error.stack);
        return 1;
      }
    },

    incrementTeamBalance: async () => {
      try {
        const [stats] = await SiteStats.findOrCreate({
          where: { id: 1 },
          defaults: { id: 1, visitCount: 0, teamsBalanced: 0 },
        });
        const next = (parseInt(stats.teamsBalanced) || 0) + 1;
        stats.teamsBalanced = next;
        await stats.save();
        statsCache = null; // invalidate cache
        return next;
      } catch (error) {
        logger.error('[incrementTeamBalance] Error:', error);
        return 0;
      }
    },
  },
};

module.exports = resolvers;
