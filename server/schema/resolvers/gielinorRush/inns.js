const { GREvent, GRTeam, GRNode } = require('../../../db/models');
const { createBuff } = require('../../../utils/gielinorRush/buffHelpers');
const logger = require('../../../utils/logger');
const { isEventAdminOrRef, canPerformTeamAction } = require('./auth');
const { logGRActivity } = require('./activity');

module.exports = {
  visitInn: async (_, { eventId, teamId, nodeId }, context) => {
    logger.info(`[visitInn] eventId=${eventId} teamId=${teamId} nodeId=${nodeId}`);

    const authCheck = await canPerformTeamAction(context, teamId, eventId);
    if (!authCheck.authorized) {
      logger.warn(`[visitInn] ⚠️ unauthorized userId=${context.user?.id}`);
      throw new Error('Not authorized. You must be a member of this team.');
    }

    const [event, team, node] = await Promise.all([
      GREvent.findByPk(eventId),
      GRTeam.findOne({ where: { teamId, eventId } }),
      GRNode.findByPk(nodeId),
    ]);

    if (!event) throw new Error('Event not found');
    if (!team) throw new Error('Team not found');
    if (!node || node.eventId !== eventId) throw new Error('Node not found');

    if (event.startDate && new Date() < new Date(event.startDate))
      throw new Error("Event hasn't started yet.");

    if (node.nodeType !== 'INN') throw new Error('This node is not an Inn');
    if (!team.availableNodes?.includes(nodeId))
      throw new Error('This inn is not available to your team');

    // Inn is no longer completed on visit — completion happens on purchase.
    logger.info(`[visitInn] inn is available, no state change teamId=${teamId} nodeId=${nodeId}`);
    await team.reload();
    return team;
  },

  purchaseInnReward: async (_, { eventId, teamId, rewardId, keySelection }, context) => {
    logger.info(`[purchaseInnReward] eventId=${eventId} teamId=${teamId} rewardId=${rewardId}`);

    const event = await GREvent.findByPk(eventId);
    if (!event) throw new Error('Event not found');

    if (event.startDate && new Date() < new Date(event.startDate))
      throw new Error("Event hasn't started yet.");

    const nodes = context.loaders ? await context.loaders.nodesByEventId.load(eventId) : [];

    let innNode = null;
    let reward = null;

    for (const node of nodes) {
      if (node.availableRewards) {
        const foundReward = node.availableRewards.find((r) => r.reward_id === rewardId);
        if (foundReward) {
          innNode = node;
          reward = foundReward;
          break;
        }
      }
    }

    if (!reward || !innNode) throw new Error('Reward not found');

    // Serialize concurrent purchases for the same team by acquiring a row-level
    // lock inside a transaction. Without this, two overlapping requests can
    // both pass the "already purchased" and "sufficient keys" checks and each
    // credit the payout while double-spending keys.
    const sequelize = GRTeam.sequelize;
    const { team, keysSpent } = await sequelize.transaction(async (t) => {
      const lockedTeam = await GRTeam.findOne({
        where: { eventId, teamId },
        lock: t.LOCK.UPDATE,
        transaction: t,
      });
      if (!lockedTeam) throw new Error('Team not found');

      const alreadyPurchased = lockedTeam.innTransactions?.some(
        (tx) => tx.nodeId === innNode.nodeId
      );
      if (alreadyPurchased) throw new Error('Team has already purchased from this Inn');

      if (!lockedTeam.availableNodes?.includes(innNode.nodeId))
        throw new Error('This inn is not available to your team');

      // Aggregate cost by kind: exact-color demand is deducted first, then a single
      // "any" budget consumes from what remains. Avoids two bugs the old per-cost-entry
      // loop had:
      //   (a) exact-color demand overlapping with "any" (i.e. 2 red + 1 any vs 2 red keys)
      //       was incorrectly marked affordable.
      //   (b) multiple "any" cost entries on one reward would re-consume the caller's
      //       selection quantities on each pass.
      const exactColorDemand = {};
      let anyCostTotal = 0;
      for (const cost of reward.key_cost) {
        if (cost.color === 'any') {
          anyCostTotal += cost.quantity;
        } else {
          exactColorDemand[cost.color] = (exactColorDemand[cost.color] || 0) + cost.quantity;
        }
      }

      // Validate exact-color demand
      for (const [color, needed] of Object.entries(exactColorDemand)) {
        const teamKey = lockedTeam.keysHeld.find((k) => k.color === color);
        if (!teamKey || teamKey.quantity < needed) {
          throw new Error(`Insufficient ${color} keys`);
        }
      }

      // Validate remaining keys (after exact-color demand is set aside) cover the "any" total
      if (anyCostTotal > 0) {
        const availableForAny = lockedTeam.keysHeld.reduce(
          (sum, k) => sum + Math.max(0, k.quantity - (exactColorDemand[k.color] || 0)),
          0
        );
        if (availableForAny < anyCostTotal) throw new Error('Insufficient keys');
      }

      // If the caller supplied an explicit selection for "any" costs, validate it
      // sums to the required "any" quantity and doesn't step on exact-color demand.
      const hasSelection = Array.isArray(keySelection) && keySelection.length > 0;
      let selectionByColor = null;
      if (hasSelection) {
        const selectionTotal = keySelection.reduce((sum, k) => sum + k.quantity, 0);
        if (selectionTotal !== anyCostTotal) {
          throw new Error(
            `Key selection totals ${selectionTotal} but reward requires ${anyCostTotal} "any" keys`
          );
        }
        // Collapse per-color entries in case the client sent the same color twice.
        selectionByColor = {};
        for (const sel of keySelection) {
          selectionByColor[sel.color] = (selectionByColor[sel.color] || 0) + sel.quantity;
        }
        for (const [color, needed] of Object.entries(selectionByColor)) {
          const teamKey = lockedTeam.keysHeld.find((k) => k.color === color);
          const available = (teamKey?.quantity || 0) - (exactColorDemand[color] || 0);
          if (needed > available) {
            throw new Error(`Insufficient ${color} keys for selection`);
          }
        }
      }

      // Deduct: exact-color costs first, then the single "any" budget.
      const spent = [];
      for (const [color, needed] of Object.entries(exactColorDemand)) {
        const teamKey = lockedTeam.keysHeld.find((k) => k.color === color);
        teamKey.quantity -= needed;
        spent.push({ color, quantity: needed });
      }
      if (anyCostTotal > 0) {
        let remaining = anyCostTotal;
        if (hasSelection) {
          for (const [color, qty] of Object.entries(selectionByColor)) {
            if (remaining <= 0) break;
            const teamKey = lockedTeam.keysHeld.find((k) => k.color === color);
            if (!teamKey) continue;
            const toDeduct = Math.min(qty, remaining);
            teamKey.quantity -= toDeduct;
            remaining -= toDeduct;
            spent.push({ color, quantity: toDeduct });
          }
        } else {
          for (const key of lockedTeam.keysHeld) {
            if (remaining <= 0) break;
            const toDeduct = Math.min(key.quantity, remaining);
            key.quantity -= toDeduct;
            remaining -= toDeduct;
            spent.push({ color: key.color, quantity: toDeduct });
          }
        }
      }

      lockedTeam.keysHeld = lockedTeam.keysHeld.filter((k) => k.quantity > 0);
      lockedTeam.changed('keysHeld', true);

      const currentPotBigInt = BigInt(lockedTeam.currentPot || 0);
      const payoutBigInt = BigInt(reward.payout || 0);
      lockedTeam.currentPot = (currentPotBigInt + payoutBigInt).toString();

      const activeBuffs = [...(lockedTeam.activeBuffs || [])];
      const grantedBuffIds = [];
      if (reward.buffs?.length > 0) {
        reward.buffs.forEach((buffReward) => {
          try {
            const newBuff = createBuff(buffReward.buffType);
            activeBuffs.push(newBuff);
            grantedBuffIds.push(newBuff.buffId);
          } catch (err) {
            logger.warn(
              `[purchaseInnReward] failed to create buff ${buffReward.buffType}:`,
              err.message
            );
          }
        });
        lockedTeam.activeBuffs = activeBuffs;
        lockedTeam.changed('activeBuffs', true);
      }

      lockedTeam.innTransactions = [
        ...(lockedTeam.innTransactions || []),
        {
          nodeId: innNode.nodeId,
          rewardId: reward.reward_id,
          keysSpent: spent,
          payout: reward.payout,
          buffsGranted: reward.buffs || [],
          buffIds: grantedBuffIds,
          purchasedAt: new Date().toISOString(),
        },
      ];
      lockedTeam.changed('innTransactions', true);

      // Complete the inn on purchase (not on visit)
      const completedNodes = [...(lockedTeam.completedNodes || []), innNode.nodeId];
      const availableNodes = (lockedTeam.availableNodes || []).filter((n) => n !== innNode.nodeId);
      const nodeUnlockTimes = { ...(lockedTeam.nodeUnlockTimes || {}) };
      const now = new Date().toISOString();
      if (innNode.unlocks?.length > 0) {
        innNode.unlocks.forEach((unlockedNodeId) => {
          if (
            !availableNodes.includes(unlockedNodeId) &&
            !completedNodes.includes(unlockedNodeId)
          ) {
            availableNodes.push(unlockedNodeId);
            nodeUnlockTimes[unlockedNodeId] = now;
          }
        });
      }
      lockedTeam.completedNodes = completedNodes;
      lockedTeam.changed('completedNodes', true);
      lockedTeam.availableNodes = availableNodes;
      lockedTeam.changed('availableNodes', true);
      lockedTeam.nodeUnlockTimes = nodeUnlockTimes;
      lockedTeam.changed('nodeUnlockTimes', true);

      await lockedTeam.save({ transaction: t });
      return { team: lockedTeam, keysSpent: spent };
    });

    await logGRActivity(eventId, teamId, 'inn_purchased', {
      innId: innNode.nodeId,
      innName: innNode.title,
      rewardId: reward.reward_id,
      keysSpent,
      gpEarned: reward.payout,
      buffsEarned: reward.buffs || [],
    });

    logger.info(
      `[purchaseInnReward] ✅ teamId=${teamId} purchased rewardId=${rewardId} payout=${reward.payout}`
    );
    return team;
  },

  adminRefundInnPurchase: async (_, { eventId, teamId, nodeId }, context) => {
    logger.info(`[adminRefundInnPurchase] eventId=${eventId} teamId=${teamId} nodeId=${nodeId}`);

    if (!context.user) throw new Error('Not authenticated');
    const isAdminOrRef = await isEventAdminOrRef(context.user.id, eventId);
    if (!isAdminOrRef) throw new Error('Not authorized');

    const team = await GRTeam.findOne({ where: { eventId, teamId } });
    if (!team) throw new Error('Team not found');

    await team.reload();

    const transaction = team.innTransactions?.find((t) => t.nodeId === nodeId);
    if (!transaction) throw new Error('No inn purchase found for this node');

    // Restore keys
    const keysHeld = [...(team.keysHeld || [])];
    for (const spent of transaction.keysSpent || []) {
      const existing = keysHeld.find((k) => k.color === spent.color);
      if (existing) {
        existing.quantity += spent.quantity;
      } else {
        keysHeld.push({ color: spent.color, quantity: spent.quantity });
      }
    }
    team.keysHeld = keysHeld;
    team.changed('keysHeld', true);

    // Refund GP
    const currentPotBigInt = BigInt(team.currentPot || 0);
    const payoutBigInt = BigInt(transaction.payout || 0);
    team.currentPot = (currentPotBigInt - payoutBigInt).toString();

    // Remove buffs granted by this purchase
    if (transaction.buffIds?.length > 0) {
      team.activeBuffs = (team.activeBuffs || []).filter(
        (b) => !transaction.buffIds.includes(b.buffId)
      );
    } else if (transaction.buffsGranted?.length > 0) {
      // Fallback for older transactions: match by buffType, remove first match per type
      const activeBuffs = [...(team.activeBuffs || [])];
      for (const granted of transaction.buffsGranted) {
        const idx = activeBuffs.findIndex((b) => b.buffType === granted.buffType);
        if (idx !== -1) activeBuffs.splice(idx, 1);
      }
      team.activeBuffs = activeBuffs;
    }
    team.changed('activeBuffs', true);

    // Remove the transaction
    team.innTransactions = (team.innTransactions || []).filter((t) => t.nodeId !== nodeId);
    team.changed('innTransactions', true);

    // Un-complete the inn — move it back to available so team can purchase again
    team.completedNodes = (team.completedNodes || []).filter((n) => n !== nodeId);
    team.changed('completedNodes', true);
    if (!team.availableNodes?.includes(nodeId)) {
      team.availableNodes = [...(team.availableNodes || []), nodeId];
      team.changed('availableNodes', true);
    }

    await team.save();

    await logGRActivity(eventId, teamId, 'inn_refunded', {
      innId: nodeId,
      keysRefunded: transaction.keysSpent || [],
      gpRefunded: transaction.payout,
      buffsRemoved: transaction.buffsGranted || [],
      refundedBy: context.user.id,
    });

    logger.info(`[adminRefundInnPurchase] ✅ teamId=${teamId} nodeId=${nodeId} refunded`);
    return team;
  },
};
