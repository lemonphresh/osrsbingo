const { GREvent, GRTeam, GRNode } = require('../../../db/models');
const { createBuff, canApplyBuff } = require('../../../utils/gielinorRush/buffHelpers');
const { pubsub } = require('../../pubsub');
const logger = require('../../../utils/logger');
const { canPerformTeamAction } = require('./auth');

const OBJECTIVE_TYPES = {
  boss_kc: 'Boss Kill Count',
  xp_gain: 'XP Gain',
  minigame: 'Mini Game',
  item_collection: 'Item Collection',
  clue_scrolls: 'Clue Scrolls',
};

module.exports = {
  applyBuffToNode: async (_, { eventId, teamId, nodeId, buffId }, context) => {
    logger.info(
      `[applyBuffToNode] eventId=${eventId} teamId=${teamId} nodeId=${nodeId} buffId=${buffId}`
    );

    const authCheck = await canPerformTeamAction(context, teamId, eventId);
    if (!authCheck.authorized) {
      logger.warn(`[applyBuffToNode] ⚠️ unauthorized userId=${context.user?.id}`);
      throw new Error('Not authorized. You must be an event admin or a member of this team.');
    }

    const [event, team, node] = await Promise.all([
      GREvent.findByPk(eventId, { attributes: ['eventId', 'startDate'] }),
      GRTeam.findOne({ where: { teamId, eventId } }),
      GRNode.findByPk(nodeId),
    ]);

    if (!team) throw new Error('Team not found');
    if (!node) throw new Error('Node not found');

    if (event?.startDate && new Date() < new Date(event.startDate))
      throw new Error("Event hasn't started yet.");

    if (!team.availableNodes?.includes(nodeId)) {
      throw new Error(
        'This node is not currently available to your team. It has either been completed already or you have not unlocked it yet.'
      );
    }

    const buffIndex = team.activeBuffs.findIndex((item) => item.buffId === buffId);
    if (buffIndex === -1) throw new Error('Buff not found in team inventory');

    const buff = team.activeBuffs[buffIndex];

    if (!node.objective) throw new Error('This node does not have an objective');
    if (team.nodeBuffs?.[nodeId] || node.objective.appliedBuff) {
      throw new Error('A buff has already been applied to this node');
    }
    if (!canApplyBuff(buff, node.objective)) {
      throw new Error(`This buff cannot be applied to this objective.`);
    }

    const originalQuantity = node.objective.quantity;
    const reducedQuantity = Math.ceil(originalQuantity * (1 - buff.reduction));
    const saved = originalQuantity - reducedQuantity;

    const updatedBuffs = team.activeBuffs.map((item) => ({ ...item }));
    updatedBuffs[buffIndex].usesRemaining -= 1;
    const finalBuffs = updatedBuffs.filter((item) => item.usesRemaining > 0);

    const buffHistory = [
      ...(team.buffHistory || []),
      {
        buffId: buff.buffId,
        buffName: buff.buffName,
        usedOn: nodeId,
        usedAt: new Date().toISOString(),
        originalRequirement: originalQuantity,
        reducedRequirement: reducedQuantity,
        benefit: `Saved ${saved} ${OBJECTIVE_TYPES[node.objective.type]}`,
      },
    ];

    team.activeBuffs = finalBuffs;
    team.buffHistory = buffHistory;
    team.nodeBuffs = {
      ...(team.nodeBuffs || {}),
      [nodeId]: {
        quantity: reducedQuantity,
        originalQuantity,
        appliedBuff: {
          buffId: buff.buffId,
          buffType: buff.buffType,
          buffName: buff.buffName,
          reduction: buff.reduction,
          savedAmount: saved,
        },
      },
    };
    team.changed('activeBuffs', true);
    team.changed('buffHistory', true);
    team.changed('nodeBuffs', true);
    await team.save();

    try {
      await pubsub.publish(`GR_ACTIVITY_${eventId}`, {
        grActivity: {
          id: `buff_applied_${Date.now()}`,
          eventId,
          teamId,
          type: 'buff_applied',
          data: {
            buffName: buff.buffName,
            buffId: buff.buffId,
            nodeId,
            nodeName: node.title,
            reduction: buff.reduction,
            savedAmount: saved,
          },
          timestamp: new Date().toISOString(),
        },
      });
    } catch (pubsubError) {
      logger.error(`[applyBuffToNode] ❌ pubsub failed:`, pubsubError.message);
    }

    logger.info(
      `[applyBuffToNode] ✅ buff ${buff.buffName} applied to nodeId=${nodeId} saved=${saved}`
    );
    await team.reload();
    return team;
  },

  adminGiveBuff: async (_, { eventId, teamId, buffType }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    logger.info(
      `[adminGiveBuff] eventId=${eventId} teamId=${teamId} buffType=${buffType} adminId=${context.user.id}`
    );

    const event = await GREvent.findByPk(eventId);
    if (!event) throw new Error('Event not found');

    const isAdmin =
      event.creatorId === context.user.id || event.adminIds?.includes(context.user.id);
    if (!isAdmin) throw new Error('Not authorized. Admin access required.');

    const team = await GRTeam.findOne({ where: { teamId, eventId } });
    if (!team) throw new Error('Team not found');

    const newBuff = createBuff(buffType);
    const activeBuffs = [...(team.activeBuffs || []), newBuff];

    await team.update({ activeBuffs });
    logger.info(`[adminGiveBuff] ✅ gave ${buffType} buff to teamId=${teamId}`);
    return team;
  },

  adminRemoveBuff: async (_, { eventId, teamId, buffId }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    logger.info(
      `[adminRemoveBuff] eventId=${eventId} teamId=${teamId} buffId=${buffId} adminId=${context.user.id}`
    );

    const event = await GREvent.findByPk(eventId);
    if (!event) throw new Error('Event not found');

    const isAdmin =
      event.creatorId === context.user.id || event.adminIds?.includes(context.user.id);
    if (!isAdmin) throw new Error('Not authorized. Admin access required.');

    const team = await GRTeam.findOne({ where: { teamId, eventId } });
    if (!team) throw new Error('Team not found');

    const activeBuffs = (team.activeBuffs || []).filter((item) => item.buffId !== buffId);
    if (activeBuffs.length === team.activeBuffs?.length) {
      throw new Error('Buff not found');
    }

    await team.update({ activeBuffs });
    logger.info(`[adminRemoveBuff] ✅ removed buffId=${buffId} from teamId=${teamId}`);
    return team;
  },

  adminRemoveBuffFromNode: async (_, { eventId, teamId, nodeId }, context) => {
    if (!context.user) throw new Error('Not authenticated');
    logger.info(
      `[adminRemoveBuffFromNode] eventId=${eventId} teamId=${teamId} nodeId=${nodeId} adminId=${context.user.id}`
    );

    const event = await GREvent.findByPk(eventId);
    if (!event) throw new Error('Event not found');

    const isAdmin =
      event.creatorId === context.user.id || event.adminIds?.includes(context.user.id);
    if (!isAdmin) throw new Error('Not authorized. Admin access required.');

    const [team, node] = await Promise.all([
      GRTeam.findOne({ where: { teamId, eventId } }),
      GRNode.findOne({ where: { nodeId, eventId } }),
    ]);
    if (!team) throw new Error('Team not found');

    const hasTeamBuff = !!team.nodeBuffs?.[nodeId];
    const hasLegacyBuff = !!node?.objective?.appliedBuff;
    if (!hasTeamBuff && !hasLegacyBuff) {
      throw new Error('No buff applied to this node for this team');
    }

    // Clear per-team buff (new system)
    if (hasTeamBuff) {
      const nodeBuffs = { ...(team.nodeBuffs || {}) };
      delete nodeBuffs[nodeId];
      team.nodeBuffs = nodeBuffs;
      team.changed('nodeBuffs', true);
      await team.save();
    }

    // Clear legacy buff from shared node record (old system), restoring original quantity
    if (hasLegacyBuff && node) {
      const { originalQuantity, ...restObjective } = node.objective;
      delete restObjective.appliedBuff;
      node.objective = { ...restObjective, quantity: originalQuantity ?? restObjective.quantity };
      node.changed('objective', true);
      await node.save();
      logger.info(`[adminRemoveBuffFromNode] ✅ cleared legacy buff from nodeId=${nodeId}`);
    }

    logger.info(`[adminRemoveBuffFromNode] ✅ buff removed from nodeId=${nodeId} teamId=${teamId}`);
    await team.reload();
    return team;
  },
};
