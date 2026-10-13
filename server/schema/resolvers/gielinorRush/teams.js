const { v4: uuidv4 } = require('uuid');
const { GREvent, GRTeam, GRNode } = require('../../../db/models');
const logger = require('../../../utils/logger');

module.exports = {
  deleteGRTeam: async (_, { eventId, teamId }) => {
    logger.info(`[deleteGRTeam] eventId=${eventId} teamId=${teamId}`);
    const team = await GRTeam.findOne({ where: { teamId, eventId } });
    if (!team) throw new Error('Team not found');
    await team.destroy();
    logger.info(`[deleteGRTeam] ✅ deleted teamId=${teamId}`);
    return { success: true, message: 'Team deleted successfully' };
  },

  createGRTeam: async (_, { eventId, input }, context) => {
    logger.info(`[createGRTeam] eventId=${eventId} teamName="${input.teamName}"`);
    const nodes = context.loaders
      ? await context.loaders.nodesByEventId.load(eventId)
      : (
          await GREvent.findByPk(eventId, {
            include: [{ model: GRNode, as: 'nodes' }],
          })
        )?.nodes;

    if (!nodes) throw new Error('Event not found');

    const startNode = nodes.find((n) => n.nodeType === 'START');
    const startNodeId = startNode ? startNode.nodeId : null;
    const teamId = `team_${uuidv4().substring(0, 8)}`;

    const team = await GRTeam.create({
      teamId,
      eventId,
      ...input,
      currentPot: '0',
      keysHeld: [],
      completedNodes: [],
      availableNodes: startNodeId ? [startNodeId] : [],
      innTransactions: [],
    });
    logger.info(`[createGRTeam] ✅ created teamId=${teamId} startNode=${startNodeId}`);
    return team;
  },

  updateGRTeam: async (_, { eventId, teamId, input }) => {
    logger.info(
      `[updateGRTeam] eventId=${eventId} teamId=${teamId} fields=${Object.keys(input).join(',')}`
    );
    const team = await GRTeam.findOne({ where: { teamId, eventId } });
    if (!team) throw new Error('Team not found');
    await team.update(input);
    return team;
  },
};
